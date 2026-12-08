import json

from .. import vault
from .base import BaseTool


def get_credentials() -> tuple[str, str] | None:
    """Read Gmail credentials from the unlocked vault, if they exist."""
    if not vault.is_unlocked():
        return None
    email = vault.get_secret(vault.GMAIL_EMAIL)
    app_password = vault.get_secret(vault.GMAIL_APP_PASSWORD)
    if not email or not app_password:
        return None
    return email, app_password


class GmailTool(BaseTool):
    name = "gmail"
    description = (
        "Search and read emails from Gmail. Use for finding verification"
        " codes, checking unread emails, or looking up specific messages."
    )

    def execute(self, args: dict) -> str:
        creds = get_credentials()
        if not creds:
            return '{"error": "Gmail is locked. Unlock your vault with your master password first."}'

        action = args.get("action", "")
        email_addr, app_pw = creds

        from ..gmail_imap import GmailIMAP

        gmail = GmailIMAP(email_addr, app_pw)
        try:
            gmail.connect()

            if action == "search_emails":
                query = args.get("query", "")
                max_results = int(args.get("max_results", 10))
                results = gmail.search(query, max_results)
                return json.dumps({"results": results, "count": len(results)})

            elif action == "read_email":
                uid = args.get("uid", "")
                if not uid:
                    return '{"error": "uid is required"}'
                result = gmail.read_message(uid)
                if result:
                    return json.dumps(result)
                return '{"error": "Email not found"}'

            elif action == "list_unread":
                max_results = int(args.get("max_results", 10))
                results = gmail.list_unread(max_results)
                return json.dumps({"results": results, "count": len(results)})

            elif action == "send_email":
                permission = args.get("permission_granted", False)
                if not permission:
                    return json.dumps({"error": "Permission denied", "needs_permission": True})
                to_email = args.get("to", "").strip()
                subject = args.get("subject", "").strip()
                body = args.get("body", "").strip()
                if not to_email or not body:
                    return '{"error": "to and body are required"}'
                if not subject:
                    subject = "(no subject)"
                result = gmail.send_email(to_email, subject, body)
                return json.dumps(result)

            elif action == "reply":
                permission = args.get("permission_granted", False)
                if not permission:
                    return json.dumps({"error": "Permission denied", "needs_permission": True})
                uid = args.get("uid", "")
                body = args.get("body", "").strip()
                if not uid or not body:
                    return '{"error": "uid and body are required"}'
                result = gmail.reply_email(uid, body)
                return json.dumps(result)

            else:
                return json.dumps({"error": f"Unknown action: {action}"})

        except Exception as e:
            return json.dumps({"error": f"Gmail error: {str(e)}"})
        finally:
            gmail.disconnect()
