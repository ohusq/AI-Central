import { writable } from "svelte/store";

const PERMISSIONS_KEY = "ai-central-permissions";
const tools = {};
let permissions = {};

// The permission modal subscribes to this and calls resolvePermission().
export const permissionRequest = writable(null);
let permissionResolve = null;
let permissionToolName = null;

export function loadPermissions() {
  try {
    const data = localStorage.getItem(PERMISSIONS_KEY);
    permissions = data ? JSON.parse(data) : {};
  } catch {
    permissions = {};
  }
}

export function resetPermissions() {
  permissions = {};
  try {
    localStorage.removeItem(PERMISSIONS_KEY);
  } catch {
    // Storage can be disabled; clear in-memory permissions only.
  }
  loadPermissions();
}

function savePermissions() {
  try {
    localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(permissions));
  } catch {
    // Storage can be disabled; permissions then last for this page load.
  }
}

function requestPermission(toolName, args) {
  return new Promise((resolve) => {
    permissionResolve = resolve;
    permissionToolName = toolName;
    const tool = tools[toolName];
    permissionRequest.set({
      toolName,
      description: (tool && tool.description) || "",
      args,
    });
  });
}

export function resolvePermission(decision) {
  if (!permissionResolve) return;
  permissionRequest.set(null);

  if (decision === "once") {
    permissions[permissionToolName] = "session";
    permissionResolve(true);
  } else if (decision === "always") {
    permissions[permissionToolName] = "always";
    savePermissions();
    permissionResolve(true);
  } else {
    permissionResolve(false);
  }

  permissionResolve = null;
  permissionToolName = null;
}

export function registerTool(tool) {
  tools[tool.name] = tool;
}

// Backend tools report failures inside a successful HTTP response, e.g.
// '{"error": "Gmail error: ..."}'. Treat those as failures so the tool chip
// shows an error and the model can retry instead of believing it succeeded.
function toolResultError(result) {
  if (typeof result !== "string") return null;
  const text = result.trim();
  if (text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.error === "string") return parsed.error;
    } catch {
      // Not JSON after all.
    }
  }
  if (/^Error\b/i.test(text)) return text;
  return null;
}

export async function callFlaskTool(name, args, permissionGranted) {
  const body = { name, args };
  if (permissionGranted) body.permission_granted = true;

  const res = await fetch("/tools/execute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error((errData && errData.error) || `Tool execution failed: ${res.status}`);
  }

  const data = await res.json();
  const reportedError = toolResultError(data.result);
  if (reportedError) throw new Error(reportedError);
  return data.result;
}

export function getPermission(name) {
  return permissions[name] || "ask";
}

export function setPermission(name, value) {
  if (value === "ask") {
    delete permissions[name];
  } else {
    permissions[name] = value;
  }
  savePermissions();
}

const DISPLAY_NAMES = {
  gmail_read: "Gmail Read",
  gmail_send: "Gmail Send",
  weather: "Weather",
  wikipedia: "Wikipedia",
  news: "News",
  cppreference: "C++ Reference",
  python_docs: "Python Docs",
  html_css: "HTML/CSS",
  io_operations: "File Operations",
  windows_support: "Windows Support",
  programming_help: "Programming Help",
  shopify_liquid: "Shopify Liquid",
};

const TOOL_CATEGORIES = {
  gmail_read: "communication",
  gmail_send: "communication",
  weather: "research",
  wikipedia: "research",
  news: "research",
  cppreference: "development",
  python_docs: "development",
  html_css: "development",
  programming_help: "development",
  shopify_liquid: "development",
  io_operations: "files",
  windows_support: "files",
};

const CATEGORY_ORDER = [
  { key: "communication", label: "Communication" },
  { key: "research", label: "Research" },
  { key: "development", label: "Development" },
  { key: "files", label: "Files & System" },
  { key: "other", label: "Other" },
];

export function listTools() {
  return Object.keys(tools).map((name) => {
    const tool = tools[name];
    return {
      name,
      displayName: tool.displayName || DISPLAY_NAMES[name] || name,
      icon: tool.icon || "?",
      description: tool.description || "",
      permission: getPermission(name),
      category: TOOL_CATEGORIES[name] || "other",
    };
  });
}

export function listToolGroups() {
  const groups = new Map(
    CATEGORY_ORDER.map((category) => [category.key, { ...category, tools: [] }]),
  );
  for (const tool of listTools()) {
    const key = groups.has(tool.category) ? tool.category : "other";
    groups.get(key).tools.push(tool);
  }
  return [...groups.values()].filter((group) => group.tools.length > 0);
}

export function getSchemas() {
  return Object.values(tools).map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

export async function executeTool(name, args) {
  const tool = tools[name];
  if (!tool) throw new Error(`Unknown tool: ${name}`);

  const permission = getPermission(name);
  if (permission === "never") {
    throw new Error(`Permission denied for ${name} (blocked in settings)`);
  }

  let needsPermission = false;
  if (typeof tool.needsPermission === "function") {
    needsPermission = tool.needsPermission(args);
  } else if (tool.needsPermission) {
    needsPermission = true;
  }

  if (needsPermission && permission !== "always") {
    const granted = await requestPermission(name, args);
    if (!granted) throw new Error(`User denied permission for ${name}`);
  }

  return await tool.execute(args);
}

export function getInfo(name) {
  const tool = tools[name];
  return tool ? { name: tool.name, icon: tool.icon } : null;
}
