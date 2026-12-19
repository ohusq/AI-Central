<script>
  import { createEventDispatcher, tick } from "svelte";
  import { get } from "svelte/store";
  import { refreshModel } from "../lib/chat.js";
  import {
    providerStatus,
    refreshProviderStatus,
    selectProvider,
    setupOpenRouter,
  } from "../lib/provider.js";
  import { refreshVaultStatus, setupVault, vaultStatus } from "../lib/vault.js";

  const dispatch = createEventDispatcher();

  let step = "provider";
  let provider = get(providerStatus).provider;
  let apiKey = "";
  let masterPassword = "";
  let confirmPassword = "";
  let error = "";
  let busy = false;
  let apiKeyInput;
  let passwordInput;

  $: if (step === "provider" && provider === "openrouter") {
    tick().then(() => apiKeyInput?.focus());
  }

  $: if (step === "vault") {
    tick().then(() => passwordInput?.focus());
  }

  function continueToVault() {
    error = "";
    if (provider === "openrouter" && !apiKey.trim()) {
      error = "Enter your OpenRouter API key to continue.";
      return;
    }
    step = "vault";
  }

  function backToProvider() {
    error = "";
    step = "provider";
  }

  async function finishSetup() {
    error = "";
    if (!masterPassword || !confirmPassword) {
      error = "Enter and confirm your master password.";
      return;
    }
    if (masterPassword.length < 4) {
      error = "Your master password must be at least 4 characters.";
      return;
    }
    if (masterPassword !== confirmPassword) {
      error = "Master passwords do not match.";
      return;
    }

    busy = true;
    try {
      if (!get(vaultStatus).configured) {
        await setupVault(masterPassword);
      }

      if (provider === "openrouter") {
        await setupOpenRouter(apiKey.trim());
      } else {
        await selectProvider("lmstudio");
      }

      await refreshProviderStatus();
      await refreshVaultStatus();
      await refreshModel();
      apiKey = "";
      masterPassword = "";
      confirmPassword = "";
      dispatch("complete");
    } catch (err) {
      error = err.message || "Could not complete setup.";
    } finally {
      busy = false;
    }
  }
</script>

<main class="setup-screen">
  <div class="setup-page">
    <header class="setup-header">
      <a class="setup-brand" href="/" aria-label="AI Central home">AI CENTRAL</a>
      <div class="setup-progress" aria-label={step === "provider" ? "Step 1 of 2" : "Step 2 of 2"}>
        <span class:active={step === "provider"} class:complete={step === "vault"}></span>
        <span class:active={step === "vault"}></span>
      </div>
    </header>

    <section class="setup-content">
      {#if step === "provider"}
        <p class="setup-eyebrow">WELCOME TO AI CENTRAL</p>
        <h1>Choose how you want to chat</h1>
        <p class="setup-intro">
          Pick the AI provider you want AI Central to use. You can change this later in Settings.
        </p>

        <div class="setup-provider-list">
          <button
            type="button"
            class="setup-provider"
            class:selected={provider === "lmstudio"}
            aria-pressed={provider === "lmstudio"}
            on:click={() => {
              provider = "lmstudio";
              apiKey = "";
            }}
          >
            <span class="setup-provider-icon" aria-hidden="true">&#x1F3E0;</span>
            <span class="setup-provider-copy">
              <strong>{$providerStatus.customLocal ? "OpenAI-compatible" : "LM Studio"}</strong>
              <span>
                {$providerStatus.customLocal
                  ? `Use the custom endpoint at ${$providerStatus.localUrl}.`
                  : "Run a model locally on this computer."}
              </span>
            </span>
            <span class="setup-radio" aria-hidden="true"></span>
          </button>

          <button
            type="button"
            class="setup-provider"
            class:selected={provider === "openrouter"}
            aria-pressed={provider === "openrouter"}
            on:click={() => (provider = "openrouter")}
          >
            <span class="setup-provider-icon" aria-hidden="true">&#x2601;</span>
            <span class="setup-provider-copy">
              <strong>OpenRouter</strong>
              <span>Connect to hosted models with your API key.</span>
            </span>
            <span class="setup-radio" aria-hidden="true"></span>
          </button>
        </div>

        {#if provider === "openrouter"}
          <div class="setup-field">
            <label for="setup-openrouter-key">OpenRouter API key</label>
            <input
              id="setup-openrouter-key"
              bind:this={apiKeyInput}
              class="setup-input"
              type="password"
              bind:value={apiKey}
              placeholder="sk-or-v1-..."
              autocomplete="off"
            />
            <p class="setup-help">
              The key will be encrypted in your vault. Get a key from
              <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">openrouter.ai/keys</a>.
            </p>
          </div>
        {/if}

        {#if error}
          <p class="setup-error" role="alert">{error}</p>
        {/if}
        <div class="setup-actions">
          <button class="setup-button setup-button-primary" on:click={continueToVault}>
            Continue
            <span aria-hidden="true">&rarr;</span>
          </button>
        </div>
      {:else}
        <p class="setup-eyebrow">STEP 2 OF 2</p>
        <h1>Secure your vault</h1>
        <p class="setup-intro">
          Create a master password to encrypt your saved credentials{provider === "openrouter" ? ", including your OpenRouter API key" : ""}.
          You’ll unlock them once each time AI Central starts.
        </p>

        <div class="setup-security-note">
          <span aria-hidden="true">&#x1F512;</span>
          <span>This password cannot be recovered. Choose one you can remember.</span>
        </div>

        <div class="setup-field">
          <label for="setup-master-password">Master password</label>
          <input
            id="setup-master-password"
            bind:this={passwordInput}
            class="setup-input"
            type="password"
            bind:value={masterPassword}
            placeholder="At least 4 characters"
            autocomplete="new-password"
          />
        </div>
        <div class="setup-field">
          <label for="setup-confirm-password">Confirm master password</label>
          <input
            id="setup-confirm-password"
            class="setup-input"
            type="password"
            bind:value={confirmPassword}
            placeholder="Enter it again"
            autocomplete="new-password"
            on:keydown={(event) => event.key === "Enter" && finishSetup()}
          />
        </div>

        {#if error}
          <p class="setup-error" role="alert">{error}</p>
        {/if}
        <div class="setup-actions setup-actions-between">
          <button class="setup-button setup-button-secondary" disabled={busy} on:click={backToProvider}>
            Back
          </button>
          <button class="setup-button setup-button-primary" disabled={busy} on:click={finishSetup}>
            {busy ? "Securing your vault..." : "Finish setup"}
          </button>
        </div>
      {/if}
    </section>
    <footer class="setup-footer">Your credentials are encrypted and stored on this device.</footer>
  </div>
</main>
