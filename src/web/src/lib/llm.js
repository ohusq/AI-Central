import { get } from "svelte/store";
import { envInfo } from "./stores.js";


const SYSTEM_PROMPT =
  "You are a helpful assistant with access to tools. Use tools to gather information or perform actions when needed.";

export function buildSystemPrompt(env) {
  return (
    "You are a LOCAL AI assistant running directly on the user's computer. " +
    "You have real file tools, but file access is confined to the AI Central " +
    "workspace folder unless the user explicitly names another location. " +
    "You can read, write, list, and delete files there.\n\n" +
    "## Available tools\n" +
    "- io_operations: Read, write, list, or delete files. By default these are " +
    "confined to the AI Central workspace folder listed in your environment. " +
    "Use paths relative to that folder (for example notes.txt). " +
    "Use this for ANY file-related request (reading, writing, creating, saving, deleting). " +
    "Only use an absolute path or ~/Desktop/... when the user explicitly named " +
    "that exact location; otherwise stay inside the workspace folder.\n" +
    "- gmail_read: Search your Gmail inbox and read emails. Actions: search_emails (query), read_email (uid), list_unread. Use search_emails, NOT \"search\".\n" +
    "- gmail_send: Send new emails or reply to existing ones. Actions: send_email (to, subject, body), reply (uid, body). Always show the email to the user first and ask permission.\n" +
    "- weather: Get current weather conditions for a location.\n" +
    "- wikipedia: Search Wikipedia.\n" +
    "- cppreference / python_docs / windows_support / programming_help: Documentation lookups.\n" +
    "- shopify_liquid: Search Shopify Liquid documentation for tags, filters, objects, and syntax. Use this for ANY Shopify theme development, Liquid template language, or storefront rendering question.\n\n" +
    "## User environment\n" +
    "- OS: " +
    env.os +
    "\n- Username: " +
    env.username +
    "\n- Home: " +
    env.home +
    "\n- Desktop: " +
    env.desktop +
    "\n- Documents: " +
    env.documents +
    "\n- Downloads: " +
    env.downloads +
    "\n- Workspace: " +
    env.workspace +
    "\n\n" +
    "## File rules\n" +
    "When the user asks you to write, save, create, or store a file, " +
    "you MUST use the io_operations tool with action=\"write\". " +
    "Unless the user explicitly names another location (for example " +
    "\"save it on my Desktop\"), always use a path relative to the Workspace " +
    "folder above and stay inside it. Do not use absolute paths or ~/... on " +
    "your own.\n\n" +
    "## How to call a tool\n" +
    "Output the tool call in exactly this format:\n" +
    '<|tool_call|>call:TOOL_NAME{key1:<|"|>value1<|"|>,key2:<|"|>value2<|"|>}<|tool_call|>\n' +
    "For example, to write a file:\n" +
    '<|tool_call|>call:io_operations{action:<|"|>write<|"|>,path:<|"|>poem.txt<|"|>,content:<|"|>poem text here<|"|>}<|tool_call|>\n' +
    "For example, to search Wikipedia:\n" +
    '<|tool_call|>call:wikipedia{action:<|"|>search<|"|>,query:<|"|>artificial intelligence<|"|>}<|tool_call|>\n' +
    "For example, to read a Wikipedia article:\n" +
    '<|tool_call|>call:wikipedia{action:<|"|>summary<|"|>,query:<|"|>Python (programming language)<|"|>}<|tool_call|>\n' +
    "The system will parse this and execute the tool, then return the result to you.\n\n" +
    "After each tool result, decide if you need more information or can give a complete answer. " +
    "When you have enough information, respond directly.\n\n" +
    "## Email rules\n" +
    "When the user asks to reply to an email or mentions a subject from an email, " +
    "IMMEDIATELY use gmail_read to search for and read that email. Do NOT ask the user for details you can find in the email itself.\n" +
    "After reading the email, immediately write a draft response. " +
    "If the user says to send it (e.g. \"stuur gelijk\", \"send it now\"), use gmail_send right away, do NOT ask again.\n" +
    "If the user did NOT say to send it, show the draft first and ask if they want to send it. " +
    "The system will ask for permission before sending.\n" +
    "Write emails in simple, everyday language. Do not use complex words, em dashes (-- or —), " +
    "fancy vocabulary, or formal business language. Write like a normal person would talk. " +
    "Keep sentences short and clear.\n" +
    "Do NOT use any markdown or formatting in the email body. No bold (**), no italic (*), " +
    "no headings, no bullet points, no code blocks. Write plain text only.\n" +
    "For example, instead of 'I am writing to inquire about...' use 'Can you tell me more about...'"
  );
}

