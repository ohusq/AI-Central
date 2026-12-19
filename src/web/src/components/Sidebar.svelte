<script>
  import { conversations, currentConversationId, isStreaming } from "../lib/stores.js";
  import { newChat } from "../lib/chat.js";
  import ConversationItem from "./ConversationItem.svelte";

  let expanded = false;
  let timeout = null;

  function open() {
    clearTimeout(timeout);
    expanded = true;
    document.body.classList.add("sidebar-open");
  }

  function scheduleClose() {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      expanded = false;
      document.body.classList.remove("sidebar-open");
    }, 200);
  }
</script>

<div class="sidebar-hover-trigger" role="presentation" on:mouseenter={open}></div>
<div
  class="sidebar-container"
  class:expanded
  role="presentation"
  on:mouseenter={open}
  on:mouseleave={scheduleClose}
>
  <div class="sidebar-inner">
    <div class="sidebar-header">
      <span class="sidebar-title">Conversations</span>
      <div style="display: flex; gap: 4px">
        <button
          class="new-chat-btn"
          id="new-chat-btn"
          title="New conversation"
          disabled={$isStreaming}
          on:click={newChat}
        >
          +
        </button>
      </div>
    </div>
    <div class="conversation-list" id="conversation-list">
      {#each $conversations as conv (conv.id)}
        <ConversationItem {conv} active={conv.id === $currentConversationId} />
      {/each}
    </div>
  </div>
</div>
