"""Narração dos tutoriais: texto → WAV com a voz feminina "Dora" (Kokoro, pt-BR), com cache.

Uso: python tts.py <pasta_modelos> <pasta_cache> < falas.json
Entrada: [{"key": "...", "text": "..."}]. Saída (stdout): {"key": {"file": "...", "seconds": 3.2}}
"""

import hashlib
import json
import os
import sys

import soundfile as sf
from kokoro_onnx import Kokoro

VOICE = "pf_dora"
SPEED = 0.92  # um pouco mais devagar: voz calma

# A voz lê siglas e símbolos melhor por extenso.
SPOKEN = [("Nº", "número"), ("PDF", "pê dê éfe"), ("WhatsApp", "uátsap"), ("e-mail", "imeil"), ("E-mail", "Imeil")]


def spoken(text: str) -> str:
    for a, b in SPOKEN:
        text = text.replace(a, b)
    return text


def main():
    models, cache = sys.argv[1], sys.argv[2]
    os.makedirs(cache, exist_ok=True)
    items = json.load(sys.stdin)
    kokoro = None
    out = {}
    for it in items:
        text = spoken(it["text"])
        digest = hashlib.sha1(f"{VOICE}|{SPEED}|{text}".encode()).hexdigest()[:16]
        path = os.path.join(cache, f"{digest}.wav")
        if not os.path.exists(path):
            kokoro = kokoro or Kokoro(os.path.join(models, "kokoro-v1.0.onnx"), os.path.join(models, "voices-v1.0.bin"))
            audio, rate = kokoro.create(text, voice=VOICE, speed=SPEED, lang="pt-br")
            sf.write(path, audio, rate)
        info = sf.info(path)
        out[it["key"]] = {"file": path, "seconds": info.frames / info.samplerate}
    json.dump(out, sys.stdout)


if __name__ == "__main__":
    main()
