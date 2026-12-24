#!/usr/bin/env bash
# Vídeo de presentación de PouchBrisa, solo con herramientas locales (macOS):
#   PouchVoice (voz-proyecto-costan, voz clonada con permiso; el vídeo lo avisa al final),
#   PouchScribe (tiempos de cada palabra), PouchMix (limpieza de voz y mezcla),
#   tres/mundo.js (Kibi, papelera, carpetas y hojas en 3D, con los módulos de ../escena-3d),
#   preparar.py (línea de tiempo, música y efectos sintetizados por código) y PouchFrames (HTML a MP4).
# Salida: docs/PouchBrisa-video.mp4 (16:9), docs/PouchBrisa-reel.mp4 (9:16) y docs/PouchBrisa-poster.jpg.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:$PATH"
PY="${POUCHFRAMES_HOME:-$HOME/.local/share/pouchframes}/venv/bin/python"
VOZ="${VOZ:-voz-proyecto-costan}"
mkdir -p narracion/tr planos audio salida

# 1. Voz: una toma continua, para que el tono no cambie, cortada por frases. Para rehacerla, borra salida/toma*.
#    La pronunciación se corrige solo para la voz.
if [ ! -f salida/toma.wav ]; then
  sed -e 's/PouchBrisa/Páuch Brisa/g' -e 's/300\.000/trescientos mil/g' -e 's/ 30 días/ treinta días/' \
      -e 's/ 39 / treinta y nueve /g' -e 's/, 209\./, doscientos nueve./g' -e 's/MIT/eme i te/g' \
      -e 's/Silicon/Sílicon/g' -e 's/Intel/Íntel/g' narracion/guion.txt > salida/toma.txt
  pouchvoice decir "$VOZ" -f salida/toma.txt -o salida/toma.wav </dev/null
  rm -f salida/toma.json salida/toma-tratada.wav narracion/l*.wav narracion/tr/*.json
fi
[ -f salida/toma.json ] || pouchscribe salida/toma.wav --formato json --salida salida --idioma es </dev/null
[ -f salida/toma-tratada.wav ] || pouchmix voz salida/toma.wav -o salida/toma-tratada.wav
[ -f narracion/l15.wav ] || "$PY" -I cortar.py salida/toma-tratada.wav salida/toma.json 1 15
for f in narracion/l*.wav; do
  t="narracion/tr/$(basename "$f" .wav).json"
  [ "$t" -nt "$f" ] || pouchscribe "$f" --formato json --salida narracion/tr --idioma es </dev/null >/dev/null
done

# 2. Línea de tiempo, subtítulos, música y efectos.
"$PY" -I preparar.py

# 3. El mundo 3D, fotograma a fotograma (necesita escena-3d/node_modules).
NODE_PATH=../escena-3d/node_modules ../escena-3d/node_modules/.bin/esbuild tres/mundo.js --bundle --format=iife \
  --minify --log-level=warning --outfile=salida/mundo.bundle.js
"$PY" -I tres/placas.py web
"$PY" -I tres/placas.py reel

# 4. Composición, mezcla y copia para la web con los colores etiquetados como BT.709.
filtro="scale=in_color_matrix=bt601:in_range=tv:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
for par in con-voz:video reel:reel; do
  pouchframes render "${par%:*}.html" -o "salida/${par#*:}.mp4" --calidad final --sin-audio
  ffmpeg -v error -y -i "salida/${par#*:}.mp4" -vf "$filtro" -c:v libx264 -preset slow -crf 24 \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
    -an "salida/${par#*:}-web.mp4"
  # La mezcla va aparte para dejar la música 10 LU bajo la voz (el valor de PouchFrames, 15, la apaga casi del todo).
  pouchframes pistas "${par%:*}.html" -o salida/pistas.json
  pouchmix mezclar salida/pistas.json --sin-voz --margen 10 --video "salida/${par#*:}-web.mp4" \
    --informe "salida/${par#*:}.mezcla.json" -o "../docs/PouchBrisa-${par#*:}.mp4"
done
# Póster: un fotograma sin subtítulos (el centro queda libre para el botón de reproducir).
sed 's|</head>|<style>#subs{visibility:hidden}</style></head>|' con-voz.html > poster.html
# Se piden dos instantes: el primero solo coloca el vídeo de fondo.
T="${POSTER_T:-7.6}"
pouchframes foto poster.html -t 7 "$T" -o salida/poster >/dev/null
ffmpeg -v error -y -i "salida/poster/poster_$(printf %06.2f "$T").png" -q:v 2 ../docs/PouchBrisa-poster.jpg
rm -r poster.html salida/poster
echo "Listo: docs/PouchBrisa-video.mp4, docs/PouchBrisa-reel.mp4 y docs/PouchBrisa-poster.jpg"
