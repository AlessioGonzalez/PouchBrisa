"""Prepara el vídeo de PouchBrisa: línea de tiempo, subtítulos, envolventes, música y efectos.

Adaptado de obsidian-portable-cerebro/video/v2/preparar.py (mismo autor, MIT).
Lee narracion/l1..l15.wav (generadas con `pouchvoice decir narrador`) y sus transcripciones
narracion/tr/l*.json, y escribe:
  linea.js          window.LINEA con escenas, frases, palabras, envolventes y efectos
  audio/musica.wav  música original sintetizada por código (sin muestras)
  audio/efectos.wav efectos sintetizados por código
Uso: python preparar.py
"""
from __future__ import annotations

import difflib
import json
import re
import unicodedata
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import lfilter

AQUI = Path(__file__).resolve().parent
SR = 48000
BPM = 104
PULSO = 60 / BPM          # 0,6 s
COMPAS = 4 * PULSO        # 2,4 s
FPS = 30

GUION = (AQUI / 'narracion/guion.txt').read_text(encoding='utf-8').strip().splitlines()

# Escenas: id, frases que suenan en ella, margen antes y después de la voz, duración mínima (s)
ESCENAS = [
    ('gancho', [1], 0.5, 0.5, 4.0),
    ('marca', [2], 0.15, 0.4, 3.4),
    ('analizar', [3], 0.25, 0.5, 6.0),
    ('anillo', [4], 0.25, 0.5, 4.0),
    ('lista', [5], 0.25, 0.5, 5.0),
    ('marcar', [6, 7], 0.25, 0.5, 8.0),
    ('papelera', [8], 0.25, 0.5, 5.0),
    ('seguridad', [9, 10], 0.25, 0.5, 11.5),
    ('velocidad', [11], 0.25, 0.6, 6.0),
    ('apariencia', [12], 0.25, 0.5, 5.0),
    ('privacidad', [13], 0.25, 0.5, 3.8),
    ('final', [14, 15], 0.4, 3.0, 9.5),
]
PAUSA_ENTRE = 0.3  # entre dos frases de la misma escena


def dur(ruta: Path) -> float:
    return sf.info(str(ruta)).duration


def norm(p: str) -> str:
    p = unicodedata.normalize('NFD', p.lower())
    return re.sub(r'[^a-z0-9ñ]', '', ''.join(c for c in p if unicodedata.category(c) != 'Mn'))


def palabras_alineadas(i: int, inicio: float) -> list[dict]:
    """Palabras del guion con los tiempos de la transcripción (las que no casan se interpolan)."""
    guion = GUION[i - 1].split()
    tr = json.loads((AQUI / f'narracion/tr/l{i}.json').read_text(encoding='utf-8'))
    oidas = [dict(w) for s in tr['segments'] for w in s.get('words', []) if w['word'].strip()]
    for w in oidas:  # la transcripción a veces mete la pausa dentro de la palabra siguiente
        maximo = 0.16 + 0.075 * len(norm(w['word']))
        if w['end'] - w['start'] > maximo + 0.15:
            w['start'] = w['end'] - maximo
    a = [norm(x) for x in guion]
    k = 0
    while k < len(oidas) - 1:  # une palabras oídas por separado que en el guion van juntas ("Pouch Voice")
        if norm(oidas[k]['word'] + oidas[k + 1]['word']) in a:
            oidas[k] = {'word': oidas[k]['word'] + oidas[k + 1]['word'], 'start': oidas[k]['start'], 'end': oidas[k + 1]['end']}
            del oidas[k + 1]
        k += 1
    b = [norm(w['word']) for w in oidas]
    tiempos: list[tuple[float, float] | None] = [None] * len(guion)
    for bloque in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(bloque.size):
            w = oidas[bloque.b + k]
            tiempos[bloque.a + k] = (w['start'], w['end'])
    fin_total = dur(AQUI / f'narracion/l{i}.wav')
    conocidos = [(j, t) for j, t in enumerate(tiempos) if t]
    for j in range(len(guion)):  # interpola los huecos
        if tiempos[j]:
            continue
        prev = max([c for c in conocidos if c[0] < j], default=(-1, (0.0, 0.0)), key=lambda c: c[0])
        sig = min([c for c in conocidos if c[0] > j], default=(len(guion), (fin_total, fin_total)), key=lambda c: c[0])
        paso = (sig[1][0] - prev[1][1]) / (sig[0] - prev[0])
        t0 = prev[1][1] + paso * (j - prev[0] - 1)
        tiempos[j] = (t0, t0 + paso)
    return [{'w': w, 's': round(inicio + t[0], 3), 'e': round(inicio + t[1], 3)} for w, t in zip(guion, tiempos)]


