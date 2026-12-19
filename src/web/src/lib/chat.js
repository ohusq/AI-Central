import { get } from "svelte/store";

import {
  CONVERSATIONS_KEY,
  conversations,
  currentConversation,
  currentConversationId,
  envInfo,
  focusRequest,
  greeting,
  isStreaming,
  liveMessage,
  modelAvailable,
  modelName,
  openModal,
  streamStartIndex,
} from "./stores.js";
import { executeTool, getSchemas, loadPermissions } from "./tools.js";
import { loadIoSettings } from "./ioSettings.js";
import {
  buildApiMessages,
  callLlm,
  getSystemPrompt,
  parseGemmaToolCalls,
} from "./llm.js";
import {
  loadAvailableModels,
  providerStatus,
  refreshProviderStatus,
  saveSelectedModel,
  selectedModel,
} from "./provider.js";
import { refreshVaultStatus, vaultStatus } from "./vault.js";
import { filterReasoning, hasReasoningTags } from "./reasoning.js";

const TOOL_TAG_RE = /<\|?tool_call\|?>[\s\S]*?<\|?tool_call\|?>/g;

// How many times to push the model back into the tool loop after a failed
// call, before letting it answer without having succeeded.
const MAX_NUDGES = 3;

const retryNudge = (failures) =>
  `The previous tool call failed (${failures.join("; ")}). ` +
  "Do not give up and do not ask me for details. " +
  "Call the tool again now, corrected, and include every required argument " +
  "(for a write, put the complete text in the content argument).";

export function loadConversations() {
  try {
    const data = localStorage.getItem(CONVERSATIONS_KEY);
    conversations.set(data ? JSON.parse(data) : []);
  } catch {
    conversations.set([]);
  }
}

export function saveConversations() {
  // The conversation objects are edited in place while a response streams,
  // so publish a fresh array to wake up the derived stores as well.
  const all = [...get(conversations)];
  conversations.set(all);
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(all));
  } catch {
    // Storage can be disabled; the chat still works for this page load.
  }
}

function generateTitle(text) {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || words[0] === "") return "New conversation";
  const title = words.slice(0, 4).join(" ");
  return words.length > 4 ? title + "\u2026" : title;
}

export function createConversation() {
  const conv = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: "New conversation",
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  conversations.update((all) => [conv, ...all]);
  saveConversations();
  return conv;
}

export function switchConversation(id) {
  if (get(isStreaming)) return;
  currentConversationId.set(id);
  liveMessage.set(null);
  focusRequest.update((n) => n + 1);
}

export function deleteConversation(id) {
  const all = get(conversations);
  const index = all.findIndex((c) => c.id === id);
  if (index === -1) return;

  conversations.set(all.filter((c) => c.id !== id));
  saveConversations();

  if (get(currentConversationId) === id) {
    const remaining = get(conversations);
    if (remaining.length > 0) {
      currentConversationId.set(remaining[0].id);
    } else {
      currentConversationId.set(createConversation().id);
    }
  }
}

export function newChat() {
  if (get(isStreaming)) return;
  const current = get(currentConversation);
  if (current && current.messages.length === 0) return;
  switchConversation(createConversation().id);
}

function toolDetailFromArgs(toolName, args) {
  if (toolName === "gmail" && args.action) {
    const labels = {
      search_emails: `\u201C${args.query || ""}\u201D`,
      read_email: "read email",
      list_unread: "unread",
    };
    return labels[args.action] || args.action;
  }
  let preview = (args && args.query) || "";
  if (preview.length > 60) preview = preview.slice(0, 60) + "...";
  return preview;
}

