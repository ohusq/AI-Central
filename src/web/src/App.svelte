<script>
  import { onMount } from "svelte";
  import { hasMessages, openModal } from "./lib/stores.js";
  import { initChat } from "./lib/chat.js";
  import { refreshGmailStatus } from "./lib/gmail.js";
  import { refreshProviderStatus } from "./lib/provider.js";
  import ChatView from "./components/ChatView.svelte";
  import ConnectModal from "./components/ConnectModal.svelte";
  import PermissionModal from "./components/PermissionModal.svelte";
  import ProviderUnlockModal from "./components/ProviderUnlockModal.svelte";
  import SettingsModal from "./components/SettingsModal.svelte";
  import Sidebar from "./components/Sidebar.svelte";
  import UnlockModal from "./components/UnlockModal.svelte";

  onMount(initChat);

  $: document.body.classList.toggle("sent", $hasMessages);

  function showSettings() {
    refreshGmailStatus();
    refreshProviderStatus();
    openModal("settings");
  }
</script>

<Sidebar />

<button class="settings-btn" id="settings-btn" title="Settings" on:click={showSettings}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.32 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/>
      </svg>
</button>

<div class="main-container">
  <ChatView />
</div>

<PermissionModal />
<SettingsModal />
<UnlockModal />
<ProviderUnlockModal />
<ConnectModal />
