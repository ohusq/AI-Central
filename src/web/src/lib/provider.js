import { get, writable } from "svelte/store";
import { modelName } from "./stores.js";

const MODEL_KEY = "ai-central-model";

const LOCAL_URL_FALLBACK = "http://localhost:1234";

// Credential status lives in vault.js. This store only tracks the active
// provider, experimental local endpoint info, and model discovery errors.
export const providerStatus = writable({
  loading: true,
  provider: "lmstudio",
  customLocal: false,
  localUrl: LOCAL_URL_FALLBACK,
  error: "",
});

export const availableModels = writable([]);
export const selectedModel = writable(localStorage.getItem(MODEL_KEY) || "");

modelName.set(get(selectedModel));

export function saveSelectedModel(id) {
  selectedModel.set(id);
  modelName.set(id);
  try {
    if (id) localStorage.setItem(MODEL_KEY, id);
    else localStorage.removeItem(MODEL_KEY);
  } catch {
    // Storage can be disabled; the choice still applies for this page load.
  }
}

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

export async function refreshProviderStatus() {
  providerStatus.update((s) => ({ ...s, loading: true }));
  try {
    const res = await fetch("/api/provider/status");
    if (!res.ok) throw new Error("Could not read the provider settings");
    const data = await res.json();
    providerStatus.set({
      loading: false,
      provider: data.provider,
      customLocal: !!data.customLocal,
      localUrl: data.localUrl || LOCAL_URL_FALLBACK,
      error: "",
    });
    return data;
  } catch (err) {
    providerStatus.set({
      loading: false,
      provider: "lmstudio",
      customLocal: false,
      localUrl: LOCAL_URL_FALLBACK,
      // A TypeError here means fetch never reached the server (browser tab
      // outlived the backend, wrong port, ...). Its raw message differs per
      // browser ("NetworkError when attempting to fetch resource." in
      // Firefox), so show an actionable one instead.
      error:
        err instanceof TypeError
          ? "Could not reach the AI Central server on port 8080. Make sure it is running (uv run python server.py), then reopen Settings."
          : err.message || "Could not reach the AI Central server",
    });
    return get(providerStatus);
  }
}

export async function loadAvailableModels() {
  const res = await fetch("/v1/models");
  let data;
  try {
    data = await res.json();
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error("Bad news, the JSON from the API is not valid. Check the console (F12) for details.");
    }
    throw err;
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  const models = (data.data || [])
    .map((m) => (typeof m === "string" ? m : m.id))
    .filter(Boolean);
  availableModels.set(models);
  return models;
}

export async function setupOpenRouter(apiKey) {
  const result = await postJson("/api/provider/setup", { apiKey });
  await refreshProviderStatus();
  return result;
}

export async function selectProvider(name) {
  const result = await postJson("/api/provider/select", { provider: name });
  await refreshProviderStatus();
  return result;
}

export async function clearOpenRouterKey() {
  const result = await postJson("/api/provider/clear", {});
  saveSelectedModel("");
  availableModels.set([]);
  await refreshProviderStatus();
  return result;
}
