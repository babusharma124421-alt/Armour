"""Behavior / social-engineering pattern analyzer.

Parses a transcript for urgency, threats, authority claims, secrecy,
financial pressure, and remote-access pressure; returns a weighted
behavior score (0.0-1.0) plus per-category details.
"""
from __future__ import annotations

import json
import re
from typing import Dict, List

from config import DATA_DIR

PATTERNS_PATH = DATA_DIR / "behavior_patterns.json"


class BehaviorAnalyzer:
    def __init__(self) -> None:
        with open(PATTERNS_PATH, "r", encoding="utf-8") as f:
            self.patterns = json.load(f)["behavior_categories"]

    def analyze_behavior(self, transcript: str) -> dict:
        if not transcript or not transcript.strip():
            return {
                "behavior_score": 0.0,
                "behavior_categories": {
                    cat: {"score": 0.0, "matches": 0, "examples": []}
                    for cat in self.patterns
                },
                "risk_factors": [],
            }

        text = transcript.lower()
        category_details: Dict[str, dict] = {}
        scores: Dict[str, float] = {}

        for category, payload in self.patterns.items():
            examples: List[str] = []
            match_count = 0
            for pattern in payload.get("patterns", []):
                try:
                    found = re.findall(pattern, text, flags=re.IGNORECASE)
                except re.error:
                    found = [pattern] if pattern in text else []
                if found:
                    # count individual regex hits; examples are the matched strings
                    match_count += len(found)
                    for fnd in found[:3]:
                        snippet = fnd if isinstance(fnd, str) else " ".join(fnd)
                        if snippet and snippet not in examples:
                            examples.append(snippet)
            score = min(match_count * 0.25, 1.0)
            scores[category] = score
            category_details[category] = {
                "score": round(score, 4),
                "matches": match_count,
                "examples": examples[:3],
            }

        # Weighted overall: authority + threats + financial matter most
        weights = {
            "urgency": 0.15,
            "threats": 0.25,
            "authority_claims": 0.25,
            "secrecy_requests": 0.10,
            "financial_pressure": 0.20,
            "remote_access_pressure": 0.05,
        }
        total_w = sum(weights.get(c, 0.1) for c in scores) or 1.0
        behavior_score = sum(
            scores[c] * weights.get(c, 0.1) for c in scores
        ) / total_w
        behavior_score = round(min(behavior_score, 1.0), 4)

        # Human-readable risk factors
        label_map = {
            "urgency": "High urgency / time pressure",
            "threats": "Threats of arrest or account freeze",
            "authority_claims": "Authority impersonation (CBI/police/RBI)",
            "secrecy_requests": "Request to keep the call secret",
            "financial_pressure": "Financial pressure / OTP or transfer requests",
            "remote_access_pressure": "Remote-access app requested (AnyDesk etc.)",
        }
        risk_factors = [
            label_map[c] for c, d in category_details.items() if d["score"] > 0.34
        ]

        return {
            "behavior_score": behavior_score,
            "behavior_categories": category_details,
            "risk_factors": risk_factors,
        }


behavior_analyzer = BehaviorAnalyzer()