// Models are discovered through Flask, so neither provider needs CORS and the
// OpenRouter key never reaches the browser. Called again after a provider or
// model change in Settings.
export async function refreshModel() {
  const status = get(providerStatus);
  const isOpenRouter = status.provider === "openrouter";
  const isCustomLocal = !isOpenRouter && status.customLocal;
  const label = isOpenRouter
    ? "OpenRouter"
    : isCustomLocal
      ? "OpenAI-compatible server"
      : "LM Studio";

  const vault = get(vaultStatus);
  if (
    status.provider === "openrouter" &&
    vault.services.openrouter.configured &&
    !vault.unlocked
  ) {
    modelAvailable.set(false);
    openModal("vaultUnlock");
    return;
  }

  try {
    const models = await loadAvailableModels();
    if (!models.length) {
      modelAvailable.set(false);
      alert(`No model available from ${label}.`);
      return;
    }

    if (isOpenRouter || isCustomLocal) {
      // Let the user choose a model ID from the server's /v1/models list.
      const saved = get(selectedModel);
      const id = models.includes(saved)
        ? saved
        : models.includes("openai/gpt-4o-mini")
          ? "openai/gpt-4o-mini"
          : models[0];
      saveSelectedModel(id);
    } else {
      // Use the single loaded model, but keep any earlier choice saved.
      modelName.set(models[0]);
      if (models.length > 1) {
        alert(
          "Please disable 'Just-in-Time Model Loading' in your LM Studio API, otherwise we can't check if a model is loaded in or auto-select the wrong one.",
        );
      }
    }

    modelAvailable.set(true);
  } catch (err) {
    modelAvailable.set(false);
    if (err instanceof TypeError) {
      const hint = isCustomLocal
        ? `Make sure the AI Central server is running and the OpenAI-compatible server at ${status.localUrl} is reachable.`
        : "Make sure the AI Central server is running (and LM Studio's local server, if you use it).";
      alert(
        `Cannot connect to ${label}. ${hint} Check the console (F12) for details.`,
      );
    } else {
      console.error("Model discovery failed:", err);
      alert(err.message || "Unexpected error, check the console (F12) for details.");
    }
  }
}

export async function initChat() {
  loadPermissions();
  loadIoSettings();
  loadConversations();

  const all = get(conversations);
  currentConversationId.set(all.length > 0 ? all[0].id : createConversation().id);

  await refreshProviderStatus();
  await refreshVaultStatus();
  if (get(vaultStatus).configured) {
    await refreshModel();
  } else {
    modelAvailable.set(false);
  }

  try {
    const envRes = await fetch("/environment");
    envInfo.set(await envRes.json());
  } catch {
    // The fallback system prompt is used when this fails.
  }

  const vault = get(vaultStatus);
  if (vault.configured && !vault.unlocked) {
    openModal("vaultUnlock");
  }
}

