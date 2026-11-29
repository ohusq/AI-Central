<script>
  import { CONFIRM_ICON, TRASH_ICON } from "../lib/icons.js";
  import { deleteConversation, switchConversation } from "../lib/chat.js";

  export let conv;
  export let active = false;

  let confirming = false;
  let resetTimer = null;

  function resetConfirm() {
    confirming = false;
    if (resetTimer !== null) {
      clearTimeout(resetTimer);
      resetTimer = null;
    }
  }

  function handleDelete(event) {
    event.stopPropagation();
    if (!confirming) {
      confirming = true;
      resetTimer = setTimeout(resetConfirm, 2000);
      return;
    }
    resetConfirm();
    deleteConversation(conv.id);
  }
</script>

<div
  class="conversation-item"
  class:active
  role="button"
  tabindex="0"
  on:click={() => switchConversation(conv.id)}
  on:keydown={(e) => (e.key === "Enter" || e.key === " ") && switchConversation(conv.id)}
  on:mouseleave={resetConfirm}
>
  <span class="conv-title">{conv.title}</span>
  <button
    class="conv-delete"
    class:confirming
    title="Delete conversation"
    on:click|stopPropagation={handleDelete}
  >
    {@html confirming ? CONFIRM_ICON : TRASH_ICON}
  </button>
</div>
