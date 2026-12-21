# Pip's voice

Pip speaks with recorded clips (`public/voice/*.m4a`, about 3.5 MB), made once with **Kokoro-82M v1.0**, a free,
open-source voice model (Apache-2.0: fine for a paid app). Voice: **Heart** (`af_heart`), chosen by Julia on
Dec 20, 2026 ("let's go with this for now, we should find something better later").

- The clips ship inside the website and the apps: the same voice on every device, offline, nothing sent anywhere.
- A line recorded whole plays whole; other lines are pieced together from recorded phrases and words
  (`src/host/clips.ts`). Anything never recorded (a name a child types in Words) uses the device voice.
- Sounds (the s in sun, the a in apple …) are made from the sound itself (phonemes), never from a spelling, so
  "sss" can't come out as the letter name "ess". The list is `IPA` in `scripts/voice-gen.py`.
- The Claude artifact version keeps the live voice (artifacts can't carry the clips).

## When the lines change
1. `npm run voice:lines` reads every sentence in the game's speech calls (src/game/game.js) plus all words,
   syllables, letters, sounds and stories from src/content, and writes `voice/lines.json`.
2. Record them (needs Python 3, ffmpeg and the model; the model comes from huggingface.co,
   `onnx-community/Kokoro-82M-v1.0-ONNX`: `onnx/model.onnx` and `voices/af_heart.bin`):
   ```bash
   python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile
   .venv/bin/python -c "import numpy as np;np.savez('voices.npz',af_heart=np.fromfile('af_heart.bin',dtype=np.float32).reshape(-1,1,256))"
   .venv/bin/python scripts/voice-gen.py --model model.onnx --voices voices.npz --voice af_heart
   ```
3. Commit `voice/lines.json` and `public/voice/`.

The browser test "everything Pip says … has a recording" fails if the game says a line with no recording.

## Changing the voice later
Re-run step 2 with another `--voice`, or replace single clips: put a person's recording (m4a) at the file named in
`public/voice/index.json` for that line. Single sounds (`snd:…` keys) are the weakest part of any computer voice;
44 sounds recorded by a person (a parent or teacher, Voice Memos, about 20 minutes) would be the best upgrade.
