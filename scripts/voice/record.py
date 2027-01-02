"""Makes src/voice/<language>.mp3 and .json from a list written by list.mjs. See README.md."""
import json, sys
from pathlib import Path
import lameenc
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

list_file, models, out = (Path(a) for a in sys.argv[1:4])
only = sys.argv[4:]  # languages to record; all when left out
# The voice file, and the speaker when it holds several
MODELS = {
    "hi": ("hi_IN-rasa_female-medium.onnx", None),
    "te": ("te_IN-padmavathi-medium.onnx", None),
    "kn": ("kn_IN-google-medium.onnx", 0),  # a woman's voice
}
PACE = 1.2  # a little slower than usual; the app speeds it up for "Normal"

for lang, items in json.loads(list_file.read_text("utf-8")).items():
    if only and lang not in only:
        continue
    model, speaker = MODELS[lang]
    voice = PiperVoice.load(models / model)
    how = SynthesisConfig(speaker_id=speaker, length_scale=PACE, noise_scale=0.5, noise_w_scale=0.333)
    rate = voice.config.sample_rate
    index, mp3, seconds = {}, bytearray(), 0.0
    for item in items:
        chunks = voice.synthesize(item["say"], how)
        sound = np.concatenate([c.audio_float_array for c in chunks])
        loud = np.flatnonzero(np.abs(sound) > 0.015)
        if len(loud) < rate * 0.05:
            sys.exit(f"Nothing was spoken for {item}")
        pad = int(rate * 0.04)
        sound = sound[max(0, loud[0] - pad): loud[-1] + pad]
        # Same loudness for every phrase, so joined ones sound even
        sound = sound * min(0.1 / np.sqrt(np.mean(sound ** 2)), 0.95 / np.max(np.abs(sound)))
        pause = 0.35 if item["say"][-1] in ".!?।" else 0.12
        sound = np.concatenate([sound, np.zeros(int(rate * pause), sound.dtype)])
        enc = lameenc.Encoder()
        enc.set_bit_rate(32)
        enc.set_in_sample_rate(rate)
        enc.set_channels(1)
        enc.set_quality(2)
        enc.silence()
        data = enc.encode((sound * 32767).astype(np.int16).tobytes()) + enc.flush()
        index[item["phrase"]] = [len(mp3), len(data)]
        mp3 += data
        seconds += len(sound) / rate
        item["seconds"] = round(len(sound) / rate, 2)
    (out / f"{lang}.mp3").write_bytes(mp3)
    (out / f"{lang}.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(lang, len(items), "phrases", round(seconds / 60, 1), "minutes", round(len(mp3) / 1e6, 2), "MB")
    pace = sorted(items, key=lambda i: i["seconds"] / max(3, len(i["say"])))
    print("  quickest:", [(i["say"][:40], i["seconds"]) for i in pace[:6]])
    print("  slowest:", [(i["say"][:40], i["seconds"]) for i in pace[-6:]])
