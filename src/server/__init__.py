from flask import Flask

from .config import IO_SANDBOX_DIR, SITE_DIR
from .provider import get_connection
from .routes import register_routes


def create_app():
    app = Flask(__name__, static_folder=None)
    register_routes(app)
    return app


def main():
    import webbrowser

    if not (SITE_DIR / "index.html").exists():
        print("WARNING: the frontend has not been built yet.")
        print("Run: cd src/web && npm install && npm run build")

    app = create_app()
    port = 8080
    url = f"http://localhost:{port}"
    print(f"AI-Central server running at {url}")
    base_url, _api_key, label = get_connection()
    print(f"Proxying {label} at {base_url}")
    print(f"Serving static files from {SITE_DIR}")
    print(f"File workspace: {IO_SANDBOX_DIR}")
    print("Press Ctrl+C to stop.")
    webbrowser.open(url)
    app.run(host="0.0.0.0", port=port, debug=False, use_reloader=False)
