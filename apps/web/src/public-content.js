// Public site content that is longer than a card: policies, integrations, security and the contact form.
// Wording is deliberately factual: it describes what the software does, not certifications or partnerships.

export const legalNotice = "This text describes how the software is designed to behave. The deployment owner operates each installation and is responsible for obtaining legal review for the jurisdiction and use case they operate in.";

export const extraPublicPages = {
  integrations: {
    title: "Integrations", description: "Use the platform from OpenAI- and Anthropic-compatible tools, SDKs, the CLI and the desktop app.", eyebrow: "INTEGRATIONS", heading: "Plug in the tools you already use",
    body: "The platform speaks the OpenAI and Anthropic protocols, so most SDKs and tools work by changing the base URL and the key. Nothing here implies a partnership with any tool or vendor named below.",
    cards: [
      ["OpenAI-style clients", "POST /v1/chat/completions, POST /v1/responses and GET /v1/models, with streaming. Use any SDK or tool that lets you set a base URL."],
      ["Anthropic-style clients", "POST /v1/messages with streaming. max_tokens is required, as in the original protocol."],
      ["Command line", "The free-ai CLI installs, starts, updates and backs up the platform, and manages roles, skills, plugins, agents and approvals."],
      ["Desktop app", "An Electron app with native approval dialogs for governed agent actions."],
      ["Provider presets", "42 presets with documented base URLs for free and paid providers. You bring your own key from each provider."],
      ["Webhooks and automation", "The REST API under /api/v1 covers projects, keys, providers, agents and approvals, so scripts and automation can drive the same console."],
    ],
    sections: [
      ["Authentication", ["Create a project API key in the console. Send it as Authorization: Bearer <key> or as x-api-key. Keys are scoped to a project, can expire, and can be revoked at any time."]],
      ["Choosing a tier", ["Each request names its tier. A free request is served only by a free model and never falls back to a paid one. Paid requests run only when the owner has enabled paid models, authorized spending, set a positive monthly limit and entered known prices."]],
      ["Governed actions", ["Agents act through a catalog of actions classified as read, reversible write, external, irreversible or forbidden. External and irreversible actions need a recorded, single-use approval that expires after 24 hours."]],
    ],
    snippets: [
      ["curl", "curl \"$BASE_URL/v1/chat/completions\" \\\n  -H \"Authorization: Bearer $FREE_AI_KEY\" \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\"model\":\"<a free model>\",\"messages\":[{\"role\":\"user\",\"content\":\"Hello\"}]}'"],
      ["Python", "from openai import OpenAI\n\nclient = OpenAI(base_url=f\"{BASE_URL}/v1\", api_key=FREE_AI_KEY)\nreply = client.chat.completions.create(\n    model=\"<a free model>\",\n    messages=[{\"role\": \"user\", \"content\": \"Hello\"}],\n)\nprint(reply.choices[0].message.content)"],
      ["Node", "import OpenAI from \"openai\";\n\nconst client = new OpenAI({ baseURL: `${BASE_URL}/v1`, apiKey: FREE_AI_KEY });\nconst reply = await client.chat.completions.create({\n  model: \"<a free model>\",\n  messages: [{ role: \"user\", content: \"Hello\" }],\n});\nconsole.log(reply.choices[0].message.content);"],
    ],
  },
  security: {
    title: "Security", description: "How the platform protects keys, data, agents and execution.", eyebrow: "SECURITY", heading: "Security built into the gateway",
    body: "Security controls are part of the design, not an add-on. This page lists what the software does today and states plainly what it does not claim.",
    cards: [
      ["One gateway", "Agents and tools never connect to providers directly. Every call is authorized, limited and recorded in one place."],
      ["Isolation by project", "The database uses forced row-level security and a restricted application role, so one project cannot read another project's records."],
      ["Encrypted provider keys", "Provider credentials are encrypted at rest with AES-256-GCM using a master key held in the server configuration, and are never returned by the API."],
      ["Hashed passwords and server sessions", "Passwords are stored as hashes. Browser sessions are managed by the server with HttpOnly cookies and CSRF protection."],
      ["Approvals for risky actions", "External and irreversible agent actions need a recorded, single-use approval. Forbidden actions cannot be approved."],
      ["Untrusted code stays contained", "Untrusted code is never executed with host root privileges. Runtime jobs get only the resources granted to their context."],
    ],
    sections: [
      ["What we do not claim", ["The project publishes no security certification and no third-party audit. Features are described as implemented in the code; the README lists known limits. Treat the platform as pre-release software and review it for your own risk level."]],
      ["Operating it safely", ["Keep the master key and the database URL private, run the platform behind TLS if it is reachable from the internet, restrict who can create owner accounts, and review provider data terms before sending sensitive content."]],
      ["Reporting a vulnerability", ["Use the contact form and choose the Security topic. Please describe the issue and how to reproduce it, and do not include live credentials. Do not test against installations you do not own."]],
    ],
  },
  cookies: {
    title: "Cookie Policy", description: "Which cookies and browser storage the platform uses and why.", eyebrow: "COOKIE POLICY", heading: "Only the cookies it needs",
    body: "The platform uses a small number of essential cookies and browser storage entries to keep you signed in and to remember your display choices. It sets no advertising or analytics cookies and loads no third-party trackers.",
    sections: [
      ["What we set", ["Essential cookies: freeai_session (HttpOnly) identifies your signed-in session, and freeai_csrf protects write requests against cross-site forgery. Both are set only after you sign in, use SameSite=Strict, and expire with the session.", "Browser storage: freeai-theme remembers dark or light mode, and freeai-api-url can store the API address for a custom setup. These stay in your browser and are not sent to any server."]],
      ["What we do not set", ["No advertising cookies, no analytics cookies, no cross-site tracking and no social-media pixels. Visiting the public pages without signing in sets no cookies."]],
      ["Managing them", ["You can delete cookies and site data in your browser settings at any time. Deleting the session cookies signs you out. Blocking essential cookies prevents sign-in from working."]],
      ["Third parties", ["The deployment owner chooses the providers you can use. When you send a request to a provider, that provider's own cookie and data terms apply to its services, not this policy."]],
      ["Changes", ["If a later version adds any non-essential cookie, this page will describe it before it is used."]],
    ],
  },
  "acceptable-use": {
    title: "Acceptable Use", description: "Rules for using a Free Online AI Platform installation.", eyebrow: "ACCEPTABLE USE", heading: "Use it responsibly",
    body: "These rules apply to everyone who uses an installation, and to the content they send through it. The deployment owner enforces them and may suspend access that breaks them.",
    sections: [
      ["Allowed", ["Building and testing applications, running agents on projects you are authorized to work on, and integrating models into your own tools."]],
      ["Not allowed", ["Using the platform to break the law, to harm or harass others, to create malware or run attacks against systems you do not own, to send content you have no right to process, or to generate material that sexually exploits minors.", "Attempting to bypass permissions, approval gates, rate limits or the free and paid separation. Sharing, selling or leaking project API keys."]],
      ["Provider rules", ["Each provider has its own usage policy and limits. You must follow them. Free tiers are meant for normal use, and abusing them can get your provider account restricted."]],
      ["Security testing", ["Security and penetration testing is allowed only against systems you own or have written authorization to test."]],
      ["Enforcement", ["The owner may revoke keys, disable users or remove access without notice when these rules are broken, and may report unlawful activity to the relevant authorities."]],
    ],
  },
  demo: {
    title: "Live Demo", description: "A simulated walkthrough of a request through the gateway.", eyebrow: "LIVE SIMULATION", heading: "Watch a request move through the platform",
    body: "This is a simulation that runs in your browser. It sends no request and uses no model. It shows the order of checks the gateway applies to every call.",
    sim: true,
  },
  contact: {
    title: "Contact", description: "Send a message to the platform owner through the contact form.", eyebrow: "CONTACT", heading: "Send us a message",
    body: "Use the form for support, integration questions, security reports or legal requests. We read every message. For privacy, no email address is published on this site, and your message goes to the owner's mailbox through the server.",
    form: true,
  },
};

