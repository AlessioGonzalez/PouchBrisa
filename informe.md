# PouchBrisa. Revisión segura de archivos antiguos antes de enviarlos a la Papelera de macOS

**Alessio Gonzalez** · 13 de diciembre de 2026 · Informe 1.0 · PouchBrisa 0.3.0 beta · MIT

![Figura 1. Resumen de PouchBrisa tras analizar una carpeta personal ficticia de 19 archivos.](docs/PouchBrisa.png)

## Resumen

Las utilidades de limpieza prometen espacio libre, pero el riesgo está en mover un archivo que el usuario no eligió. PouchBrisa, antes Brisa, analiza cuatro carpetas de la Biblioteca y de Descargas, enseña los archivos antiguos y solo envía a la Papelera los que el usuario marca. Este informe recoge la auditoría previa a su publicación, los cambios que produjo y las mediciones que los respaldan.

La revisión encontró dos fallos confirmados en el traslado y varios riesgos. El más grave: si otro archivo ocupaba el sitio del elegido entre la última comprobación y el traslado, terminaba en la Papelera sin aviso. Ahora cada archivo movido se compara con el analizado y, si no coincide, se devuelve a su sitio sin pisar nada. Las 18 pruebas del núcleo pasan con carpetas temporales y una Papelera simulada. Con 300.000 archivos ficticios, buscar tarda 39 ms y ordenar por nombre 209 ms; antes, con solo 100.000, tardaba 204 ms y 2,5 s. Quedan por validar en pantalla VoiceOver, el teclado y la Papelera real.

## 1. Planteamiento

### 1.1 Problema y contexto

Una caché antigua parece prescindible, pero puede contener mapas sin conexión o miniaturas que una app tardará en regenerar. Por eso PouchBrisa no decide: propone, el usuario revisa y la Papelera conserva todo hasta que se vacía desde Finder. La app debe garantizar que lo que se mueve es exactamente lo que se ve marcado.

El análisis y el traslado ocurren en momentos distintos. Entre ambos, un archivo puede cambiar, desaparecer o ser sustituido por otro con el mismo nombre. Una comprobación previa reduce ese intervalo, pero no lo elimina: el sistema de archivos se consulta por ruta, y la ruta puede apuntar a otro archivo un instante después.

### 1.2 Preguntas

**P1.** ¿Puede terminar en la Papelera un archivo ajeno a la selección, sustituido, enlazado, de otro usuario o fuera de las cuatro carpetas?

**P2.** ¿Coinciden el recuento y el tamaño que ve el usuario con los archivos que se procesan, también con búsquedas, filtros, cancelaciones y fallos parciales?

**P3.** ¿Sigue respondiendo la lista con cientos de miles de archivos?

### 1.3 Alcance

Se revisó el código completo de la versión `dd5b57a` de Brisa: núcleo, modelo, vistas, `Package.swift`, `Info.plist`, el script de empaquetado, GitHub Actions y el README. Todas las pruebas usan carpetas temporales con archivos ficticios. No se analizó la carpeta real del usuario ni se movió ningún archivo personal.

## 2. Materiales

| Elemento | Detalle |
|---|---|
| Equipo | Mac con chip Apple M5 y 24 GB, macOS 27.0 |
| Herramientas | Xcode con Swift 6.4.2 en modo de lenguaje 5, SwiftPM 5.10 |
| Código de partida | Brisa `dd5b57a`, 14 archivos de texto y 2 imágenes |
| Destino | macOS 14 o posterior, arm64 y x86_64 |
| Datos | Carpetas temporales generadas por las pruebas; ninguna carpeta real |

## 3. Métodos

### 3.1 Arquitectura

`PouchBrisaCore` contiene el análisis, el traslado y el filtro de la lista. No depende de la interfaz y se prueba entero con XCTest. `PouchBrisa` contiene la app SwiftUI: estado en un modelo `@MainActor`, análisis y traslado en tareas en segundo plano que se pueden cancelar.

Al analizar, cada archivo debe ser regular, del usuario, con un solo enlace físico, sin marcas de oculto ni bloqueado, en el mismo disco que la carpeta personal y en una ruta sin enlaces simbólicos. Se guardan su inodo, dispositivo, tamaño en bloques y fecha de cambio.

### 3.2 Traslado en tres pasos