def envolvente(ruta: Path) -> list[float]:
    x, sr = sf.read(str(ruta), always_2d=True)
    x = x.mean(axis=1)
    n = int(sr / FPS)
    rms = [float(np.sqrt(np.mean(x[k:k + n] ** 2))) for k in range(0, len(x), n)]
    m = max(rms) or 1
    return [round(r / m, 3) for r in rms]


def linea() -> dict:
    escenas, frases, palabras, t = [], [], [], 0.0
    for nombre, ids, antes, despues, minimo in ESCENAS:
        cursor = t + antes
        for k, i in enumerate(ids):
            d = dur(AQUI / f'narracion/l{i}.wav')
            frases.append({'id': i, 'escena': nombre, 's': round(cursor, 3), 'd': round(d, 3),
                           'src': f'narracion/l{i}.wav', 'env': envolvente(AQUI / f'narracion/l{i}.wav')})
            palabras.append(palabras_alineadas(i, cursor))
            cursor += d + (PAUSA_ENTRE if k < len(ids) - 1 else 0)
        largo = max(minimo, cursor - t + despues)
        largo = float(np.ceil(largo / PULSO) * PULSO)   # cortes siempre sobre el pulso
        escenas.append({'id': nombre, 's': round(t, 3), 'd': round(largo, 3)})
        t += largo
    return {'escenas': escenas, 'frases': frases, 'palabras': palabras, 'total': round(t, 3), 'bpm': BPM}


# ---------------- síntesis ----------------

def nota(n: str) -> float:
    nombres = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
    m = re.match(r'([A-G])(#|b)?(\d)', n)
    semi = nombres[m.group(1)] + (1 if m.group(2) == '#' else -1 if m.group(2) == 'b' else 0)
    midi = 12 * (int(m.group(3)) + 1) + semi
    return 440.0 * 2 ** ((midi - 69) / 12)


ACORDES = [  # la menor: Am9, Fmaj7, C(add9), G6; un acorde por compás
    ['A2', 'E3', 'G3', 'B3', 'C4'], ['F2', 'C3', 'E3', 'A3', 'C4'],
    ['C3', 'G3', 'D4', 'E4', 'G3'], ['G2', 'D3', 'E3', 'B3', 'D4'],
]


def pasabajos(x: np.ndarray, corte: float) -> np.ndarray:
    """Filtro paso bajo de un polo (suficiente para suavizar pads y ruido)."""
    a = np.exp(-2 * np.pi * corte / SR)
    return lfilter([1 - a], [1, -a], x)


def env_adsr(n: int, at: float, rel: float) -> np.ndarray:
    e = np.ones(n)
    a, r = min(n, int(at * SR)), min(n, int(rel * SR))
    if a:
        e[:a] = np.linspace(0, 1, a)
    if r:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def sumar(dest: np.ndarray, x: np.ndarray, t: float, gan: float = 1.0, pan: float = 0.0) -> None:
    i = int(max(0.0, t) * SR)
    if i >= len(dest):
        return
    x = x[: len(dest) - i]
    izq, der = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
    dest[i:i + len(x), 0] += x * gan * izq * 1.414
    dest[i:i + len(x), 1] += x * gan * der * 1.414


