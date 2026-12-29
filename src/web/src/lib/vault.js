import { get, writable } from "svelte/store";
import { closeModal } from "./stores.js";

// One status store for every saved secret. The old per-service status flags
// (provider unlocked / Gmail unlocked) are now views of this single vault.
export const vaultStatus = writable({
  loading: true,
  configured: false,
  unlocked: false,
  services: {
    openrouter: { configured: false, unlocked: false },
    gmail: { configured: false, unlocked: false },
  },
  keyHint: "",
  gmailEmail: "",
  pendingLegacy: [],
  error: "",
});

async function postJson(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const error = new Error(data.error || `Request failed: ${res.status}`);
    error.data = data;
    throw error;
  }
  return data;
}

export async function refreshVaultStatus() {
  vaultStatus.update((s) => ({ ...s, loading: true }));
  try {
    const res = await fetch("/api/vault/status");
    if (!res.ok) throw new Error("Could not read the vault status");
    const data = await res.json();
    vaultStatus.set({ loading: false, ...data, error: "" });
    return data;
  } catch (err) {
    vaultStatus.set({
      loading: true,
      configured: false,
      unlocked: false,
      services: {
        openrouter: { configured: false, unlocked: false },
        gmail: { configured: false, unlocked: false },
      },
      keyHint: "",
      gmailEmail: "",
      pendingLegacy: [],
      error:
        err instanceof TypeError
          ? "Could not reach the AI Central server on port 8080. Make sure it is running, then reopen Settings."
          : err.message || "Could not reach the AI Central server",
    });
    return get(vaultStatus);
  }
}

export async function setupVault(masterPassword) {
  const result = await postJson("/api/vault/setup", {
    masterPassword,
  });
  await refreshVaultStatus();
  return result;
}

export async function unlockVault(masterPassword) {
  const result = await postJson("/api/vault/unlock", {
    masterPassword,
  });
  await refreshVaultStatus();
  closeModal("vaultUnlock");
  return result;
}

export async function lockVault() {
  const result = await postJson("/api/vault/lock", {});
  await refreshVaultStatus();
  return result;
}

export async function changeVaultPassword(currentPassword, newPassword) {
  const result = await postJson("/api/vault/password", {
    currentPassword,
    newPassword,
  });
  await refreshVaultStatus();
  return result;
}