1. **Antes.** Se repiten todas las comprobaciones del análisis y se comparan el inodo, el tamaño y la fecha de cambio con los guardados. Si algo difiere, el archivo se deja y se cuenta como modificado.
2. **Durante.** `FileManager.trashItem` mueve el archivo e informa de su destino en la Papelera.
3. **Después.** Se comprueba que el archivo de la Papelera tiene el mismo inodo y dispositivo. Si no los tiene, otro archivo ocupó su sitio entre los pasos 1 y 2: se devuelve con `renamex_np` y `RENAME_EXCL`, que falla en vez de sobrescribir, y solo si la carpeta de origen sigue siendo segura. Si no se puede devolver, el aviso final da su nombre. Si macOS no informa del destino, el archivo no cuenta como movido y se pide volver a analizar.

### 3.3 Lo que ve el usuario frente a lo que se mueve

La búsqueda, la categoría, el orden y el modo «Solo selección» forman un `FileFilter` del núcleo. El modelo guarda la lista filtrada y solo la recalcula cuando cambia el filtro o, en «Solo selección», la selección. Si el filtro oculta algún archivo marcado, el botón de Papelera y ⌘⌫ quedan bloqueados hasta pulsar **Ver toda la selección**. La confirmación muestra el recuento y el tamaño exactos de lo que se va a procesar.

### 3.4 Revisión independiente

Tres subagentes revisaron el trabajo por separado: uno auditó el núcleo y el modelo en solo lectura con experimentos en una copia, otro rediseñó la interfaz con las guías de Apple y un tercero auditó la accesibilidad de la interfaz nueva. Sus hallazgos confirmados se corrigieron, con prueba de regresión cuando están en el núcleo.

Tras ver las capturas, el autor eligió una dirección más visual. La interfaz final muestra el reparto del espacio en un anillo de Swift Charts, usa una paleta de cuatro colores validada para contraste y daltonismo, y añade a la lista chips por categoría, barras de tamaño y fechas relativas. Conserva todos los arreglos de accesibilidad, pero esa segunda versión no pasó una auditoría completa nueva. Después se añadió en Ajustes una pestaña Apariencia con tema, estilo de fondo, color del brillo y densidad de la lista; se aplica al momento y se guarda en las preferencias de la app. Las capturas de esa revisión mostraron que `chartAngleSelection` abría una categoría con solo pasar el puntero por el anillo, porque en macOS también responde al movimiento del ratón. Se sustituyó por un gesto de pulsación que calcula la categoría a partir del ángulo.

### 3.5 Reproducción

```
cd Fuentes
bash build.sh
POUCHBRISA_RENDIMIENTO=$PWD/docs/datos/rendimiento.csv swift test -c release --filter Rendimiento
swift run PouchBrisa --render-artwork
python3 scripts/web.py
```

La medición crea hasta 300.000 archivos de 100 bytes en una carpeta temporal, repite cada operación tres veces y guarda la mediana. Las capturas usan otra carpeta temporal con 19 archivos ficticios y la borran al terminar.

## 4. Resultados

### 4.1 Hallazgos de la auditoría

| Gravedad | Hallazgo | Estado | Prueba |
|---|---|---|---|
| Alta | Un archivo que sustituye al elegido entre la comprobación y el traslado acababa en la Papelera | Corregido: comparación posterior y devolución sin sobrescribir | `testSwapAfterCheckIsPutBack`, `testSwappedFileIsNeverPutBackOverAnotherFile` |
| Alta | Si macOS no informaba del destino, el archivo contaba como movido sin comprobarse | Corregido: cuenta como «sin confirmar» | `testUnknownDestinationIsNotCountedAsMoved` |
| Media | Tras mover con «Solo selección», la lista quedaba vacía aunque hubiera archivos | Corregido en el modelo | Manual |
| Media | La lista filtraba todos los archivos en cada redibujado; ordenar 100.000 por nombre tardaba 2,5 s | Corregido: lista guardada, búsqueda por bytes y clave de orden precalculada | `RendimientoTests` |
| Media | Una carpeta `DiagnosticReports` dentro de una app se excluía de Registros | Corregido: solo se excluye la de primer nivel | `testNestedDiagnosticReportsFolderStaysInLogs` |
| Baja | Una cancelación o un fallo total dejaban una entrada vacía en Actividad | Corregido | Manual |
| Baja | Tras cancelar, se perdía la selección de lo que no llegó a moverse | Corregido: se conserva | Manual |
| Baja | La tabla solo ordenaba de mayor a menor y de la A a la Z | Corregido: ambos sentidos | `testFilterMatchesWhatIsMoved` |
| Baja | Las acciones de GitHub no estaban fijadas a una versión exacta | Corregido: fijadas por SHA | — |

