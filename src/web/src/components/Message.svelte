<script>
  import Markdown from "./Markdown.svelte";
  import ToolCallChip from "./ToolCallChip.svelte";
  import { RETRY_ICON } from "../lib/icons.js";
  import { handleRetry } from "../lib/chat.js";

  export let message;
  // True for the message just swapped in for its live streaming bubble:
  // suppress the entrance animations so the swap is invisible (see ChatView).
  export let settled = false;

  function parseArgs(toolCall) {
    try {
      return JSON.parse(toolCall.function.arguments);
    } catch {
      return {};
    }
  }

  $: meta = message.meta;
  $: tkps =
    meta && meta.totalTokens && meta.streamingMs
      ? (meta.totalTokens / (meta.streamingMs / 1000)).toFixed(1)
      : null;
  $: reasoningTime = meta && meta.reasoningMs != null ? (meta.reasoningMs / 1000).toFixed(1) : null;
  $: reasoningSegments = meta && meta.reasoningSegments ? meta.reasoningSegments : [];
</script>

{#if message.type === "user"}
  <div class="message user-message">
    <span class="message-label">User:</span>{message.content}
  </div>
{:else}
  <div class="message ai-message" class:no-enter-animation={settled}>
    <span class="message-label">AI:</span>

    {#each message.toolCalls || [] as toolCall, i (toolCall.id || i)}
      <ToolCallChip
        name={toolCall.function.name}
        args={parseArgs(toolCall)}
        status={toolCall.status || "success"}
        detail={toolCall.detail || ""}
      />
    {/each}

    {#if reasoningSegments.length > 0}
      <div class="reasoning-segments">
        {#each reasoningSegments as segment (segment.startIndex)}
          <details class="reasoning-block" open>
            <summary class="reasoning-summary">
              <span class="reasoning-tag">{segment.tag}</span>
              <span class="reasoning-type">{segment.type}</span>
            </summary>
            <pre class="reasoning-content">{segment.content}</pre>
          </details>
        {/each}
      </div>
    {/if}

    {#if message.content}
      <div class="response-text markdown-body">
        <Markdown source={message.content} />
      </div>

      <div class="message-footer">
        <button
          class="retry-btn"
          title="Retry this response"
          on:click={() => handleRetry(message.convId, message.index)}
        >
          {@html RETRY_ICON}
        </button>
        {#if tkps}<span class="tkps-display">{tkps} Tk/s</span>{/if}
        {#if reasoningTime}<span class="reasoning-display">Reasoning: {reasoningTime}s</span>{/if}
      </div>
    {/if}
  </div>
{/if}
