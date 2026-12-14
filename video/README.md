# Vídeo de presentación de PouchBrisa

`docs/PouchBrisa-video.mp4` (1920 × 1080, 30 fps, unos 86 s), `docs/PouchBrisa-reel.mp4` (1080 × 1920, para Reels y TikTok) y `docs/PouchBrisa-poster.jpg` (fotograma 16:9 para el póster de la web) se generan con `bash video/generar.sh` en un Mac con las herramientas locales PouchVoice, PouchScribe, PouchCine y PouchFrames. Nada se envía a servicios en la nube. La estructura repite la del vídeo v2 de Obsidian portable.

## Qué cuenta

Gancho (cachés y descargas olvidadas), analizar, el anillo del reparto, la lista con chips, barras y fechas, marcar, la Papelera con confirmación, la seguridad del traslado, la velocidad, Apariencia, privacidad y cierre con la descarga en GitHub. Los hechos y cifras salen de `README.md` y `docs/informe.md` (300.000 archivos: búsqueda en 39 ms, orden por nombre en 209 ms; sin red ni telemetría; MIT; beta 0.3.0).

## Origen de cada recurso

| Recurso | Origen |
|---|---|
| Capturas (`fuentes/PouchBrisa*.png`) | Copias de `docs/`, generadas por la propia app con `swift run PouchBrisa --render-artwork` con archivos ficticios en una carpeta temporal. No se grabó ninguna carpeta real. |
| Estados extra (`fuentes/ajustes-apariencia-oscuro.png`, `fondo-*.png`, `lista-compacta.png`, `estado-actividad.png`) | Mismo comando, carpeta `$TMPDIR/PouchBrisa-revision/`. |
| Recortes (`fuentes/recorte-*.png`) | Recortes de las capturas anteriores con ffmpeg (comandos en `planos.sh`). |
| Icono (`fuentes/Icon.png`) | `Resources/Icon.png` del repositorio. |
| Narración | PouchVoice con la voz `narrador` (diseñada con una descripción, propia y sin restricciones), a velocidad 1,1, guion en `narracion/guion.txt`. La pronunciación se corrige con `sed` en `generar.sh` solo para la voz («Páuch Brisa»). Cada frase queda en `narracion/lN.wav`. |
| Tiempos por palabra | PouchScribe (whisper.cpp), `narracion/tr/*.json`. |
| Planos con movimiento | PouchCine, `camara ... --plano` sobre las capturas, `planos/*.mp4`. Orden de llamadas en `planos.sh`. |
| Música y efectos | Sintetizados por código en `preparar.py` (pad, arpegio, bajo, pulso, barridos y pops a 104 BPM). Sin muestras. |
| Mezcla y master | PouchMix (lo llama `pouchframes render`): voz tratada (paso alto, de-esser, compresor suave), música que baja lo justo para quedar 15 LU bajo la voz al hablar, −14 LUFS y pico real ≤ −1 dBTP medido en el MP4 ya codificado. El informe queda en `salida/*.mezcla.json`. `pouchframes render --mezcla simple` vuelve a la mezcla antigua. |
| Montaje | PouchFrames: `con-voz.html` (16:9) y `reel.html` (9:16) con `escenas.js` y `estilos.css`; `preparar.py` escribe `linea.js` y `audio/*.wav`. |
| Tipografía | Fuente del sistema de macOS (San Francisco), no se distribuye. |

Para cambiar la voz: `VOZ=<tu voz> bash video/generar.sh` (borra antes `narracion/*.wav` y `narracion/tr/`).

`.gitignore` excluye `salida/`, `audio/`, `planos/`, `narracion/*.wav` y `narracion/tr/`. `generar.sh` los vuelve a crear si faltan; solo se guarda el guion (`narracion/guion.txt`). Así el repositorio cabe en una sola subida desde el navegador.
