# AI Central

A local AI chatbot that can talk to a model served by
[LM Studio](https://lmstudio.ai/) on your own machine, or to a hosted model
through [OpenRouter](https://openrouter.ai/). It can actually *do* things:
read and write files, search your Gmail, look up documentation, check the
weather, and more.

With LM Studio, no cloud account or API key is needed and nothing leaves your
computer. With OpenRouter, an encrypted API key is stored on this machine and
chat requests go to OpenRouter. Pick the provider in **Settings → AI Provider**.

---

## What you need before you start

| Requirement | Why |
| --- | --- |
| **Python 3.14+** | The backend is written for 3.14 |
| **[uv](https://docs.astral.sh/uv/)** | Installs dependencies and runs the server |
| **Node.js 22.12+ and npm** | Builds the Svelte frontend (Node 20.19+ also works) |
| **[LM Studio](https://lmstudio.ai/)** and a downloaded model | Serves the model locally (default provider) |
| **or** an [OpenRouter API key](https://openrouter.ai/keys) | Uses a hosted model instead; tool-calling models work best |

Check your versions:

```bash
python3 --version   # should print 3.14 or newer
uv --version
node --version
npm --version
```

---

## Step 1 — Choose a model provider

### LM Studio (default)

1. Open LM Studio.
2. Download and load a model (the "Chat" tab).
3. Go to the **Developer** / **Local Server** tab and press **Start Server**.
4. Confirm the server address is `http://localhost:1234`.
5. **Disable "Just-in-Time Model Loading"** - otherwise AI Central cannot tell
   which model is loaded and may pick the wrong one.

> CORS does **not** need to be enabled. The browser talks to the Flask server,
> and Flask talks to LM Studio, so everything is same-origin from the browser's
> point of view.

### OpenRouter instead

1. Create an API key at <https://openrouter.ai/keys>.
2. Start AI Central, open **Settings** (gear icon) → **AI Provider**.
3. Under **Add an OpenRouter API key**, enter the key and choose a **master
   password**, then click **Save key & use OpenRouter**.
4. In the **Model** section, type or search for a model ID (for example
   `openai/gpt-4o-mini`). Your choice is remembered on this device.

The key is encrypted with your master password and stored in
`src/tool_data/openrouter_key.enc` (git-ignored). It is decrypted in memory only
after you enter the master password, so after every server restart you will be
asked to **Unlock** it. Use **Remove key** in Settings to delete it and switch
back to LM Studio. If you forget the master password, remove the key and add it
again.

You can switch back and forth between LM Studio and OpenRouter at any time in
**Settings → AI Provider**.

---

## Step 2 — Install the project

From the repository root:

```bash
cd src
uv sync                 # Python dependencies
cd web
npm install             # frontend dependencies
npm run build           # writes the built site to src/site/
```

`uv sync` creates `src/.venv` and installs Flask, `requests`, and
`cryptography`. `npm install` installs Svelte, Vite, `marked`, and
`highlight.js`.

You only need to re-run `npm run build` after changing frontend source files.

---

## Step 3 — Run it

```bash
cd src
uv run python server.py
```

Your browser opens automatically. If it does not, go to
**http://localhost:8080**.

Stop the server with `Ctrl+C`.

For frontend development, run `npm run dev` from `src/web` in a second
terminal and open **http://localhost:5173** instead. The dev server proxies
`/v1`, `/api`, `/tools`, and `/environment` to Flask on port 8080, so provider
selection, OpenRouter authentication, and tools all work the same way in dev.
Keep `server.py` running.

---

## Step 4 — Try it out

Type a message and press **Enter** (or click **Send**). Some things to try:

- `What's the weather in London?`
- `Search Wikipedia for the Voyager probes`
- `Write a haiku to haiku.txt` (saved in the AI Central workspace folder)
- `Look up the Python docs for asyncio.gather`
- `What does the Shopify Liquid "money" filter do?`

When a tool needs your approval, a permission dialog appears. You can
**Deny**, **Allow Once**, or **Always Allow**.

### File access

File tools are confined to `src/workspace/` by default. The assistant uses
paths relative to that folder (for example `notes.txt`) and cannot reach
other locations unless you name the exact file or folder in your request
(for example `write it to ~/Desktop/notes.txt`). Use **Settings → File
Access** to turn reading, writing, listing, deleting, or named outside paths
on and off.

---

## Optional — Connect Gmail

AI Central can search, read, and send email through Gmail over IMAP.

1. In Gmail, enable **IMAP** (Settings → Forwarding and POP/IMAP).
2. Create an **App Password** at
   <https://myaccount.google.com/apppasswords>.
3. In AI Central, open **Settings** (gear icon) → **Services** → **Gmail** →
   **Connect**.
4. Enter your Gmail address, the 16-character app password, and choose a
   **master password**.

Your credentials are encrypted with your master password and stored in
`src/tool_data/gmail_credentials.enc` (which is git-ignored). On the next start
you will be asked for the master password to unlock Gmail.

---

## How it fits together

```mermaid
flowchart LR
    B[Browser UI<br/>Svelte] -->|chat + tools| F[Flask server<br/>localhost:8080]
    F -->|chat proxy| L[LM Studio<br/>localhost:1234]
    F -->|chat proxy + Bearer key| O[OpenRouter<br/>openrouter.ai/api/v1]
    F --> T[Tools<br/>src/server/tools]
    T --> W[Web APIs<br/>weather, docs, news]
    T --> D[(Shopify Liquid DB)]
    T --> G[Gmail IMAP]
    T --> FS[Local files]
```

- **`src/web/`** — the Svelte frontend source.
  - `src/App.svelte` sets up the page and mounts the modals.
  - `src/components/` holds the sidebar, chat view, message bubbles, and
    dialogs.
  - `src/lib/chat.js` owns conversations, streaming, retries, and tool loops.
  - `src/lib/provider.js` holds provider status, model choice, and API-key actions.
  - `src/lib/tools.js` is the tool registry and permission system.
  - `src/lib/llm.js` builds prompts and parses Gemma-style tool calls.
  - `src/tools/tool-*.js` each register one tool with `registerTool({...})`.
    Every matching file is imported automatically by `src/main.js`.
  - `src/style.css` is the original stylesheet (unchanged).
- **`src/site/`** — generated build output, served by Flask. Don't edit it by
  hand; run `npm run build`.
- **`src/server/`** — the Flask backend.
  - `routes.py` serves the built site, proxies the active model provider, and runs tools.
  - `provider.py` selects the provider, stores the encrypted OpenRouter key, and builds authenticated API requests.
  - `tools/` contains one class per tool, all registered in `tools/__init__.py`.
  - `helpers.py` has shared HTTP, HTML-cleaning, and path helpers.
  - `db/shopify_liquid.db` is a searchable SQLite copy of the Liquid docs (June 2026).

---

## Adding your own tool

A tool has two halves: a Python executor and a frontend registration.

**1. Backend** — create `src/server/tools/my_tool.py`:

```python
from .base import BaseTool


class MyTool(BaseTool):
    name = "my_tool"
    description = "Does something useful."

    def execute(self, args):
        return "hello from my tool"
```

Register it in `src/server/tools/__init__.py` by adding it to the list passed to
`TOOL_EXECUTORS`.

**2. Frontend** — create `src/web/src/tools/tool-my_tool.js`:

```javascript
import { callFlaskTool, registerTool } from "../lib/tools.js";

registerTool({
  name: "my_tool",
  description: "Does something useful.",
  icon: "\u2699",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "What to look up" },
    },
    required: ["query"],
  },
  execute: async function (args) {
    return await callFlaskTool("my_tool", args);
  },
});
```

No script tag or import list is needed: `src/main.js` automatically imports
every `tool-*.js` file in that directory. Then rebuild with `npm run build`.

Finally, mention the tool in the system prompt in `src/web/src/lib/llm.js`
(`buildSystemPrompt`) so the model knows it exists.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Cannot connect to LM Studio" | Start the local server in LM Studio, and make sure `server.py` is running |
| "No model available from OpenRouter" | Check your key's credit limit and model access, and pick another model in Settings |
| "OpenRouter is locked" | Open Settings (or the unlock prompt) and enter your master password |
| "OpenRouter rejected that API key" | Copy the key again from <https://openrouter.ai/keys> |
| "No model loaded" | Load a model in LM Studio |
| "Please disable Just-in-Time Model Loading" | Turn that option off in LM Studio |
| Port 8080 already in use | Stop the other process, or change `port` in `src/server/__init__.py` |
| Blank page after pulling changes | Run `cd src/web && npm install && npm run build` |
| Gmail says "locked" | Open Settings and unlock with your master password |

---

## Useful commands

```bash
cd src
uv sync                 # install / update Python dependencies
uv run python server.py # start the app
uv run ruff check .     # lint the Python code

cd src/web
npm install             # install frontend dependencies
npm run dev             # dev server on :5173 (requires server.py on :8080)
npm run build           # rebuild src/site/
```
