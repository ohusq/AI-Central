import { writable } from "svelte/store";
import { closeModal, openModal } from "./stores.js";

export const gmailStatus = writable({
  loading: true,
  text: "Loading...",
  action: "...",
  connected: false,
  locked: false,
  busy: false,
});

async function postJson(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(data.error || `Request failed: ${res.status}`);
  }
  return data;
}

export async function refreshGmailStatus() {
  gmailStatus.set({
    loading: true,
    text: "Loading...",
    action: "...",
    connected: false,
    locked: false,
    busy: false,
  });

  try {
    const res = await fetch("/api/gmail/status");
    if (!res.ok) throw new Error("Status fetch failed");
    const data = await res.json();

    if (!data.connected) {
      gmailStatus.set({
        loading: false,
        text: "Not connected",
        action: "Connect",
        connected: false,
        locked: false,
        busy: false,
      });
    } else if (data.locked) {
      gmailStatus.set({
        loading: false,
        text: "Locked",
        action: "Unlock",
        connected: true,
        locked: true,
        busy: false,
      });
    } else {
      gmailStatus.set({
        loading: false,
        text: data.email ? `Connected as ${data.email}` : "Connected",
        action: "Disconnect",
        connected: true,
        locked: false,
        busy: false,
      });
    }
  } catch {
    gmailStatus.set({
      loading: false,
      text: "Not connected",
      action: "Connect",
      connected: false,
      locked: false,
      busy: false,
    });
  }
}

export function handleGmailAction() {
  let status;
  gmailStatus.subscribe((value) => (status = value))();
  if (status.action === "Connect") {
    openModal("connect");
  } else if (status.action === "Unlock") {
    openModal("unlock");
  } else if (status.action === "Disconnect") {
    if (!confirm("Disconnect Gmail? This will remove your saved credentials.")) return;
    gmailStatus.update((s) => ({ ...s, busy: true, action: "..." }));
    postJson("/api/gmail/disconnect", {})
      .then(() => refreshGmailStatus())
      .catch(() => refreshGmailStatus());
  }
}

export async function connectGmail({ email, appPassword, masterPassword }) {
  await postJson("/api/gmail/setup", {
    email,
    app_password: appPassword,
    master_password: masterPassword,
  });
  closeModal("connect");
  closeModal("settings");
  refreshGmailStatus();
}

export async function unlockGmail(masterPassword) {
  await postJson("/api/gmail/unlock", { master_password: masterPassword });
  closeModal("unlock");
  refreshGmailStatus();
}
