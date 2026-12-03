import { derived, writable } from "svelte/store";

export const CONVERSATIONS_KEY = "ai-central-conversations";

export const conversations = writable([]);
export const currentConversationId = writable(null);
export const isStreaming = writable(false);
export const modelAvailable = writable(true);
export const modelName = writable("");
export const envInfo = writable(null);
export const greeting = writable("\u200B");
export const focusRequest = writable(0);

// The assistant message currently being built from tool calls + SSE chunks.
// null once the response has been committed to the conversation.
export const liveMessage = writable(null);

// Messages from index onwards belong to the in-flight response and are shown
// by liveMessage instead of the history list until streaming finishes.
export const streamStartIndex = writable(null);

export const modals = writable({
  settings: false,
  unlock: false,
  connect: false,
  providerUnlock: false,
});

export function openModal(name) {
  modals.update((m) => ({ ...m, [name]: true }));
}

export function closeModal(name) {
  modals.update((m) => ({ ...m, [name]: false }));
}

export const currentConversation = derived(
  [conversations, currentConversationId],
  ([$conversations, $id]) => $conversations.find((c) => c.id === $id) || null,
);

export const currentMessages = derived(
  currentConversation,
  ($conversation) => ($conversation ? $conversation.messages : []),
);

// Everything the model produces for one user message belongs in one bubble:
// tool chips, intermediate "let me retry" text, and the final answer. The
// conversation stores these as several assistant messages internally, so
// merge them here the way the original renderer did.
function buildDisplayMessages(messages, convId) {
  const out = [];
  let pending = null;

  messages.forEach((msg, index) => {
    if (msg.role === "user") {
      pending = null;
      out.push({ key: `u-${index}`, type: "user", content: msg.content, index, convId });
      return;
    }

    // Tool results are inputs to the next model call, not chat bubbles.
    if (msg.role !== "assistant") return;

    if (!pending) {
      pending = {
        key: `a-${index}`,
        type: "ai",
        toolCalls: [],
        content: "",
        meta: null,
        index,
        convId,
      };
      out.push(pending);
    }

    if (msg.tool_calls) {
      pending.toolCalls.push(...msg.tool_calls);
    }

    if (msg.content) {
      pending.content += (pending.content ? "\n\n" : "") + msg.content;
    }

    if (msg.meta) pending.meta = msg.meta;
    // Point retry at the last message of this answer.
    pending.index = index;
  });

  return out;
}

export const displayMessages = derived(
  [currentMessages, currentConversationId],
  ([$messages, $id]) => buildDisplayMessages($messages, $id),
);

export const hasMessages = derived(
  currentConversation,
  ($conversation) => !!($conversation && $conversation.messages.length > 0),
);