def pad(frecs: list[float], d: float) -> np.ndarray:
    n = int(d * SR)
    tt = np.arange(n) / SR
    x = np.zeros(n)
    for f in frecs:
        for det in (-0.12, 0.0, 0.11):  # coro: tres osciladores desafinados
            ff = f * 2 ** (det / 12)
            x += np.sin(2 * np.pi * ff * tt) + 0.35 * np.sin(4 * np.pi * ff * tt) + 0.12 * np.sin(6 * np.pi * ff * tt)
    x /= len(frecs) * 3
    return x * env_adsr(n, 0.9, 0.9) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.2 * tt))


def pulsado(f: float, d: float = 0.45, brillo: float = 1.0) -> np.ndarray:
    n = int(d * SR)
    tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * tt) + 0.3 * brillo * np.sin(4 * np.pi * f * tt) + 0.1 * brillo * np.sin(6.01 * np.pi * f * tt)
    return x * np.exp(-tt * 7.5) * env_adsr(n, 0.004, 0.02)


def bajo(f: float, d: float) -> np.ndarray:
    n = int(d * SR)
    tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.2 * np.sin(4 * np.pi * f * tt)) * env_adsr(n, 0.01, 0.12) * np.exp(-tt * 1.6)


def bombo() -> np.ndarray:
    n = int(0.42 * SR)
    tt = np.arange(n) / SR
    fase = 2 * np.pi * np.cumsum(48 + 110 * np.exp(-tt * 28)) / SR
    return np.sin(fase) * np.exp(-tt * 9)


def ruido(d: float, sem: int) -> np.ndarray:
    return np.random.default_rng(sem).standard_normal(int(d * SR))


def charles(sem: int) -> np.ndarray:
    x = ruido(0.08, sem)
    x = x - pasabajos(x, 6000)
    return x * np.exp(-np.arange(len(x)) / SR * 60)


def barrido(d: float, sube: bool, sem: int) -> np.ndarray:
    x = ruido(d, sem)
    tt = np.linspace(0, 1, len(x))
    curva = tt ** 2 if sube else (1 - tt) ** 1.5
    grave = pasabajos(x, 900)
    agudo = x - grave
    forma = tt ** 2.2 if sube else np.sin(np.pi * tt) ** 1.2
    return (grave * (1 - curva) + agudo * curva) * forma * 0.9


def campana(f: float) -> np.ndarray:
    n = int(2.2 * SR)
    tt = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * m * tt) * np.exp(-tt * k) for m, a, k in
            [(1, 1, 2.2), (2.76, 0.45, 3.5), (5.4, 0.22, 6), (8.93, 0.1, 9)])
    return x * env_adsr(n, 0.002, 0.3)


def tecla(sem: int) -> np.ndarray:
    x = ruido(0.03, sem)
    x = x - pasabajos(x, 2500)
    return x * np.exp(-np.arange(len(x)) / SR * 180) * 0.6


def pop(f: float = 880) -> np.ndarray:
    n = int(0.12 * SR)
    tt = np.arange(n) / SR
    fase = 2 * np.pi * np.cumsum(f * (1 + 0.6 * np.exp(-tt * 40))) / SR
    return np.sin(fase) * np.exp(-tt * 30)


