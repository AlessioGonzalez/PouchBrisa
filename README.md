<p align="center"><img src="Resources/Icon.png" width="112" alt="Icono de PouchBrisa"></p>

# PouchBrisa 2.0.0

**Candidata local para macOS 14 o posterior, Apple Silicon e Intel.** La app conserva el resumen, el anillo, las tablas y la apariencia del frontal SwiftUI. Rust hace el inventario, compara archivos, comprueba los cambios y solicita los traslados a la Papelera de macOS. El tamaño lógico es orientativo. Los clones de APFS pueden compartir bloques.

[Compilar en tu Mac](docs/instalacion.md) · [Pruebas del motor](Engine/tests/safety.rs) · [Web del proyecto](https://alessiogonzalez.github.io/PouchBrisa/)

![Resumen de PouchBrisa con archivos de ejemplo](docs/Resumen-2.png)

## Buscar duplicados

1. Desde **Resumen**, pulsa **Buscar duplicados…**. Añade carpetas locales. Protege las que quieras comparar sin mover su contenido y excluye las que no quieras leer.
2. Pulsa **Analizar selección**. Puedes incluir las categorías del análisis rápido y activar la comparación visual de fotos y vídeos. Los parecidos son sugerencias. Los duplicados exactos pasan por una comparación byte a byte.
3. En **Duplicados**, pulsa **Conservar** en una copia que quieras mantener. Marca las demás que quieras apartar y revisa **Mi plan**. Puedes combinar las selecciones de varias vistas sin sumar dos veces un mismo archivo.
4. Cierra las apps afectadas y confirma solo después de comprobar el listado. Antes de cada traslado de un duplicado, el motor vuelve a verificar la copia que conservas en el mismo disco. Si falla, detiene ese grupo. La aplicación nunca vacía la Papelera.

![Duplicados de ejemplo en el modo oscuro](docs/Duplicados-2.png)

**Grandes y antiguos** filtra por tipo, tamaño, antigüedad y ruta. **Mapa de carpetas** compara dos ubicaciones del inventario. **Apps y proyectos** agrupa cachés y permite consultar tamaños de desarrollo. Los perfiles permiten recordar selecciones de carpetas, comparar totales y programar avisos. Los avisos nunca inician una limpieza.

## Mantenimiento

Cuatro vistas para lo que no es un archivo suelto. Buscar solo lee. Lo que marques va a la Papelera de macOS después de confirmarlo.

| Vista | Qué hace | Qué deja fuera |
|---|---|---|
| Estado del Mac | Muestra procesador, memoria, disco, red, batería y las apps que más consumen. La nota de salud explica cada punto que resta. | No cambia nada ni guarda las medidas. |
| Desinstalar apps | Reúne una app y los datos que llevan su identificador exacto. | Apps de Apple, abiertas o instaladas por el administrador. Los datos que pueden ser tuyos aparecen sin marcar. |
| Restos de apps | Busca datos de apps que ya no están y elementos de arranque que abren un programa borrado. | Fabricantes con otra app o servicio instalado, y datos con cambios en los últimos 30 días. |
| Proyectos y cachés | Encuentra `node_modules`, `target`, `.build`, `Pods` y otras carpetas que se vuelven a generar, cachés de desarrollo y modelos de IA. | Carpetas con archivos guardados en Git, claves o programas en uso. Los modelos y los entornos de Python nunca se marcan en bloque. |

Los datos de una app solo se mueven si antes se ha movido la app. Cada carpeta se comprueba otra vez justo antes del traslado: si ha cambiado por otra, se queda donde está.

![Desinstalar una app de ejemplo](docs/Desinstalar-2.png)

![Proyectos de ejemplo con carpetas que se pueden volver a generar](docs/Proyectos-2.png)

## Compilación y estructura

Con Xcode completo, Rust estable y los destinos de macOS instalados, ejecuta `bash build.sh`. El script genera la biblioteca estática universal antes de ejecutar las pruebas de Swift.

| Ruta | Función |
|---|---|
| [Engine](Engine/) | Motor Rust, comprobaciones y pruebas con archivos temporales |
| [Bridge](Bridge/) | Interfaz C entre Rust y Swift |
| [Sources/PouchBrisaCore](Sources/PouchBrisaCore/) | Adaptación del inventario, selección y filtros de la tabla nativa |
| [Sources/PouchBrisa](Sources/PouchBrisa/) | Interfaz SwiftUI, preferencias, avisos y capturas |
| [Tests](Tests/) | Pruebas de integración, modelo y medición opcional |
| [Flujo de GitHub Actions](.github/workflows/build.yml) | Pruebas, firma local y empaquetado para macOS |
| [Informe de la versión anterior](docs/informe.md) | Datos históricos de 0.3.0, anteriores al cambio de motor |

## Análisis rápido

Pulsa **Analizar el Mac** en el resumen. En **Ajustes** puedes elegir categorías y antigüedad. El valor inicial es de 30 días. En **Archivos** puedes buscar, ordenar y revisar lo marcado. Si un filtro oculta alguna marca, pulsa **Ver toda la selección** antes de continuar.

| Categoría | Carpeta | Criterio |
|---|---|---|
| Cachés de apps | `~/Library/Caches` | Archivos sueltos. Excluye bases de datos, preferencias, bloqueos y llaveros. |
| Registros | `~/Library/Logs` | Archivos `.log` y `.log.gz`, salvo la carpeta de diagnósticos de primer nivel. |
| Diagnósticos | `~/Library/Logs/DiagnosticReports` | Informes `.ips`, `.crash`, `.hang`, `.spin` y `.diag`. |
| Instaladores | `~/Downloads` | Solo `.dmg`, `.pkg`, `.iso` y `.xip` del primer nivel. Desactivada al principio. |

La antigüedad no prueba que un archivo sobre. Algunas apps guardan contenido sin conexión en su caché y otras lo volverán a descargar.

## Cobertura y estado

- Los discos externos se revisan en modo de lectura. Se omiten ubicaciones de nube reconocidas, elementos remotos, enlaces, paquetes, repositorios Git y archivos de otros usuarios. La detección de sincronización no cubre todos los proveedores. Comprueba los avisos de cobertura antes de interpretar el resultado.
- Las pruebas locales incluyen 40 casos de Rust y 44 de Swift con carpetas temporales y traslados simulados. Las dos mediciones de rendimiento se activan aparte.
- El paquete tiene firma local. Quedan pendientes Developer ID, notarización, prueba en un Mac Intel físico, discos externos reales, VoiceOver y validación de la Papelera real. El flujo de GitHub Actions está preparado para probarse cuando se publique la rama.

## Privacidad

La aplicación procesa el inventario en el Mac. **Actividad** guarda hasta 30 operaciones con fecha, recuento y tamaño. Los perfiles guardados incluyen rutas y filtros en las preferencias locales. El resumen exportado omite nombres y rutas. No hay telemetría ni limpieza programada.

## Licencia

Código y documentación bajo licencia [MIT](LICENSE). Proyecto independiente de Apple. Antes se llamaba Brisa.
