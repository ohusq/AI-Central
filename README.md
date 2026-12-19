# AI Central

<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/English-1f6feb?style=for-the-badge" alt="English"></a>
  <a href="docs/README.nl.md"><img src="https://img.shields.io/badge/Nederlands-555555?style=for-the-badge" alt="Nederlands"></a>
  <a href="docs/README.de.md"><img src="https://img.shields.io/badge/Deutsch-555555?style=for-the-badge" alt="Deutsch"></a>
  <a href="docs/README.es.md"><img src="https://img.shields.io/badge/Espa%C3%B1ol-555555?style=for-the-badge" alt="Español"></a>
</p>

AI Central is a small, local-first chat app for talking to an AI model and
letting it use tools. It runs with a model in LM Studio, with a hosted model
through OpenRouter, or — experimentally — with any OpenAI-compatible server
such as Ollama.

The app is a Svelte interface with a Flask backend. Tools can read and write
files, fetch documentation and news, look up weather, search Wikipedia, work
with the Shopify Liquid reference, and read or send Gmail. Tool actions are
shown in the chat, and sensitive operations can be controlled through the
permissions panel.

## Demo

![AI Central start screen](docs/imgs/AI-Central-Demo.png)

The AI Central start screen: conversation list on the left, a rotating local
greeting, and the message box.

## Run the app

### Requirements

