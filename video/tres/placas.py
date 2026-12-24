"""Dibuja el mundo 3D fotograma a fotograma (Chromium local con la GPU) y lo codifica.

Uso: <python de PouchFrames> -I tres/placas.py web|reel [--foto t1 t2 ...]
"""
import base64
import json
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

AQUI = Path(__file__).resolve().parent.parent
FPS = 30


def main() -> None:
    formato = sys.argv[1]
    fotos = [float(x) for x in sys.argv[3:]] if '--foto' in sys.argv else []
    ancho, alto = (1920, 1080) if formato == 'web' else (1080, 1920)
    total = json.loads((AQUI / 'linea.js').read_text()[len('window.LINEA = '):-2])['total']
    n = round(total * FPS)
    (AQUI / 'planos').mkdir(exist_ok=True)
    with sync_playwright() as p:
        nav = p.chromium.launch(args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'])
        pg = nav.new_page(viewport={'width': ancho, 'height': alto})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))
        pg.goto((AQUI / 'tres/mundo.html').as_uri())
        pg.evaluate('() => window.prepara()')
        enc = None
        if not fotos:
            enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-i', '-',
                                    '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt601:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-g', '15', '-color_range', 'tv',
                                    str(AQUI / f'planos/mundo-{formato}.mp4')], stdin=subprocess.PIPE)
        quiero = {round(t * FPS): t for t in fotos}
        for i in range(max(quiero) + 1 if fotos else n):
            url = pg.evaluate('quiero => { window.pinta(); return quiero ? document.querySelector("canvas").toDataURL("image/jpeg", .96) : null }',
                              bool(enc) or i in quiero)
            if errores:
                raise SystemExit('\n'.join(errores))
            if url:
                datos = base64.b64decode(url.split(',', 1)[1])
                if enc:
                    enc.stdin.write(datos)
                else:
                    (AQUI / f'salida/mundo-{formato}-{quiero[i]:05.1f}.jpg').write_bytes(datos)
        if enc:
            enc.stdin.close()
            if enc.wait():
                raise SystemExit('ffmpeg falló')
        nav.close()
    print(f'{formato}: {n} fotogramas')


if __name__ == '__main__':
    main()