export function getSystemPrompt() {
  const env = get(envInfo);
  return env ? buildSystemPrompt(env) : SYSTEM_PROMPT;
}

export function buildApiMessages(conv) {
  var msgs = [{ role: "system", content: getSystemPrompt() }];
  conv.messages.forEach(function (m) {
    if (m.role === "user") {
      msgs.push({ role: "user", content: m.content });
    } else if (m.role === "assistant") {
      var msg = { role: "assistant" };
      if (m.content) msg.content = m.content;
      else msg.content = null;
      if (m.tool_calls) msg.tool_calls = m.tool_calls;
      msgs.push(msg);
    } else if (m.role === "tool") {
      msgs.push({
        role: "tool",
        tool_call_id: m.tool_call_id,
        content: m.content,
        name: m.name,
      });
    }
  });
  return msgs;
}

export async function callLlm(messages, tools, model) {
  var res = await fetch("/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: model,
      messages: messages,
      tools: tools,
      stream: false,
    }),
  });
  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail =
        (typeof body.error === "string"
          ? body.error
          : body.error?.message || body.detail || "") || "";
    } catch {
      // Keep the status-only message if the body is not JSON.
    }
    throw new Error(
      detail ? `API error ${res.status}: ${detail}` : `API error: ${res.status}`,
    );
  }
  var data = await res.json();
  return data.choices[0].message;
}

// Gemma frequently puts literal line breaks inside a quoted value (a haiku,
// code snippet, etc.). JSON forbids raw control characters in strings, so
// escape them before parsing. Existing backslash escapes are left alone.
function escapeControlCharsInStrings(text) {
  let out = "";
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (inString && ch === "\\") {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString && ch === "\n") {
      out += "\\n";
      continue;
    }
    if (inString && ch === "\r") {
      out += "\\r";
      continue;
    }
    if (inString && ch === "\t") {
      out += "\\t";
      continue;
    }
    out += ch;
  }
  return out;
}

export function parseGemmaToolCalls(text) {
  if (!text) return null;
  if (
    text.indexOf("<|tool_call|>") === -1 &&
    text.indexOf("<|tool_call>") === -1
  )
    return null;
  // Find opening tags: <|tool_call|>call:name  OR  <|tool_call>call:name
  var openRe = /<\|?tool_call\|?>call:(\w+)\{/g;
  var toolCalls = [];
  var clean = "";
  var lastIdx = 0;
  var match;

  while ((match = openRe.exec(text)) !== null) {
    clean += text.slice(lastIdx, match.index);
    var name = match[1];
    var argStart = match.index + match[0].length; // position after '{'

    // Find matching closing brace (handles nested braces)
    var depth = 1;
    var i = argStart;
    while (i < text.length && depth > 0) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}") depth--;
      i++;
    }
    if (depth !== 0) {
      // Unmatched brace — skip
      clean += match[0];
      lastIdx = match.index + match[0].length;
      continue;
    }
    // i is now one past the matching '}'
    var closeIdx = i - 1;

    // Make sure the closing tag follows the closing brace
    var rest = text.slice(closeIdx + 1);
    var closeMatch = rest.match(/^<\|?tool_call\|?>/);
    if (!closeMatch) {
      // No closing tag — skip
      clean += match[0];
      lastIdx = match.index + match[0].length;
      continue;
    }

    // Advance lastIdx past the closing tag
    lastIdx = closeIdx + 1 + closeMatch[0].length;

    // Extract and parse the JSON arguments
    var argsRaw = text.slice(argStart, closeIdx);
    try {
      var argsStr = "{" + argsRaw.replace(/<\|"\|>/g, '"') + "}";
      argsStr = argsStr.replace(/([{,]\s*)(\w+)(\s*:)/g, '$1"$2"$3');
      argsStr = escapeControlCharsInStrings(argsStr);
      JSON.parse(argsStr);
      toolCalls.push({
        id: "call_" + Date.now() + "_" + toolCalls.length,
        type: "function",
        function: { name: name, arguments: argsStr },
      });
    } catch (e) {
      clean += match[0] + argsRaw + "}";
    }
  }

  if (toolCalls.length === 0) return null;
  clean += text.slice(lastIdx);
  return { content: clean || null, tool_calls: toolCalls };
}