No se encontró ningún camino por el que un archivo no seleccionado, enlazado, de otro usuario o fuera de las cuatro carpetas llegue a quedarse en la Papelera. Lo cubren `testLinksAreExcluded`, `testRedirectedLibraryIsExcluded`, `testRejectsForeignHome`, `testRevalidatesBeforeMoving` y `testHiddenAndLockedFilesAreExcluded`.

### 4.2 Accesibilidad de la interfaz nueva

La auditoría de la interfaz encontró 3 problemas altos, 9 medios y 9 bajos; ninguno crítico confirmado. Se corrigieron todos salvo dos parciales.

| Gravedad | Hallazgo | Estado |
|---|---|---|
| Alta | Avisos en naranja con contraste 2,2:1 en modo claro | Texto en color primario; naranja solo en el icono |
| Alta | Tarjeta de categoría inactiva atenuada por debajo de 4,5:1 | Sin atenuación; el estado lo dice el texto «Inactiva» |
| Alta | La tabla no se podía recorrer con las flechas | Selección de filas, Espacio para marcar y menú contextual |
| Media | Salir durante un traslado cortaba la tarea sin guardar Actividad | La app espera a que termine el archivo en curso |
| Media | ⌘⌫ podía abrir la confirmación desde el buscador o fuera de Archivos | Solo en Archivos; en un campo de texto borra la línea |
| Media | Fin del análisis y del traslado no se anunciaban a VoiceOver | Anuncios añadidos |
| Media | Botón rojo con texto a 3,5:1 | Rojo propio: 5,7:1 en claro y 5,2:1 en oscuro |
| Media | Cifras clave en gris secundario (3,9:1 en claro) | En color primario |
| Media | Concordancia en singular («1 archivo seleccionados») | Corregida en todos los textos |
| Media | Ventana mínima demasiado justa | Cabecera y barra de filtros se reorganizan; barra lateral más estrecha |
| Baja | Columnas sin título en la tabla | Parcial: cada control lleva su nombre accesible |
| Baja | Tras un traslado siguen marcados también los fallidos y modificados | Parcial: el aviso lo indica |

El resto de hallazgos bajos (títulos de alertas, «Descartar cambios», terminología, badges) se corrigieron. Las promesas de «Devolver» se cambiaron por «recuperarlos desde la Papelera», porque no se comprobó que Finder lo ofrezca para archivos movidos con `trashItem`.

### 4.3 Pruebas

Se ejecutaron 18 pruebas del núcleo, todas superadas: 9 heredadas de Brisa y 9 nuevas. La prueba de rendimiento se salta salvo que se pida. Las pruebas de sustitución y de `DiagnosticReports` fallan con el código de Brisa, lo que confirma que detectan el defecto.

### 4.4 Rendimiento

Mediana de tres repeticiones, en milisegundos, con compilación de publicación. La búsqueda ignora mayúsculas y acentos.

| Archivos | Análisis | Búsqueda | Sin resultados | Orden por nombre | Orden por fecha | Solo selección |
|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 132 | 1 | 1 | 3 | 1 | 1 |
| 100.000 | 1.339 | 12 | 11 | 62 | 33 | 17 |
| 300.000 | 4.946 | 39 | 37 | 209 | 91 | 59 |

Con la versión anterior, sobre 100.000 archivos, la búsqueda tardaba 204 ms por pulsación y ordenar por nombre 2.491 ms. La interfaz espera además 250 ms desde la última tecla antes de filtrar. El análisis corre en segundo plano y se puede cancelar.

### 4.5 Empaquetado

`build.sh` genera una app universal con `minos 14.0` en arm64 y x86_64, firmada en local, y un ZIP sin atributos extendidos. Xcode avisa de que x86_64 está en desuso para su SDK más reciente; el aviso no impide compilar ni cambia el destino.

## 5. Discusión

### 5.1 Interpretación

