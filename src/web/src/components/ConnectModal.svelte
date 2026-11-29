<script>
  import { closeModal, modals } from "../lib/stores.js";
  import { connectGmail } from "../lib/gmail.js";

  let email = "";
  let appPassword = "";
  let masterPassword = "";
  let masterConfirm = "";
  let error = "";
  let passwordError = false;
  let confirmError = false;
  let busy = false;

  $: if ($modals.connect) {
    email = "";
    appPassword = "";
    masterPassword = "";
    masterConfirm = "";
    error = "";
    passwordError = false;
    confirmError = false;
    busy = false;
  }

  async function submit() {
    error = "";
    passwordError = false;
    confirmError = false;

    if (!email.trim() || !appPassword.trim() || !masterPassword.trim() || !masterConfirm.trim()) {
      error = "All fields are required.";
      return;
    }
    if (masterPassword.trim() !== masterConfirm.trim()) {
      error = "Master passwords do not match.";
      passwordError = true;
      confirmError = true;
      return;
    }
    if (masterPassword.trim().length < 4) {
      error = "Master password must be at least 4 characters.";
      passwordError = true;
      return;
    }

    busy = true;
    try {
      await connectGmail({
        email: email.trim(),
        appPassword: appPassword.trim(),
        masterPassword: masterPassword.trim(),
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
      <p class="connect-desc">Sign in with an App Password. You need to enable IMAP in Gmail first.</p>
      <div class="connect-field">
        <label class="connect-label" for="connect-email">Gmail address</label>
        <input type="email" id="connect-email" class="modal-input" bind:value={email} placeholder="you@gmail.com" autocomplete="off" on:keydown={(e) => e.key === "Enter" && submit()} />
      </div>
      <div class="connect-field">
        <label class="connect-label" for="connect-app-pw">App password</label>
        <input type="password" id="connect-app-pw" class="modal-input" bind:value={appPassword} placeholder="16-character app password" autocomplete="off" on:keydown={(e) => e.key === "Enter" && submit()} />
        <a class="connect-help" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">Generate app password</a>
      </div>
      <div class="connect-field">
        <label class="connect-label" for="connect-master-pw">Master password (encrypts your credentials)</label>
        <input type="password" id="connect-master-pw" class="modal-input" class:error={passwordError} bind:value={masterPassword} placeholder="Choose a master password" autocomplete="off" on:keydown={(e) => e.key === "Enter" && submit()} />
      </div>
      <div class="connect-field">
        <label class="connect-label" for="connect-master-pw-confirm">Confirm master password</label>
        <input type="password" id="connect-master-pw-confirm" class="modal-input" class:error={confirmError} bind:value={masterConfirm} placeholder="Confirm master password" autocomplete="off" on:keydown={(e) => e.key === "Enter" && submit()} />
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
