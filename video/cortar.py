"""Corta una toma continua en una frase por línea del guion (narracion/l{i}.wav).

PouchVoice lee el guion entero en una sola toma para que el tono y el timbre no cambien entre frases.
Cada corte cae en el centro del silencio más largo que hay junto al límite entre dos líneas.
Uso: <python con numpy y soundfile> -I cortar.py toma.wav transcripcion.json primera ultima
(primera y última línea del guion que contiene la toma, contando desde 1)
"""
import difflib
import json
import re
import sys
import unicodedata
from pathlib import Path

import numpy as np
import soundfile as sf

N = Path(__file__).resolve().parent / 'narracion'


def norm(s: str) -> str:
    s = unicodedata.normalize('NFD', s.lower())
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in s if unicodedata.category(c) != 'Mn'))


def main(toma: str, transcripcion: str, primera: str, ultima: str) -> None:
    y, sr = sf.read(toma, always_2d=True)
    tr = json.loads(Path(transcripcion).read_text(encoding='utf-8'))
    ws = [w for s in tr['segments'] for w in s['words'] if norm(w['word'])]
    k = 0
    while k < len(ws) - 1:  # une «Pouch Brisa», que en el guion es una sola palabra
        if re.match('pa?ou?u?c', norm(ws[k]['word'])) and re.match('bri', norm(ws[k + 1]['word'])):
            ws[k:k + 2] = [{'word': 'PouchBrisa', 'start': ws[k]['start'], 'end': ws[k + 1]['end']}]
        k += 1
    lineas = (N / 'guion.txt').read_text(encoding='utf-8').strip().splitlines()[int(primera) - 1:int(ultima)]
    guion = [norm(p) for ln in lineas for p in ln.split()]
    par = {a + k: b + k for a, b, n in difflib.SequenceMatcher(None, guion, [norm(w['word']) for w in ws], autojunk=False).get_matching_blocks() for k in range(n)}
    mono, win = y.mean(axis=1), int(sr * 0.02)
    nivel = 10 * np.log10(np.convolve(mono ** 2, np.ones(win) / win, 'same') + 1e-12)
    cortes, p = [0], 0
    for ln in lineas[:-1]:
        p += len(ln.split())
        if p not in par:
            sys.exit(f'no se oye el inicio de la línea que sigue a: {ln}')
        t = ws[par[p]]['start']
        i0, i1 = int(max(0, t - 0.6) * sr), int((t + 0.5) * sr)
        callado = np.flatnonzero(np.diff(np.concatenate([[0], nivel[i0:i1] < -45, [0]]).astype(int)))
        tramos = [(b - a, a, b) for a, b in zip(callado[::2], callado[1::2])]
        if not tramos or max(tramos)[0] < 0.08 * sr:
            sys.exit(f'sin silencio claro cerca de {t:.2f} s')
        _, a, b = max(tramos)
        cortes.append(i0 + (a + b) // 2)
    cortes.append(len(y))
    rampa = np.linspace(0, 1, int(sr * 0.01))[:, None]
    for n, (a, b) in enumerate(zip(cortes, cortes[1:]), int(primera)):
        x = y[a:b].copy()
        x[:len(rampa)] *= rampa
        x[-len(rampa):] *= rampa[::-1]
        sf.write(str(N / f'l{n}.wav'), x, sr, subtype='PCM_24')
        print(f'l{n}: {a / sr:.2f}-{b / sr:.2f} s')


if __name__ == '__main__':
    main(*sys.argv[1:5])