- Python 3.14 or newer
- [uv](https://docs.astral.sh/uv/)
- LM Studio with a downloaded model, **or** an OpenRouter API key, **or**
  (experimental) an OpenAI-compatible local server

For normal use, you do not need Node.js or npm. The built frontend is included
in the repository. From the repository root, install the Python dependencies
and start the server:

```bash
cd src
uv sync
uv run python server.py
```

The server opens <http://localhost:8080> in your browser. Press `Ctrl+C` to
stop it.

The server listens on `0.0.0.0:8080` and has no login screen of its own, so
other devices on your network can reach it while it is running. Use it on a
trusted network and keep it behind your firewall if you do not want that.

## First-time setup and providers

The first time you open AI Central, choose LM Studio or OpenRouter and create
a master password for the encrypted credential vault. If you choose OpenRouter,
enter your API key during setup; AI Central saves it in the vault and uses
OpenRouter instead of checking LM Studio. The conversation screen opens once
setup is complete. After a server restart, unlock the vault once with your
master password.

To use LM Studio, set it up as follows:

1. Download and load a model.
2. Open the Developer or Local Server tab.
3. Start the server at `http://localhost:1234`.
4. Turn off Just-in-Time Model Loading. AI Central needs to know which model is
   actually loaded.

You do not need to enable CORS. Requests to LM Studio go through the Flask
server.

To switch providers later, open AI Central's Settings panel and choose
**AI Provider**. All saved credentials share the encrypted vault, protected by
the master password you set during first-time setup. With LM Studio the loaded
model is selected automatically; with OpenRouter you can search the model list
and choose a model ID. Your selected OpenRouter model is remembered in the
browser.

## Experimental: Ollama and other OpenAI-compatible servers

You can point AI Central's local provider slot at Ollama, vLLM, llama.cpp,
LiteLLM, or another server that implements the OpenAI-compatible
`GET /v1/models` and `POST /v1/chat/completions` endpoints. This path is
experimental and has not been tested in production; it was verified against a
mock OpenAI-compatible server, not a real Ollama install.

> **Note:** The Ollama and OpenAI-compatible support is still experimental. If
> it does not work for you or you need a change to an environment variable or
> how requests are routed, please
> [open a GitHub issue](https://github.com/ohusq/AI-Central/issues) and I will
> fix it as soon as possible.

### Why the hosts file cannot do this

A hosts file only maps hostnames to IP addresses. It cannot change ports, so
it cannot redirect `http://localhost:1234` to `http://localhost:11434`. There
are two practical alternatives:

1. **Run Ollama on port 1234** so AI Central's default local URL works:

   ```bash
   OLLAMA_HOST=127.0.0.1:1234 ollama serve
   ```

   On Windows PowerShell:

   ```powershell
   $env:OLLAMA_HOST = "127.0.0.1:1234"
   ollama serve
   ```

   Stop LM Studio's local server first if it is already using port 1234.

2. **Keep Ollama on its normal port and tell AI Central where it is** with the
   `AI_CENTRAL_LOCAL_URL` environment variable. This is the recommended option.

### Point AI Central at a custom local endpoint

Linux and macOS:

```bash
cd src
AI_CENTRAL_LOCAL_URL=http://localhost:11434/v1 uv run python server.py
```

Windows PowerShell:

```powershell
cd src
$env:AI_CENTRAL_LOCAL_URL = "http://localhost:11434/v1"
uv run python server.py
```

The URL can be written with or without `/v1` or a trailing slash; AI Central
normalizes it to the base URL and calls `/v1/models` and
`/v1/chat/completions` on it. If the server requires a bearer token, also set
`AI_CENTRAL_LOCAL_API_KEY`:

```bash
AI_CENTRAL_LOCAL_URL=http://localhost:4000/v1 \
AI_CENTRAL_LOCAL_API_KEY=sk-local \
uv run python server.py
```

The optional API key is read from the environment, sent only to that local
server as an `Authorization: Bearer` header, and never stored in the vault or
sent to the browser. OpenRouter attribution headers are sent only when
OpenRouter is the active provider.

When the override is set, Settings and the welcome screen show the provider as
**OpenAI-compatible** with the configured endpoint, and the model field lets
you pick from the server's `/v1/models` list (or type a model ID). The LM Studio
Just-in-Time Model Loading warning is skipped.

Things to keep in mind:

- Restart the AI Central server after changing the environment variables.
- The model must support tool calling or follow AI Central's tool-call format.
  Tool results vary between models and local servers.
- AI Central still creates its master password vault during onboarding; the
  experimental local endpoint itself does not require an OpenRouter key.

## Frontend development

To work on the Svelte frontend, install Node.js 20.19 or newer and npm. Start
the Flask backend in one terminal:

```bash
cd src
uv run python server.py
```

In another terminal, start Vite:

```bash
cd src/web
npm install
npm run dev
```

Open <http://localhost:5173>. Vite serves the frontend source and forwards
`/v1`, `/api`, `/tools`, and `/environment` to Flask on port 8080. This
development setup is separate from the regular-use Python command above.

To update the frontend served by the regular-use command, build it from
`src/web`:

```bash
cd src/web
npm run build
```

The build replaces the generated files in `src/site/`, which are committed so
the app works without Node.js.

Common checks:

```bash
cd src
uv run ruff check .

cd web
npm run build
```

## Tools and permissions

The assistant has access to these tools:

- file and folder operations inside `src/workspace/`
- weather, Wikipedia, and news
- Python, C++, HTML/CSS (MDN), and general programming reference lookups
- Microsoft Learn documentation search for Windows support questions
- Shopify Liquid documentation lookup
- Gmail inbox search, reading, sending, and replies (Gmail Read and Gmail Send
  share one backend executor)

File tools are confined to `src/workspace/` by default. The workspace folder is
created on first use. The five **Settings → File Access** toggles control read,
write, list, delete, and whether the assistant may follow an outside path that
you explicitly named. All five toggles default to on, and the system prompt
tells the model to stay inside the workspace unless you name another location.

### Tool permissions

Open **Settings → Permissions** to review every registered tool. Tools are
grouped into collapsible categories — Communication, Research, Development,
and Files & System — and only one category is expanded at a time. Clicking an
open category closes it.

Each tool can be set to **Ask**, **Allow**, or **Deny**:

- **Ask** is the default and lets the tool's normal confirmation flow run.
- **Allow** skips the confirmation prompt for that tool.
- **Deny** blocks the tool from running.

When a tool asks for approval in the chat, you can **Deny**, **Allow Once**
(applies to that call only), or **Always Allow** (saves the Allow choice).
**File Operations** and **Gmail Send** prompt before running. If you allow
once, the next call asks again. Other tools run without a prompt; choosing
**Deny** still blocks them.

The **Reset tool permissions** button at the bottom of the Permissions tab
returns every tool to **Ask** and clears saved Allow/Deny choices. It shows an
inline warning with a confirmation step before anything is reset.

## Gmail

Gmail is optional. Searching and reading mail use Gmail's IMAP server, and
sending or replying uses Gmail's SMTP server. Both use the same App Password.

1. Enable 2-Step Verification and IMAP access in your Google Account and Gmail
   settings.
2. Create a Gmail App Password (not your regular account password).
3. Open **Settings → Services → Gmail** in AI Central and click **Connect**.
4. Unlock the vault if prompted, then enter your Gmail address and App
   Password.

The credentials are stored in the same encrypted vault as other secrets.
**Disconnect** removes the saved Gmail credentials from the vault.

If you have not set up a master password yet, choose one under
**Settings → Security**. The vault lives in `src/tool_data/` and must be
unlocked after a server restart.

## Project layout

```text
.
├── README.md              English (main)
├── docs/
│   ├── imgs/
│   │   └── AI-Central-Demo.png
│   ├── README.nl.md       Dutch translation
│   ├── README.de.md       German translation
│   └── README.es.md       Spanish translation
├── SECURITY.md
└── src/
    ├── server.py          Entry point for the Flask server
    ├── pyproject.toml
    ├── server/            Flask app, provider proxy, vault, and tools
    │   ├── __init__.py    App factory and server startup
    │   ├── config.py      Paths and local endpoint configuration
    │   ├── provider.py    LM Studio, OpenRouter, and experimental override
    │   ├── routes.py      HTTP routes and OpenAI-compatible proxy
    │   ├── vault.py       Encrypted credential vault
    │   ├── tools/         Backend tool implementations
    │   └── db/            Bundled Shopify Liquid reference database
    ├── web/               Svelte frontend source
    │   ├── package.json
    │   └── src/
    │       ├── components/
    │       ├── lib/
    │       └── tools/
    ├── site/              Frontend build output; generated by npm run build
    ├── workspace/         Default file sandbox (created on first file use)
    └── tool_data/         Local settings and the encrypted credential vault
```

Conversations and UI preferences live in the browser's `localStorage`. Model
requests go through the Flask backend on port 8080, so the browser never talks
to the model provider directly and API keys never reach the browser. Only the
active provider receives chat data; built-in tools make their own requests to
external services from Flask.

```text
Svelte UI
   │  /v1, /api, /tools
   ▼
Flask server :8080 ──► LM Studio :1234 (default local)
   │               ├──► OpenAI-compatible server (experimental override)
   │               ├──► OpenRouter (https://openrouter.ai/api/v1)
   │               └──► Built-in tools (files, docs, weather, Gmail, …)
   └── Conversations stored in browser localStorage
```

## Adding a tool

Each tool has a Python implementation and a frontend registration.

1. Add a `BaseTool` implementation under `src/server/tools/`.
2. Register it in `TOOL_EXECUTORS` in `src/server/tools/__init__.py`.
3. Add a matching `tool-*.js` registration under `src/web/src/tools/`.
   Frontend discovery is handled automatically by `src/web/src/main.js`.
4. Add the tool's white SVG icon in `src/web/src/lib/toolIcons.js`, plus its
   display name and category in `src/web/src/lib/tools.js`.
5. Mention the tool in the system prompt in `src/web/src/lib/llm.js`.
6. Set `needsPermission: true` on the frontend registration if the tool should
   prompt for approval before running.
7. Build the frontend again from `src/web` with `npm run build`.

Tool frontends use `callFlaskTool` from `src/web/src/lib/tools.js` for the
backend call.

## Troubleshooting

**LM Studio connection fails**

- Confirm the local server is running.
- Confirm the address. The default is `http://localhost:1234`; if
  `AI_CENTRAL_LOCAL_URL` is set in the environment, AI Central uses that
  endpoint instead.
- Load a model and disable Just-in-Time Model Loading.

**Ollama or another OpenAI-compatible server fails**

- Test the endpoint directly, for example
  `curl http://localhost:11434/v1/models`.
- Make sure it implements both `/v1/models` and `/v1/chat/completions`.
- Set `AI_CENTRAL_LOCAL_URL` in the same terminal that starts the server, then
  restart the AI Central server.
- Remember that a hosts file cannot change the port; use the environment
  variable or run Ollama on port 1234.
- If the server needs a token, set `AI_CENTRAL_LOCAL_API_KEY`.

**Tool calls do not work with a custom endpoint**

- Use a model that supports tool/function calling, or one that can follow the
  tool-call instructions in AI Central's system prompt.
- Check that the server's `/v1/models` list includes the exact model ID
  selected in **Settings → AI Provider**.

**Port 8080 is already in use**

Stop the other process using the port. The port is defined in
`src/server/__init__.py`. If you change it, also update the Vite dev proxy in
`src/web/vite.config.js`.

**The page is blank after an update**

Rebuild the frontend:

```bash
cd src/web
npm install
npm run build
```

**The vault is locked**

Open the unlock prompt (or **Settings → Security**) and enter your master
password. It unlocks the OpenRouter key and Gmail credentials together. If you
set up the vault after upgrading, old encrypted credentials are imported
automatically when you use the same master password; otherwise re-enter them
in Settings.

See [SECURITY.md](SECURITY.md) for how to report a security issue.
