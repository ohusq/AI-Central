<script>
  import { tick } from "svelte";
  import { closeModal, modals } from "../lib/stores.js";
  import { unlockGmail } from "../lib/gmail.js";

  let password = "";
  let error = "";
  let busy = false;
  let inputEl;

  $: if ($modals.unlock) {
    password = "";
    error = "";
    busy = false;
    tick().then(() => inputEl?.focus());
  }

  async function submit() {
    error = "";
    const value = password.trim();
    if (!value) {
      error = "Please enter your master password.";
      return;
    }

    busy = true;
    try {
      await unlockGmail(value);
    } catch (err) {
      error = err.message || "Connection error";
      busy = false;
    }
  }
</script>

<div class="modal-overlay" class:active={$modals.unlock}>
  <div class="modal-box modal-box-sm">
    <div class="modal-header">
      <span class="modal-title">&#x1F512; Gmail Locked</span>
      <span></span>
    </div>
    <div class="modal-body">
      <p class="unlock-desc">Enter your master password to unlock Gmail access.</p>
      <input
        type="password"
        id="unlock-password"
        class="modal-input"
        class:error={!!error}
        bind:value={password}
        bind:this={inputEl}
        placeholder="Master password"
        autocomplete="off"
        on:keydown={(e) => e.key === "Enter" && submit()}
      />
      <div class="modal-error" class:visible={!!error}>{error}</div>
      <div class="modal-actions">
        <button class="modal-btn modal-btn-secondary" id="unlock-skip-btn" on:click={() => closeModal("unlock")}>Skip</button>
        <button class="modal-btn modal-btn-primary" id="unlock-submit-btn" disabled={busy} on:click={submit}>
          {busy ? "Unlocking..." : "Unlock"}
        </button>
      </div>
    </div>
  </div>
</div>
