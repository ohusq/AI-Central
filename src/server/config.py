from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SITE_DIR = BASE_DIR / "site"
WEB_DIR = BASE_DIR / "web"
WORKSPACE_DIR = BASE_DIR.parent
# File tools are confined to this folder unless the user explicitly asks for
# another location (and allowed it in Settings).
IO_SANDBOX_DIR = BASE_DIR / "workspace"
LM_STUDIO_URL = "http://localhost:1234"

_USER_FOLDERS = {
    "desktop": Path.home() / "Desktop",
    "documents": Path.home() / "Documents",
    "downloads": Path.home() / "Downloads",
}
