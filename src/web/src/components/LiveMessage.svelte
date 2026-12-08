<script>
  import Markdown from "./Markdown.svelte";
  import ToolCallChip from "./ToolCallChip.svelte";

  export let live;
</script>

<div class="message ai-message">
  <span class="message-label">AI:</span>

  {#if live.reasoningVisible}
    <span class="reasoning-text" class:fading={live.reasoningFading}>*reasoning*</span>
  {/if}

  {#if live.reasoningSegments && live.reasoningSegments.length > 0}
    <div class="reasoning-segments">
      {#each live.reasoningSegments as segment (segment.startIndex)}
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

  {#each live.toolCalls as toolCall, i (i)}
    <ToolCallChip
      name={toolCall.name}
      args={toolCall.args}
      status={toolCall.status}
      detail={toolCall.detail}
    />
  {/each}

  {#if live.content}
    <div class="response-text markdown-body">
      <Markdown source={live.content} />
    </div>
  {/if}

  {#if live.error}
    <div class="response-text">{live.error}</div>
  {/if}
</div>
