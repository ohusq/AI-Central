import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SITE_DIR = BASE_DIR / "site"
WEB_DIR = BASE_DIR / "web"
WORKSPACE_DIR = BASE_DIR.parent
# File tools are confined to this folder unless the user explicitly asks for
# another location (and allowed it in Settings).
IO_SANDBOX_DIR = BASE_DIR / "workspace"
LM_STUDIO_URL = "http://localhost:1234"

# Experimental: point the local OpenAI-compatible slot at Ollama or another
# router instead of LM Studio. Read at request time so environment changes
# are picked up without editing the source.
LOCAL_URL_ENV = "AI_CENTRAL_LOCAL_URL"
LOCAL_KEY_ENV = "AI_CENTRAL_LOCAL_API_KEY"


def configured_local_url():
    raw = (os.environ.get(LOCAL_URL_ENV) or "").strip()
    return raw or LM_STUDIO_URL


def configured_local_api_key():
    return (os.environ.get(LOCAL_KEY_ENV) or "").strip()


_USER_FOLDERS = {
    "desktop": Path.home() / "Desktop",
    "documents": Path.home() / "Documents",
    "downloads": Path.home() / "Downloads",
}
