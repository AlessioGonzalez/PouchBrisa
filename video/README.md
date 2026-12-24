# Vídeo de presentación de PouchBrisa

`docs/PouchBrisa-video.mp4` (1920 × 1080), `docs/PouchBrisa-reel.mp4` (1080 × 1920, para Reels y TikTok) y `docs/PouchBrisa-poster.jpg` (fotograma del segundo 7,6, sin subtítulos) se generan con `bash video/generar.sh` en un Mac. 30 fps, 86 s. Todo se hace en local.

Tiene la identidad de la web: cielo claro, tinta petróleo, letra Outfit, papel blanco con la esquina superior derecha redonda, carpetas de colores y Kibi soplando hojas hacia la papelera verde.

## Qué cuenta

Gancho, marca, las cuatro carpetas del análisis, el anillo, la lista, marcar, confirmar, Kibi y la Papelera (la app nunca la vacía), la comprobación posterior al traslado, lo que no toca, la velocidad, Apariencia, privacidad, beta y cierre. Los hechos y cifras salen de `README.md`, `docs/informe.md` y la web (300.000 archivos: buscar 39 ms, ordenar por nombre 209 ms). Los nombres de archivo en pantalla son ficticios.

## Origen de cada recurso

| Recurso | Origen |
|---|---|
| Kibi, hojas y aire | Los mismos módulos 3D de la web (`escena-3d/src/kibi.js`, `brisa-kibi.js`, `brisa-papel.js`, `brisa-aire.js`), montados en `tres/mundo.js` con una papelera y carpetas tomadas de las de la web. |
| Dibujo 3D | `tres/placas.py` dibuja fotograma a fotograma en el Chromium de PouchFrames con la GPU y escribe `planos/mundo-*.mp4`. Usa `esbuild` y `three` (MIT) de `escena-3d/node_modules`: antes hay que haber hecho `npm install --ignore-scripts` allí. |
| Capturas (`fuentes/*.png`) | Generadas por la propia app con `swift run PouchBrisa --render-artwork` y archivos ficticios. Se encuadran a 2000 px de origen. |
| Aviso de confirmación | Recreado en HTML con el texto de la app (`PouchBrisaApp.swift`), no es una captura. |
| Fichas de «marcar» | Los archivos de ejemplo de la portada de la web. |
| Voz | PouchVoice con `voz-proyecto-costan`, una voz clonada con permiso (el vídeo lo avisa al final). Una toma continua, tratada con PouchMix y cortada por frases con `cortar.py`. |
| Tiempos por palabra | PouchScribe. `preparar.py` corrige los inicios que caen mal junto a las pausas. |
| Música y efectos | Sintetizados por código en `preparar.py` (colchón, marimba, soplidos, papel, tapa). Sin muestras. |
| Montaje y mezcla | PouchFrames (`con-voz.html`, `reel.html`, `escenas.js`, `estilos.css`) con PouchMix. La música queda 10 LU bajo la voz (`--margen 10`). |
| Tipografía y logotipo | `docs/web/Outfit-*.woff2` (OFL) y `docs/web/logo.svg`. |

El guion está en `narracion/guion.txt`. Si lo cambias, borra `salida/toma*` y revisa la pronunciación en `generar.sh`. `.gitignore` excluye `salida/`, `audio/`, `planos/`, `narracion/*.wav` y `narracion/tr/`.
