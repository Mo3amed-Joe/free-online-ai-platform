// Minimal static server for previewing the built site. In production any static host works.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("./dist", import.meta.url)));
const port = Number(process.env.SITE_PORT || 4180);
const host = process.env.SITE_HOST || "127.0.0.1";
const apiOrigin = (() => { try { return process.env.SITE_API_URL ? new URL(process.env.SITE_API_URL).origin : ""; } catch { return ""; } })();
const csp = `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' ${apiOrigin}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json; charset=utf-8" };

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") { response.writeHead(405, { Allow: "GET, HEAD" }).end(); return; }
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url || "/", "http://localhost").pathname); } catch { response.writeHead(400).end("Bad request"); return; }
  const target = resolve(root, pathname === "/" ? "index.html" : pathname.replace(/^\/+/, ""));
  if (target !== root && !target.startsWith(`${root}${sep}`)) { response.writeHead(403).end("Forbidden"); return; }
  try {
    const body = await readFile(target);
    response.writeHead(200, { "Content-Type": types[extname(target)] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": csp });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch { response.writeHead(404).end("Not found"); }
}).listen(port, host, () => process.stdout.write(`Site preview on http://${host}:${port}\n`));
