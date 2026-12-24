# Instalar PouchBrisa en tu Mac

[Inicio](../README.md) · [Informe](informe.md)

En ** → Acerca de este Mac** comprueba que tienes macOS 14 o posterior. La compilación es universal: funciona en Mac con chip de Apple y con Intel.

## 1. Elige la descarga que tienes

| Archivo | Qué hacer |
|---|---|
| PouchBrisa-Mac.zip generado localmente | Doble clic en Finder. Debe aparecer PouchBrisa.app. Pasa al paso 2. |
| PouchBrisa-2.0-fuentes.zip o clon de la rama 2.0 | Contienen el proyecto. Compila como se explica a continuación. |
| Artefacto de GitHub Actions | Descomprime el paquete externo y después PouchBrisa-Mac.zip. |

### Compilar el código

Abre Terminal desde Spotlight con ⌘ + espacio. Necesitas Xcode completo con Swift 5.10 o posterior y Rust estable 1.90 o posterior instalado mediante [rustup](https://rustup.rs/). La primera compilación descarga las dependencias de Cargo. Si nunca has usado Swift en ese Mac, instala Xcode desde la App Store y ábrelo una vez para aceptar la licencia.

Descomprime el código. En Terminal escribe `cd`, añade un espacio, arrastra desde Finder la carpeta en la que ves **build.sh**, y pulsa Intro. Ejecuta estas líneas de una en una.

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
bash build.sh
open build
```

El script ejecuta las pruebas, compila para Apple Silicon e Intel, firma la app en local y crea el ZIP. Comprueba que finaliza con `Listo` y sin fallos. Las mediciones opcionales se omiten en la compilación normal. Encontrarás la app en `build/PouchBrisa.app`. Si actualizas el motor, vuelve a ejecutar el script para enlazar de nuevo la biblioteca.

## 2. Instalar

1. Arrastra PouchBrisa.app a **Aplicaciones** en Finder.
2. Ábrela desde Aplicaciones. La firma es local y no hay notarización de Apple: si macOS la bloquea, compílala tú con el paso anterior. No desactives Gatekeeper.
3. macOS puede pedir permiso para acceder a las carpetas seleccionadas. Activa los avisos solo si quieres recordatorios.

## 3. Revisar copias

Pulsa **Buscar duplicados…** en el resumen, añade las carpetas y elige **Analizar selección**. En **Duplicados** elige la copia que quieres conservar. Comprueba las marcas desde **Mi plan** antes de confirmar. Si solo quieres ver resultados, cierra el inventario. Los discos externos son de solo lectura.

## 4. Análisis rápido

1. Pulsa **Analizar** (⌘R). El análisis solo lee; no mueve nada.
2. Abre **Archivos**, ordena por tamaño y marca solo lo que reconozcas. Cierra antes las apps a las que pertenecen esas cachés.
3. Pulsa **A la Papelera…** y comprueba el recuento y el tamaño del aviso antes de confirmar.
4. Abre la Papelera en Finder: los archivos están ahí. Si aparece **Devolver** en el menú contextual, vuelven a su sitio; si no, arrástralos a su carpeta.
5. Usa tus apps un día. Si todo va bien, vacía la Papelera desde Finder. PouchBrisa nunca la vacía.

## 5. Mantenimiento

1. **Desinstalar apps**: cierra la app, pulsa **Revisar…** y comprueba la lista. Lo que puede contener datos tuyos aparece sin marcar.
2. **Proyectos y cachés**: añade tus carpetas de proyectos y pulsa **Buscar en mis proyectos**. Después tendrás que instalar o compilar otra vez lo que muevas.
3. **Restos de apps**: una lista vacía es normal. Solo aparecen datos de fabricantes sin ninguna app instalada y sin cambios en 30 días.

## Si algo falla

| Síntoma | Acción |
|---|---|
| Terminal indica que no encuentra build.sh | Repite el paso de arrastrar la carpeta descomprimida que contiene el archivo. |
| `error: no such module 'XCTest'` | Tienes solo las herramientas de línea de órdenes. Instala Xcode y ejecuta `sudo xcode-select -s /Applications/Xcode.app`. |
| «Análisis incompleto» en el Resumen | Algunas carpetas no se pudieron leer o no eran seguras (enlaces, otro disco). Es normal; esas rutas se omiten. |
| Instaladores aparece vacío | Revisa **Ajustes del Sistema → Privacidad y seguridad → Archivos y carpetas → PouchBrisa → Descargas**. |
| «Modificados o no disponibles» tras mover | Un archivo cambió desde el análisis y se dejó en su sitio. Vuelve a analizar. |
| «macOS no permitió mover» al desinstalar | Activa PouchBrisa en **Ajustes del Sistema → Privacidad y seguridad → Gestión de apps**. Para los contenedores, también en **Acceso total al disco**. |
| Una app va más lenta tras limpiar | Está regenerando su caché. Si echas algo en falta, recupéralo de la Papelera. |

## Actualizar o desinstalar

Para actualizar, reemplaza la app en Aplicaciones. Para quitarla, muévela a la Papelera. El historial de **Actividad** vive en las preferencias de `io.github.alessiogonzalez.PouchBrisa`; puedes borrarlo antes desde la propia app. Antes de desinstalar, puedes eliminar tus perfiles para retirar también sus recordatorios.

[Recuperar archivos de la Papelera](https://support.apple.com/es-es/guide/mac-help/mh26859/mac) · [Abrir apps de desarrolladores no identificados](https://support.apple.com/es-es/guide/mac-help/mh40616/mac)
