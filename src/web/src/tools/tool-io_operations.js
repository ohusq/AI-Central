import { get } from "svelte/store";
import { callFlaskTool, registerTool } from "../lib/tools.js";
import { ioSettings } from "../lib/ioSettings.js";

registerTool({
  name: "io_operations",
  description:
    "Read, write, list, or delete files inside the AI Central workspace folder. " +
    "Use paths relative to that folder (e.g. notes.txt). Only use an absolute " +
    "path or ~/Desktop/... when the user explicitly named that exact location.",
  icon: "\uD83D\uDCC1",
  requiresPermission: true,
  parameters: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: ["read", "write", "list", "delete"],
        description:
          "Operation to perform: read (file content), write (create/overwrite), list (directory contents), delete (file or empty directory)",
      },
      path: {
        type: "string",
        description:
          'Path relative to the workspace folder (e.g. "notes.txt"). Absolute paths and ~/... are only for locations the user explicitly mentioned.',
      },
      content: {
        type: "string",
        description: "Content to write (only for write action)",
      },
    },
    required: ["action", "path"],
  },
  execute: async function (args) {
    const settings = get(ioSettings);
    const action = String(args.action || "").toLowerCase();
    if (Object.prototype.hasOwnProperty.call(settings, action) && !settings[action]) {
      throw new Error(`File ${action} is disabled in Settings.`);
    }
    return await callFlaskTool(
      "io_operations",
      { ...args, allow_outside: settings.outside },
      true,
    );
  },
});
