# AI Central

A local AI chatbot that runs entirely on your own machine. It talks to a model
served by [LM Studio](https://lmstudio.ai/), and it can actually *do* things:
read and write files, search your Gmail, look up documentation, check the
weather, and more.

No cloud account, no API keys, no data leaving your computer (except the
websites the tools fetch from).

---

## What you need before you start

| Requirement | Why |
| --- | --- |
| **Python 3.14+** | The backend is written for 3.14 |
| **[uv](https://docs.astral.sh/uv/)** | Installs dependencies and runs the server |
| **Node.js 22.12+ and npm** | Builds the Svelte frontend (Node 20.19+ also works) |
| **[LM Studio](https://lmstudio.ai/)** | Serves the AI model locally |
| A model downloaded in LM Studio | Something with tool-calling support works best |

Check your versions:

```bash
python3 --version   # should print 3.14 or newer
uv --version
node --version
npm --version
```

---

## Step 1 — Start LM Studio's local server

1. Open LM Studio.
2. Download and load a model (the "Chat" tab).
3. Go to the **Developer** / **Local Server** tab and press **Start Server**.
4. Confirm the server address is `http://localhost:1234`.

One setting matters a lot:

- **Disable "Just-in-Time Model Loading"** - otherwise AI Central cannot tell
  which model is loaded and may pick the wrong one.

> CORS does **not** need to be enabled any more. The browser talks to the Flask
> server, and Flask talks to LM Studio, so everything is same-origin from the
> browser's point of view.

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
`/v1` straight to LM Studio on port 1234 (so chat works even without Flask),
and `/api`, `/tools`, and `/environment` to Flask on port 8080. Keep
`server.py` running to use tools, Gmail settings, and file operations.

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
  - `src/lib/tools.js` is the tool registry and permission system.
  - `src/lib/llm.js` builds prompts and parses Gemma-style tool calls.
  - `src/tools/tool-*.js` each register one tool with `registerTool({...})`.
    Every matching file is imported automatically by `src/main.js`.
  - `src/style.css` is the original stylesheet (unchanged).
- **`src/site/`** — generated build output, served by Flask. Don't edit it by
  hand; run `npm run build`.
- **`src/server/`** — the Flask backend.
  - `routes.py` serves the built site, proxies LM Studio, and runs tools.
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
