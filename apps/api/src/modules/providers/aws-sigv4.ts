import { createHash, createHmac } from "node:crypto";

export interface AwsCredentials { accessKeyId: string; secretAccessKey: string; sessionToken?: string | undefined; region: string }

const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const hmac = (key: string | Buffer, value: string) => createHmac("sha256", key).update(value).digest();

/** AWS Signature Version 4 (header form). Pure function: the caller supplies the timestamp. */
export function signAwsRequest(input: {
  method: string; url: URL; service: string; credentials: AwsCredentials; body: string; now: Date; headers?: Record<string, string>;
}): Record<string, string> {
  const amzDate = input.now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256(input.body);
  const headers: Record<string, string> = {
    ...(input.headers ?? {}),
    host: input.url.host,
    "x-amz-date": amzDate,
    ...(input.credentials.sessionToken ? { "x-amz-security-token": input.credentials.sessionToken } : {}),
  };
  const names = Object.keys(headers).map((name) => name.toLowerCase()).sort();
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v.trim().replace(/\s+/g, " ")]));
  const canonicalHeaders = names.map((name) => `${name}:${lower[name]}\n`).join("");
  const signedHeaders = names.join(";");
  const canonicalPath = input.url.pathname.split("/").map((segment) => encodeURIComponent(decodeURIComponent(segment)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)).join("/") || "/";
  const canonicalQuery = [...input.url.searchParams.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  const canonicalRequest = [input.method.toUpperCase(), canonicalPath, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${dateStamp}/${input.credentials.region}/${input.service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${input.credentials.secretAccessKey}`, dateStamp), input.credentials.region), input.service), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  return {
    ...headers,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export function parseAwsCredentials(secret: string): AwsCredentials {
  let value: unknown;
  try { value = JSON.parse(secret); } catch { throw new Error("PROVIDER_CREDENTIAL_INVALID"); }
  const row = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const ok = (v: unknown, re: RegExp) => typeof v === "string" && re.test(v);
  if (!ok(row.accessKeyId, /^[A-Z0-9]{16,128}$/) || !ok(row.secretAccessKey, /^[A-Za-z0-9/+=]{20,128}$/) || !ok(row.region, /^[a-z]{2}(-[a-z]+)+-\d$/) ||
      (row.sessionToken !== undefined && (typeof row.sessionToken !== "string" || row.sessionToken.length > 4096 || /[\r\n]/.test(row.sessionToken)))) {
    throw new Error("PROVIDER_CREDENTIAL_INVALID");
  }
  return { accessKeyId: row.accessKeyId as string, secretAccessKey: row.secretAccessKey as string, region: row.region as string, ...(row.sessionToken ? { sessionToken: row.sessionToken as string } : {}) };
}
