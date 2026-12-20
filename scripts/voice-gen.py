"""Records every line in voice/lines.json with a free, open-source voice model (Kokoro-82M, Apache-2.0) and writes
public/voice/<id>.m4a plus public/voice/index.json. Run once after the lines change; re-run with another --voice to
change Pip's voice. Runs offline once the model is downloaded (see docs/voice.md). Nothing is sent anywhere.

  python scripts/voice-gen.py --model model.onnx --voices voices.npz --voice af_heart
"""
import argparse, hashlib, json, os, subprocess, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

# Each sound as phonemes (what the model should say), not as a spelling a voice could misread ("sss" -> "ess").
IPA = {"b":"b","d":"d","f":"f","g":"ɡ","h":"h","j":"ʤ","k":"k","l":"l","m":"m","n":"n","p":"p","r":"ɹ","s":"s","t":"t",
       "v":"v","w":"w","y":"j","z":"z","sh":"ʃ","ch":"ʧ","th":"θ","ng":"ŋ","ks":"ks","kw":"kw",
       "a":"æ","e":"ɛ","i":"ɪ","o":"ɑ","u":"ʌ","A":"A","E":"i","I":"I","O":"O","U":"ju","oo":"u","ow":"W","oi":"Y",
       "ar":"ɑɹ","or":"ɔɹ","er":"ɜɹ","aw":"ɔ"}
HELD = set("fhlmnrsvz") | {"sh","th","ng"}   # sounds you can stretch: said slower so they last

def trim(a, sr, thresh=0.01, pad=0.04):
    idx = np.where(np.abs(a) > thresh)[0]
    if len(idx) == 0: return a
    s, e = max(0, idx[0] - int(pad * sr)), min(len(a), idx[-1] + int(pad * sr))
    return a[s:e]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True); ap.add_argument("--voices", required=True)
    ap.add_argument("--voice", default="af_heart"); ap.add_argument("--lines", default="voice/lines.json")
    ap.add_argument("--out", default="public/voice")
    o = ap.parse_args()
    k = Kokoro(o.model, o.voices)
    lines = json.load(open(o.lines))
    os.makedirs(o.out, exist_ok=True)
    for f in os.listdir(o.out):
        if f.endswith(".m4a"): os.remove(os.path.join(o.out, f))
    clips = {}
    with tempfile.TemporaryDirectory() as tmp:
        for n, l in enumerate(lines):
            key = l["key"]
            if "ph" in l:
                p = l["ph"]; a, sr = k.create(IPA[p], voice=o.voice, speed=0.7 if p in HELD else 0.95, lang="en-us", is_phonemes=True)
            else:
                text = l["text"].lstrip(" .,!?")
                if len(text) <= 3 and text.replace(" ", "").isupper(): text = ". ".join(text.split()) + "."  # letter names: "A."
                a, sr = k.create(text, voice=o.voice, speed=0.95, lang="en-us")
            a = trim(a, sr)
            fid = hashlib.sha1(key.encode()).hexdigest()[:12]
            wav = os.path.join(tmp, fid + ".wav"); sf.write(wav, a, sr)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-c:a", "aac", "-b:a", "40k", os.path.join(o.out, fid + ".m4a")], check=True)
            clips[key] = fid + ".m4a"
            if n % 100 == 0: print(n, "/", len(lines), flush=True)
    json.dump({"voice": o.voice, "model": "Kokoro-82M v1.0 (Apache-2.0)", "clips": clips}, open(os.path.join(o.out, "index.json"), "w"), indent=0, sort_keys=True)
    print("recorded", len(clips), "lines with", o.voice)

if __name__ == "__main__":
    main()