La respuesta a P1 es negativa dentro de lo probado. La comprobación posterior no impide que un archivo ajeno entre un instante en la Papelera, pero sí que se quede allí. Cerrar ese instante exigiría mover por descriptor de archivo, algo que `trashItem` no ofrece; una Papelera propia se saltaría el mecanismo del sistema. Se prefirió conservar el comportamiento del sistema y deshacer el error.

Para P2, el bloqueo por selección oculta y la confirmación con cifras exactas mantienen alineados lo visible y lo procesado. Para P3, el filtrado con 300.000 archivos queda en decenas de milisegundos y el orden por nombre por debajo de un cuarto de segundo.

### 5.2 Amenazas a la validez

Las pruebas simulan la Papelera con `moveItem`. La sustitución se provoca dentro del propio traslado, no por otro proceso concurrente. APFS no reutiliza inodos; en otro sistema de archivos la comparación por inodo podría no detectar una sustitución. Los tiempos dependen del equipo y de que los archivos ficticios sean pequeños y de nombre corto. La medición no incluye el coste de dibujar la tabla.

### 5.3 Comprobaciones manuales pendientes

| Área | Qué comprobar |
|---|---|
| VoiceOver | Barra lateral, casillas de la tabla con el nombre del archivo, botones de icono, alertas |
| Teclado | Recorrer la app sin ratón; ⌘R, ⌘., ⌘⌫, ⌘, y Esc en alertas |
| Ventanas pequeñas | 760 × 520 con texto grande |
| Anillo | Animación al analizar, «Reducir movimiento» y abrir una categoría al pulsar su segmento (el paso del puntero ya no la abre en las capturas) |
| Apariencia | Cambiar el tema con la ventana de Ajustes abierta y VoiceOver en las muestras de color |
| Tabla con barras | Fluidez al desplazarse con 300.000 filas |
| Papelera real | Mover tres archivos ficticios y comprobar si Finder ofrece **Devolver** para ellos. Hasta entonces la app solo promete recuperarlos desde la Papelera |
| Salida | ⌘Q durante un traslado largo muestra el aviso |
| Permisos | Instaladores pide acceso a Descargas una sola vez |

## 6. Conclusiones

PouchBrisa mueve solo lo que el usuario marca y deshace la sustitución de un archivo durante el traslado. La interfaz muestra el espacio de un vistazo con un anillo por categoría, sigue el modo claro u oscuro y el filtrado responde con 300.000 archivos. Antes de una versión pública faltan la validación manual de accesibilidad, la firma Developer ID con runtime reforzado y la notarización. Hasta entonces se mantiene la etiqueta beta.

## Glosario

**Inodo.** Número que identifica un archivo dentro de un disco, aunque cambie de nombre o de carpeta.

**Enlace físico.** Segundo nombre para el mismo archivo. Moverlo dejaría el contenido accesible por la otra ruta.

**Notarización.** Revisión automática de Apple que permite abrir una app descargada sin avisos.

## Referencias

[1] Apple. [FileManager.trashItem(at:resultingItemURL:)](https://developer.apple.com/documentation/foundation/filemanager/trashitem(at:resultingitemurl:)). Traslado a la Papelera.

[2] Apple. [Table](https://developer.apple.com/documentation/swiftui/table). Tablas en SwiftUI para macOS.

[3] Apple. [Human Interface Guidelines: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility). Pautas de accesibilidad.

[4] Apple. [Recuperar archivos de la Papelera](https://support.apple.com/es-es/guide/mac-help/mh26859/mac). Uso de Devolver.

## Licencia

Código y documentación bajo licencia MIT. La presentación web adapta los estilos del informe de PouchKit, de AlessioGonzalez, con la misma licencia.

## Material suplementario

[Rendimiento](datos/rendimiento.csv) · [Resumen en oscuro](docs/PouchBrisa-oscuro.png) · [Archivos en claro](docs/PouchBrisa-archivos.png) · [Archivos en oscuro](docs/PouchBrisa-archivos-oscuro.png) · [Instalación](docs/instalacion.md)

## Registro de cambios

**1.0 · 13 de diciembre de 2026.** Primera auditoría de PouchBrisa 0.3.0, antes Brisa 1.0.0. Nuevo nombre e identificador, interfaz con anillo de categorías, comprobación posterior al traslado, filtro en el núcleo y medición de rendimiento.
