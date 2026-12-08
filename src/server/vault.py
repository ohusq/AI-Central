"""One encrypted vault for every secret AI Central keeps on disk.

A single master password protects a single file (``tool_data/vault.enc``).
Unlocking it once per server start makes all saved credentials available in
memory; locking it forgets them again. A small plaintext manifest remembers
only the *names* of saved secrets so the UI can tell which services are set up
while the vault is still locked. No secret value is ever written in cleartext.
"""

import json
import os
from base64 import urlsafe_b64encode
from hmac import compare_digest

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.hmac import HMAC
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

from .config import BASE_DIR

VAULT_FILE = BASE_DIR / "tool_data" / "vault.enc"
MANIFEST_FILE = BASE_DIR / "tool_data" / "vault_manifest.json"

# Files used by the old per-service encryption. They are read once when the
# vault is first created and removed once their contents have been imported.
LEGACY_KEY_FILE = BASE_DIR / "tool_data" / "openrouter_key.enc"
LEGACY_GMAIL_FILE = BASE_DIR / "tool_data" / "gmail_credentials.enc"

# Secret names are generic: any future service can store values here too.
OPENROUTER_KEY = "openrouter.api_key"
GMAIL_EMAIL = "gmail.email"
GMAIL_APP_PASSWORD = "gmail.app_password"

_MAGIC = b"AICVAULT"
_VERSION = 1
_SALT_SIZE = 16
_VERIFIER_SIZE = 32
_HEADER = len(_MAGIC) + 1
_ITERATIONS = 600_000
_VERIFIER_LABEL = b"ai-central-vault-v1"

_secrets: dict[str, str] | None = None
_key: bytes | None = None
_salt: bytes | None = None


class VaultError(Exception):
    """Base class for vault problems."""


class InvalidPasswordError(VaultError):
    """The master password could not open the vault."""


class VaultLockedError(VaultError):
    """The vault must be unlocked before secrets can be read or changed."""


def _derive_key(master_password: str, salt: bytes) -> bytes:
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        iterations=_ITERATIONS,
        salt=salt,
        length=32,
    )
    return urlsafe_b64encode(kdf.derive(master_password.encode()))


def _verifier(key: bytes) -> bytes:
    """A fixed HMAC used to check a password without decrypting the vault."""
    h = HMAC(key, hashes.SHA256())
    h.update(_VERIFIER_LABEL)
    return h.finalize()


