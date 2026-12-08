<script>
  import { closeModal, modals } from "../lib/stores.js";
  import { connectGmail } from "../lib/gmail.js";

  let email = "";
  let appPassword = "";
  let error = "";
  let busy = false;

  $: if ($modals.connect) {
    email = "";
    appPassword = "";
    error = "";
    busy = false;
  }

  async function submit() {
    error = "";
    if (!email.trim() || !appPassword.trim()) {
      error = "Both fields are required.";
      return;
    }

    busy = true;
    try {
      await connectGmail({
        email: email.trim(),
        appPassword: appPassword.trim(),
      });
    } catch (err) {
      error = err.message || "Connection error";
      busy = false;
    }
  }
</script>

<div
  class="modal-overlay"
  class:active={$modals.connect}
  role="presentation"
  on:click={(e) => e.target === e.currentTarget && closeModal("connect")}
  on:keydown={(e) => e.key === "Escape" && closeModal("connect")}
>
  <div class="modal-box">
    <div class="modal-header">
      <span class="modal-title">Connect Gmail</span>
      <button class="modal-close" id="connect-close-btn" on:click={() => closeModal("connect")}>&times;</button>
    </div>
    <div class="modal-body">
      <p class="connect-desc">Sign in with an App Password. You need to enable IMAP in Gmail first. Credentials are stored in your encrypted vault.</p>
      <div class="connect-field">
        <label class="connect-label" for="connect-email">Gmail address</label>
        <input type="email" id="connect-email" class="modal-input" bind:value={email} placeholder="you@gmail.com" autocomplete="off" on:keydown={(e) => e.key === "Enter" && submit()} />
      </div>
      <div class="connect-field">
        <label class="connect-label" for="connect-app-pw">App password</label>
        <input type="password" id="connect-app-pw" class="modal-input" bind:value={appPassword} placeholder="16-character app password" autocomplete="off" on:keydown={(e) => e.key === "Enter" && submit()} />
        <a class="connect-help" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">Generate app password</a>
      </div>
      <div class="modal-error" class:visible={!!error}>{error}</div>
      <div class="modal-actions">
        <button class="modal-btn modal-btn-secondary" id="connect-cancel-btn" on:click={() => closeModal("connect")}>Cancel</button>
        <button class="modal-btn modal-btn-primary" id="connect-submit-btn" disabled={busy} on:click={submit}>
          {busy ? "Connecting..." : "Connect"}
        </button>
      </div>
    </div>
  </div>
</div>
