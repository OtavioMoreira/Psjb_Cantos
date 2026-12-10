"""Música de fundo dos tutoriais: piano suave em arpejos (C – Am – F – G), gerado aqui mesmo,
sem arquivo de terceiros (sem direitos autorais). Saída: WAV estéreo de 44,1 kHz.

Uso: python musica.py <saida.wav> <segundos>
"""

import sys

import numpy as np
import soundfile as sf

RATE = 44100
BPM = 72
BEAT = 60 / BPM

# Acordes (MIDI) e baixo de cada compasso.
CHORDS = [
    ([60, 64, 67, 72], 48),  # C
    ([57, 60, 64, 69], 45),  # Am
    ([53, 57, 60, 65], 41),  # F
    ([55, 59, 62, 67], 43),  # G
]
PATTERN = [0, 1, 2, 3, 2, 1, 2, 3]  # arpejo em colcheias


def freq(midi: int) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def note(midi: int, length: float, gain: float) -> np.ndarray:
    t = np.arange(int(length * RATE)) / RATE
    f = freq(midi)
    # Timbre de piano elétrico suave: fundamental + harmônicos que somem rápido.
    wave = np.sin(2 * np.pi * f * t) + 0.25 * np.exp(-t * 3) * np.sin(4 * np.pi * f * t) + 0.08 * np.exp(-t * 6) * np.sin(6 * np.pi * f * t)
    env = (1 - np.exp(-t * 60)) * np.exp(-t * 1.6)
    return gain * wave * env


def main():
    out, seconds = sys.argv[1], float(sys.argv[2])
    total = int((seconds + 4) * RATE)
    left = np.zeros(total)
    right = np.zeros(total)
    bar = BEAT * 4
    t = 0.0
    i = 0
    while t < seconds + 2:
        tones, bass = CHORDS[i % len(CHORDS)]
        start = int(t * RATE)
        if start >= total:
            break
        b = note(bass, bar * 1.2, 0.35)
        end = min(total, start + len(b))
        left[start:end] += b[: end - start]
        right[start:end] += b[: end - start]
        for k, idx in enumerate(PATTERN):
            s = int((t + k * BEAT / 2) * RATE)
            if s >= total:
                continue
            n = note(tones[idx], 2.2, 0.16)
            e = min(total, s + len(n))
            pan = 0.35 + 0.3 * (idx / 3)  # notas espalhadas no estéreo
            left[s:e] += n[: e - s] * (1 - pan)
            right[s:e] += n[: e - s] * pan
        t += bar
        i += 1
    # Reverberação simples (ecos que somem) para ficar macio.
    for delay, g in ((0.031, 0.5), (0.047, 0.4), (0.071, 0.3), (0.113, 0.2)):
        d = int(delay * RATE)
        left[d:] += g * left[:-d]
        right[d:] += g * right[:-d]
    stereo = np.stack([left, right], axis=1)[: int(seconds * RATE)]
    stereo /= np.max(np.abs(stereo)) + 1e-9
    fade = int(3 * RATE)
    stereo[:fade] *= np.linspace(0, 1, fade)[:, None]
    stereo[-fade:] *= np.linspace(1, 0, fade)[:, None]
    sf.write(out, (stereo * 0.8).astype(np.float32), RATE)


if __name__ == "__main__":
    main()
