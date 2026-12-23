# Instalar PouchBrisa en tu Mac

[Inicio](../README.md) · [Informe](informe.md)

En ** → Acerca de este Mac** comprueba que tienes macOS 14 o posterior. La compilación es universal: funciona en Mac con chip de Apple y con Intel.

## 1. Elige la descarga que tienes

| Archivo | Qué hacer |
|---|---|
| PouchBrisa-Mac.zip, de la última versión en GitHub (Releases) | Doble clic en Finder. Debe aparecer PouchBrisa.app. Pasa al paso 2. |
| PouchBrisa-main.zip (Code → Download ZIP) o clon de Git | Contienen el proyecto. Compila como se explica a continuación. |
| Artefacto de GitHub Actions | Descomprime el paquete externo y después PouchBrisa-Mac.zip. |

### Compilar el código

Abre Terminal desde Spotlight con ⌘ + espacio. Necesitas Xcode 15.3 o posterior (Swift 5.10). Si nunca has usado Swift en ese Mac, instala Xcode desde la App Store y ábrelo una vez para aceptar la licencia.

Descomprime el código. En Terminal escribe `cd`, añade un espacio, arrastra desde Finder la carpeta en la que ves **build.sh**, y pulsa Intro. Ejecuta estas líneas de una en una.

```bash
ls build.sh
bash build.sh
open build
```

El script ejecuta las pruebas, compila para Apple Silicon e Intel, firma la app en local y crea el ZIP. Comprueba que aparece `Executed 4 tests, with 0 failures` y `Executed 19 tests, with 1 test skipped and 0 failures` (la prueba saltada es la medición opcional de rendimiento) y que termina con `Listo`. Si falla, no uses una compilación anterior. En la carpeta abierta busca **PouchBrisa.app**.

## 2. Instalar

1. Arrastra PouchBrisa.app a **Aplicaciones** en Finder.
2. Ábrela desde Aplicaciones. La firma es local y no hay notarización de Apple: si macOS la bloquea, compílala tú con el paso anterior. No desactives Gatekeeper.
3. Si activas la categoría **Instaladores**, macOS te pedirá permiso para leer **Descargas**. Las demás categorías no necesitan permisos.

## 3. Primera limpieza sin riesgo

1. Pulsa **Analizar** (⌘R). El análisis solo lee; no mueve nada.
2. Abre **Archivos**, ordena por tamaño y marca solo lo que reconozcas. Cierra antes las apps a las que pertenecen esas cachés.
3. Pulsa **A la Papelera…** y comprueba el recuento y el tamaño del aviso antes de confirmar.
4. Abre la Papelera en Finder: los archivos están ahí. Si aparece **Devolver** en el menú contextual, vuelven a su sitio; si no, arrástralos a su carpeta.
5. Usa tus apps un día. Si todo va bien, vacía la Papelera desde Finder. PouchBrisa nunca la vacía.

## Si algo falla

| Síntoma | Acción |
|---|---|
| Terminal indica que no encuentra build.sh | Repite el paso de arrastrar la carpeta descomprimida que contiene el archivo. |
| `error: no such module 'XCTest'` | Tienes solo las herramientas de línea de órdenes. Instala Xcode y ejecuta `sudo xcode-select -s /Applications/Xcode.app`. |
| «Análisis parcial» en el Resumen | Algunas carpetas no se pudieron leer o no eran seguras (enlaces, otro disco). Es normal; esas rutas se omiten. |
| Instaladores aparece vacío | Revisa **Ajustes del Sistema → Privacidad y seguridad → Archivos y carpetas → PouchBrisa → Descargas**. |
| «Modificados o no disponibles» tras mover | Un archivo cambió desde el análisis y se dejó en su sitio. Vuelve a analizar. |
| Una app va más lenta tras limpiar | Está regenerando su caché. Si echas algo en falta, recupéralo de la Papelera. |

## Actualizar o desinstalar

Para actualizar, reemplaza la app en Aplicaciones. Para quitarla, muévela a la Papelera. El historial de **Actividad** vive en las preferencias de `io.github.alessiogonzalez.PouchBrisa`; puedes borrarlo antes desde la propia app. No instala servicios de inicio ni tareas programadas.

[Recuperar archivos de la Papelera](https://support.apple.com/es-es/guide/mac-help/mh26859/mac) · [Abrir apps de desarrolladores no identificados](https://support.apple.com/es-es/guide/mac-help/mh40616/mac)