export const legalSections = {
  terms: [
    ["1. Acceptance", ["By using an installation of Free Online AI Platform you agree to these terms. If you do not agree, do not use it."]],
    ["2. The software", ["Free Online AI Platform is free, self-hosted software operated by the deployment owner. This site and these terms do not create a hosted service run by the project authors, and they do not replace the software's source license."]],
    ["3. Accounts and keys", ["Accounts are provisioned by the owner. Keep your credentials and project API keys secret and tell the owner promptly if you think they were exposed. You are responsible for activity under your account and keys."]],
    ["4. Free and paid models", ["Free access is the default and is subject to each provider's own limits. A paid section may exist, but it is off unless the owner enables it, authorizes spending, sets a monthly limit and enters known prices. Charges from providers are between you or the owner and that provider."]],
    ["5. Your content", ["You keep your rights to what you send. You confirm that you are authorized to process it and that you have reviewed the selected provider's data terms, because content may be sent to that provider."]],
    ["6. Acceptable use", ["You must follow the Acceptable Use page. The owner may suspend access that breaks it."]],
    ["7. Availability", ["Installations are operated by their owners with no service-level commitment. Models, providers and free tiers can change or disappear at any time."]],
    ["8. No warranty", ["The software is provided as is, without warranties of any kind, including fitness for a particular purpose. AI output can be wrong; verify it before you rely on it."]],
    ["9. Limitation of liability", ["To the extent the law allows, the authors and the deployment owner are not liable for indirect or consequential loss, or for loss caused by providers or by content you send."]],
    ["10. Changes", ["The owner may update these terms. Continued use after an update means you accept it."]],
    ["11. Contact", ["Questions about these terms can be sent through the contact form."]],
  ],
  privacy: [
    ["1. Who controls the data", ["The deployment owner controls the database, backups, logs, retention and access. Free Online AI Platform sends nothing to its authors."]],
    ["2. What is stored", ["Account details such as a name, a sign-in identifier and a password hash. Projects, tasks, agents, approvals, usage and cost records. Provider credentials, encrypted at rest. Server-managed session records."]],
    ["3. Prompts and responses", ["When you send a request, its content goes to the provider you select and the answer comes back. That provider's retention and processing rules apply. The platform records usage and cost metadata for limits and metering."]],
    ["4. Contact form", ["A message sent through the contact form is delivered by email to the owner's mailbox and is not shown publicly. The form is rate-limited. The platform does not publish the owner's email address."]],
    ["5. Cookies", ["Only essential cookies and browser storage are used. See the Cookie Policy."]],
    ["6. Sharing", ["Data is shared only with providers you choose to call and with runtime devices the owner has authorized. It is not sold and is not used for advertising."]],
    ["7. Retention and deletion", ["The owner decides how long data is kept. Ask the owner to access, correct or delete your data through the contact form."]],
    ["8. Security", ["See the Security page for the controls in place and the limits of what is claimed."]],
    ["9. Children", ["The platform is not intended for children under 13."]],
    ["10. Changes", ["The owner may update this policy and should publish the change date here."]],
  ],
};

export const contactTopics = [["general", "General question"], ["support", "Support"], ["integrations", "Integrations"], ["security", "Security report"], ["legal", "Legal or privacy"], ["other", "Other"]];

// Browser-side simulation of the gateway pipeline. It never makes a network request.
export const simSteps = [
  ["Client request", "POST /v1/chat/completions with a project key"],
  ["Key check", "Project key is valid, not expired, not revoked"],
  ["Tier check", "Request names its tier: FREE or PAID"],
  ["Policy and limits", "Rate limit, project scope and monthly limit are checked"],
  ["Route to provider", "An eligible model of the same tier is selected"],
  ["Stream the answer", "Tokens are streamed back to the client"],
  ["Record usage", "Usage and cost are written to the quota ledger"],
];
