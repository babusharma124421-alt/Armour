# Voice model switch: `Sara1708/deepfake-audio-wav2vec2`

This change set switches ARMOUR's voice-authenticity (deepfake detection)
component to the [`Sara1708/deepfake-audio-wav2vec2`](https://huggingface.co/Sara1708/deepfake-audio-wav2vec2)
model and hardens the surrounding plumbing.

## 1. Model switch + dynamic `id2label` resolution

- `backend/services/voice_authenticity.py` now loads the model named by the
  new `VOICE_MODEL_NAME` config (default `Sara1708/deepfake-audio-wav2vec2`,
  a Wav2Vec2 checkpoint fine-tuned on ASVspoof 2019 LA).
- **Why dynamic labels matter:** the previous code hard-coded
  *index 1 = fake*. The new model uses `id2label = {0: "fake", 1: "real"}` —
  the opposite order — which would have silently flipped every score.
  The analyzer now reads `model.config.id2label` at load time and resolves
  the fake/real indices via alias matching
  (`fake/spoof/synthetic/deepfake` vs `real/bonafide/human/genuine`),
  handling string or int keys and any casing. If the mapping is missing or
  unrecognisable (e.g. `LABEL_0`/`LABEL_1`), it logs a warning and falls
  back to the old convention (index 1 = fake).
- Responses in model mode now report the real HuggingFace model id in
  `model_name` instead of a hard-coded alias.

## 2. New configuration (`backend/config.py`, `.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `VOICE_MODEL_NAME` | `Sara1708/deepfake-audio-wav2vec2` | HF model id for deepfake detection; swappable without code changes |
| `VOICE_FAKE_THRESHOLD` | `0.5` | Probability-of-fake above which a clip is classified `SYNTHETIC` (applies to model and heuristic modes) |
| `PRELOAD_MODELS` | `false` | Eagerly load the voice model at startup instead of on the first request |

## 3. `GET /api/status`

New endpoint (in `backend/main.py`) exposing runtime ML status without
triggering a model load:

```json
{
  "service": "armour-api",
  "status": "ok",
  "voice_model": {
    "model_name": "Sara1708/deepfake-audio-wav2vec2",
    "mode": "not_loaded | model | heuristic",
    "loaded": false,
    "fake_threshold": 0.5,
    "id2label": {"0": "fake", "1": "real"},
    "fake_index": 0,
    "real_index": 1,
    "load_error": null
  },
  "config": {
    "voice_model_name": "Sara1708/deepfake-audio-wav2vec2",
    "voice_fake_threshold": 0.5,
    "preload_models": false
  }
}
```

`id2label` / `fake_index` / `real_index` are populated once the model has
loaded in `model` mode.

## 4. Non-fatal voice failures in `POST /api/analyze/full`

Previously any exception in voice analysis aborted the whole request with
HTTP 400. Now the pipeline continues — transcription, scam-keyword
detection, behaviour analysis, caller check, and risk fusion still run —
and the response's `voice` block reports
`mode: "error"`, `classification: "UNKNOWN"`, and the error message.
The dedicated `POST /api/analyze/voice` endpoint still returns 400 on
failure, since voice is its only job.

## 5. `backend/requirements-ml.txt`

The optional ML stack (torch, transformers, openai-whisper, librosa) moved
from comments in `requirements.txt` into a proper installable file:

```bash
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r backend/requirements-ml.txt
```

## 6. Tests

- `backend/tests/test_voice_labels.py` (new): covers `resolve_label_indices`
  for the Sara1708 mapping (int and string keys), the legacy reversed
  mapping, ASVspoof-style `bonafide/spoof` labels, casing, single-side
  inference in binary models, and the fallback for missing/opaque mappings;
  plus analyzer `status()` and default-index wiring.
- `backend/tests/test_api.py`: added `test_api_status` and
  `test_full_voice_failure_is_non_fatal` (monkeypatches the analyzer to
  throw and asserts `/api/analyze/full` still returns 200 with a degraded
  `voice` block).

All tests run without torch/transformers or network access.
