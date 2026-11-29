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
