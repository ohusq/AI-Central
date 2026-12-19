"""Model provider selection and the OpenRouter API key.

LM Studio stays the default. OpenRouter uses the same OpenAI-compatible wire
format, so both providers are hidden behind the /v1 proxy routes. The API key
lives in the shared encrypted vault (see ``server.vault``) and is never stored
in a provider-specific file or sent to the browser.

Experimental: setting ``AI_CENTRAL_LOCAL_URL`` points the local
OpenAI-compatible slot at another server (for example Ollama at
``http://localhost:11434/v1``). An optional ``AI_CENTRAL_LOCAL_API_KEY`` is sent
to that server as a Bearer token. This path is untested in production.
"""

import json
import os

from . import vault
from .config import (
    BASE_DIR,
    LM_STUDIO_URL,
    LOCAL_URL_ENV,
    configured_local_api_key,
    configured_local_url,
)

OPENROUTER_URL = "https://openrouter.ai/api/v1"
PROVIDERS = ("lmstudio", "openrouter")
SETTINGS_FILE = BASE_DIR / "tool_data" / "provider_settings.json"
API_KEY_SECRET = vault.OPENROUTER_KEY


def _normalize_base_url(url):
    base = url.strip().rstrip("/")
    if base.endswith("/v1"):
        base = base[:-3].rstrip("/")
    return base or LM_STUDIO_URL


def local_url():
    """Normalized base URL for the local OpenAI-compatible server."""
    return _normalize_base_url(configured_local_url())


def is_custom_local():
    """True when AI_CENTRAL_LOCAL_URL overrides the default LM Studio URL."""
    return bool((os.environ.get(LOCAL_URL_ENV) or "").strip())


def _read_settings():
    try:
        data = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"provider": "lmstudio"}
    if data.get("provider") not in PROVIDERS:
        return {"provider": "lmstudio"}
    return data


def _write_settings(data):
    SETTINGS_FILE.parent.mkdir(parents=True, exist_ok=True)
    SETTINGS_FILE.write_text(json.dumps(data), encoding="utf-8")


def get_provider():
    return _read_settings().get("provider", "lmstudio")


def set_provider(provider):
    if provider not in PROVIDERS:
        raise ValueError(f"Unknown provider: {provider}")
    settings = _read_settings()
    settings["provider"] = provider
    _write_settings(settings)


def get_api_key():
    """Return the OpenRouter key from the unlocked vault, if there is one."""
    if not vault.is_unlocked():
        return None
    return vault.get_secret(API_KEY_SECRET)


def get_connection():
    """Return (base_url, api_key, label) for the active provider."""
    if get_provider() == "openrouter":
        return OPENROUTER_URL, get_api_key(), "OpenRouter"
    api_key = configured_local_api_key() or None
    if is_custom_local():
        return local_url(), api_key, "OpenAI-compatible server"
    return LM_STUDIO_URL, api_key, "LM Studio"


def api_path(path):
    """OpenAI-style paths (/models) need /v1 on LM Studio, not on OpenRouter."""
    if get_provider() == "lmstudio" and not path.startswith("/v1/"):
        return "/v1" + path
    return path


def build_request(path, body=None, method="GET"):
    import urllib.request

    base_url, api_key, _label = get_connection()
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(base_url + api_path(path), data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if api_key:
        req.add_header("Authorization", f"Bearer {api_key}")
    # Attribution headers are OpenRouter-specific; other compatible servers
    # (Ollama, vLLM, local routers) should only receive standard headers.
    if get_provider() == "openrouter":
        req.add_header("HTTP-Referer", "http://localhost:8080")
        req.add_header("X-Title", "AI Central")
        req.add_header("X-OpenRouter-Title", "AI Central")
    return req


def describe_error(kind, error):
    base_url, _api_key, label = get_connection()
    if kind == "http":
        return f"{label} error: {error.code}"
    if kind == "url":
        return f"Cannot reach {label} at {base_url}: {error.reason}"
    return str(error)


def has_key():
    return vault.has(API_KEY_SECRET)


def is_unlocked():
    return vault.is_unlocked()


def key_hint():
    if not has_key():
        return ""
    key = get_api_key()
    if key and len(key) > 12:
        return f"sk-or-...{key[-4:]}"
    return "saved (locked)"


def set_key(api_key):
    """Save the key in the unlocked vault and make OpenRouter active."""
    vault.set_secret(API_KEY_SECRET, api_key)
    set_provider("openrouter")


def clear_key():
    """Remove the key from the vault and fall back to LM Studio if needed."""
    if vault.is_unlocked():
        vault.delete_secret(API_KEY_SECRET)
    if get_provider() == "openrouter":
        set_provider("lmstudio")


def unlock(master_password):
    """Compatibility wrapper: unlock the shared vault."""
    return vault.unlock(master_password)


def verify_key(api_key):
    """Return an error message if the key is rejected, otherwise None.

    The models endpoint is public, so use the key metadata endpoint instead.
    Network problems do not block saving the key; the user can still try it.
    """
    import urllib.error
    import urllib.request

    req = urllib.request.Request(
        OPENROUTER_URL + "/key",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15):
            return None
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            return "OpenRouter rejected that API key. Check it and try again."
        return None
    except Exception:
        return None
