<script>
  import { closeModal, modelName, modals, openModal } from "../lib/stores.js";
  import { gmailStatus, handleGmailAction } from "../lib/gmail.js";
  import { listTools, listToolGroups, resetPermissions, setPermission } from "../lib/tools.js";
  import { RETRY_ICON } from "../lib/icons.js";
  import { onDestroy } from "svelte";
  import { slide } from "svelte/transition";
  import ToolIcon from "./ToolIcon.svelte";
  import { ioSettings, setIoSetting } from "../lib/ioSettings.js";
  import { refreshModel } from "../lib/chat.js";
  import {
    availableModels,
    clearOpenRouterKey,
    providerStatus,
    refreshProviderStatus,
    saveSelectedModel,
    selectProvider,
    selectedModel,
    setupOpenRouter,
  } from "../lib/provider.js";
  import {
    changeVaultPassword,
    lockVault,
    refreshVaultStatus,
    setupVault,
    vaultStatus,
  } from "../lib/vault.js";

  const reduceMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let tab = "ai";
  let permissions = [];
  let permissionGroups = [];
  let expandedCategories = {};
  let categoriesInitialized = false;
  let showResetConfirm = false;
  let resetNote = "";
  let resetNoteTimer = null;
  let apiKey = "";
  let showApiKey = false;
  let providerError = "";
  let providerBusy = false;

  let vaultPassword = "";
  let vaultConfirm = "";
  let currentPassword = "";
  let newPassword = "";
  let newConfirm = "";
  let vaultError = "";
  let vaultBusy = false;
  let vaultNote = "";

  const ioOptions = [
    { key: "read", label: "Read files", desc: "Let the assistant open files inside the workspace" },
    { key: "write", label: "Write files", desc: "Let the assistant create or overwrite files" },
    { key: "list", label: "List folders", desc: "Let the assistant browse the workspace" },
    { key: "delete", label: "Delete files", desc: "Let the assistant remove files or folders" },
    { key: "outside", label: "Allow named outside paths", desc: "Allow exact files or folders you mention, e.g. your Desktop" },
  ];

  let aiModelsChecked = false;

  $: if ($modals.settings && tab === "permissions") loadPermissions();
  $: if ($modals.settings && tab === "ai" && !aiModelsChecked) {
    aiModelsChecked = true;
    loadAiTabModels();
  }
  $: if ($modals.settings) refreshVaultStatus();
  $: if (!$modals.settings || tab !== "permissions") showResetConfirm = false;
  $: if (!$modals.settings) {
    expandedCategories = {};
    categoriesInitialized = false;
    showApiKey = false;
    aiModelsChecked = false;
  }
  $: customizedCount = permissions.filter((tool) => tool.permission !== "ask").length;

  $: openRouterActive = $providerStatus.provider === "openrouter";
  $: openRouterConfigured = $vaultStatus.services.openrouter.configured;
  $: openRouterUnlocked = $vaultStatus.services.openrouter.unlocked;
  $: openRouterActionLabel = !openRouterConfigured
    ? "Set up"
    : !openRouterUnlocked
      ? "Unlock"
      : openRouterActive
        ? "Active"
        : "Use";

  function loadPermissions() {
    permissions = listTools();
    permissionGroups = listToolGroups();
    if (!categoriesInitialized && permissionGroups.length > 0) {
      expandedCategories = { [permissionGroups[0].key]: true };
      categoriesInitialized = true;
    }
  }

  function updatePermission(name, value) {
    setPermission(name, value);
    loadPermissions();
  }

  function toggleCategory(key) {
    expandedCategories = expandedCategories[key] ? {} : { [key]: true };
  }

  function cancelReset() {
    showResetConfirm = false;
  }

  function confirmReset() {
    resetPermissions();
    loadPermissions();
    showResetConfirm = false;
    resetNote = "Permissions reset.";
    clearTimeout(resetNoteTimer);
    resetNoteTimer = setTimeout(() => (resetNote = ""), 2500);
  }

  onDestroy(() => clearTimeout(resetNoteTimer));

  async function changeProvider(name) {
    providerError = "";
    providerBusy = true;
    try {
      await selectProvider(name);
      await refreshModel();
    } catch (err) {
      providerError = err.message || "Could not change provider";
      if (err.data?.locked) openModal("vaultUnlock");
    } finally {
      providerBusy = false;
    }
  }

  function handleOpenRouterAction() {
    if (!openRouterConfigured) {
      if ($vaultStatus.unlocked) document.getElementById("provider-api-key")?.focus();
      else openModal("vaultUnlock");
    } else if (!openRouterUnlocked) {
      openModal("vaultUnlock");
    } else {
      changeProvider("openrouter");
    }
  }

  function handleRemoveOpenRouterKey() {
    if (!openRouterUnlocked) {
      openModal("vaultUnlock");
      return;
    }
    removeOpenRouterKey();
  }

  async function saveOpenRouterKey() {
    providerError = "";
    if (!apiKey.trim()) {
      providerError = "Enter an API key.";
      return;
    }
    if (!$vaultStatus.unlocked) {
      providerError = "Unlock your vault first.";
      return;
    }

    providerBusy = true;
    try {
      await setupOpenRouter(apiKey.trim());
      apiKey = "";
      showApiKey = false;
      await refreshVaultStatus();
      await refreshModel();
    } catch (err) {
      providerError = err.message || "Could not save the API key";
    } finally {
      providerBusy = false;
    }
  }

  async function removeOpenRouterKey() {
    if (!confirm("Remove the saved OpenRouter API key and switch back to the local provider?")) return;
    providerBusy = true;
    providerError = "";
    try {
      await clearOpenRouterKey();
      await refreshVaultStatus();
      await refreshModel();
    } catch (err) {
      providerError = err.message || "Could not remove the API key";
    } finally {
      providerBusy = false;
    }
  }

  async function doSetupVault() {
    vaultError = "";
    vaultNote = "";
    if (!vaultPassword || !vaultConfirm) {
      vaultError = "Enter and confirm a master password.";
      return;
    }
    if (vaultPassword !== vaultConfirm) {
      vaultError = "Master passwords do not match.";
      return;
    }
    if (vaultPassword.length < 4) {
      vaultError = "Master password must be at least 4 characters.";
      return;
    }

    vaultBusy = true;
    try {
      const result = await setupVault(vaultPassword);
      const parts = [];
      if (result.imported?.length) parts.push(`Imported: ${result.imported.join(", ")}.`);
      if (result.needsReentry?.length) parts.push(`Re-enter: ${result.needsReentry.join(", ")}.`);
      vaultNote = parts.join(" ");
      vaultPassword = "";
      vaultConfirm = "";
      await refreshModel();
    } catch (err) {
      vaultError = err.message || "Could not create the vault";
    } finally {
      vaultBusy = false;
    }
  }

  async function doLockVault() {
    vaultError = "";
    vaultBusy = true;
    try {
      await lockVault();
      apiKey = "";
    } catch (err) {
      vaultError = err.message || "Could not lock the vault";
    } finally {
      vaultBusy = false;
    }
  }

  async function doChangePassword() {
    vaultError = "";
    vaultNote = "";
    if (!currentPassword || !newPassword || !newConfirm) {
      vaultError = "Fill in all three fields.";
      return;
    }
    if (newPassword !== newConfirm) {
      vaultError = "New passwords do not match.";
      return;
    }
    if (newPassword.length < 4) {
      vaultError = "Master password must be at least 4 characters.";
      return;
    }

    vaultBusy = true;
    try {
      await changeVaultPassword(currentPassword, newPassword);
      currentPassword = "";
      newPassword = "";
      newConfirm = "";
      vaultNote = "Master password updated. Use the new one after the next restart.";
    } catch (err) {
      vaultError = err.message || "Could not change the master password";
    } finally {
      vaultBusy = false;
    }
  }

  // Models normally load at startup, unlock, and provider change. If that
  // first attempt failed (e.g. the backend was not reachable yet), retry when
  // the AI Provider tab is opened instead of leaving the dropdown empty.
  async function loadAiTabModels() {
    await refreshProviderStatus();
    await refreshVaultStatus();
    const needsModels =
      $providerStatus.provider === "openrouter" || $providerStatus.customLocal;
    if (needsModels && $vaultStatus.unlocked && !$availableModels.length) {
      await refreshModel();
    }
  }

  function selectTab(next) {
    tab = next;
    if (next === "ai" && !$availableModels.length) {
      aiModelsChecked = true;
      loadAiTabModels();
    }
  }

  function handleModelChange(event) {
    saveSelectedModel(event?.currentTarget?.value ?? $selectedModel);
  }

  function handleSettingsTabsWheel(event) {
    const tabs = event.currentTarget;
    const maxScrollLeft = tabs.scrollWidth - tabs.clientWidth;
    if (maxScrollLeft <= 0) return;

    const delta =
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const scrollLeft = Math.max(0, Math.min(maxScrollLeft, tabs.scrollLeft + delta));
    if (scrollLeft === tabs.scrollLeft) return;

    event.preventDefault();
    tabs.scrollLeft = scrollLeft;
  }