export async function sendMessage(text) {
  const message = text.trim();
  if (!message || !get(modelAvailable) || get(isStreaming)) return;

  let conv = get(currentConversation);
  if (!conv) {
    conv = createConversation();
    currentConversationId.set(conv.id);
  }

  const isFirstMessage = conv.messages.length === 0;
  conv.messages.push({ role: "user", content: message });
  if (isFirstMessage) conv.title = generateTitle(message);
  conv.updatedAt = Date.now();
  saveConversations();
  streamStartIndex.set(conv.messages.length);

  const live = {
    content: "",
    error: null,
    reasoningVisible: true,
    reasoningFading: false,
    toolCalls: [],
    reasoningSegments: [],
  };
  let finished = false;
  const sync = () => {
    if (!finished) liveMessage.set({ ...live });
  };
  sync();
  isStreaming.set(true);
  greeting.set("\u200B");

  let hasStarted = false;
  let rawMarkdown = "";
  let streamStartTime = performance.now();
  let firstTokenTime = null;
  let totalTokens = 0;
  let tokenUsageSource = "estimated";
  let precallContent = null;

  function fadeReasoning() {
    live.reasoningFading = true;
    sync();
    setTimeout(() => {
      live.reasoningVisible = false;
      sync();
    }, 400);
  }

  function addToolCall(name, args) {
    live.toolCalls.push({ name, args, status: "busy", detail: "" });
    sync();
    return live.toolCalls.length - 1;
  }

  function setToolStatus(index, status) {
    live.toolCalls[index].status = status;
    sync();
  }

  function setToolDetail(index, detail) {
    live.toolCalls[index].detail = detail;
    sync();
  }

  // Executes one tool round and records both the assistant's call and the
  // tool's result. Used by the pre-stream check and by tool calls discovered
  // while streaming the answer.
  async function runToolRound(toolCalls, talkContent) {
    const failures = [];
    const storedCalls = toolCalls.map((tc) => ({
      id: tc.id,
      type: tc.type || "function",
      function: tc.function,
      status: "busy",
    }));
    conv.messages.push({
      role: "assistant",
      content: talkContent || null,
      tool_calls: storedCalls,
    });

    for (let i = 0; i < toolCalls.length; i++) {
      const tc = toolCalls[i];
      const fn = tc.function;
      let args = {};
      let validationError = null;
      try {
        args = JSON.parse(fn.arguments);
      } catch {
        validationError = "Malformed tool arguments";
      }

      // Never write an empty file: a failed parse or a truncated response
      // would otherwise create an empty file while the text stayed in the
      // assistant's message. Fail here so the model retries with full content.
      if (
        !validationError &&
        fn.name === "io_operations" &&
        String(args.action).toLowerCase() === "write" &&
        (typeof args.content !== "string" || args.content.length === 0)
      ) {
        validationError =
          "Refusing to write an empty file. Put the complete text in the content argument.";
      }

      const index = addToolCall(fn.name, args);
      if (validationError) {
        failures.push(validationError);
        setToolStatus(index, "error");
        setToolDetail(index, `Error: ${validationError}`);
        storedCalls[i].status = "error";
        storedCalls[i].detail = `Error: ${validationError}`;
        conv.messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: `Error: ${validationError}`,
          name: fn.name,
        });
        continue;
      }

      try {
        const toolResult = await executeTool(fn.name, args);
        setToolStatus(index, "success");
        setToolDetail(index, toolDetailFromArgs(fn.name, args));
        storedCalls[i].status = "success";
        storedCalls[i].detail = toolDetailFromArgs(fn.name, args);
        conv.messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: toolResult,
          name: fn.name,
        });
      } catch (err) {
        failures.push(err.message);
        setToolStatus(index, "error");
        setToolDetail(index, `Error: ${err.message}`);
        storedCalls[i].status = "error";
        storedCalls[i].detail = `Error: ${err.message}`;
        conv.messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: `Error: ${err.message}`,
          name: fn.name,
        });
      }
    }

    saveConversations();
    return failures;
  }

  function signatureOf(toolCalls) {
    return JSON.stringify(
      toolCalls.map((tc) => `${tc.function.name}|${tc.function.arguments}`),
    );
  }

  function checkForToolCalls(result) {
    if (result && !result.tool_calls) {
      const parsed = parseGemmaToolCalls(result.content);
      if (parsed) return parsed;
    }
    return result;
  }

  // Non-streaming pre-check: resolve all tool calls before the answer is
  // streamed. Repeated identical calls are allowed a few times, and when a
  // tool fails the model is pushed to try again instead of giving up.
  async function resolveToolCalls(toolSchemas) {
    const MAX_TOOL_ROUNDS = 12;
    const MAX_IDENTICAL_RETRIES = 3;
    const callCounts = new Map();
    let rounds = 0;
    let nudges = 0;
    let lastFailures = [];
    let msgs = buildApiMessages(conv);
    let result = checkForToolCalls(
      await callLlm(msgs, toolSchemas, get(modelName)),
    );

    while (true) {
      if (result?.tool_calls?.length > 0) {
        if (rounds++ >= MAX_TOOL_ROUNDS) {
          return { content: result.content || null };
        }

        const signature = signatureOf(result.tool_calls);
        const attempts = callCounts.get(signature) || 0;
        if (attempts >= MAX_IDENTICAL_RETRIES) {
          // Keep the explanation, but drop the unexecuted call. Leaving it in
          // `result` would send an assistant message with no matching reply.
          return { content: result.content || null };
        }
        callCounts.set(signature, attempts + 1);

        lastFailures = await runToolRound(result.tool_calls, result.content || null);
        msgs = buildApiMessages(conv);
      } else if (lastFailures.length > 0 && nudges < MAX_NUDGES && rounds < MAX_TOOL_ROUNDS) {
        // The model apologised instead of retrying. Nudge it back into the
        // tool loop. The nudge is API-only so it never appears as a user bubble.
        nudges++;
        rounds++;
        const failures = lastFailures;
        lastFailures = [];
        msgs = buildApiMessages(conv);
        msgs.push({ role: "user", content: retryNudge(failures) });
      } else {
        // Filter reasoning from final non-streaming response
        if (result && result.content) {
          const model = get(modelName);
          const { filteredText } = filterReasoning(result.content, model);
          result.content = filteredText;
        }
        return result || { content: null };
      }

      result = checkForToolCalls(
        await callLlm(msgs, toolSchemas, get(modelName)),
      );
    }
  }

  try {
    const toolSchemas = getSchemas();
    const result =
      toolSchemas.length > 0 ? await resolveToolCalls(toolSchemas) : null;

    // Saved as a fallback if streaming produces nothing.
    precallContent =
      toolSchemas.length > 0 && result && !result.tool_calls && result.content
        ? result.content
        : null;

    // Filter reasoning from pre-stream content if present
    if (precallContent) {
      const model = get(modelName);
      const { filteredText } = filterReasoning(precallContent, model);
      precallContent = filteredText;
    }

    const MAX_STREAM_ROUNDS = 8;
    let streamNudges = 0;
    let lastStreamFailures = [];
    let nudgeForNextStream = null;

    for (let streamRound = 0; ; streamRound++) {
      hasStarted = false;
      rawMarkdown = "";
      streamStartTime = performance.now();
      firstTokenTime = null;
      totalTokens = 0;
      tokenUsageSource = "estimated";

      const streamMessages =
        toolSchemas.length > 0
          ? buildApiMessages(conv)
          : [
              { role: "system", content: getSystemPrompt() },
              { role: "user", content: message },
            ];

      if (nudgeForNextStream) {
        streamMessages.push({ role: "user", content: nudgeForNextStream });
        nudgeForNextStream = null;
      }

      const response = await fetch("/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: get(modelName),
          messages: streamMessages,
          // Keep tools available in the streaming phase. Otherwise a model
          // that decides to call another tool here gets silently ignored.
          ...(toolSchemas.length > 0 ? { tools: toolSchemas } : {}),
          stream: true,
        }),
      });

      if (!response.ok) {
        let detail = "";
        try {
          const body = await response.json();
          detail =
            typeof body.error === "string"
              ? body.error
              : body.error?.message || "";
        } catch {
          // Keep the status-only message if the body is not JSON.
        }
        fadeReasoning();
        setTimeout(() => {
          live.reasoningVisible = false;
          live.error = `Error: ${detail || `${response.status} ${response.statusText}`}`;
          sync();
        }, 400);
        streamStartIndex.set(null);
        isStreaming.set(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const nativeCalls = [];
      let buffer = "";
      let streamError = null;

      while (true) {
        const readResult = await reader.read();
        if (readResult.done) break;

        buffer += decoder.decode(readResult.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const line of lines) {
          if (streamError || !line.startsWith("data: ")) continue;
          const data = line.slice(6);
          if (data === "[DONE]") break;

          try {
            const json = JSON.parse(data);

            // The Flask proxy sends provider errors as SSE frames.
            if (json.error) {
              streamError =
                typeof json.error === "string"
                  ? json.error
                  : json.error.message || "Unknown provider error";
              break;
            }

            // Some models emit real tool-call deltas instead of Gemma markup.
            const deltaCalls = json.choices?.[0]?.delta?.tool_calls;
            if (Array.isArray(deltaCalls)) {
              for (const delta of deltaCalls) {
                const i = delta.index ?? nativeCalls.length;
                const slot =
                  nativeCalls[i] ||
                  (nativeCalls[i] = {
                    id: "",
                    type: "function",
                    function: { name: "", arguments: "" },
                  });
                if (delta.id) slot.id = delta.id;
                if (delta.type) slot.type = delta.type;
                if (delta.function?.name) slot.function.name += delta.function.name;
                if (delta.function?.arguments) {
                  slot.function.arguments += delta.function.arguments;
                }
              }
            }

            const content = json.choices?.[0]?.delta?.content || "";

            if (json.usage && json.usage.completion_tokens) {
              totalTokens = json.usage.completion_tokens;
              tokenUsageSource = "actual";
            }

            if (!hasStarted && (content || nativeCalls.length)) {
              hasStarted = true;
              firstTokenTime = performance.now();
              fadeReasoning();
            }

            if (hasStarted && content) {
              rawMarkdown += content;
              // Filter reasoning tags for display during streaming
              const model = get(modelName);
              const { filteredText, reasoningSegments } = filterReasoning(rawMarkdown, model);
              live.content = filteredText.replace(TOOL_TAG_RE, "");
              live.reasoningSegments = reasoningSegments;
              sync();
            }
          } catch {
            // Ignore malformed SSE frames.
          }
        }
        if (streamError) break;
      }

      if (streamError) throw new Error(streamError);

      if (tokenUsageSource === "estimated" && hasStarted && rawMarkdown) {
        totalTokens = Math.round(rawMarkdown.length / 4);
      }
      if (!hasStarted) fadeReasoning();

      // The model may talk first and then decide to call a tool. Execute that
      // call and keep streaming instead of presenting the talk as an answer.
      const parsedMarkup = parseGemmaToolCalls(rawMarkdown);
      const streamToolCalls = nativeCalls.filter((tc) => tc.function?.name)
        .length
        ? nativeCalls.filter((tc) => tc.function?.name)
        : parsedMarkup?.tool_calls || [];
      const talkContent = parsedMarkup?.tool_calls?.length
        ? parsedMarkup.content || ""
        : rawMarkdown.replace(TOOL_TAG_RE, "").trim();

      if (streamToolCalls.length > 0 && streamRound < MAX_STREAM_ROUNDS) {
        lastStreamFailures = await runToolRound(
          streamToolCalls,
          talkContent || null,
        );
        precallContent = null;
        live.content = "";
        sync();
        continue;
      }

      if (
        lastStreamFailures.length > 0 &&
        streamNudges < MAX_NUDGES &&
        streamRound < MAX_STREAM_ROUNDS
      ) {
        streamNudges++;
        const failures = lastStreamFailures;
        lastStreamFailures = [];
        nudgeForNextStream = retryNudge(failures);
        precallContent = null;
        live.content = "";
        sync();
        continue;
      }

      if (streamToolCalls.length > 0) precallContent = talkContent;
      break;
    }
  } catch (err) {
    live.error = `Error: ${err.message}`;
    live.reasoningVisible = false;
    sync();
  }

  let committed = false;
  if (hasStarted && rawMarkdown) {
    const model = get(modelName);
    const { filteredText: cleanContent } = filterReasoning(
      rawMarkdown.replace(TOOL_TAG_RE, ""),
      model
    );
    if (cleanContent.trim()) {
      const { reasoningSegments } = filterReasoning(rawMarkdown, model);
      conv.messages.push({
        role: "assistant",
        content: cleanContent.trim(),
        meta: {
          totalTokens,
          tokenUsageSource,
          reasoningMs: firstTokenTime
            ? Math.round(firstTokenTime - streamStartTime)
            : 0,
          streamingMs: firstTokenTime
            ? Math.round(performance.now() - firstTokenTime)
            : 0,
          reasoningSegments,
        },
      });
      committed = true;
    }
  }

  if (!committed && precallContent) {
    const model = get(modelName);
    const { filteredText: clean, reasoningSegments } = filterReasoning(
      precallContent.replace(TOOL_TAG_RE, ""),
      model
    );
    if (clean.trim()) {
      conv.messages.push({ 
        role: "assistant", 
        content: clean.trim(),
        meta: { reasoningSegments }
      });
      committed = true;
    }
  }

  if (committed) {
    conv.updatedAt = Date.now();
    saveConversations();
    finished = true;
    liveMessage.set(null);
  } else if (!live.error) {
    setTimeout(() => {
      if (!get(isStreaming)) {
        finished = true;
        liveMessage.set(null);
      }
    }, 500);
  }

  streamStartIndex.set(null);
  isStreaming.set(false);
}

export function handleRetry(convId, msgIndex) {
  if (get(isStreaming)) return;

  const conv = get(conversations).find((c) => c.id === convId);
  if (!conv) return;

  let userMsgIndex = -1;
  for (let i = msgIndex; i >= 0; i--) {
    if (conv.messages[i].role === "user") {
      userMsgIndex = i;
      break;
    }
  }
  if (userMsgIndex === -1) return;

  const userContent = conv.messages[userMsgIndex].content;
  conv.messages.splice(userMsgIndex);
  conv.updatedAt = Date.now();
  saveConversations();

  currentConversationId.set(convId);
  liveMessage.set(null);
  sendMessage(userContent);
}
