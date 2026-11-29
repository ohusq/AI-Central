<script>
  import { closeModal, modals } from "../lib/stores.js";
  import { gmailStatus, handleGmailAction } from "../lib/gmail.js";
  import { listTools, setPermission } from "../lib/tools.js";
  import { ioSettings, setIoSetting } from "../lib/ioSettings.js";

  let tab = "services";
  let permissions = [];

  const ioOptions = [
    { key: "read", label: "Read files", desc: "Let the assistant open files inside the workspace" },
    { key: "write", label: "Write files", desc: "Let the assistant create or overwrite files" },
    { key: "list", label: "List folders", desc: "Let the assistant browse the workspace" },
    { key: "delete", label: "Delete files", desc: "Let the assistant remove files or folders" },
    { key: "outside", label: "Allow named outside paths", desc: "Allow exact files or folders you mention, e.g. your Desktop" },
  ];

  $: if ($modals.settings && tab === "permissions") loadPermissions();

  function loadPermissions() {
    permissions = listTools();
  }

  function updatePermission(name, value) {
    setPermission(name, value);
    loadPermissions();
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
      <button class="settings-tab" data-tab="services" class:active={tab === "services"} on:click={() => (tab = "services")}>Services</button>
      <button class="settings-tab" data-tab="permissions" class:active={tab === "permissions"} on:click={() => (tab = "permissions")}>Permissions</button>
      <button class="settings-tab" data-tab="files" class:active={tab === "files"} on:click={() => (tab = "files")}>File Access</button>
    </div>
    <div class="modal-body">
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
