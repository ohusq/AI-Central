import { writable } from "svelte/store";

const STORAGE_KEY = "ai-central-io-settings";

const DEFAULTS = {
  read: true,
  write: true,
  list: true,
  delete: true,
  // Explicit paths outside the workspace are allowed, but only when the user
  // actually names a location. The model is instructed to use the sandbox by
  // default; this toggle lets you turn outside access off completely.
  outside: true,
};

export const ioSettings = writable({ ...DEFAULTS });

export function loadIoSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      ioSettings.set({ ...DEFAULTS, ...saved });
    }
  } catch {
    ioSettings.set({ ...DEFAULTS });
  }
}

export function setIoSetting(key, value) {
  ioSettings.update((current) => {
    const next = { ...current, [key]: value };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Settings still apply for this page load if storage is unavailable.
    }
    return next;
  });
}
