<p align="center"><img src="Resources/Icon.png" width="112" alt="Icono de PouchBrisa"></p>

# PouchBrisa

Utilidad para macOS que encuentra cachés, registros, informes de errores e instaladores antiguos de tu Mac y te deja revisarlos uno a uno antes de enviarlos a la Papelera. Nunca borra nada por su cuenta ni vacía la Papelera.

![Resumen de PouchBrisa con el espacio estimado y las cuatro categorías](docs/PouchBrisa.png)

**[Leer el informe completo](docs/informe.md)** · [Página web con vídeo](https://alessiogonzalez.github.io/PouchBrisa/) · [Vídeo en MP4](docs/PouchBrisa-video.mp4) · [Descargar la app](https://github.com/AlessioGonzalez/PouchBrisa/releases/latest/download/PouchBrisa-Mac.zip) · [Informe en HTML](docs/informe.html) · [Instalación detallada](docs/instalacion.md) · [Datos de rendimiento](docs/datos/)

> **Beta 0.3.1** · macOS 14 o posterior · Apple Silicon e Intel. El espacio que muestra es una **estimación**: se libera cuando vacías la Papelera desde Finder. Hasta entonces puedes recuperar cualquier archivo desde la Papelera.

## Qué hay aquí

| Ruta | Contenido |
|---|---|
| [docs/](docs/) | Página web (`index.html`), informe en Markdown y HTML, vídeo, capturas, datos de rendimiento y guía de instalación |
| [video/](video/) | Cómo se hizo el vídeo: guion, narración, planos y montaje con herramientas locales |
| [Sources/PouchBrisaCore/](Sources/PouchBrisaCore/) | Análisis, comprobaciones antes y después del traslado, filtro y orden de la lista |
| [Sources/PouchBrisa/](Sources/PouchBrisa/) | Interfaz SwiftUI, estado de la app, ilustraciones y capturas |
| [Tests/](Tests/) | Pruebas con carpetas temporales y una Papelera simulada, y una medición opcional |
| [scripts/web.py](scripts/web.py) | Genera la versión web del informe |
| [build.sh](build.sh) | Pruebas, app universal, firma local y creación del ZIP |
| [Flujo de GitHub Actions](.github/workflows/build.yml) | Compila, prueba y empaqueta en macOS con cada cambio |

## Empezar en 3 pasos

1. **Consigue la app.** Si tienes el ZIP de la app (`PouchBrisa-Mac.zip` de la [última versión](https://github.com/AlessioGonzalez/PouchBrisa/releases/latest) o `PouchBrisa-Mac.zip` del artefacto de GitHub Actions), descomprímelo. Si descargaste el código con **Code → Download ZIP**, descomprímelo, abre Terminal, escribe `cd ` con un espacio, arrastra la carpeta que contiene `build.sh` y pulsa Intro. Ejecuta `bash build.sh`. Encontrarás la app en `build/PouchBrisa.app`. [Requisitos y solución de errores](docs/instalacion.md).
2. **Analiza.** Mueve `PouchBrisa.app` a Aplicaciones, ábrela y pulsa **Analizar** (⌘R). En **Ajustes** (⌘,) eliges categorías y antigüedad: 7, 14, 30, 60 o 90 días desde la última modificación. El valor inicial es 30. En la pestaña **Apariencia** cambias el tema (automático, claro u oscuro), el fondo (paisaje, degradado o liso), el color del brillo y la densidad de la lista.
3. **Revisa y confirma.** En **Archivos** busca, ordena y marca lo que reconozcas. Cierra las apps afectadas, pulsa **A la Papelera…** y comprueba el recuento y el tamaño del aviso. Si la búsqueda oculta parte de lo marcado, el botón se bloquea hasta que pulses **Ver toda la selección**.

![Lista de archivos en modo oscuro con cuatro archivos marcados](docs/PouchBrisa-archivos-oscuro.png)

## Qué analiza

| Categoría | Carpeta | Criterio |
|---|---|---|
| Cachés de apps | `~/Library/Caches` | Archivos sueltos. Excluye bases de datos, preferencias, bloqueos y llaveros. |
| Registros | `~/Library/Logs` | Archivos `.log` y `.log.gz`, salvo la carpeta de diagnósticos de primer nivel. |
| Diagnósticos | `~/Library/Logs/DiagnosticReports` | Informes `.ips`, `.crash`, `.hang`, `.spin` y `.diag`. |
| Instaladores | `~/Downloads` | Solo `.dmg` y `.pkg` del primer nivel. Desactivada al principio. |

La antigüedad no prueba que un archivo sobre. Algunas apps guardan contenido sin conexión en su caché y otras lo volverán a descargar.

## Estado

| Parte | Resultado |
|---|---|
| Pruebas del núcleo con carpetas temporales y Papelera simulada | 18 superadas, macOS 27.0 |
| Archivo sustituido entre la comprobación y el traslado | Se detecta y se devuelve a su sitio sin pisar nada |
| Búsqueda y orden con 300.000 archivos ficticios | Ver [apartado 4 del informe](docs/informe.md#4-resultados) |
| App universal (arm64 y x86_64, macOS 14) y firma local | Comprobadas |
| VoiceOver, teclado y Papelera real en sesión gráfica | Pendientes de validación manual |
| Distribución | Sin firma Developer ID ni notarización |

## Privacidad

El análisis es local. PouchBrisa no usa la red, no tiene telemetría ni tareas programadas. Se omiten enlaces simbólicos y físicos, paquetes, elementos ocultos o bloqueados, archivos de otros usuarios y otros discos. **Actividad** guarda hasta 30 limpiezas con fecha, recuento y tamaño, sin nombres ni rutas. Si activas Instaladores, macOS pedirá permiso para Descargas.

## Licencia

Código y documentación bajo licencia [MIT](LICENSE). Proyecto independiente de Apple. Antes se llamaba Brisa.

---

## English summary

PouchBrisa is a SwiftUI utility for macOS 14+ (Apple Silicon and Intel) that finds old caches, logs, crash reports and installers and lets you review them before moving them to the Trash. It never deletes files or empties the Trash. Every file is checked again right before the move and compared afterwards; a file swapped in between is put back. Run `bash build.sh` to test and build `build/PouchBrisa.app`. This beta is ad hoc signed and not notarized. See the [report](docs/informe.md) for tests and performance measurements.
