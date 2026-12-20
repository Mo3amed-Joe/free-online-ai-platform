import { providerLogos } from "./shared/provider-logos.js";
import { generatedMark } from "./shared/provider-identity.js";
import { extraPublicPages, legalSections, contactTopics, simSteps, legalNotice } from "./public-content.js";
import { providerDirectory } from "./shared/ecosystem-catalog.js";

// Public marketing site. It is a static page set: no sign-in, no workspace, no local-app code.
const REPO_URL = "https://github.com/Mo3amed-Joe/free-online-ai-platform";
const SITE_API = (window.FREE_AI_SITE_API || "").replace(/\/$/, "");
let publicRenderGeneration = 0;

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }

function brandMark(name) {
  const normalized = String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const entry = providerDirectory.find((item) => [item.name, item.brand].some((value) => value.toLowerCase().replace(/[^a-z0-9]/g, "") === normalized));
  const mark = entry?.mark || String(name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const category = entry?.category || "other";
  return generatedMark(name, category, mark);
}

const publicPageData = {
  home: { title: "Free Online AI Platform", description: "One OpenAI- and Anthropic-compatible API for free AI models. Create a free API key and start building.", eyebrow: "FREE AI API PLATFORM", heading: "One free API for every free AI model.", body: "Create a free project API key and call free models from many providers through a single OpenAI- and Anthropic-compatible endpoint. Free by default. Paid models are a separate section that stays off until the owner enables it.", cards: [["Free API keys", "Create project-scoped keys in the console. Every request names its tier, and a free request never falls back to a paid model."], ["Drop-in compatible", "Point existing OpenAI or Anthropic clients at the endpoint: chat completions, messages, responses, models and streaming."], ["Many free providers", "42 provider presets with ready base URLs. Connect a provider, run the connection test, and pick the models you want."], ["Governed agents", "Roles, skills and plugins with approval gates. External and irreversible actions need a recorded, single-use approval."]] },
  about: { title: "About", description: "What Free Online AI Platform is and how it is built.", eyebrow: "ABOUT", heading: "An open gateway to free AI models", body: "Free Online AI Platform is a free, open-source platform that puts free model providers behind one API. It runs on your own machine or server, installed from npm, with a PostgreSQL database and project-level isolation. All provider traffic passes through one gateway, so keys, limits and approvals live in one place.", cards: [["Free by design", "Free models and free keys are the default path. Paid access is optional, off by default, and capped by a monthly limit the owner sets."], ["Yours to run", "You install and operate it. No account with us is needed and nothing is sent to us."], ["One gateway", "Agents and tools never talk to providers directly. Every call is checked, limited and recorded in one place."]] },
  features: { title: "Features", description: "API compatibility, free keys, providers, agents and governance.", eyebrow: "FEATURES", heading: "Everything you need to integrate AI", body: "From a single endpoint to governed agents, each capability is backed by the API and enforced by policy.", cards: [["OpenAI and Anthropic APIs", "POST /v1/chat/completions, /v1/responses, /v1/messages and GET /v1/models, with streaming."], ["Project API keys", "Scoped keys you can create, expire and revoke from the console or the API."], ["Free and paid tiers, separated", "Each request names its tier. Paid runs only when enabled, authorized, priced and within the monthly limit."], ["Quota ledger", "Usage and cost are recorded per call so limits are enforced, not assumed."], ["Provider presets", "42 presets with documented base URLs. Unknown pricing is never shown as free."], ["Governed agents", "Built-in roles and skills, a tool loop, and approval gates for external or irreversible actions."]] },
  platform: { title: "How it works", description: "The request flow and the main modules.", eyebrow: "HOW IT WORKS", heading: "From your tool to a free model in one hop", body: "Your client sends an OpenAI- or Anthropic-style request with a project key. The gateway checks the key, tier and limits, routes to an eligible provider, streams the answer back and records usage.", cards: [["1. Create a key", "Open the console, create a project API key, and copy it once."], ["2. Point your client", "Set the base URL to your platform and send the key as a Bearer or x-api-key header."], ["3. Choose a tier", "Free is the default. Paid must be enabled by the owner and has a monthly cap."], ["4. Get the answer", "The gateway routes, streams and records usage. Nothing bypasses it."]] },
  providers: { title: "Providers", description: "Free model providers supported by the platform.", eyebrow: "PROVIDERS", heading: "Bring your free provider accounts", body: "Pick a preset, enter your own key from that provider, run the connection test, then choose the models to enable. Names and logos belong to their owners and appear only to identify compatible services; they imply no partnership.", providerCards: true },
  models: { title: "Models", description: "How models are discovered and classified.", eyebrow: "MODELS", heading: "Discovered is not approved", body: "Models found at a provider are not activated automatically. Each model is classified as free, limited, self-hosted, paid or unknown. Unknown pricing is never presented as free, and a free request only ever uses a free model." },
  pricing: { title: "Pricing", description: "The platform is free. Provider terms apply.", eyebrow: "PRICING", heading: "Free to use. No plans to buy.", body: "The platform is free and open source, and it publishes no subscription price. Free models are limited by their providers' own free tiers. An optional paid section exists for owners who want it: it is disabled by default and runs only when the owner enables it, authorizes spending, sets a positive monthly limit and enters known prices. Your own server and network are yours to pay for.", cards: [["Platform", "Free, with no account or subscription."], ["Free models", "Used within each provider's own free-tier limits."], ["Paid section", "Optional and off by default, with a monthly limit and per-call cost recording."]] },
  contact: { title: "Contact", description: "Contact information configured by this platform owner.", eyebrow: "CONTACT", heading: "Get in touch", body: "Contact methods shown here are configured by the platform owner. No contact details are published until configured." },
  documentation: { title: "Documentation", description: "Install, connect a provider, create a key, call the API.", eyebrow: "DOCUMENTATION", heading: "Install, connect, call", body: "Everything starts with the npm command-line tool. The README in the repository is the source of truth for setup, the API, the CLI and known limits.", cards: [["Install", "npm install the free-ai CLI, then run free-ai install and free-ai start."], ["Connect a provider", "Pick a preset, add your provider key, run the connection test and enable models."], ["Create a key and call the API", "Create a project key, then use /v1/chat/completions or /v1/messages."], ["Operate", "free-ai doctor, logs, backup, restore, update and rollback."]] },
  faq: { title: "FAQ", description: "Answers about free keys, tiers and data.", eyebrow: "FAQ", heading: "Common questions", faqs: [["Is it really free?", "Yes. The platform is free and open source, and it works with free models and free keys by default. Free models are subject to each provider's own limits. An optional paid section exists, but it is off until the owner enables it."], ["Do I get an API key from you?", "No. You run the platform yourself and create project keys in your own console. You also bring your own account key from each free provider."], ["Which tools can use it?", "Tools that speak the OpenAI or Anthropic protocol: chat completions, responses, messages and models, with streaming."], ["Can a free request use a paid model?", "Never. Every request names its tier, and a free request does not fall back to paid."], ["Are all models free?", "No. Each model is classified separately, and unknown pricing is never shown as free."], ["Where does my data go?", "Requests go to the provider you select. That provider's own data terms apply, so review them before sending content."]] },
  terms: { title: "Terms of Service", description: "Terms for using a Free Online AI Platform installation.", eyebrow: "TERMS OF SERVICE", heading: "Use of this installation", body: "Free Online AI Platform is self-hosted software operated by the deployment owner. The owner is responsible for access control, lawful configuration, backups, retention, and the providers or runtime devices connected to this installation. Users must use only projects, tools, models, and data they are authorized to access. External providers may apply separate terms, availability limits, and charges. Do not submit data unless you are authorized and have reviewed the applicable data handling terms. The platform is provided as software under its applicable source license; this page does not replace that license or create a service-level commitment. The deployment owner should obtain legal review for the jurisdiction and use case in which the installation operates." },
  privacy: { title: "Privacy Policy", description: "Privacy information for a self-hosted Free Online AI Platform deployment.", eyebrow: "PRIVACY", heading: "Data handling depends on deployment", body: "The deployment owner controls the platform database, backups, logs, retention, and access. Account credentials are stored as password hashes and browser sessions are managed by the server. Provider credentials are configured in the authenticated workspace and are intended to remain server-side. When a user submits an AI request, the request content may be sent to the selected configured provider; the provider's own retention and processing rules apply. Runtime jobs may read or modify only resources granted to their execution context, subject to the deployment's runtime configuration. Contact the deployment owner for data access, correction, retention, or deletion questions. This information describes the software's intended boundaries and is not a substitute for deployment-specific legal review." },
};
Object.assign(publicPageData, extraPublicPages);
publicPageData.terms.sections = legalSections.terms;
publicPageData.terms.body = "These terms govern the use of an installation of Free Online AI Platform. Read them before you sign in or create a project key.";
publicPageData.privacy.sections = legalSections.privacy;
publicPageData.privacy.body = "What the platform stores, where your prompts go, and how the contact form works. The deployment owner controls the data.";
publicPageData.about.sections = [["What it is", ["A free, open-source platform that puts free model providers behind one OpenAI- and Anthropic-compatible API, with project-scoped keys, governed agents and a quota ledger."]], ["Who it is for", ["Developers and small teams who want to build with free models without wiring each provider separately, and owners who want one place for keys, limits and approvals."]], ["How it is distributed", ["Installed from npm with the free-ai command. There are no containers to manage and no account with the authors."]]];
publicPageData.models.sections = [["Classifications", ["Each model is classified as free, limited, self-hosted, paid or unknown. Classification comes from the provider preset and the owner's review, and unknown pricing is never shown as free."]], ["Approval", ["Discovered models are not activated automatically. The owner picks which ones to enable, and a free request can only reach a free model."]], ["Limits", ["Free models follow each provider's own rate limits. The quota ledger records usage so project limits are enforced."]]];
const publicPageKeys = Object.keys(publicPageData);

async function renderPublicSite(key) {
  const root = document.querySelector("#public-site");
  const generation = ++publicRenderGeneration;
  const page = publicPageData[key] || publicPageData.home;
  if (generation !== publicRenderGeneration) return;
  const settings = {};
  const title = "Free Online AI Platform";
  const primaryLinks = [["platform", "How it works"], ["features", "Features"], ["integrations", "Integrations"], ["providers", "Providers"], ["demo", "Live demo"], ["documentation", "Docs"]];
  const footerColumns = [["Product", [["home", "Home"], ["platform", "How it works"], ["features", "Features"], ["integrations", "Integrations"], ["providers", "Providers"], ["models", "Models"], ["demo", "Live demo"], ["pricing", "Pricing"]]], ["Resources", [["documentation", "Documentation"], ["faq", "FAQ"], ["about", "About"], ["security", "Security"], ["contact", "Contact"], [REPO_URL, "GitHub"]]], ["Legal", [["terms", "Terms of Service"], ["privacy", "Privacy Policy"], ["cookies", "Cookie Policy"], ["acceptable-use", "Acceptable Use"]]]];
  const allLinks = footerColumns.flatMap(([, links]) => links);
  const cards = (page.cards || []).map(([heading, body]) => `<article class="public-card"><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p></article>`).join("");
  const providerCards = page.providerCards ? providerDirectory.map((provider) => `<article class="public-card provider-public-card">${brandMark(provider.name)}<div><h2>${escapeHtml(provider.name)}</h2><p>${escapeHtml(provider.category)} · Directory listing. Connection status and pricing are deployment-specific.</p></div></article>`).join("") : "";
  const faqs = (page.faqs || []).map(([question, answer]) => `<details class="public-faq"><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join("");
  const configuredBody = key === "contact" ? `<p>${escapeHtml(page.body)}</p><div class="public-contact-links">${settings.contactUrl ? `<a href="${safePublicUrl(settings.contactUrl)}" target="_blank" rel="noopener noreferrer">Contact page</a>` : ""}${settings.supportUrl ? `<a href="${safePublicUrl(settings.supportUrl)}" target="_blank" rel="noopener noreferrer">Support</a>` : ""}</div>` : key === "privacy" ? `<p>${escapeHtml(settings.pageContent?.[key] || page.body || "")}</p><p><a href="https://github.com/Mo3amed-Joe/free-online-ai-platform/blob/main/PRIVACY.md" target="_blank" rel="noopener noreferrer">Read the full Privacy Policy</a></p>` : `<p>${escapeHtml(key === "home" ? settings.platformDescription || page.body : settings.pageContent?.[key] || page.body || "")}</p>`;
  const socials = Array.isArray(settings.socialLinks) ? settings.socialLinks.filter((item) => item && typeof item.label === "string" && typeof item.url === "string" && safePublicUrl(item.url)).map((item) => `<a href="${safePublicUrl(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a>`).join("") : "";
  const loginAction = `<a class="primary-button" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">View on GitHub</a>`;
const homeCta = key === "home" ? `<section class="public-cta"><h2>Free keys. Free models. One endpoint.</h2><div class="public-hero-actions">${loginAction}<a class="secondary-button" href="#public-documentation">Read the docs</a></div></section>` : "";
  const homeExtra = key === "home" ? `<section class="public-band"><div class="public-code"><div class="code-tabs"><span>curl</span><span>Python</span><span>Node</span></div><pre><code>curl $BASE_URL/v1/chat/completions \\
  -H "Authorization: Bearer $FREE_AI_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"&lt;a free model&gt;","messages":[{"role":"user","content":"Hello"}]}'</code></pre></div><div class="public-steps"><h2>Start in three steps</h2><ol><li><b>Install</b><span>free-ai install, then free-ai start</span></li><li><b>Create a key</b><span>Project API keys in the console</span></li><li><b>Call the API</b><span>OpenAI or Anthropic style</span></li></ol></div></section><section class="public-strip"><p>Works with free tiers from</p><div>${["OpenAI","Anthropic","Groq","DeepSeek","Mistral","OpenRouter","Ollama","Cerebras"].map((n) => `<span>${brandMark(n)}<em>${n}</em></span>`).join("")}</div><small>Logos identify compatible services only and imply no partnership.</small></section>` : "";
  const ownerText = settings.pageContent?.[key];
  const simHtml = page.sim || key === "home" ? `<section class="public-sim" data-sim><div class="sim-head"><div><h2>${key === "home" ? "Follow a request through the gateway" : "Gateway simulation"}</h2><p>Simulation in your browser. No request is sent and no model is called.</p></div><div class="sim-controls"><label>Scenario<select data-sim-scenario><option value="free">Free request</option><option value="paid-off">Paid request, paid disabled</option><option value="paid-on">Paid request, enabled and within limit</option></select></label><button class="primary-button" type="button" data-sim-run>Run simulation</button></div></div><div class="sim-body"><ol class="sim-steps">${simSteps.map(([name, detail], i) => `<li data-step="${i}"><b>${escapeHtml(name)}</b><span>${escapeHtml(detail)}</span></li>`).join("")}</ol><pre class="sim-log" aria-live="polite" data-sim-log>Press Run simulation to start.</pre></div></section>` : "";
  const formHtml = page.form ? `<section class="public-form-wrap"><form class="public-form" data-contact-form novalidate><div class="form-row"><label>Name<input name="name" autocomplete="name" maxlength="120" required /></label><label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required /></label></div><div class="form-row"><label>Topic<select name="topic">${contactTopics.map(([value, label]) => `<option value="${value}">${escapeHtml(label)}</option>`).join("")}</select></label><label>Subject<input name="subject" maxlength="160" required /></label></div><label>Message<textarea name="message" rows="7" minlength="10" maxlength="5000" required></textarea></label><label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off" /></label><div class="form-foot"><button class="primary-button" type="submit">Send message</button><p class="form-status" role="status" data-contact-status></p></div><p class="form-note">We reply to the address you enter. Do not include passwords or API keys.</p></form><aside class="public-form-side"><h2>Before you write</h2><ul><li>Support and integration questions: include the endpoint, the tool and the error you see.</li><li>Security reports: choose the Security topic and describe how to reproduce it.</li><li>Legal and privacy requests: choose Legal or privacy.</li></ul></aside></section>` : "";
  const snippetsHtml = page.snippets ? `<section class="public-snippets"><h2>Examples</h2><div class="code-tabs" role="tablist">${page.snippets.map(([label], i) => `<button type="button" role="tab" data-snippet="${i}" aria-selected="${i === 0}">${escapeHtml(label)}</button>`).join("")}</div>${page.snippets.map(([, code], i) => `<pre class="snippet" data-snippet-panel="${i}" ${i ? "hidden" : ""}><code>${escapeHtml(code)}</code></pre>`).join("")}</section>` : "";
  const docSections = page.sections && !ownerText ? `<section class="public-doc ${["terms", "privacy", "cookies", "acceptable-use", "security"].includes(key) ? "has-toc" : ""}">${["terms", "privacy", "cookies", "acceptable-use", "security"].includes(key) ? `<nav class="doc-toc" aria-label="On this page"><b>On this page</b>${page.sections.map(([h], i) => `<a href="#doc-${i}" data-doc-link="doc-${i}">${escapeHtml(h)}</a>`).join("")}</nav>` : ""}<div class="doc-body">${page.sections.map(([h, paras], i) => `<article id="doc-${i}"><h2>${escapeHtml(h)}</h2>${paras.map((t) => `<p>${escapeHtml(t)}</p>`).join("")}</article>`).join("")}${["terms", "privacy", "cookies", "acceptable-use", "security"].includes(key) ? `<p class="doc-notice">${escapeHtml(legalNotice)}</p>` : ""}</div></section>` : "";
  root.innerHTML = `<header class="public-header"><a class="brand" href="#public-home" aria-label="${escapeHtml(title)} home"><img class="brand-hero-logo" src="/assets/free-ai-platform-brand-logo.svg" alt="Free Online AI Platform"/></a><nav aria-label="Primary navigation">${primaryLinks.map(([route, label]) => `<a href="#public-${route}">${escapeHtml(label)}</a>`).join("")}</nav><details class="public-menu"><summary aria-label="Open site menu">Menu</summary><nav aria-label="All public pages">${allLinks.map(([route, label]) => `<a href="#public-${route}">${escapeHtml(label)}</a>`).join("")}</nav></details><button class="theme-toggle" type="button" data-theme-toggle aria-label="Toggle dark and light mode">◐</button>${loginAction}</header><main id="public-main"><section class="public-hero" data-page="${key}"><p class="eyebrow">${escapeHtml(page.eyebrow)}</p><h1>${(() => { const w = String(page.heading).split(" "); const last = w.pop(); return `${escapeHtml(w.join(" "))} <span class="grad">${escapeHtml(last)}</span>`; })()}</h1>${configuredBody}${key === "home" ? `<div class="public-hero-actions">${loginAction}<a class="secondary-button" href="#public-features">Explore capabilities</a></div>` : key === "login" ? loginAction : ""}</section>${homeExtra}${simHtml}${formHtml}${cards || providerCards ? `<section class="public-card-grid" aria-label="${escapeHtml(page.title)}">${cards}${providerCards}</section>` : ""}${snippetsHtml}${docSections}${homeCta}${faqs ? `<section class="public-faq-list"><h2>Answers</h2>${faqs}</section>` : ""}</main><footer class="public-footer"><div class="footer-brand"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(settings.footerText || settings.platformDescription || "Free AI API keys and free models behind one endpoint.")}</p>${socials ? `<nav aria-label="Social links">${socials}</nav>` : ""}</div>${footerColumns.map(([heading, links]) => `<nav aria-label="${heading}"><h3>${heading}</h3>${links.map(([route, label]) => `<a href="${route.startsWith("http") ? route : `#public-${route}`}"${route.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(label)}</a>`).join("")}</nav>`).join("")}<span class="footer-copy">© ${new Date().getFullYear()} ${escapeHtml(title)}. Free and open source.</span></footer>`;
  if (key === "providers") { const providerGrid = root.querySelector(".public-card-grid"); if (providerGrid) { providerGrid.insertAdjacentHTML("beforebegin", '<label class="public-provider-search"><span>⌕</span><input type="search" placeholder="Search 77 AI providers and platforms…" aria-label="Search AI providers"/></label>'); const providerSearch = root.querySelector(".public-provider-search input"); providerSearch.addEventListener("input", () => { const term = providerSearch.value.trim().toLowerCase(); providerGrid.querySelectorAll(".provider-public-card").forEach((card) => { card.hidden = !card.textContent.toLowerCase().includes(term); }); }); } }
  root.querySelectorAll("[data-snippet]").forEach((tab) => tab.addEventListener("click", () => { root.querySelectorAll("[data-snippet]").forEach((t) => t.setAttribute("aria-selected", String(t === tab))); root.querySelectorAll("[data-snippet-panel]").forEach((panel) => { panel.hidden = panel.dataset.snippetPanel !== tab.dataset.snippet; }); }));
  root.querySelectorAll("[data-sim]").forEach(setupSimulation);
  const contactForm = root.querySelector("[data-contact-form]");
  if (contactForm) setupContactForm(contactForm);
  document.title = key === "home" ? title : `${page.title} — ${title}`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", page.description);
  root.querySelector(".public-menu")?.addEventListener("click", (event) => { if (event.target.closest("a")) event.currentTarget.open = false; });
}

function setupSimulation(box) {
  const steps = [...box.querySelectorAll("[data-step]")];
  const log = box.querySelector("[data-sim-log]");
  const button = box.querySelector("[data-sim-run]");
  const select = box.querySelector("[data-sim-scenario]");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const plans = {
    free: { lines: ["client  -> POST /v1/chat/completions (project key)", "gateway: key valid, project scope ok", "gateway: tier FREE requested", "gateway: rate limit ok, free model only", "gateway: routed to an eligible FREE model", "provider: streaming tokens to client", "ledger: usage recorded, cost 0"], blockAt: -1 },
    "paid-off": { lines: ["client  -> POST /v1/chat/completions (project key)", "gateway: key valid, project scope ok", "gateway: tier PAID requested", "gateway: BLOCKED. Paid models are disabled for this owner. No fallback to a free model.", "", "", ""], blockAt: 3 },
    "paid-on": { lines: ["client  -> POST /v1/chat/completions (project key)", "gateway: key valid, project scope ok", "gateway: tier PAID requested", "gateway: paid enabled, spending authorized, within the remaining monthly limit", "gateway: routed to a PAID model with known prices", "provider: streaming tokens to client", "ledger: usage and cost recorded against the monthly limit"], blockAt: -1 },
  };
  let timers = [];
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const run = () => {
    clear();
    const plan = plans[select.value] || plans.free;
    steps.forEach((li) => { li.className = ""; });
    log.textContent = "";
    let at = 0;
    steps.forEach((li, i) => {
      if (plan.blockAt >= 0 && i > plan.blockAt) return;
      timers.push(setTimeout(() => {
        const blocked = i === plan.blockAt;
        li.className = blocked ? "blocked" : "done";
        log.textContent += `[+${String((i + 1) * 120).padStart(4, " ")} ms simulated] ${plan.lines[i]}\n`;
        if (blocked) log.textContent += "\nResult: 403 request refused. Nothing was sent to any provider.\n";
        else if (i === steps.length - 1) log.textContent += "\nResult: 200 OK (simulated).\n";
        else steps[i + 1].className = "active";
      }, reduced ? 0 : at));
      at += 650;
    });
    if (!reduced) steps[0].className = "active";
  };
  button.addEventListener("click", run);
  select.addEventListener("change", run);
}


function setupContactForm(form) {
  const status = form.querySelector("[data-contact-status]");
  const submit = form.querySelector("button[type=submit]");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.className = "form-status";
    if (!form.checkValidity()) { status.textContent = "Please fill in every field. The message needs at least 10 characters."; status.classList.add("error"); return; }
    if (!SITE_API) { status.textContent = "Message delivery is not set up for this site yet."; status.classList.add("error"); return; }
    const data = Object.fromEntries(new FormData(form).entries());
    submit.disabled = true;
    status.textContent = "Sending...";
    try {
      const response = await fetch(`${SITE_API}/api/v1/public/contact`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
      if (response.status === 202) { form.reset(); status.textContent = "Thanks. Your message was sent."; status.classList.add("ok"); }
      else if (response.status === 429) { status.textContent = "Too many messages from this connection. Please try again later."; status.classList.add("error"); }
      else if (response.status === 503) { status.textContent = "Message delivery is not set up on this installation yet."; status.classList.add("error"); }
      else if (response.status === 400) { status.textContent = "Please check the fields and try again."; status.classList.add("error"); }
      else { status.textContent = "The message could not be sent. Please try again later."; status.classList.add("error"); }
    } catch { status.textContent = "The server could not be reached. Please try again later."; status.classList.add("error"); }
    finally { submit.disabled = false; }
  });
}

function safePublicUrl(value) {
  if (!value) return "";
  try { const url = new URL(value, location.origin); return ["https:", "http:"].includes(url.protocol) ? url.href : ""; }
  catch { return ""; }
}

// Theme: follow the system by default, remember an explicit choice.
let theme = (() => { try { return localStorage.getItem("freeai-site-theme"); } catch { return null; } })() || (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
function applyTheme() { document.documentElement.dataset.theme = theme; }
applyTheme();
document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-theme-toggle]")) return;
  theme = theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("freeai-site-theme", theme); } catch { /* storage may be unavailable */ }
  applyTheme();
});

function currentKey() { const key = location.hash.startsWith("#public-") ? location.hash.slice(8) : "home"; return publicPageKeys.includes(key) ? key : "home"; }
function route() { void renderPublicSite(currentKey()); window.scrollTo(0, 0); }
window.addEventListener("hashchange", route);
void renderPublicSite(currentKey());
