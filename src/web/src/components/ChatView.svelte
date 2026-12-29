<script>
  import { afterUpdate, onMount, tick } from "svelte";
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
  let caretLeft = null;
  let inputFocused = false;
  let measureCtx = null;

  // Position the fake caret bar at the real text caret: left padding plus
  // the measured width of the text before the caret, minus scroll offset.
  function updateCaret() {
    if (!inputEl) return;
    const start = inputEl.selectionStart;
    if (start === null || start !== inputEl.selectionEnd) {
      caretLeft = null;
      return;
    }
    if (!measureCtx) {
      measureCtx = document.createElement("canvas").getContext("2d");
    }
    const style = getComputedStyle(inputEl);
    measureCtx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const beforeWidth = measureCtx.measureText(
      inputEl.value.slice(0, start),
    ).width;
    caretLeft =
      parseFloat(style.paddingLeft) - inputEl.scrollLeft + beforeWidth;
  }

  function handleFocus() {
    inputFocused = true;
    tick().then(updateCaret);
  }

  function handleBlur() {
    inputFocused = false;
    caretLeft = null;
  }

  function handleSelectionChange() {
    if (inputFocused && document.activeElement === inputEl) updateCaret();
  }

  onMount(() => {
    document.addEventListener("selectionchange", handleSelectionChange);
    return () =>
      document.removeEventListener("selectionchange", handleSelectionChange);
  });

  // Tool calls and tool results are written to the conversation while the
  // answer streams. Show them only through the live bubble until it finishes.
  $: visibleMessages =
    $isStreaming && $streamStartIndex !== null
      ? $displayMessages.filter((message) => message.index < $streamStartIndex)
      : $displayMessages;

  // When streaming finishes, the live bubble is swapped for the committed
  // message. Remember those messages' keys so they can skip their entrance
  // animations — their content was already on screen as the live bubble, so
  // replaying them looks like the message reloads when it ends. Keys are
  // accumulated (never removed while mounted), because dropping the class
  // from an already-mounted message would restart its animation.
  let streamStart = null;
  let settledKeys = new Set();
  let trackedConvId = undefined;
  $: {
    const convId = $currentConversation?.id || null;
    if (convId !== trackedConvId) {
      trackedConvId = convId;
      settledKeys = new Set();
      streamStart = null;
    } else if ($isStreaming) {
      if ($streamStartIndex !== null) streamStart = $streamStartIndex;
    } else if (streamStart !== null) {
      const settled = $displayMessages.find(
        (message) => message.type === "ai" && message.index >= streamStart,
      );
      if (settled) settledKeys = new Set(settledKeys).add(settled.key);
      streamStart = null;
    }
  }

  function submit() {
    const text = value.trim();
    if (!text || !$modelAvailable || $isStreaming) return;
    value = "";
    caretLeft = 16;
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
          <Message {message} settled={settledKeys.has(message.key)} />
        {/each}
      {/if}

      {#if $liveMessage}
        <LiveMessage live={$liveMessage} />
      {/if}
    </div>
  </div>

  <div class="chat-input">
    <div class="message-input-wrap">
      <input
        id="message-input"
        bind:this={inputEl}
        bind:value
        type="text"
        placeholder="Type your message..."
        on:focus={handleFocus}
        on:blur={handleBlur}
        on:input={updateCaret}
        on:keyup={updateCaret}
        on:click={updateCaret}
        on:compositionend={updateCaret}
        on:keydown={(e) => e.key === "Enter" && submit()}
      />
      {#if inputFocused && caretLeft !== null}
        <span class="fake-caret" style="left: {caretLeft}px" aria-hidden="true"></span>
      {/if}
    </div>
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