def musica(L: dict) -> np.ndarray:
    out = np.zeros((int((L['total'] + 4.0) * SR), 2))
    esc = {e['id']: e for e in L['escenas']}
    t_ritmo, t_arpegio, t_final = esc['analizar']['s'], esc['marca']['s'], esc['final']['s']
    for c in range(int(np.ceil(L['total'] / COMPAS))):
        t = c * COMPAS
        frecs = [nota(x) for x in ACORDES[c % 4]]
        sumar(out, pasabajos(pad(frecs, COMPAS + 1.0), 1400 if t < t_arpegio else 2400), t, 0.22, -0.15)
        if t_arpegio - 1e-6 <= t < L['total'] - COMPAS:
            orden = [0, 2, 3, 4, 3, 2, 1, 2]
            for k in range(16):  # semicorcheas
                f = frecs[orden[k % 8]] * (2 if k % 8 in (3, 4) else 1) * 2
                sumar(out, pulsado(f, 0.4, 0.8), t + k * PULSO / 4, 0.07 if k % 4 else 0.1, 0.35 if k % 2 else -0.35)
        raiz = frecs[0] / 2 if frecs[0] > 90 else frecs[0]
        if t >= t_arpegio - 1e-6:
            for k in range(8):  # corcheas de bajo
                sumar(out, bajo(raiz, PULSO / 2 * 0.95), t + k * PULSO / 2, 0.34 if k % 2 == 0 else 0.2)
        else:
            sumar(out, bajo(raiz, COMPAS), t, 0.25)
        if t_ritmo - 1e-6 <= t < t_final:
            for k in range(4):
                if k in (0, 2):
                    sumar(out, bombo(), t + k * PULSO, 0.5)
                sumar(out, charles(c * 8 + k), t + k * PULSO + PULSO / 2, 0.06, 0.25)
    # subidas antes de la portada y del final; golpe y campanas al terminar
    sumar(out, barrido(1.2, True, 3), t_arpegio - 1.2, 0.16)
    sumar(out, barrido(2.4, True, 4), t_final - 2.4, 0.2)
    sumar(out, bombo(), t_final, 0.7)
    for k, f in enumerate(['A4', 'C5', 'E5', 'A5']):
        sumar(out, campana(nota(f)), t_final + 0.15 + k * PULSO / 2, 0.09, -0.3 + 0.2 * k)
    sumar(out, pasabajos(pad([nota(x) for x in ACORDES[0]], 4.0), 1800), L['total'] - 0.2, 0.18)
    return out


def efectos(L: dict) -> np.ndarray:
    out = np.zeros((int((L['total'] + 1) * SR), 2))
    for e in L['escenas'][1:]:
        sumar(out, barrido(0.5, False, int(e['s'] * 10)), e['s'] - 0.12, 0.28)
    for t, f in L['pops']:
        sumar(out, pop(f), t, 0.22)
    for k, t in enumerate(L['teclas']):
        sumar(out, tecla(k), t, 0.5, 0.2)
    return out


def eventos(L: dict) -> None:
    """Instantes de los efectos (pops sobre palabras clave y teclas); escenas.js anima lo mismo."""
    pal = L['palabras']
    def pw(f: int, txt: str) -> float:
        for w in pal[f - 1]:
            if norm(w['w']) == norm(txt):
                return w['s']
        raise KeyError((f, txt))
    pops = [(pw(3, 'cachés'), 760), (pw(3, 'registros'), 840), (pw(3, 'diagnósticos'), 930), (pw(3, 'instaladores'), 1040),
            (pw(5, 'categoría'), 800), (pw(5, 'tamaño'), 900), (pw(5, 'fecha'), 1000),
            (pw(6, 'reconoces'), 880), (pw(7, 'confirmar'), 1000),
            (pw(9, 'mismo'), 880), (pw(9, 'devuelve'), 1100),
            (pw(11, '300.000'), 760), (pw(11, '39'), 980), (pw(11, '209'), 1100),
            (pw(12, 'tema'), 760), (pw(12, 'fondo'), 860), (pw(12, 'brillo'), 960), (pw(12, 'densidad'), 1060),
            (pw(13, 'red'), 900), (pw(13, 'telemetría'), 1100),
            (pw(14, 'MIT'), 900), (pw(15, 'GitHub'), 1200)]
    L['pops'] = [(round(t, 3), f) for t, f in pops]
    L['teclas'] = []


def guardar(x: np.ndarray, ruta: Path, pico: float = 0.89) -> None:
    m = np.max(np.abs(x)) or 1
    sf.write(str(ruta), (x / m * pico).astype(np.float32), SR, subtype='PCM_24')


def main() -> None:
    L = linea()
    eventos(L)
    (AQUI / 'audio').mkdir(exist_ok=True)
    guardar(musica(L), AQUI / 'audio/musica.wav')
    guardar(efectos(L), AQUI / 'audio/efectos.wav', 0.7)
    (AQUI / 'linea.js').write_text('window.LINEA = ' + json.dumps(L, ensure_ascii=False) + ';\n', encoding='utf-8')
    print(f"total {L['total']:.1f} s · " + ' · '.join(f"{e['id']} {e['s']:.1f}+{e['d']:.1f}" for e in L['escenas']))


if __name__ == '__main__':
    main()
