#!/usr/bin/env bash
# Vídeo de presentación de PouchBrisa, solo con herramientas locales:
#   PouchVoice (narración con la voz "narrador", diseñada, propia y sin restricciones),
#   PouchScribe (tiempos de cada palabra para los subtítulos),
#   PouchCine (movimientos de cámara sobre las capturas reales de la app),
#   preparar.py (línea de tiempo, música y efectos sintetizados por código) y
#   PouchFrames (HTML a MP4).
# Salida: docs/PouchBrisa-video.mp4 (16:9), docs/PouchBrisa-reel.mp4 (9:16) y docs/PouchBrisa-poster.jpg.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:$PATH"
PY="${POUCHFRAMES_HOME:-$HOME/.local/share/pouchframes}/venv/bin/python"
VOZ="${VOZ:-narrador}"
mkdir -p narracion/tr planos audio salida

# 1. Narración: una línea del guion = un audio. Se corrige la pronunciación solo para la voz.
pronunciar() {
  sed -e 's/PouchBrisa/Páuch Brisa/g' -e 's/300\.000/trescientos mil/g' -e 's/ 39 / treinta y nueve /g' \
      -e 's/, 209\./, doscientos nueve./g' -e 's/MIT/eme i te/g' -e 's/GitHub/Git Hub/g' \
      -e 's/Silicon/Sílicon/g' -e 's/Intel/Íntel/g' <<<"$1"
}
i=0
while IFS= read -r linea; do
  i=$((i + 1))
  [ -f "narracion/l$i.wav" ] || pouchvoice decir "$VOZ" "$(pronunciar "$linea")" --velocidad "${VELOCIDAD:-1.1}" -o "narracion/l$i.wav"
  [ -f "narracion/tr/l$i.json" ] || pouchscribe "narracion/l$i.wav" --formato json --salida narracion/tr --idioma es >/dev/null
done < narracion/guion.txt

# 2. Planos con movimiento de cámara (PouchCine). --plano: capturas de pantalla, sin paralaje.
plano() { [ -f "planos/$1.mp4" ] || pouchcine "${@:2}" -o "planos/$1.mp4"; }
source ./planos.sh

# 3. Línea de tiempo, subtítulos, música y efectos.
"$PY" -I preparar.py

# 4. Render y entrega.
pouchframes render con-voz.html -o salida/video.mp4 --calidad final
pouchframes render reel.html -o salida/reel.mp4 --calidad final
cp salida/video.mp4 ../docs/PouchBrisa-video.mp4
cp salida/reel.mp4 ../docs/PouchBrisa-reel.mp4
ffmpeg -y -loglevel error -ss "${POSTER_T:-15.2}" -i salida/video.mp4 -frames:v 1 -q:v 3 ../docs/PouchBrisa-poster.jpg
echo "Listo: docs/PouchBrisa-video.mp4, docs/PouchBrisa-reel.mp4 y docs/PouchBrisa-poster.jpg"
