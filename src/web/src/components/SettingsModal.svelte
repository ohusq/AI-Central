<script>
  import { closeModal, modelName, modals, openModal } from "../lib/stores.js";
  import { gmailStatus, handleGmailAction } from "../lib/gmail.js";
  import { listTools, setPermission } from "../lib/tools.js";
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

  let tab = "services";
  let permissions = [];
  let apiKey = "";
  let masterPassword = "";
  let masterConfirm = "";
  let providerError = "";
  let providerBusy = false;

  const ioOptions = [
    { key: "read", label: "Read files", desc: "Let the assistant open files inside the workspace" },
    { key: "write", label: "Write files", desc: "Let the assistant create or overwrite files" },
    { key: "list", label: "List folders", desc: "Let the assistant browse the workspace" },
    { key: "delete", label: "Delete files", desc: "Let the assistant remove files or folders" },
    { key: "outside", label: "Allow named outside paths", desc: "Allow exact files or folders you mention, e.g. your Desktop" },
  ];

  $: if ($modals.settings && tab === "permissions") loadPermissions();
  $: if ($modals.settings && tab === "ai") refreshProviderStatus();

  $: openRouterActive = $providerStatus.provider === "openrouter";
  $: openRouterActionLabel = !$providerStatus.keyConfigured
    ? "Set up"
    : !$providerStatus.unlocked
      ? "Unlock"
      : openRouterActive
        ? "Active"
        : "Use";

  function loadPermissions() {
    permissions = listTools();
  }

  function updatePermission(name, value) {
    setPermission(name, value);
    loadPermissions();
  }

  async function changeProvider(name) {
    providerError = "";
    providerBusy = true;
    try {
      await selectProvider(name);
      await refreshModel();
    } catch (err) {
      providerError = err.message || "Could not change provider";
      if (err.data?.locked) openModal("providerUnlock");
    } finally {
      providerBusy = false;
    }
  }

  function handleOpenRouterAction() {
    if (!$providerStatus.keyConfigured) {
      document.getElementById("provider-api-key")?.focus();
    } else if (!$providerStatus.unlocked) {
      openModal("providerUnlock");
    } else {
      changeProvider("openrouter");
    }
  }

  async function saveOpenRouterKey() {
    providerError = "";
    if (!apiKey.trim() || !masterPassword || !masterConfirm) {
      providerError = "Fill in all three fields.";
      return;
    }
    if (masterPassword !== masterConfirm) {
      providerError = "Master passwords do not match.";
      return;
    }
    if (masterPassword.length < 4) {
      providerError = "Master password must be at least 4 characters.";
      return;
    }

    providerBusy = true;
    try {
      await setupOpenRouter({ apiKey: apiKey.trim(), masterPassword });
      apiKey = "";
      masterPassword = "";
      masterConfirm = "";
      await refreshModel();
    } catch (err) {
      providerError = err.message || "Could not save the API key";
    } finally {
      providerBusy = false;
    }
  }

  async function removeOpenRouterKey() {
    if (!confirm("Remove the saved OpenRouter API key and switch back to LM Studio?")) return;
    providerBusy = true;
    providerError = "";
    try {
      await clearOpenRouterKey();
      await refreshModel();
    } catch (err) {
      providerError = err.message || "Could not remove the API key";
    } finally {
      providerBusy = false;
    }
  }

  function handleModelChange() {
    saveSelectedModel($selectedModel);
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
      <button class="modal-close" id="settings-close-btn" on:click={() => closeModal("settings")}>&times;</button>
    </div>
    <div class="settings-tabs">
      <button class="settings-tab" data-tab="ai" class:active={tab === "ai"} on:click={() => (tab = "ai")}>AI Provider</button>
      <button class="settings-tab" data-tab="services" class:active={tab === "services"} on:click={() => (tab = "services")}>Services</button>
      <button class="settings-tab" data-tab="permissions" class:active={tab === "permissions"} on:click={() => (tab = "permissions")}>Permissions</button>
      <button class="settings-tab" data-tab="files" class:active={tab === "files"} on:click={() => (tab = "files")}>File Access</button>
    </div>
    <div class="modal-body">
      <div class="tab-content" class:active={tab === "ai"} id="tab-ai">
        <div class="settings-section">
          <div class="settings-section-title">Model Provider</div>
          <div class="provider-list">
            <div class="service-card provider-card" class:active={$providerStatus.provider === "lmstudio"}>
              <div class="service-card-left">
                <span class="service-icon">&#x1F3E0;</span>
                <div class="service-info">
                  <span class="service-name">LM Studio</span>
                  <span class="service-status">Local model server on port 1234</span>
                </div>
              </div>
              <div class="service-card-right">
                <button
                  class="service-btn"
                  class:connected={$providerStatus.provider === "lmstudio"}
                  disabled={providerBusy}
                  on:click={() => changeProvider("lmstudio")}
                >{$providerStatus.provider === "lmstudio" ? "Active" : "Use"}</button>
              </div>
            </div>

            <div class="service-card provider-card" class:active={openRouterActive}>
              <div class="service-card-left">
                <span class="service-icon">&#x2601;</span>
                <div class="service-info">
                  <span class="service-name">OpenRouter</span>
                  <span class="service-status">
                    {!$providerStatus.keyConfigured
                      ? "No API key saved"
                      : $providerStatus.unlocked
                        ? `Key ${$providerStatus.keyHint}`
                        : "Key saved, locked"}
                  </span>
                </div>
              </div>
              <div class="service-card-right">
                <button
                  class="service-btn"
                  class:connected={openRouterActive}
                  disabled={providerBusy}
                  on:click={handleOpenRouterAction}
                >{openRouterActionLabel}</button>
              </div>
            </div>
          </div>
        </div>

        {#if !$providerStatus.keyConfigured}
          <div class="settings-section">
            <div class="settings-section-title">Add an OpenRouter API key</div>
            <p class="provider-note">
              Create a key at <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">openrouter.ai/keys</a>.
              It is encrypted with your master password and stored on this machine.
            </p>
            <div class="connect-field">
              <label class="connect-label" for="provider-api-key">API key</label>
              <input
                type="password"
                id="provider-api-key"
                class="modal-input"
                bind:value={apiKey}
                placeholder="sk-or-v1-..."
                autocomplete="off"
              />
            </div>
            <div class="connect-field">
              <label class="connect-label" for="provider-master-pw">Master password (encrypts the key)</label>
              <input
                type="password"
                id="provider-master-pw"
                class="modal-input"
                bind:value={masterPassword}
                placeholder="Choose a master password"
                autocomplete="off"
              />
            </div>
            <div class="connect-field">
              <label class="connect-label" for="provider-master-pw-confirm">Confirm master password</label>
              <input
                type="password"
                id="provider-master-pw-confirm"
                class="modal-input"
                bind:value={masterConfirm}
                placeholder="Confirm master password"
                autocomplete="off"
                on:keydown={(e) => e.key === "Enter" && saveOpenRouterKey()}
              />
            </div>
            <div class="modal-actions">
              <button class="modal-btn modal-btn-primary" id="provider-save-btn" disabled={providerBusy} on:click={saveOpenRouterKey}>
                {providerBusy ? "Saving..." : "Save key & use OpenRouter"}
              </button>
            </div>
          </div>
        {:else}
          <div class="settings-section">
            <div class="settings-section-title">Saved OpenRouter key</div>
            <p class="provider-note">
              {$providerStatus.unlocked ? "Unlocked and ready to use." : "Locked. Unlock it with your master password after each restart."}
            </p>
            <div class="modal-actions">
              {#if !$providerStatus.unlocked}
                <button class="modal-btn modal-btn-secondary" on:click={() => openModal("providerUnlock")}>Unlock</button>
              {/if}
              <button class="modal-btn modal-btn-secondary" id="provider-remove-btn" disabled={providerBusy} on:click={removeOpenRouterKey}>Remove key</button>
            </div>
          </div>
        {/if}

        <div class="settings-section">
          <div class="settings-section-title">Model</div>
          {#if $providerStatus.provider === "openrouter"}
            <label class="connect-label" for="provider-model">OpenRouter model ID</label>
            <input
              id="provider-model"
              class="modal-input"
              list="provider-model-list"
              bind:value={$selectedModel}
              placeholder="openai/gpt-4o-mini"
              autocomplete="off"
              on:change={handleModelChange}
            />
            <datalist id="provider-model-list">
              {#each $availableModels as model (model)}
                <option value={model}></option>
              {/each}
            </datalist>
            <p class="provider-note">
              Type to search the {$availableModels.length} models available to your key. Your choice is remembered on this device.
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
          <div class="settings-section-title">Tool Permissions</div>
          <div class="perm-list" id="perm-list">
            {#if permissions.length === 0}
              <div class="perm-list-empty">No tools registered.</div>
            {:else}
              {#each permissions as tool (tool.name)}
                <div class="perm-item" data-tool={tool.name}>
                  <div class="perm-item-left">
                    <span class="perm-item-icon">{tool.icon}</span>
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
            {/if}
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
