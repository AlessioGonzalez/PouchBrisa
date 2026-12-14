# Planos con movimiento de cámara. Los recortes de fuentes/recorte-*.png salen de las capturas reales:
#   ffmpeg -i fuentes/PouchBrisa.png -vf crop=1280:720:430:240 fuentes/recorte-anillo.png
#   ffmpeg -i fuentes/PouchBrisa-archivos.png -vf crop=1280:720:720:640 fuentes/recorte-pie.png
#   ffmpeg -i fuentes/ajustes-apariencia-oscuro.png -vf crop=972:960:0:112 fuentes/recorte-ajustes.png
plano gancho      camara fuentes/PouchBrisa-oscuro.png dolly-in -d 7 --plano
plano resumen     camara fuentes/PouchBrisa.png dolly-in -d 10 --plano
plano anillo      camara fuentes/recorte-anillo.png dolly-in -d 8 --plano
plano lista       camara fuentes/PouchBrisa-archivos.png dolly-in -d 8 --plano
plano marcar      camara fuentes/PouchBrisa-archivos-oscuro.png dolly-out -d 12 --plano
plano papelera    camara fuentes/recorte-pie.png dolly-in -d 8 --plano
plano ajustes     camara fuentes/recorte-ajustes.png dolly-in -d 9 --plano
plano degradado   camara fuentes/fondo-degradado-violeta.png dolly-in -d 9 --plano
plano ambar       camara fuentes/fondo-paisaje-ambar-oscuro.png dolly-out -d 9 --plano
plano actividad   camara fuentes/estado-actividad.png dolly-out -d 7 --plano
plano final       camara fuentes/PouchBrisa-oscuro.png dolly-out -d 14 --plano
