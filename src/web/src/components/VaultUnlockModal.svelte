<script>
  import { tick } from "svelte";
  import { refreshModel } from "../lib/chat.js";
  import { refreshGmailStatus } from "../lib/gmail.js";
  import { unlockVault } from "../lib/vault.js";
  import { refreshProviderStatus } from "../lib/provider.js";
  import { closeModal, modals } from "../lib/stores.js";

  let password = "";
  let error = "";
  let busy = false;
  let inputEl;

  $: if ($modals.vaultUnlock) {
    password = "";
    error = "";
    busy = false;
    tick().then(() => inputEl?.focus());
  }

  async function submit() {
    error = "";
    const value = password;
    if (!value) {
      error = "Please enter your master password.";
      return;
    }

    busy = true;
    try {
      await unlockVault(value);
      await refreshProviderStatus();
      await refreshGmailStatus();
      await refreshModel();
      closeModal("vaultUnlock");
    } catch (err) {
      error = err.message || "Connection error";
      busy = false;
    }
  }
</script>

<div class="modal-overlay" class:active={$modals.vaultUnlock}>
  <div class="modal-box modal-box-sm">
    <div class="modal-header">
      <span class="modal-title">&#x1F512; Unlock your vault</span>
      <span></span>
    </div>
    <div class="modal-body">
      <p class="unlock-desc">Enter your master password to unlock all saved credentials.</p>
      <input
        type="password"
        id="vault-unlock-password"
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
        <button class="modal-btn modal-btn-secondary" id="vault-unlock-skip-btn" on:click={() => closeModal("vaultUnlock")}>Skip</button>
        <button class="modal-btn modal-btn-primary" id="vault-unlock-submit-btn" disabled={busy} on:click={submit}>
          {busy ? "Unlocking..." : "Unlock"}
        </button>
      </div>
    </div>
  </div>
</div>
