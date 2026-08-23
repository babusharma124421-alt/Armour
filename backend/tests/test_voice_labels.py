"""Tests for dynamic fake/real label resolution in the voice analyzer.

The active model (`Sara1708/deepfake-audio-wav2vec2`) uses
``id2label = {0: "fake", 1: "real"}`` — the opposite of the previous
hard-coded assumption (index 1 = fake) — so these tests guard against
silently flipped scores when models are swapped.

No torch / transformers / network access required.
"""
import os
import sys

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from services.voice_authenticity import (  # noqa: E402
    MODEL_NAME,
    VoiceAuthenticityAnalyzer,
    resolve_label_indices,
)


# ----------------------------------------------------------------------
# Sara1708/deepfake-audio-wav2vec2 mapping: {0: "fake", 1: "real"}
# ----------------------------------------------------------------------
def test_sara1708_mapping_int_keys():
    fake_idx, real_idx = resolve_label_indices({0: "fake", 1: "real"})
    assert (fake_idx, real_idx) == (0, 1)


def test_sara1708_mapping_string_keys():
    # HF configs serialise id2label keys as strings in config.json.
    fake_idx, real_idx = resolve_label_indices({"0": "fake", "1": "real"})
    assert (fake_idx, real_idx) == (0, 1)


# ----------------------------------------------------------------------
# Legacy / other model conventions
# ----------------------------------------------------------------------
def test_legacy_mapping_index_one_is_fake():
    fake_idx, real_idx = resolve_label_indices({0: "real", 1: "fake"})
    assert (fake_idx, real_idx) == (1, 0)


def test_asvspoof_style_labels():
    fake_idx, real_idx = resolve_label_indices({0: "bonafide", 1: "spoof"})
    assert (fake_idx, real_idx) == (1, 0)


def test_case_insensitive_labels():
    fake_idx, real_idx = resolve_label_indices({0: "FAKE", 1: "Real"})
    assert (fake_idx, real_idx) == (0, 1)


def test_synthetic_human_aliases():
    fake_idx, real_idx = resolve_label_indices({0: "human", 1: "synthetic"})
    assert (fake_idx, real_idx) == (1, 0)


def test_partial_binary_mapping_infers_other_side():
    # Only "fake" recognisable — the other index of a binary model is real.
    fake_idx, real_idx = resolve_label_indices({0: "fake", 1: "LABEL_1"})
    assert (fake_idx, real_idx) == (0, 1)


# ----------------------------------------------------------------------
# Fallback behaviour
# ----------------------------------------------------------------------
def test_missing_mapping_falls_back():
    assert resolve_label_indices(None) == (1, 0)
    assert resolve_label_indices({}) == (1, 0)


def test_unrecognisable_mapping_falls_back():
    # Generic LABEL_0/LABEL_1 gives no signal — keep the old convention.
    assert resolve_label_indices({0: "LABEL_0", 1: "LABEL_1"}) == (1, 0)


# ----------------------------------------------------------------------
# Analyzer wiring
# ----------------------------------------------------------------------
def test_model_name_from_config():
    assert MODEL_NAME == os.getenv("VOICE_MODEL_NAME", "Sara1708/deepfake-audio-wav2vec2")


def test_analyzer_status_before_load():
    a = VoiceAuthenticityAnalyzer()
    s = a.status()
    assert s["model_name"] == MODEL_NAME
    assert s["mode"] == "not_loaded"
    assert s["loaded"] is False
    assert isinstance(s["fake_threshold"], float)


def test_analyzer_defaults_match_fallback():
    a = VoiceAuthenticityAnalyzer()
    assert (a._fake_index, a._real_index) == (1, 0)
