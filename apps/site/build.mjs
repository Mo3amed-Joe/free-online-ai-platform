import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const web = resolve(root, "../web");
const out = resolve(root, "dist");
// Address of the API that receives contact-form messages. Empty means the form reports that delivery is unavailable.
const siteApi = (process.env.SITE_API_URL || "").trim();
if (siteApi && !/^https?:\/\/[^\s"'<>]+$/.test(siteApi)) throw new Error("SITE_API_URL must be an http(s) URL");

await rm(out, { recursive: true, force: true });
await mkdir(resolve(out, "src/shared"), { recursive: true });
await cp(resolve(root, "index.html"), resolve(out, "index.html"));
await cp(resolve(root, "src/site.js"), resolve(out, "src/site.js"));
await cp(resolve(root, "src/public-content.js"), resolve(out, "src/public-content.js"));
await cp(resolve(root, "src/site.css"), resolve(out, "src/site.css"));
// Shared with the local app so brand marks and provider data never drift apart.
await cp(resolve(web, "src/styles.css"), resolve(out, "src/styles.css"));
for (const file of ["provider-logos.js", "provider-identity.js", "ecosystem-catalog.js"]) await cp(resolve(web, "src", file), resolve(out, "src/shared", file));
await cp(resolve(web, "assets"), resolve(out, "assets"), { recursive: true });
await writeFile(resolve(out, "config.js"), `window.FREE_AI_SITE_API = ${JSON.stringify(siteApi)};\n`);
process.stdout.write("Site built in apps/site/dist\n");
