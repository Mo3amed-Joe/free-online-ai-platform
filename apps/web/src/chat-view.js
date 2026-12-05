// Pure rendering helpers for the Chat page. Everything that comes from the server or the model is escaped here,
// so main.js can assign the result to innerHTML. Only fenced code and inline code are formatted; nothing else
// from a model is ever interpreted as HTML or markup.
import { escapeHtml, formatTime } from "./ecosystem-view.js";

export function renderMessageText(text) {
  const parts = String(text ?? "").split(/```/);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      const newline = part.indexOf("\n");
      const body = newline >= 0 && /^[\w+#.-]{0,20}$/.test(part.slice(0, newline).trim()) ? part.slice(newline + 1) : part;
      return `<pre class="chat-code"><code>${escapeHtml(body.replace(/\n$/, ""))}</code></pre>`;
    }
    return escapeHtml(part).replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\n/g, "<br>");
  }).join("");
}

export function renderMessage(message) {
  const usage = message.usage && (message.usage.inputTokens != null || message.usage.outputTokens != null)
    ? ` · tokens in ${Number(message.usage.inputTokens ?? 0)} / out ${Number(message.usage.outputTokens ?? 0)}` : "";
  const meta = message.role === "assistant"
    ? `<small class="chat-meta">${message.providerKey ? `${escapeHtml(message.providerKey)}/${escapeHtml(message.modelKey ?? "")}` : "model"}${usage} · ${escapeHtml(formatTime(message.createdAt))}</small>`
    : `<small class="chat-meta">You · ${escapeHtml(formatTime(message.createdAt))}</small>`;
  return `<article class="chat-message chat-${message.role === "assistant" ? "assistant" : "user"}">${meta}<div class="chat-text">${renderMessageText(message.content)}</div></article>`;
}

export function renderThread(messages) {
  return messages.length ? messages.map(renderMessage).join("") : `<p class="chat-empty">No messages yet. Ask something below; the platform picks a free-eligible model unless you name one.</p>`;
}

export function renderConversationList(items, activeId) {
  if (!items.length) return `<p class="chat-empty">No conversations in this project yet.</p>`;
  return items.map((c) => `<div class="chat-item${c.id === activeId ? " selected" : ""}"><button class="chat-open" data-id="${escapeHtml(c.id)}" ${c.id === activeId ? 'aria-current="true"' : ""}>${escapeHtml(c.title)}<small>${escapeHtml(formatTime(c.updatedAt))}</small></button><button class="text-button chat-delete" data-id="${escapeHtml(c.id)}" aria-label="Delete conversation ${escapeHtml(c.title)}">Delete</button></div>`).join("");
}

export function renderProjectOptions(projects, selectedId) {
  return projects.map((p) => `<option value="${escapeHtml(p.id)}"${p.id === selectedId ? " selected" : ""}>${escapeHtml(p.name)}</option>`).join("");
}

/** "auto" or "<providerKey>/<modelId>"; anything else is refused before a request is made. */
export function parseChatModel(value) {
  const v = String(value ?? "").trim() || "auto";
  if (v === "auto") return v;
  if (!/^[a-z0-9._-]{2,100}\/\S{1,100}$/.test(v)) throw new Error('Model must be "auto" or "<provider>/<model>".');
  return v;
}

export function renderChatShell() {
  return `<section class="chat-layout"><aside class="panel chat-side" aria-label="Conversations"><label>Project<select id="chat-project"></select></label><button class="primary-button" id="chat-new" type="button">＋ New conversation</button><div id="chat-list" class="chat-list"></div></aside>
  <section class="panel chat-main" aria-label="Conversation"><div id="chat-thread" class="chat-thread" role="log" aria-live="polite"></div>
  <form id="chat-form" class="chat-form"><label class="chat-model">Model<input name="model" value="auto" maxlength="200" autocomplete="off" spellcheck="false"/></label><label class="chat-input">Message<textarea name="content" rows="3" maxlength="100000" required placeholder="Ask something…"></textarea></label><div class="chat-actions"><button class="primary-button" id="chat-send" type="submit">Send</button><button class="text-button" id="chat-stop" type="button" hidden>Stop</button></div><p id="chat-error" class="chat-error" role="alert"></p></form></section></section>`;
}
