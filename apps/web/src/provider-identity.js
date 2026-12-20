import { providerLogos } from "./provider-logos.js";
// Only connector types that exist in the API registry are listed here. These
// are neutral type marks, not provider logos or claims of native integrations.
export const providerIdentityRegistry = Object.freeze({
  OPENAI_COMPATIBLE: Object.freeze({ id: "OPENAI_COMPATIBLE", name: "OpenAI-compatible API", integrationType: "Compatible endpoint", verification: "Connector type" }),
  LOCAL_OPENAI_COMPATIBLE: Object.freeze({ id: "LOCAL_OPENAI_COMPATIBLE", name: "Local OpenAI-compatible server", integrationType: "Self-hosted connector", verification: "Connector type" }),
});

export function providerIdentity(type) {
  return providerIdentityRegistry[type] ?? Object.freeze({ id: "UNKNOWN", name: "Unverified provider", integrationType: "Unknown connection", verification: "Unverified" });
}

export function providerMark(type, label) {
  const identity = providerIdentity(type);
  return `<span class="provider-identity-mark" role="img" aria-label="${escapeAttribute(label || identity.name)}" title="${escapeAttribute(identity.name)}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"></circle><path d="M3.8 12h16.4M12 3.5c2.2 2.3 3.3 5.1 3.3 8.5s-1.1 6.2-3.3 8.5c-2.2-2.3-3.3-5.1-3.3-8.5s1.1-6.2 3.3-8.5Z"></path></svg></span>`;
}

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

// Original, generated provider marks: a deterministic gradient tile with the provider's initials and a
// small category glyph. These are NOT official logos and imply no partnership or verification.
const CATEGORY_GLYPHS = Object.freeze({
  cloud: "M7 15a3.5 3.5 0 0 1 .6-6.9A5 5 0 0 1 17.2 9 3 3 0 0 1 17 15z",
  gateway: "M5 8h6M5 16h6M13 12h6M11 8l2 4-2 4",
  local: "M6 8h12v8H6zM9 19h6M12 16v3",
  media: "M8 7l9 5-9 5z",
  community: "M8 10a2 2 0 1 0 0-.1M16 10a2 2 0 1 0 0-.1M5 17c0-2 1.5-3 3-3s3 1 3 3M13 17c0-2 1.5-3 3-3s3 1 3 3",
});

function hashString(value) {
  let hash = 2166136261;
  for (const character of String(value)) { hash ^= character.codePointAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

export function generatedMark(name, category = "cloud", initials) {
  const label = String(name || "?").trim() || "?";
  const logo = providerLogos[label.toLowerCase().replace(/\s*\(.*\)/, "").replace(/[^a-z0-9]/g, "")];
  if (logo) {
    const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    return `<span class="generated-mark logo-mark" role="img" aria-label="${esc(label)}" title="${esc(label)}. Logo is a trademark of its owner; shown only to identify the service."><img src="${logo}" alt="" width="42" height="42" loading="lazy" decoding="async"></span>`;
  }
  const text = (initials || label.split(/\s+/).slice(0, 2).map((part) => part[0]).join("")).slice(0, 3).toUpperCase();
  const hash = hashString(label.toLowerCase());
  const hue = hash % 360;
  const hue2 = (hue + 38) % 360;
  const id = "gm" + hash.toString(36);
  const glyph = CATEGORY_GLYPHS[category];
  const safe = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  return `<span class="generated-mark" role="img" aria-label="${safe(label)}" title="${safe(label)}"><svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 58%)"/><stop offset="1" stop-color="hsl(${hue2} 68% 40%)"/></linearGradient></defs><rect width="40" height="40" rx="11" fill="url(#${id})"/><rect x=".5" y=".5" width="39" height="39" rx="10.5" fill="none" stroke="#fff" stroke-opacity=".22"/><text x="20" y="${glyph ? 21 : 25}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="${text.length > 2 ? 12 : 14}" font-weight="800" fill="#fff" letter-spacing="-.3">${safe(text)}</text>${glyph ? `<svg x="25" y="25" width="12" height="12" viewBox="0 0 24 24"><path d="${glyph}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ""}</svg></span>`;
}
