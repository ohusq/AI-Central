<script>
  import { afterUpdate, tick } from "svelte";
  import {
    currentConversation,
    displayMessages,
    focusRequest,
    isStreaming,
    liveMessage,
    modelAvailable,
    streamStartIndex,
  } from "../lib/stores.js";
  import { sendMessage } from "../lib/chat.js";
  import Greeting from "./Greeting.svelte";
  import LiveMessage from "./LiveMessage.svelte";
  import Message from "./Message.svelte";

  let value = "";
  let inputEl;
  let container;
  let lastScrollKey = "";

  // Tool calls and tool results are written to the conversation while the
  // answer streams. Show them only through the live bubble until it finishes.
  $: visibleMessages =
    $isStreaming && $streamStartIndex !== null
      ? $displayMessages.filter((message) => message.index < $streamStartIndex)
      : $displayMessages;

  function submit() {
    const text = value.trim();
    if (!text || !$modelAvailable || $isStreaming) return;
    value = "";
    sendMessage(text);
    inputEl?.focus();
  }

  $: if ($focusRequest > 0) tick().then(() => inputEl?.focus());

  afterUpdate(() => {
    const live = $liveMessage;
    const key = `${$currentConversation?.id}|${$currentConversation?.messages.length}|${live?.content.length || 0}|${live?.toolCalls.length || 0}`;
    if (key !== lastScrollKey) {
      lastScrollKey = key;
      if (container) container.scrollTop = container.scrollHeight;
    }
  });
</script>

<div class="chat-container">
  <div class="result-container" bind:this={container}>
    <div id="chat-result">
      {#if $currentConversation && $currentConversation.messages.length === 0}
        <Greeting />
      {:else}
        {#each visibleMessages as message (message.key)}
          <Message {message} />
        {/each}
      {/if}

      {#if $liveMessage}
        <LiveMessage live={$liveMessage} />
      {/if}
    </div>
  </div>

  <div class="chat-input">
    <input
      id="message-input"
      bind:this={inputEl}
      bind:value
      type="text"
      placeholder="Type your message..."
      on:keydown={(e) => e.key === "Enter" && submit()}
    />
    <button
      id="send-btn"
      aria-label="Send"
      title="Send"
      disabled={!value.trim() || !$modelAvailable || $isStreaming}
      on:click={submit}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m5 12 7-7 7 7" />
        <path d="M12 19V5" />
      </svg>
    </button>
  </div>
</div>