def _read_manifest() -> list[str]:
    try:
        data = json.loads(MANIFEST_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    names = data.get("names", []) if isinstance(data, dict) else []
    return [name for name in names if isinstance(name, str)]


def _write_manifest() -> None:
    MANIFEST_FILE.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_FILE.write_text(
        json.dumps({"names": sorted(_secrets or {})}), encoding="utf-8"
    )


def _persist() -> None:
    """Re-encrypt the in-memory secrets and write them to the vault file."""
    if _secrets is None or _key is None or _salt is None:
        raise VaultLockedError("Unlock the vault first")
    token = Fernet(_key).encrypt(json.dumps(_secrets).encode())
    payload = (
        _MAGIC
        + bytes([_VERSION])
        + _salt
        + _verifier(_key)
        + token
    )
    VAULT_FILE.parent.mkdir(parents=True, exist_ok=True)
    temporary = VAULT_FILE.with_name(VAULT_FILE.name + ".tmp")
    temporary.write_bytes(payload)
    temporary.replace(VAULT_FILE)
    _write_manifest()


def create(master_password: str, secrets: dict[str, str] | None = None) -> None:
    """Replace the vault with a new one holding *secrets*."""
    global _secrets, _key, _salt
    if len(master_password) < 4:
        raise ValueError("Master password must be at least 4 characters")
    _salt = os.urandom(_SALT_SIZE)
    _key = _derive_key(master_password, _salt)
    _secrets = dict(secrets or {})
    _persist()


def _read_header() -> tuple[bytes, bytes, bytes]:
    data = VAULT_FILE.read_bytes()
    if data[: len(_MAGIC)] != _MAGIC:
        raise VaultError("Unrecognized vault file")
    if len(data) < _HEADER + _SALT_SIZE + _VERIFIER_SIZE:
        raise VaultError("Corrupt vault file")
    if data[len(_MAGIC)] != _VERSION:
        raise VaultError("Unsupported vault version")
    start = _HEADER
    salt = data[start : start + _SALT_SIZE]
    verifier = data[start + _SALT_SIZE : start + _SALT_SIZE + _VERIFIER_SIZE]
    token = data[start + _SALT_SIZE + _VERIFIER_SIZE :]
    return salt, verifier, token


def unlock(master_password: str) -> dict[str, str]:
    """Verify the password, decrypt the vault and cache its secrets in memory."""
    global _secrets, _key, _salt
    salt, verifier, token = _read_header()
    key = _derive_key(master_password, salt)
    if not compare_digest(verifier, _verifier(key)):
        raise InvalidPasswordError("Incorrect master password")
    try:
        secrets = json.loads(Fernet(key).decrypt(token).decode())
    except Exception as exc:
        raise InvalidPasswordError("Incorrect master password") from exc
    if not isinstance(secrets, dict) or not all(
        isinstance(k, str) and isinstance(v, str) for k, v in secrets.items()
    ):
        raise VaultError("Corrupt vault contents")
    _salt, _key, _secrets = salt, key, secrets
    return dict(secrets)


def check_password(master_password: str) -> bool:
    """Return whether *master_password* opens the vault on disk."""
    if not is_configured():
        return False
    salt, verifier, _token = _read_header()
    return compare_digest(verifier, _verifier(_derive_key(master_password, salt)))


def change_password(current_password: str, new_password: str) -> None:
    """Re-encrypt the same secrets under a new master password."""
    if _secrets is None:
        raise VaultLockedError("Unlock the vault first")
    if not check_password(current_password):
        raise InvalidPasswordError("Incorrect master password")
    create(new_password, dict(_secrets))


def lock() -> None:
    """Forget all secrets held in memory."""
    global _secrets, _key, _salt
    _secrets = None
    _key = None
    _salt = None


def is_configured() -> bool:
    return VAULT_FILE.exists()


def is_unlocked() -> bool:
    return _secrets is not None


def list_names() -> list[str]:
    """Names of saved secrets, available even while the vault is locked."""
    if _secrets is not None:
        return sorted(_secrets)
    return sorted(dict.fromkeys(_read_manifest()))


def has(name: str) -> bool:
    return name in list_names()


def get_secret(name: str, default: str | None = None) -> str | None:
    if _secrets is None:
        raise VaultLockedError("Unlock the vault first")
    return _secrets.get(name, default)


def set_secret(name: str, value: str) -> None:
    if _secrets is None:
        raise VaultLockedError("Unlock the vault first")
    _secrets[name] = value
    _persist()


def update_secrets(values: dict[str, str]) -> None:
    if _secrets is None:
        raise VaultLockedError("Unlock the vault first")
    _secrets.update(values)
    _persist()


def delete_secret(name: str) -> None:
    if _secrets is None:
        raise VaultLockedError("Unlock the vault first")
    if name in _secrets:
        del _secrets[name]
        _persist()


def status() -> dict:
    return {
        "configured": is_configured(),
        "unlocked": is_unlocked(),
        "names": list_names(),
    }


def _legacy_read(path, master_password: str) -> str:
    """Decrypt one of the old per-service credential files."""
    data = path.read_bytes()
    key = _derive_key(master_password, data[:16])
    return Fernet(key).decrypt(data[16:]).decode()


def import_legacy(master_password: str) -> tuple[dict[str, str], list]:
    """Read what the old encrypted files contain, if this password opens them."""
    secrets: dict[str, str] = {}
    sources = []

    if LEGACY_KEY_FILE.exists():
        try:
            value = _legacy_read(LEGACY_KEY_FILE, master_password).strip()
            try:
                parsed = json.loads(value)
            except ValueError:
                parsed = value
            if isinstance(parsed, dict):
                value = parsed.get("api_key") or parsed.get("key") or ""
            else:
                value = parsed if isinstance(parsed, str) else ""
            if not isinstance(value, str) or not value:
                raise ValueError("empty API key")
            secrets[OPENROUTER_KEY] = value
            sources.append(LEGACY_KEY_FILE)
        except Exception:
            pass

    if LEGACY_GMAIL_FILE.exists():
        try:
            creds = json.loads(_legacy_read(LEGACY_GMAIL_FILE, master_password))
            email = creds["email"]
            app_password = creds["app_password"]
            if not email or not app_password:
                raise ValueError("incomplete Gmail credentials")
            secrets[GMAIL_EMAIL] = email
            secrets[GMAIL_APP_PASSWORD] = app_password
            sources.append(LEGACY_GMAIL_FILE)
        except Exception:
            pass

    return secrets, sources


def initialize(master_password: str) -> list[str]:
    """Create the vault, migrating old files that this password can open."""
    secrets, sources = import_legacy(master_password)
    create(master_password, secrets)
    for path in sources:
        try:
            path.unlink()
        except OSError:
            pass
    return sorted(secrets)


def legacy_pending() -> list[str]:
    """Human-readable labels for old files that still need to be re-entered."""
    pending = []
    if LEGACY_KEY_FILE.exists():
        pending.append("OpenRouter API key")
    if LEGACY_GMAIL_FILE.exists():
        pending.append("Gmail credentials")
    return pending
