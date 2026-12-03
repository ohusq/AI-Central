"""Model provider selection and OpenRouter API key storage.

LM Studio stays the default. OpenRouter uses the same OpenAI-compatible wire
format, so both providers are hidden behind the /v1 proxy routes. The API key
is encrypted at rest with a master password and only ever kept in memory while
the server is running.
"""

import json
import os

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

from .config import BASE_DIR, LM_STUDIO_URL

OPENROUTER_URL = "https://openrouter.ai/api/v1"
PROVIDERS = ("lmstudio", "openrouter")
SETTINGS_FILE = BASE_DIR / "tool_data" / "provider_settings.json"
KEY_FILE = BASE_DIR / "tool_data" / "openrouter_key.enc"

_cached_key = None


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


def get_connection():
    """Return (base_url, api_key, label) for the active provider."""
    provider = get_provider()
    if provider == "openrouter":
        return OPENROUTER_URL, _cached_key, "OpenRouter"
    return LM_STUDIO_URL, None, "LM Studio"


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
    return KEY_FILE.exists()


def is_unlocked():
    return _cached_key is not None


def key_hint():
    if not has_key():
        return ""
    if _cached_key and len(_cached_key) > 12:
        return f"sk-or-...{_cached_key[-4:]}"
    return "saved (locked)"


def _derive_key(master_password, salt):
    from base64 import urlsafe_b64encode

    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        iterations=600000,
        salt=salt,
        length=32,
    )
    return urlsafe_b64encode(kdf.derive(master_password.encode()))


def save_key(api_key, master_password):
    global _cached_key
    salt = os.urandom(16)
    token = Fernet(_derive_key(master_password, salt)).encrypt(api_key.encode())
    KEY_FILE.parent.mkdir(parents=True, exist_ok=True)
    KEY_FILE.write_bytes(salt + token)
    _cached_key = api_key
    set_provider("openrouter")


def unlock(master_password):
    global _cached_key
    data = KEY_FILE.read_bytes()
    f = Fernet(_derive_key(master_password, data[:16]))
    _cached_key = f.decrypt(data[16:]).decode()
    return _cached_key


def clear_key():
    global _cached_key
    _cached_key = None
    if KEY_FILE.exists():
        KEY_FILE.unlink()
    if get_provider() == "openrouter":
        set_provider("lmstudio")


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
