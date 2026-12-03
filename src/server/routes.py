import json
import os
from pathlib import Path

from flask import Response, jsonify, request, send_from_directory, stream_with_context

from . import provider
from .config import IO_SANDBOX_DIR, SITE_DIR, WEB_DIR
from .helpers import provider_request
from .tools import TOOL_EXECUTORS


def register_routes(app):

    @app.route("/environment", methods=["GET"])
    def get_environment():
        home = Path.home()
        return jsonify({
            "os": "Windows",
            "username": os.environ.get("USERNAME", ""),
            "home": str(home),
            "desktop": str(home / "Desktop"),
            "documents": str(home / "Documents"),
            "downloads": str(home / "Downloads"),
            "workspace": str(IO_SANDBOX_DIR),
        })

    @app.route("/")
    def serve_index():
        return send_from_directory(SITE_DIR, "index.html")

    @app.route("/favicon.ico")
    def serve_favicon():
        return send_from_directory(WEB_DIR, "favicon.ico", mimetype="image/x-icon")

    @app.route("/<path:filename>")
    def serve_static(filename):
        return send_from_directory(SITE_DIR, filename)

    @app.route("/v1/models", methods=["GET"])
    def list_models():
        if provider.get_provider() == "openrouter" and not provider.is_unlocked():
            return jsonify({"error": "OpenRouter is locked. Unlock it with your master password."}), 503
        result = provider_request("GET", "/models")
        if "error" in result and not isinstance(result, list):
            return jsonify(result), 503
        return jsonify(result)

    @app.route("/v1/chat/completions", methods=["POST"])
    def chat_completions():
        if provider.get_provider() == "openrouter" and not provider.is_unlocked():
            return jsonify({"error": "OpenRouter is locked. Unlock it with your master password."}), 503

        body = request.get_json(silent=True) or {}
        is_stream = body.get("stream", False)
        timeout = 120
        import urllib.error
        import urllib.request

        req = provider.build_request("/chat/completions", body, "POST")

        if is_stream:

            def generate():
                try:
                    resp = urllib.request.urlopen(req, timeout=timeout)
                    while True:
                        chunk = resp.read(4096)
                        if not chunk:
                            break
                        yield chunk
                except urllib.error.HTTPError as e:
                    error_body = e.read().decode("utf-8", errors="replace")
                    yield f"data: {json.dumps({'error': {'message': provider.describe_error('http', e), 'details': error_body}})}\n\n".encode(
                        "utf-8"
                    )
                except urllib.error.URLError as e:
                    yield f"data: {json.dumps({'error': {'message': provider.describe_error('url', e)}})}\n\n".encode(
                        "utf-8"
                    )
                except Exception as e:
                    yield f"data: {json.dumps({'error': {'message': str(e)}})}\n\n".encode(
                        "utf-8"
                    )

            return Response(
                stream_with_context(generate()), content_type="text/event-stream"
            )
        else:
            try:
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    data = resp.read().decode("utf-8")
                    return Response(data, content_type="application/json")
            except urllib.error.HTTPError as e:
                return jsonify(
                    {
                        "error": provider.describe_error("http", e),
                        "details": e.read().decode("utf-8", errors="replace"),
                    }
                ), e.code
            except urllib.error.URLError as e:
                return jsonify({"error": provider.describe_error("url", e)}), 503
            except Exception as e:
                return jsonify({"error": str(e)}), 500

    # ── Model provider routes ─────────────────────────────────────────────────

    @app.route("/api/provider/status", methods=["GET"])
    def provider_status():
        return jsonify({
            "provider": provider.get_provider(),
            "keyConfigured": provider.has_key(),
            "unlocked": provider.is_unlocked(),
            "keyHint": provider.key_hint(),
        })

    @app.route("/api/provider/setup", methods=["POST"])
    def provider_setup():
        data = request.get_json(silent=True) or {}
        api_key = (data.get("apiKey") or "").strip()
        master_password = data.get("masterPassword") or ""
        if not api_key or not master_password:
            return jsonify({"error": "API key and master password are required"}), 400
        if len(master_password) < 4:
            return jsonify({"error": "Master password must be at least 4 characters"}), 400

        error = provider.verify_key(api_key)
        if error:
            return jsonify({"error": error}), 400

        provider.save_key(api_key, master_password)
        return jsonify({"success": True})

    @app.route("/api/provider/select", methods=["POST"])
    def provider_select():
        data = request.get_json(silent=True) or {}
        selected = data.get("provider", "")
        if selected not in provider.PROVIDERS:
            return jsonify({"error": f"Unknown provider: {selected}"}), 400
        if selected == "openrouter":
            if not provider.has_key():
                return jsonify({"error": "Add an OpenRouter API key first"}), 400
            if not provider.is_unlocked():
                return jsonify({
                    "error": "OpenRouter is locked. Unlock it with your master password first.",
                    "locked": True,
                }), 403
        provider.set_provider(selected)
        return jsonify({"success": True, "provider": selected})

    @app.route("/api/provider/unlock", methods=["POST"])
    def provider_unlock():
        data = request.get_json(silent=True) or {}
        master_password = data.get("masterPassword") or ""
        if not provider.has_key():
            return jsonify({"error": "No OpenRouter API key is saved"}), 400
        if not master_password:
            return jsonify({"error": "Master password is required"}), 400
        try:
            provider.unlock(master_password)
        except Exception:
            return jsonify({"error": "Incorrect master password"}), 403
        return jsonify({"success": True})

    @app.route("/api/provider/clear", methods=["POST"])
    def provider_clear():
        provider.clear_key()
        return jsonify({"success": True})

    @app.route("/tools/execute", methods=["POST"])
    def execute_tool():
        data = request.get_json(silent=True) or {}
        name = data.get("name", "")
        args = data.get("args", {})
        if name not in TOOL_EXECUTORS:
            return jsonify({"error": f"Unknown tool: {name}"}), 400
        granted = data.get("permission_granted", False)
        if granted:
            args["permission_granted"] = True
        if name == "io_operations" and not granted:
            return jsonify(
                {
                    "error": "Permission denied. User must grant permission on the frontend first."
                }
            ), 403
        try:
            result = TOOL_EXECUTORS[name](args)
            return jsonify({"result": result})
        except Exception as e:
            return jsonify({"error": str(e)}), 500

    # ── Gmail API routes ──────────────────────────────────────────────────────

    @app.route("/api/gmail/status", methods=["GET"])
    def gmail_status():
        from .gmail_crypto import has_credentials, mask_email
        from .tools.gmail import get_credentials

        if not has_credentials():
            return jsonify({"connected": False, "email": None, "locked": False})

        cached = get_credentials()
        if cached:
            return jsonify({
                "connected": True,
                "email": mask_email(cached[0]),
                "locked": False,
            })

        return jsonify({"connected": True, "email": None, "locked": True})

    @app.route("/api/gmail/setup", methods=["POST"])
    def gmail_setup():
        data = request.get_json(silent=True) or {}
        email = data.get("email", "").strip()
        app_password = data.get("app_password", "").strip()
        master_password = data.get("master_password", "").strip()

        if not email or not app_password or not master_password:
            return jsonify({"error": "All fields are required"}), 400
        if "@" not in email:
            return jsonify({"error": "Invalid email address"}), 400

        from .gmail_crypto import encrypt_credentials, mask_email
        from .gmail_imap import GmailIMAP

        try:
            test = GmailIMAP(email, app_password)
            test.connect()
            test.disconnect()
        except Exception as e:
            return jsonify({"error": f"Gmail connection failed: {str(e)}"}), 400

        encrypt_credentials(email, app_password, master_password)

        from .tools.gmail import set_credentials
        set_credentials(email, app_password)

        return jsonify({"success": True, "email": mask_email(email)})

    @app.route("/api/gmail/unlock", methods=["POST"])
    def gmail_unlock():
        data = request.get_json(silent=True) or {}
        master_password = data.get("master_password", "").strip()

        if not master_password:
            return jsonify({"error": "Master password is required"}), 400

        from .gmail_crypto import decrypt_credentials, mask_email
        from .tools.gmail import set_credentials

        try:
            creds = decrypt_credentials(master_password)
            set_credentials(creds["email"], creds["app_password"])
            return jsonify({"success": True, "email": mask_email(creds["email"])})
        except Exception:
            return jsonify({"error": "Incorrect master password"}), 403

    @app.route("/api/gmail/disconnect", methods=["POST"])
    def gmail_disconnect():
        from .gmail_crypto import clear_credentials
        from .tools.gmail import clear_credentials_cache

        clear_credentials()
        clear_credentials_cache()
        return jsonify({"success": True})