</script>

<div
  class="modal-overlay"
  class:active={$modals.settings}
  role="presentation"
  on:click={(e) => e.target === e.currentTarget && closeModal("settings")}
  on:keydown={(e) => e.key === "Escape" && closeModal("settings")}
>
  <div class="modal-box">
    <div class="modal-header">
      <span class="modal-title">Settings</span>
      <button class="modal-close" id="settings-close-btn" aria-label="Close" on:click={() => closeModal("settings")}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    </div>
    <div class="settings-tabs" on:wheel|nonpassive={handleSettingsTabsWheel}>
      <button class="settings-tab" data-tab="ai" class:active={tab === "ai"} on:click={() => selectTab("ai")}>AI Provider</button>
      <button class="settings-tab" data-tab="services" class:active={tab === "services"} on:click={() => selectTab("services")}>Services</button>
      <button class="settings-tab" data-tab="security" class:active={tab === "security"} on:click={() => selectTab("security")}>Security</button>
      <button class="settings-tab" data-tab="permissions" class:active={tab === "permissions"} on:click={() => selectTab("permissions")}>Permissions</button>
      <button class="settings-tab" data-tab="files" class:active={tab === "files"} on:click={() => selectTab("files")}>File Access</button>
    </div>
    <div class="modal-body">
      <div class="tab-content" class:active={tab === "ai"} id="tab-ai">
        <div class="settings-section">
          <div class="settings-section-title">Model Provider</div>
          <div class="provider-list">
            <div class="service-card provider-card" class:active={$providerStatus.provider === "lmstudio"}>
              <div class="service-card-left">
                <span class="service-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                </span>
                <div class="service-info">
                  <span class="service-name">{$providerStatus.customLocal ? "OpenAI-compatible" : "LM Studio"}</span>
                  <span class="service-status">
                    {$providerStatus.customLocal
                      ? `Custom endpoint at ${$providerStatus.localUrl}`
                      : "Local model server on port 1234"}
                  </span>
                </div>
              </div>
              <div class="service-card-right">
                <button
                  class="service-btn"
                  class:connected={$providerStatus.provider === "lmstudio"}
                  disabled={providerBusy || $providerStatus.provider === "lmstudio"}
                  on:click={() => changeProvider("lmstudio")}
                >{$providerStatus.provider === "lmstudio" ? "Active" : "Use"}</button>
              </div>
            </div>

            <div class="service-card provider-card" class:active={openRouterActive}>
              <div class="service-card-left">
                <span class="service-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                  </svg>
                </span>
                <div class="service-info">
                  <span class="service-name">OpenRouter</span>
                  <span class="service-status">
                    {!openRouterConfigured
                      ? "No API key saved"
                      : openRouterUnlocked
                        ? `Key ${$vaultStatus.keyHint}`
                        : "Key saved, locked"}
                  </span>
                </div>
              </div>
              <div class="service-card-right">
                <button
                  class="service-btn"
                  class:connected={openRouterActive}
                  disabled={providerBusy || openRouterActive}
                  on:click={handleOpenRouterAction}
                >{openRouterActionLabel}</button>
                {#if openRouterConfigured}
                  <button
                    class="service-btn service-btn-remove"
                    id="provider-remove-btn"
                    disabled={providerBusy}
                    on:click={handleRemoveOpenRouterKey}
                  >Remove key</button>
                {/if}
              </div>
            </div>
          </div>
        </div>

        {#if !openRouterConfigured}
          <div class="settings-section">
            <div class="settings-section-title">Add an OpenRouter API key</div>
            <p class="provider-note">
              Create a key at <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">openrouter.ai/keys</a>.
              It is stored in your encrypted vault on this machine.
            </p>
            {#if $vaultStatus.unlocked}
              <div class="connect-field">
                <label class="connect-label" for="provider-api-key">API key</label>
                <div class="api-key-field">
                  <input
                    type={showApiKey ? "text" : "password"}
                    id="provider-api-key"
                    class="modal-input"
                    bind:value={apiKey}
                    placeholder="sk-or-v1-..."
                    autocomplete="off"
                    on:keydown={(e) => e.key === "Enter" && saveOpenRouterKey()}
                  />
                  <button
                    type="button"
                    class="api-key-toggle"
                    aria-label={showApiKey ? "Hide API key" : "Show API key"}
                    title={showApiKey ? "Hide API key" : "Show API key"}
                    on:click={() => (showApiKey = !showApiKey)}
                  >
                    {#if showApiKey}
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    {:else}
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                        <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                        <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                        <path d="m2 2 20 20" />
                      </svg>
                    {/if}
                  </button>
                </div>
              </div>
              <div class="modal-actions">
                <button class="modal-btn modal-btn-primary" id="provider-save-btn" disabled={providerBusy} on:click={saveOpenRouterKey}>
                  {providerBusy ? "Saving..." : "Save key & use OpenRouter"}
                </button>
              </div>
            {:else}
              <p class="provider-note">Unlock your vault in the Security tab to add a key.</p>
              <div class="modal-actions">
                <button class="modal-btn modal-btn-secondary" on:click={() => openModal("vaultUnlock")}>Unlock vault</button>
              </div>
            {/if}
          </div>
        {/if}

        <div class="settings-section">
          <div class="settings-section-title">Model</div>
          {#if $providerStatus.provider === "openrouter"}
            <label class="connect-label" for="provider-model">OpenRouter model</label>
            <select
              id="provider-model"
              class="modal-input modal-select"
              bind:value={$selectedModel}
              disabled={!$availableModels.length}
              on:change={handleModelChange}
            >
              {#if !$availableModels.length && !$selectedModel}
                <option value="" disabled>No models available</option>
              {/if}
              {#if $selectedModel && !$availableModels.includes($selectedModel)}
                <option value={$selectedModel}>{$selectedModel}</option>
              {/if}
              {#each $availableModels as model (model)}
                <option value={model}>{model}</option>
              {/each}
            </select>
            <p class="provider-note">
              {#if $availableModels.length}
                Choose from the {$availableModels.length} models available to your key. Your choice is remembered on this device.
              {:else}
                No models are available right now.
              {/if}
            </p>
          {:else if $providerStatus.customLocal}
            <label class="connect-label" for="provider-model">OpenAI-compatible model ID</label>
            <input
              id="provider-model"
              class="modal-input"
              list="provider-model-list"
              bind:value={$selectedModel}
              placeholder="model-id"
              autocomplete="off"
              on:change={handleModelChange}
            />
            <datalist id="provider-model-list">
              {#each $availableModels as model (model)}
                <option value={model}></option>
              {/each}
            </datalist>
            <p class="provider-note">
              Type to search the {$availableModels.length} models reported by {$providerStatus.localUrl}, or enter a model ID. Your choice is remembered on this device.
            </p>
          {:else}
            <p class="provider-note">
              LM Studio model: <strong>{$modelName || "none loaded"}</strong>. It is selected automatically from the loaded model.
            </p>
          {/if}
        </div>

        <div class="modal-error" class:visible={!!providerError}>{providerError}</div>
        {#if $providerStatus.error}
          <p class="provider-note">{$providerStatus.error}</p>
        {/if}
      </div>

      <div class="tab-content" class:active={tab === "services"} id="tab-services">
        <div class="settings-section">
          <div class="settings-section-title">Google Services</div>
          <div class="service-card" id="gmail-card">
            <div class="service-card-left">
              <span class="service-icon">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24">
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M3.75 5.25L3 6V18L3.75 18.75H20.25L21 18V6L20.25 5.25ZM4.5 7.6955V17.25H19.5V7.69525L11.9999 14.5136L4.5 7.6955ZM18.3099 6.75H5.68986L11.9999 12.4864L18.3099 6.75Z" fill="#e0e0e0"/>
                </svg>
              </span>
              <div class="service-info">
                <span class="service-name">Gmail</span>
                <span class="service-status" id="gmail-status">{$gmailStatus.text}</span>
              </div>
            </div>
            <div class="service-card-right">
              <button
                class="service-btn"
                class:connected={$gmailStatus.connected && !$gmailStatus.locked}
                id="gmail-action-btn"
                disabled={$gmailStatus.busy || $gmailStatus.loading}
                on:click={handleGmailAction}
              >
                {$gmailStatus.action}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="tab-content" class:active={tab === "security"} id="tab-security">
        <div class="settings-section">
          <div class="settings-section-title">Master password &amp; vault</div>
          {#if !$vaultStatus.configured}
            <p class="provider-note">
              One master password protects every saved secret — your OpenRouter key and
              Gmail credentials — in a single encrypted vault on this machine. You will
              be asked for it once after each restart.
            </p>
            {#if $vaultStatus.pendingLegacy.length}
              <p class="provider-note">
                Old encrypted credentials were found: {$vaultStatus.pendingLegacy.join(", ")}.
                They will be imported automatically if you use the same master password.
              </p>
            {/if}
            <div class="connect-field">
              <label class="connect-label" for="vault-master-pw">Choose a master password</label>
              <input type="password" id="vault-master-pw" class="modal-input" bind:value={vaultPassword} placeholder="At least 4 characters" autocomplete="off" />
            </div>
            <div class="connect-field">
              <label class="connect-label" for="vault-master-pw-confirm">Confirm master password</label>
              <input type="password" id="vault-master-pw-confirm" class="modal-input" bind:value={vaultConfirm} placeholder="Confirm master password" autocomplete="off" on:keydown={(e) => e.key === "Enter" && doSetupVault()} />
            </div>
            <div class="modal-actions">
              <button class="modal-btn modal-btn-primary" id="vault-setup-btn" disabled={vaultBusy} on:click={doSetupVault}>
                {vaultBusy ? "Creating..." : "Create vault"}
              </button>
            </div>
          {:else if !$vaultStatus.unlocked}
            <p class="provider-note">Your vault is locked. Unlock it to use saved credentials.</p>
            <div class="modal-actions">
              <button class="modal-btn modal-btn-primary" on:click={() => openModal("vaultUnlock")}>Unlock vault</button>
            </div>
          {:else}
            <p class="provider-note">Vault unlocked. All saved credentials are available to the assistant.</p>
            <div class="modal-actions">
              <button class="modal-btn modal-btn-secondary" id="vault-lock-btn" disabled={vaultBusy} on:click={doLockVault}>Lock now</button>
            </div>

            <div class="settings-section-title">Change master password</div>
            <div class="connect-field">
              <label class="connect-label" for="vault-current-pw">Current password</label>
              <input type="password" id="vault-current-pw" class="modal-input" bind:value={currentPassword} autocomplete="off" />
            </div>
            <div class="connect-field">
              <label class="connect-label" for="vault-new-pw">New password</label>
              <input type="password" id="vault-new-pw" class="modal-input" bind:value={newPassword} autocomplete="off" />
            </div>
            <div class="connect-field">
              <label class="connect-label" for="vault-new-pw-confirm">Confirm new password</label>
              <input type="password" id="vault-new-pw-confirm" class="modal-input" bind:value={newConfirm} autocomplete="off" on:keydown={(e) => e.key === "Enter" && doChangePassword()} />
            </div>
            <div class="modal-actions">
              <button class="modal-btn modal-btn-secondary" id="vault-change-btn" disabled={vaultBusy} on:click={doChangePassword}>Change password</button>
            </div>
          {/if}
          <div class="modal-error" class:visible={!!vaultError}>{vaultError}</div>
          {#if vaultNote}
            <p class="provider-note">{vaultNote}</p>
          {/if}
          {#if $vaultStatus.error}
            <p class="provider-note">{$vaultStatus.error}</p>
          {/if}
        </div>
      </div>

      <div class="tab-content" class:active={tab === "files"} id="tab-files">
        <div class="settings-section">
          <div class="settings-section-title">File Access</div>
          <p class="io-note">
            By default the assistant only sees the AI Central workspace folder. It can use other paths only when you name them in your request.
          </p>
          <div class="perm-list">
            {#each ioOptions as option (option.key)}
              <label class="io-toggle">
                <span class="io-toggle-text">
                  <span class="io-toggle-name">{option.label}</span>
                  <span class="io-toggle-desc">{option.desc}</span>
                </span>
                <span class="io-switch">
                  <input
                    type="checkbox"
                    checked={$ioSettings[option.key]}
                    on:change={(e) => setIoSetting(option.key, e.currentTarget.checked)}
                  />
                  <span class="io-switch-track"></span>
                </span>
              </label>
            {/each}
          </div>
        </div>
      </div>

      <div class="tab-content" class:active={tab === "permissions"} id="tab-permissions">
        <div class="settings-section">
          <div class="perm-section-head">
            <div class="settings-section-title">Tool Permissions</div>
          </div>
          {#if permissionGroups.length === 0}
            <div class="perm-list-empty">No tools registered.</div>
          {:else}
            <div class="perm-category-list" id="perm-list">
              {#each permissionGroups as group (group.key)}
                {@const customized = group.tools.filter((tool) => tool.permission !== "ask").length}
                <div class="perm-category" class:expanded={expandedCategories[group.key]}>
                  <button
                    type="button"
                    class="perm-category-header"
                    id={`perm-category-${group.key}`}
                    aria-expanded={!!expandedCategories[group.key]}
                    aria-controls={`perm-category-body-${group.key}`}
                    on:click={() => toggleCategory(group.key)}
                  >
                    <span class="perm-category-heading">
                      <svg class="perm-category-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M7.5 5l5 5-5 5" />
                      </svg>
                      <span class="perm-category-label">{group.label}</span>
                    </span>
                    <span class="perm-category-meta">
                      {#if customized > 0}
                        <span class="perm-category-customized">{customized} customized</span>
                      {/if}
                      <span class="perm-category-count">{group.tools.length}</span>
                    </span>
                  </button>
                  {#if expandedCategories[group.key]}
                    <div
                      class="perm-category-body"
                      id={`perm-category-body-${group.key}`}
                      role="region"
                      aria-labelledby={`perm-category-${group.key}`}
                      transition:slide={{ duration: reduceMotion ? 0 : 180 }}
                    >
                      <div class="perm-list perm-category-tools">
                        {#each group.tools as tool (tool.name)}
                          <div class="perm-item" data-tool={tool.name}>
                            <div class="perm-item-left">
                              <span class="perm-item-icon"><ToolIcon name={tool.name} /></span>
                              <span class="perm-item-name">{tool.displayName}</span>
                              <span class="perm-item-info" data-tip={tool.description || undefined}>&#x24D8;</span>
                            </div>
                            <div class="perm-item-actions">
                              <button
                                class="perm-toggle-btn"
                                class:active-ask={tool.permission === "ask"}
                                on:click={() => updatePermission(tool.name, "ask")}
                              >Ask</button>
                              <button
                                class="perm-toggle-btn"
                                class:active-allow={tool.permission === "always"}
                                on:click={() => updatePermission(tool.name, "always")}
                              >Allow</button>
                              <button
                                class="perm-toggle-btn"
                                class:active-deny={tool.permission === "never"}
                                on:click={() => updatePermission(tool.name, "never")}
                              >Deny</button>
                            </div>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/if}
                </div>
              {/each}
            </div>
          {/if}
        </div>

        <div class="perm-reset-zone">
          <button
            type="button"
            class="perm-reset-btn"
            id="perm-reset-btn"
            aria-expanded={showResetConfirm}
            aria-controls="perm-reset-warning"
            on:click={() => (showResetConfirm = !showResetConfirm)}
          >
            <span class="perm-reset-btn-label">
              <span class="perm-reset-icon" aria-hidden="true">{@html RETRY_ICON}</span>
              Reset tool permissions
            </span>
            <span class="perm-reset-btn-meta">
              {#if customizedCount > 0}
                <span class="perm-reset-count">{customizedCount} customized</span>
              {/if}
              <svg class="perm-reset-chevron" class:open={showResetConfirm} viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 7.5l5 5 5-5" />
              </svg>
            </span>
          </button>

          {#if showResetConfirm}
            <div class="perm-reset-warning" id="perm-reset-warning" role="alert">
              <div class="perm-reset-warning-title">Reset all tool permissions?</div>
              <p class="perm-reset-warning-text">
                All {permissions.length} tools return to "Ask". Any "Allow" or "Deny" choices you made will be cleared.
              </p>
              <div class="perm-reset-actions">
                <button type="button" class="modal-btn modal-btn-secondary" id="perm-reset-cancel" on:click={cancelReset}>
                  Cancel
                </button>
                <button type="button" class="modal-btn perm-reset-confirm" id="perm-reset-confirm" on:click={confirmReset}>
                  Reset permissions
                </button>
              </div>
            </div>
          {/if}

          {#if resetNote}
            <div class="perm-reset-note" role="status">{resetNote}</div>
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>
