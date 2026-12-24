"""Prepara el vídeo de PouchBrisa: línea de tiempo, subtítulos, envolventes, música y efectos.

Adaptado de obsidian-portable-cerebro/video/v2/preparar.py (mismo autor, MIT).
Lee narracion/l1..l15.wav (una toma continua de voz-proyecto-costan cortada con cortar.py) y sus transcripciones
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
BPM = 100
PULSO = 60 / BPM          # 0,6 s
COMPAS = 4 * PULSO        # 2,4 s
FPS = 30

GUION = (AQUI / 'narracion/guion.txt').read_text(encoding='utf-8').strip().splitlines()

# Escenas: id, frases que suenan en ella, margen antes y después de la voz, duración mínima (s)
ESCENAS = [
    ('gancho', [1], 0.7, 0.35, 4.0),
    ('marca', [2], 0.3, 0.45, 3.6),
    ('analizar', [3], 0.25, 0.45, 5.0),
    ('anillo', [4], 0.25, 0.4, 4.0),
    ('lista', [5], 0.25, 0.4, 3.6),
    ('marcar', [6], 0.25, 0.45, 3.6),
    ('confirmar', [7], 0.25, 0.45, 3.6),
    ('papelera', [8], 0.3, 0.7, 4.6),
    ('comprueba', [9], 0.25, 0.5, 4.6),
    ('quieto', [10], 0.25, 0.45, 3.6),
    ('velocidad', [11], 0.25, 0.45, 4.6),
    ('apariencia', [12], 0.25, 0.4, 3.6),
    ('privacidad', [13], 0.25, 0.4, 3.0),
    ('beta', [14], 0.25, 0.45, 3.6),
    ('final', [15], 0.4, 2.6, 6.0),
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
    # Tras una pausa, Whisper a veces da por empezada la palabra tarde: se adelanta hasta donde suena.
    x, sr = sf.read(str(AQUI / f'narracion/l{i}.wav'), always_2d=True)
    n = int(sr * 0.01)
    suena = [np.sqrt(np.mean(x[k:k + n] ** 2)) > 0.012 for k in range(0, len(x), n)]
    for j in range(1, len(guion)):
        ini, fin = tiempos[j]
        if fin - ini >= 0.1 and ini - tiempos[j - 1][1] < 0.15:
            continue
        k = min(int(ini * 100), len(suena) - 1)
        while k > int(tiempos[j - 1][1] * 100) and any(suena[max(0, k - 6):k]):
            k -= 1
        if 0.06 < ini - k / 100:
            tiempos[j] = (k / 100, max(fin, k / 100 + 0.1))
    # Palabras que Whisper deja sin duración junto a una pausa: se colocan al borde del silencio.
    mudos, k = [], 0
    while k < len(suena):
        j = k
        while j < len(suena) and not suena[j]:
            j += 1
        if j - k >= 25:
            mudos.append((k / 100, j / 100))
        k = j + 1
    for j in range(len(guion)):
        ini, fin = tiempos[j]
        if fin - ini >= 0.08:
            continue
        for a0, b0 in mudos:
            if a0 < ini < b0:  # cae dentro de la pausa: se dijo justo antes
                tiempos[j] = (a0 - 0.12, a0)
            elif b0 <= ini < b0 + 0.3:  # se dijo nada más volver la voz
                t0 = b0
                for h in range(j, min(j + 3, len(guion))):
                    if tiempos[h][0] < t0:
                        tiempos[h] = (t0, max(tiempos[h][1], t0 + 0.13))
                    if h == j:
                        tiempos[h] = (t0, t0 + 0.13)
                    t0 = tiempos[h][0] + 0.13
    for j in range(len(guion) - 2, -1, -1):  # orden estricto
        if tiempos[j][0] > tiempos[j + 1][0] - 0.05:
            t0 = tiempos[j + 1][0] - 0.1
            tiempos[j] = (t0, t0 + 0.1)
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


ACORDES = [  # do mayor, claro: Cadd9, Em7, Fmaj7, Gsus; un acorde por compás
    ['C3', 'G3', 'D4', 'E4', 'G4'], ['E2', 'B2', 'D3', 'G3', 'B3'],
    ['F2', 'C3', 'E3', 'A3', 'C4'], ['G2', 'D3', 'C4', 'D4', 'G3'],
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


def cruzar(dest: np.ndarray, x: np.ndarray, t: float, gan: float, de: float, a: float) -> None:
    """Suma un sonido que cruza el estéreo de un lado a otro, como la ráfaga en la imagen."""
    i = int(max(0.0, t) * SR)
    x = x[: max(0, len(dest) - i)]
    pan = np.linspace(de, a, len(x))
    dest[i:i + len(x), 0] += x * gan * np.sqrt(1 - pan)
    dest[i:i + len(x), 1] += x * gan * np.sqrt(1 + pan)


def pad(frecs: list[float], d: float, coro: tuple = (-0.12, 0.0, 0.11), fase: float = 0.0) -> np.ndarray:
    n = int(d * SR)
    tt = np.arange(n) / SR
    x = np.zeros(n)
    for f in frecs:
        for det in coro:  # coro: tres osciladores desafinados
            ff = f * 2 ** (det / 12)
            x += np.sin(2 * np.pi * ff * tt) + 0.35 * np.sin(4 * np.pi * ff * tt) + 0.12 * np.sin(6 * np.pi * ff * tt)
    x /= len(frecs) * 3
    return x * env_adsr(n, 0.9, 0.9) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.2 * tt + fase))


def pulsado(f: float, d: float = 0.45, brillo: float = 1.0) -> np.ndarray:
    n = int(d * SR)
    tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * tt) + 0.3 * brillo * np.sin(4 * np.pi * f * tt) + 0.1 * brillo * np.sin(6.01 * np.pi * f * tt)
    return x * np.exp(-tt * 7.5) * env_adsr(n, 0.004, 0.02)


def bajo(f: float, d: float) -> np.ndarray:
    n = int(d * SR)
    tt = np.arange(n) / SR
    sub = f / 2 if f > 75 else f  # la octava de abajo da cuerpo, entre 41 y 65 Hz
    return (0.8 * np.sin(2 * np.pi * f * tt) + 0.2 * np.sin(4 * np.pi * f * tt) + 0.75 * np.sin(2 * np.pi * sub * tt)) * env_adsr(n, 0.01, 0.12) * np.exp(-tt * 1.6)


def bombo() -> np.ndarray:
    n = int(0.42 * SR)
    tt = np.arange(n) / SR
    fase = 2 * np.pi * np.cumsum(48 + 110 * np.exp(-tt * 28)) / SR
    return np.sin(fase) * np.exp(-tt * 9)


def golpe() -> np.ndarray:
    """Golpe grave y blando que asienta cada cambio de escena."""
    n = int(0.6 * SR)
    tt = np.arange(n) / SR
    fase = 2 * np.pi * np.cumsum(46 + 60 * np.exp(-tt * 22)) / SR
    return np.sin(fase) * np.exp(-tt * 6.5) * env_adsr(n, 0.004, 0.1)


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


def marimba(f: float) -> np.ndarray:
    n = int(0.7 * SR)
    tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 7) + 0.25 * np.sin(2 * np.pi * f * 3.93 * tt) * np.exp(-tt * 18)
    return x * env_adsr(n, 0.003, 0.05)


def brisa(d: float, sem: int) -> np.ndarray:
    """Soplido: ruido de banda media que sube y se va."""
    x = ruido(d, sem)
    x = pasabajos(x, 1900) - pasabajos(x, 350)
    tt = np.linspace(0, 1, len(x))
    return x * np.sin(np.pi * tt ** 0.6) ** 2 * (0.85 + 0.15 * np.sin(tt * 40))


def papeleo(sem: int) -> np.ndarray:
    g = np.random.default_rng(sem)
    x = np.zeros(int(0.32 * SR))
    for _ in range(14):
        i = int(g.random() ** 1.4 * 0.27 * SR)
        r = g.standard_normal(int(0.012 * SR))
        r = (r - pasabajos(r, 1800)) * np.exp(-np.arange(len(r)) / SR * 320)
        x[i:i + len(r)] += r * (0.3 + 0.7 * g.random())
    return x


def chapa() -> np.ndarray:
    n = int(0.5 * SR)
    tt = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt * k) for f, a, k in [(146, 1, 14), (392, 0.5, 18), (913, 0.3, 26), (1570, 0.16, 34)])
    return x * env_adsr(n, 0.002, 0.05)


def musica(L: dict) -> np.ndarray:
    out = np.zeros((int((L['total'] + 4.0) * SR), 2))
    esc = {e['id']: e for e in L['escenas']}
    t_ritmo, t_final = esc['analizar']['s'], esc['final']['s']
    melodia = [4, None, 2, 3, None, 4, None, 1]
    for c in range(int(np.ceil(L['total'] / COMPAS))):
        t = c * COMPAS
        frecs = [nota(x) for x in ACORDES[c % 4]]
        # dos coros distintos, uno por lado: abren el estéreo y dejan el centro para la voz
        sumar(out, pasabajos(pad(frecs, COMPAS + 1.0, (-0.13, 0.02, 0.09)), 2000), t, 0.15, -0.95)
        sumar(out, pasabajos(pad(frecs, COMPAS + 1.0, (-0.08, -0.03, 0.14), 2.0), 2000), t, 0.15, 0.95)
        if t < L['total'] - COMPAS:
            for k, m in enumerate(melodia):
                if m is not None:
                    lado = 0.7 if k % 4 > 1 else -0.7
                    gan = 0.075 if k % 2 else 0.1
                    sumar(out, marimba(frecs[m] * 2), t + k * PULSO / 2, gan, lado)
                    sumar(out, marimba(frecs[m] * 2), t + (k + 1.5) * PULSO / 2, gan * 0.35, -lado)  # eco al otro lado
        sumar(out, bajo(frecs[0], PULSO * 2), t, 0.24)
        sumar(out, bajo(frecs[0], PULSO), t + 2.5 * PULSO, 0.14)
        if t_ritmo - 1e-6 <= t < t_final:
            for k in range(4):
                if k in (0, 2):
                    sumar(out, bombo(), t + k * PULSO, 0.3)
                sumar(out, charles(c * 8 + k), t + k * PULSO + PULSO / 2, 0.045, 0.55)
    sumar(out, barrido(2.0, True, 4), t_final - 2.0, 0.12)
    for k, f in enumerate(['C5', 'E5', 'G5', 'D6']):
        sumar(out, campana(nota(f)), t_final + 0.15 + k * PULSO / 2, 0.07, -0.75 + 0.5 * k)
    fin = int(L['total'] * SR)
    out[fin - int(1.6 * SR):fin] *= np.linspace(1, 0, int(1.6 * SR))[:, None]
    out[fin:] = 0
    return out


def efectos(L: dict) -> np.ndarray:
    out = np.zeros((int((L['total'] + 1) * SR), 2))
    for i, e in enumerate(L['escenas'][1:]):  # la ráfaga de cada corte
        cruzar(out, brisa(0.75, 40 + i), e['s'] - 0.35, 0.5, -0.9, 0.9)
        sumar(out, papeleo(i), e['s'] - 0.15, 0.22, 0.7)
        sumar(out, golpe(), e['s'], 0.42)
    for i, (t, d, *_) in enumerate(L['soplos']):
        cruzar(out, brisa(d + 0.25, 70 + i), t, 0.85, -0.8, 0.8)
        sumar(out, papeleo(90 + i), t + 0.2, 0.3, 0.6)
    for i, t in enumerate(L['tiros']):
        sumar(out, papeleo(120 + i), t, 0.22, -0.2)
        sumar(out, chapa(), t + 0.74, 0.3, 0.35)
    for k in range(10):
        sumar(out, papeleo(200 + k), 0.2 + k * 0.21, 0.2 - k * 0.012, (k % 3 - 1) * 0.8)
    for k, (t, f) in enumerate(L['pops']):
        sumar(out, marimba(f), t, 0.16, -0.45 if k % 2 else 0.45)
    return out


def marcas(L: dict) -> dict:
    """Instantes de las palabras que mueven la imagen y los efectos."""
    def en(frase: int, raiz: str, borde: str = 's') -> float:
        return next(w[borde] for w in L['palabras'][frase - 1] if norm(w['w']).startswith(raiz))
    return {
        'marcas2': en(2, 'marcas'), 'analizar': en(3, 'analizar'),
        'carpetas': [en(3, 'caches'), en(3, 'registros'), en(3, 'diagnosticos'), en(3, 'instaladores')],
        'treinta': en(4, '30'), 'anillo': en(4, 'anillo'), 'categoria': en(5, 'categoria'), 'tamano': en(5, 'tamano'), 'fecha': en(5, 'fecha'),
        'marcas': en(6, 'marcas'), 'total': en(6, 'total'), 'papelera': en(7, 'papelera'), 'confirmar': en(7, 'confirmar'),
        'nunca': en(8, 'nunca'), 'recuperar': en(8, 'recuperar'),
        'comprueba': en(9, 'comprueba'), 'ocupo': en(9, 'ocupo'), 'devuelve': en(9, 'devuelve'),
        'enlaces': en(10, 'enlaces'), 'bloqueados': en(10, 'bloqueados'), 'ocultos': en(10, 'ocultos'), 'usuario': en(10, 'usuario'),
        'buscar': en(11, 'buscar'), 'ms39': en(11, '39'), 'ms209': en(11, '209'),
        'tema': en(12, 'tema'), 'fondo': en(12, 'fondo'), 'brillo': en(12, 'brillo'), 'densidad': en(12, 'densidad'),
        'red': en(13, 'red'), 'telemetria': en(13, 'telemetria'),
        'codigo': en(14, 'codigo'), 'mit': en(14, 'mit'), 'silicon': en(14, 'silicon'), 'limpia': en(15, 'limpia'),
    }


def eventos(L: dict) -> None:
    m = L['marcas'] = marcas(L)
    esc = {e['id']: e['s'] for e in L['escenas']}
    soplos = [(m['marcas2'] - 0.1, 1.2), (m['nunca'] - 0.1, 1.4), (esc['velocidad'] + 0.2, 1.3), (m['limpia'] - 0.1, 1.3)]
    L['soplos'] = [[round(t, 3), d] for t, d in soplos]
    # hojas que Kibi manda a la papelera
    L['tiros'] = [round(m['nunca'] + k * 0.17, 3) for k in range(5)] + [round(m['limpia'] + 0.15 + k * 0.2, 3) for k in range(4)]
    pops = list(zip(m['carpetas'], [523, 587, 659, 784])) + [(m['categoria'], 659), (m['tamano'], 784), (m['fecha'], 880),
            (m['marcas'], 659), (m['marcas'] + 0.3, 784), (m['total'], 988), (m['confirmar'], 784), (m['devuelve'] + 0.8, 1047),
            (m['enlaces'], 523), (m['bloqueados'], 587), (m['ocultos'], 659), (m['usuario'], 784),
            (m['ms39'], 880), (m['ms209'], 988), (m['tema'], 659), (m['fondo'], 740), (m['brillo'], 830), (m['densidad'], 988),
            (m['red'], 784), (m['telemetria'], 1047)]
    L['pops'] = [(round(t, 3), f) for t, f in pops]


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
