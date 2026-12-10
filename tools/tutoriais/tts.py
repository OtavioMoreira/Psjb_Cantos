"""Narração dos tutoriais: texto → WAV, com cache.

Padrão: voz neural do Microsoft Edge (edge-tts, sem conta nem chave), em EDGE_VOICE / EDGE_RATE.
TUTORIAL_TTS=google usa o Google (chave em ~/.local/share/psjb-tutoriais/google-tts.key, voz em TUTORIAL_VOICE);
TUTORIAL_TTS=kokoro usa a voz local "Dora" (Kokoro), que funciona sem internet.

Uso: python tts.py <pasta_modelos> <pasta_cache> < falas.json
Entrada: [{"key": "...", "text": "..."}]. Saída (stdout): {"key": {"file": "...", "seconds": 3.2}}
"""

import asyncio
import base64
import hashlib
import json
import os
import sys
import urllib.request

import soundfile as sf

ENGINE = os.environ.get("TUTORIAL_TTS", "edge")
EDGE_VOICE = os.environ.get("EDGE_VOICE", "pt-BR-ThalitaMultilingualNeural")
EDGE_RATE = os.environ.get("EDGE_RATE", "-8%")  # um pouco mais devagar: voz calma

KEY_FILE = os.environ.get("GOOGLE_TTS_KEY_FILE", os.path.expanduser("~/.local/share/psjb-tutoriais/google-tts.key"))
GOOGLE_VOICE = os.environ.get("TUTORIAL_VOICE", "pt-BR-Chirp3-HD-Aoede")
KOKORO_VOICE = "pf_dora"
KOKORO_SPEED = 0.92  # um pouco mais devagar: voz calma

# A voz local lê siglas e símbolos melhor por extenso.
SPOKEN = [("Nº", "número"), ("PDF", "pê dê éfe"), ("WhatsApp", "uátsap"), ("e-mail", "imeil"), ("E-mail", "Imeil")]


def google_key():
    if os.path.exists(KEY_FILE):
        return open(KEY_FILE).read().strip() or None
    return None


def google_wav(key: str, text: str, path: str):
    body = {
        "input": {"text": text.replace("Nº", "número")},
        "voice": {"languageCode": "pt-BR", "name": GOOGLE_VOICE},
        "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": 24000},
    }
    req = urllib.request.Request(
        "https://texttospeech.googleapis.com/v1/text:synthesize",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "X-Goog-Api-Key": key},
    )
    with urllib.request.urlopen(req, timeout=60) as res:
        audio = base64.b64decode(json.load(res)["audioContent"])
    with open(path, "wb") as f:
        f.write(audio)  # LINEAR16 já vem com cabeçalho WAV


def edge_wav(text: str, path: str):
    import edge_tts
    import imageio_ffmpeg
    import subprocess

    mp3 = path + ".mp3"
    asyncio.run(edge_tts.Communicate(text, EDGE_VOICE, rate=EDGE_RATE).save(mp3))
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-loglevel", "error", "-y", "-i", mp3, "-ar", "24000", "-ac", "1", path], check=True)
    os.remove(mp3)


def main():
    models, cache = sys.argv[1], sys.argv[2]
    os.makedirs(cache, exist_ok=True)
    items = json.load(sys.stdin)
    key = google_key() if ENGINE == "google" else None
    edge = ENGINE == "edge"
    kokoro = None
    out = {}
    for it in items:
        if edge:
            text = it["text"].replace("Nº", "número")
            digest = hashlib.sha1(f"edge|{EDGE_VOICE}|{EDGE_RATE}|{text}".encode()).hexdigest()[:16]
        elif key:
            text = it["text"]
            digest = hashlib.sha1(f"google|{GOOGLE_VOICE}|{text}".encode()).hexdigest()[:16]
        else:
            text = it["text"]
            for a, b in SPOKEN:
                text = text.replace(a, b)
            digest = hashlib.sha1(f"{KOKORO_VOICE}|{KOKORO_SPEED}|{text}".encode()).hexdigest()[:16]
        path = os.path.join(cache, f"{digest}.wav")
        if not os.path.exists(path):
            if edge:
                edge_wav(text, path)
            elif key:
                google_wav(key, text, path)
            else:
                from kokoro_onnx import Kokoro

                kokoro = kokoro or Kokoro(os.path.join(models, "kokoro-v1.0.onnx"), os.path.join(models, "voices-v1.0.bin"))
                audio, rate = kokoro.create(text, voice=KOKORO_VOICE, speed=KOKORO_SPEED, lang="pt-br")
                sf.write(path, audio, rate)
        info = sf.info(path)
        out[it["key"]] = {"file": path, "seconds": info.frames / info.samplerate}
    json.dump(out, sys.stdout)


if __name__ == "__main__":
    main()
