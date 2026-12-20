import { connect as netConnect, type Socket } from "node:net";
import { connect as tlsConnect, type TLSSocket } from "node:tls";
import { z } from "zod";

// Contact form delivery over SMTP, configured only through the server environment:
//   CONTACT_SMTP_URL  smtp://user:pass@host:587 (STARTTLS) or smtps://user:pass@host:465 (implicit TLS)
//   CONTACT_MAIL_TO   mailbox that receives messages (never shown to visitors)
//   CONTACT_MAIL_FROM envelope/header sender, defaults to CONTACT_MAIL_TO
// No mail address is exposed by any public endpoint or page.

export const ContactMessageSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().max(254).regex(/^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\]+$/),
  topic: z.enum(["general", "support", "integrations", "security", "legal", "other"]),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(10).max(5000),
  website: z.string().max(200).optional(), // honeypot: real visitors leave it empty
}).strict();
export type ContactMessage = z.infer<typeof ContactMessageSchema>;

const clean = (value: string): string => value.replace(/[\r\n\u0000]+/g, " ").trim();

export function contactConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.CONTACT_SMTP_URL && env.CONTACT_MAIL_TO);
}

function buildMime(message: ContactMessage, from: string, to: string): string {
  const body = message.message.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..");
  const subject = `[Contact: ${message.topic}] ${clean(message.subject)}`;
  const encodedSubject = /^[\x20-\x7e]*$/.test(subject) ? subject : `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
  return [
    `From: ${from}`,
    `To: ${to}`,
    `Reply-To: ${message.email}`,
    `Subject: ${encodedSubject}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(`Name: ${clean(message.name)}\r\nEmail: ${message.email}\r\nTopic: ${message.topic}\r\n\r\n${body}`, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n"),
  ].join("\r\n");
}

class SmtpSession {
  private buffer = "";
  private waiters: Array<(line: string) => void> = [];
  constructor(private socket: Socket | TLSSocket) { this.attach(socket); }
  private attach(socket: Socket | TLSSocket): void {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => { this.buffer += chunk; this.drain(); });
  }
  swap(socket: Socket | TLSSocket): void { this.socket = socket; this.attach(socket); }
  private drain(): void {
    for (;;) {
      const end = this.buffer.indexOf("\r\n");
      if (end < 0) return;
      const line = this.buffer.slice(0, end);
      if (/^\d{3}-/.test(line)) { this.pendingLines.push(line); this.buffer = this.buffer.slice(end + 2); continue; }
      this.buffer = this.buffer.slice(end + 2);
      const full = [...this.pendingLines, line]; this.pendingLines = [];
      const waiter = this.waiters.shift();
      if (waiter) waiter(full.join("\n"));
    }
  }
  private pendingLines: string[] = [];
  read(timeoutMs = 15_000): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CONTACT_SMTP_TIMEOUT")), timeoutMs);
      this.waiters.push((line) => { clearTimeout(timer); resolve(line); });
      this.drain();
    });
  }
  async command(line: string, expect: number[]): Promise<string> {
    this.socket.write(`${line}\r\n`);
    const reply = await this.read();
    if (!expect.includes(Number(reply.slice(0, 3)))) throw new Error("CONTACT_SMTP_REJECTED");
    return reply;
  }
  write(data: string): void { this.socket.write(data); }
  get raw(): Socket | TLSSocket { return this.socket; }
}

export async function sendContactMail(message: ContactMessage, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  if (!contactConfigured(env)) throw new Error("CONTACT_NOT_CONFIGURED");
  const url = new URL(env.CONTACT_SMTP_URL as string);
  const implicitTls = url.protocol === "smtps:";
  if (!implicitTls && url.protocol !== "smtp:") throw new Error("CONTACT_NOT_CONFIGURED");
  const to = clean(env.CONTACT_MAIL_TO as string);
  const from = clean(env.CONTACT_MAIL_FROM || to);
  const host = url.hostname;
  const port = Number(url.port || (implicitTls ? 465 : 587));
  const user = decodeURIComponent(url.username);
  const pass = decodeURIComponent(url.password);

  const socket: Socket | TLSSocket = implicitTls ? tlsConnect({ host, port, servername: host }) : netConnect({ host, port });
  socket.setTimeout(30_000, () => socket.destroy(new Error("CONTACT_SMTP_TIMEOUT")));
  const errored = new Promise<never>((_, reject) => socket.on("error", () => reject(new Error("CONTACT_SMTP_FAILED"))));
  const session = new SmtpSession(socket);
  const run = async (): Promise<void> => {
    const greeting = await session.read();
    if (!greeting.startsWith("220")) throw new Error("CONTACT_SMTP_REJECTED");
    let ehlo = await session.command("EHLO free-ai-platform", [250]);
    if (!implicitTls) {
      if (!/STARTTLS/i.test(ehlo)) throw new Error("CONTACT_SMTP_TLS_REQUIRED");
      await session.command("STARTTLS", [220]);
      const secured = tlsConnect({ socket: session.raw as Socket, servername: host });
      session.swap(secured);
      await new Promise<void>((resolve, reject) => { secured.once("secureConnect", resolve); secured.once("error", reject); });
      ehlo = await session.command("EHLO free-ai-platform", [250]);
    }
    if (user) {
      await session.command("AUTH LOGIN", [334]);
      await session.command(Buffer.from(user).toString("base64"), [334]);
      await session.command(Buffer.from(pass).toString("base64"), [235]);
    }
    const address = (value: string): string => (/<([^<>\s]+)>/.exec(value)?.[1] ?? value).replace(/[<>\s]/g, "");
    await session.command(`MAIL FROM:<${address(from)}>`, [250]);
    await session.command(`RCPT TO:<${address(to)}>`, [250, 251]);
    await session.command("DATA", [354]);
    session.write(`${buildMime(message, from, to)}\r\n.\r\n`);
    const accepted = await session.read();
    if (!accepted.startsWith("250")) throw new Error("CONTACT_SMTP_REJECTED");
    await session.command("QUIT", [221]).catch(() => undefined);
  };
  try { await Promise.race([run(), errored]); } finally { socket.destroy(); }
}
