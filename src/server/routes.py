import json
import os
from pathlib import Path

from flask import Response, jsonify, request, send_from_directory, stream_with_context

from . import provider, vault
from .config import IO_SANDBOX_DIR, SITE_DIR, WEB_DIR
from .helpers import provider_request
from .tools import TOOL_EXECUTORS


def mask_email(email):
    if not email or "@" not in email:
        return ""
    local, domain = email.split("@", 1)
    if len(local) <= 1:
        return f"{local}*@{domain}"
    return f"{local[0]}{'*' * (len(local) - 1)}@{domain}"


def _locked_response():
    return jsonify({
        "error": "OpenRouter is locked. Unlock your vault with your master password."
    }), 503


def _password_from(data):
    return data.get("masterPassword") or data.get("master_password") or ""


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
        if provider.get_provider() == "openrouter" and not provider.get_api_key():
            return _locked_response()
        result = provider_request("GET", "/models")
        if "error" in result and not isinstance(result, list):
            return jsonify(result), 503
        return jsonify(result)

    @app.route("/v1/chat/completions", methods=["POST"])
    def chat_completions():
        if provider.get_provider() == "openrouter" and not provider.get_api_key():
            return _locked_response()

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

    # ── Shared vault routes ───────────────────────────────────────────────────

    @app.route("/api/vault/status", methods=["GET"])
    def vault_status():
        state = vault.status()
        names = state["names"]
        gmail_configured = (
            vault.GMAIL_EMAIL in names and vault.GMAIL_APP_PASSWORD in names
        )
        key_hint = ""
        gmail_email = None
        if state["unlocked"]:
            key = provider.get_api_key()
            if key:
                key_hint = f"sk-or-...{key[-4:]}" if len(key) > 12 else "saved"
            gmail_email = vault.get_secret(vault.GMAIL_EMAIL)
        elif provider.has_key():
            key_hint = "saved (locked)"

        return jsonify({
            "configured": state["configured"],
            "unlocked": state["unlocked"],
            "services": {
                "openrouter": {
                    "configured": provider.has_key(),
                    "unlocked": bool(provider.get_api_key()),
                },
                "gmail": {
                    "configured": gmail_configured,
                    "unlocked": bool(
                        gmail_configured
                        and vault.get_secret(vault.GMAIL_EMAIL)
                        and vault.get_secret(vault.GMAIL_APP_PASSWORD)
                    ) if state["unlocked"] else False,
                },
            },
            "keyHint": key_hint,
            "gmailEmail": mask_email(gmail_email),
            "pendingLegacy": vault.legacy_pending() if not state["configured"] else [],
        })

    @app.route("/api/vault/setup", methods=["POST"])
    def vault_setup():
        data = request.get_json(silent=True) or {}
        password = _password_from(data)
        if not password:
            return jsonify({"error": "Master password is required"}), 400
        if len(password) < 4:
            return jsonify({"error": "Master password must be at least 4 characters"}), 400
        if vault.is_configured():
            return jsonify({"error": "The vault is already set up"}), 409

        imported = vault.initialize(password)
        return jsonify({
            "success": True,
            "imported": imported,
            "needsReentry": vault.legacy_pending(),
        })

    @app.route("/api/vault/unlock", methods=["POST"])
    def vault_unlock():
        data = request.get_json(silent=True) or {}
        password = _password_from(data)
        if not password:
            return jsonify({"error": "Master password is required"}), 400
        if not vault.is_configured():
            return jsonify({"error": "No vault has been set up yet"}), 400
        try:
            vault.unlock(password)
        except vault.InvalidPasswordError:
            return jsonify({"error": "Incorrect master password"}), 403
        except vault.VaultError as e:
            return jsonify({"error": str(e)}), 500
        return jsonify({"success": True})

    @app.route("/api/vault/lock", methods=["POST"])
    def vault_lock():
        vault.lock()
        return jsonify({"success": True})

    @app.route("/api/vault/password", methods=["POST"])
    def vault_change_password():
        data = request.get_json(silent=True) or {}
        current = (
            data.get("currentPassword")
            or data.get("current_password")
            or _password_from(data)
            or ""
        )
        new_password = (
            data.get("newPassword")
            or data.get("newMasterPassword")
            or data.get("new_master_password")
            or ""
        )
        if not current or not new_password:
            return jsonify({"error": "Both passwords are required"}), 400
        if len(new_password) < 4:
            return jsonify({"error": "Master password must be at least 4 characters"}), 400
        try:
            vault.change_password(current, new_password)
        except vault.InvalidPasswordError:
            return jsonify({"error": "Incorrect current master password"}), 403
        except vault.VaultLockedError:
            return jsonify({"error": "Unlock the vault first"}), 403
        except vault.VaultError as e:
            return jsonify({"error": str(e)}), 500
        return jsonify({"success": True})

    # ── Model provider routes ─────────────────────────────────────────────────

    @app.route("/api/provider/status", methods=["GET"])
    def provider_status():
        return jsonify({
            "provider": provider.get_provider(),
            "customLocal": provider.is_custom_local(),
            "localUrl": provider.local_url(),
            "keyConfigured": provider.has_key(),
            "unlocked": provider.is_unlocked(),
            "keyHint": provider.key_hint(),
        })

    @app.route("/api/provider/setup", methods=["POST"])
    def provider_setup():
        data = request.get_json(silent=True) or {}
        api_key = (data.get("apiKey") or "").strip()
        password = _password_from(data)
        if not api_key:
            return jsonify({"error": "API key is required"}), 400

        error = provider.verify_key(api_key)
        if error:
            return jsonify({"error": error}), 400

        if not vault.is_configured():
            if len(password) < 4:
                return jsonify({"error": "Choose a master password first"}), 400
            vault.initialize(password)
        elif not vault.is_unlocked():
            if not password:
                return jsonify({
                    "error": "Unlock your vault with your master password first.",
                    "locked": True,
                }), 403
            try:
                vault.unlock(password)
            except vault.InvalidPasswordError:
                return jsonify({"error": "Incorrect master password"}), 403

        provider.set_key(api_key)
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
            if not vault.is_unlocked():
                return jsonify({
                    "error": "Unlock your vault with your master password first.",
                    "locked": True,
                }), 403
        provider.set_provider(selected)
        return jsonify({"success": True, "provider": selected})

    @app.route("/api/provider/unlock", methods=["POST"])
    def provider_unlock():
        data = request.get_json(silent=True) or {}
        password = _password_from(data)
        if not provider.has_key():
            return jsonify({"error": "No OpenRouter API key is saved"}), 400
        if not password:
            return jsonify({"error": "Master password is required"}), 400
        try:
            vault.unlock(password)
        except vault.InvalidPasswordError:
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
        from .tools.gmail import get_credentials

        names = vault.list_names()
        configured = (
            vault.GMAIL_EMAIL in names and vault.GMAIL_APP_PASSWORD in names
        )
        if not configured:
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
        email = (data.get("email") or "").strip()
        app_password = (data.get("app_password") or "").strip()

        if not email or not app_password:
            return jsonify({"error": "Email and app password are required"}), 400
        if "@" not in email:
            return jsonify({"error": "Invalid email address"}), 400
        if not vault.is_configured():
            return jsonify({"error": "Set up your master password first"}), 400
        if not vault.is_unlocked():
            return jsonify({"error": "Unlock your vault first", "locked": True}), 403

        from .gmail_imap import GmailIMAP

        try:
            test = GmailIMAP(email, app_password)
            test.connect()
            test.disconnect()
        except Exception as e:
            return jsonify({"error": f"Gmail connection failed: {str(e)}"}), 400

        vault.update_secrets({
            vault.GMAIL_EMAIL: email,
            vault.GMAIL_APP_PASSWORD: app_password,
        })
        return jsonify({"success": True, "email": mask_email(email)})

    @app.route("/api/gmail/unlock", methods=["POST"])
    def gmail_unlock():
        data = request.get_json(silent=True) or {}
        password = _password_from(data)
        if not password:
            return jsonify({"error": "Master password is required"}), 400
        try:
            vault.unlock(password)
        except vault.InvalidPasswordError:
            return jsonify({"error": "Incorrect master password"}), 403
        from .tools.gmail import get_credentials

        creds = get_credentials()
        return jsonify({
            "success": True,
            "email": mask_email(creds[0]) if creds else None,
        })

    @app.route("/api/gmail/disconnect", methods=["POST"])
    def gmail_disconnect():
        if vault.is_unlocked():
            vault.delete_secret(vault.GMAIL_EMAIL)
            vault.delete_secret(vault.GMAIL_APP_PASSWORD)
        return jsonify({"success": True})
