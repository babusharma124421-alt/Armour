"""Family SMS alert service.

Uses Fast2SMS when `FAST2SMS_API_KEY` is set. In development / when no key
is configured the alert is logged and the endpoint still returns success so
the panic-button flow can be demonstrated end-to-end.
"""
from __future__ import annotations

import json
import logging
import os
import urllib.parse
import urllib.request
from typing import Optional

logger = logging.getLogger("armour.sms")

API_URL = "https://www.fast2sms.com/dev/bulkV2"


class SMSAlertService:
    def __init__(self, api_key: Optional[str] = None) -> None:
        self.api_key = api_key or os.getenv("FAST2SMS_API_KEY", "")
        self.sent_log = []  # in-memory log for demos / tests

    def send_family_alert(self, family_phone: str, risk_score: int,
                          caller_phone: str, risk_level: str,
                          user_name: Optional[str] = None) -> dict:
        who = user_name or "A family member"
        message = (
            f"ARMOUR ALERT: {who} received a HIGH-RISK call. "
            f"Caller: {caller_phone or 'unknown'}. "
            f"Risk: {risk_level} ({risk_score}/100). "
            f"Call them to confirm safety. If money lost, call 1930. "
            f"- ARMOUR"
        )

        if not self.api_key:
            logger.warning("[SMS-STUB] to=%s msg=%s", family_phone, message)
            self.sent_log.append({
                "to": family_phone, "message": message, "status": "stubbed",
            })
            return {
                "success": True,
                "status": "stubbed",
                "message": "SMS logged (no FAST2SMS_API_KEY configured).",
                "notified_count": 1,
            }

        return self._send_via_fast2sms(family_phone, message)

    def _send_via_fast2sms(self, phone: str, message: str) -> dict:
        digits = "".join(ch for ch in phone if ch.isdigit())
        if digits.startswith("91") and len(digits) == 12:
            target = digits
        elif len(digits) == 10:
            target = "91" + digits
        else:
            target = digits

        values = {
            "route": "v3",
            "sender_id": "TXTIND",
            "message": message,
            "language": "english",
            "numbers": target,
        }
        data = urllib.parse.urlencode(values).encode("utf-8")
        req = urllib.request.Request(API_URL, data=data)
        req.add_header("authorization", self.api_key)
        req.add_header("Content-Type", "application/x-www-form-urlencoded")
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                body = resp.read().decode("utf-8", errors="replace")
                ok = resp.status == 200
                self.sent_log.append({"to": phone, "message": message,
                                      "status": "sent" if ok else "failed",
                                      "response": body})
                return {
                    "success": ok,
                    "status": "sent" if ok else "failed",
                    "message": "SMS sent." if ok else f"SMS failed: {body}",
                    "notified_count": 1 if ok else 0,
                    "raw": json.loads(body) if body.startswith("{") else body,
                }
        except Exception as exc:  # noqa: BLE001
            logger.error("SMS send failed: %s", exc)
            return {"success": False, "status": "error",
                    "message": f"SMS error: {exc}", "notified_count": 0}


sms_alert = SMSAlertService()
