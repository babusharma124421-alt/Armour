"""Risk fusion engine — combines all signals into a 0-100 risk score."""
from __future__ import annotations

from typing import Dict, List, Optional

from config import RISK_WEIGHTS


class RiskFusionEngine:
    WEIGHTS = RISK_WEIGHTS

    THRESHOLDS = {
        "safe": 30,        # 0-30  -> GREEN
        "suspicious": 65,  # 30-65 -> YELLOW
        # > 65       -> RED
    }

    def fuse_risks(self, voice_score: float, scam_score: float,
                   behavior_score: float, caller_score: float) -> dict:
        voice_score = _clamp01(voice_score)
        scam_score = _clamp01(scam_score)
        behavior_score = _clamp01(behavior_score)
        caller_score = _clamp01(caller_score)

        components = {
            "voice_authenticity": voice_score,
            "scam_intent": scam_score,
            "behavior": behavior_score,
            "caller_context": caller_score,
        }

        weighted_sum = sum(
            score * self.WEIGHTS[key] * 100 for key, score in components.items()
        )
        final_score = int(round(weighted_sum))

        if final_score < self.THRESHOLDS["safe"]:
            risk_level, emoji = "GREEN", "🟢"
        elif final_score < self.THRESHOLDS["suspicious"]:
            risk_level, emoji = "YELLOW", "🟡"
        else:
            risk_level, emoji = "RED", "🔴"

        breakdown: Dict[str, dict] = {}
        for key, score in components.items():
            w = self.WEIGHTS[key]
            breakdown[key] = {
                "score": round(score, 4),
                "weight": w,
                "weighted": round(score * w * 100, 2),
            }

        return {
            "final_fraud_risk_score": final_score,
            "risk_level": risk_level,
            "risk_level_emoji": emoji,
            "reasoning": self._reasoning(voice_score, scam_score,
                                         behavior_score, caller_score),
            "recommendations": self._recommendations(risk_level),
            "scores_breakdown": breakdown,
        }

    # ------------------------------------------------------------------ #
    @staticmethod
    def _reasoning(voice: float, scam: float, behavior: float, caller: float) -> List[str]:
        reasons: List[str] = []
        if voice >= 0.7:
            reasons.append(f"High probability of synthetic / cloned voice ({int(voice * 100)}%)")
        elif voice >= 0.4:
            reasons.append(f"Voice signal is uncertain ({int(voice * 100)}% synthetic probability)")

        if scam >= 0.6:
            reasons.append("Scam-intent keywords detected in the transcript")
        elif scam >= 0.3:
            reasons.append("Some scam-related phrases detected")

        if behavior >= 0.6:
            reasons.append("Behavioural manipulation patterns (urgency, threats, authority claims)")
        elif behavior >= 0.3:
            reasons.append("A few social-engineering signals present")

        if caller >= 0.6:
            reasons.append("Caller matches known scam-number database")
        elif caller >= 0.3:
            reasons.append("Caller has some community reports")

        if not reasons:
            reasons.append("Call appears legitimate based on voice, language and behavioural analysis")
        return reasons

    @staticmethod
    def _recommendations(level: str) -> List[str]:
        return {
            "GREEN": [
                "Safe to continue the conversation.",
                "Verify the caller's identity independently if you have any doubts.",
                "Never share OTP, UPI PIN, or CVV even if a call seems safe.",
                "Report suspicious numbers to help protect others.",
            ],
            "YELLOW": [
                "⚠️ Warning: this call shows suspicious characteristics.",
                "Do NOT share sensitive personal or financial information.",
                "Ask the caller to verify their identity through official channels.",
                "Do not install remote-access apps (AnyDesk, TeamViewer, etc.).",
                "Save the number and consider reporting it if uneasy.",
            ],
            "RED": [
                "🛑 CRITICAL — End the call immediately.",
                "Do NOT share ANY personal, OTP, UPI PIN, or financial information.",
                "Do NOT transfer money or perform any transaction.",
                "Report immediately at www.cybercrime.gov.in or call 1930.",
                "Contact your bank right away if any transaction occurred.",
                "Warn family members and file an FIR at the nearest police station.",
            ],
        }.get(level, [])


def _clamp01(x: Optional[float], default: float = 0.0) -> float:
    try:
        x = float(x)
    except (TypeError, ValueError):
        return default
    return max(0.0, min(1.0, x))


fusion_engine = RiskFusionEngine()
