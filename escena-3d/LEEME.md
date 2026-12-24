# Escenas 3D de la web

Código fuente de lo que sirve `docs/web`:

- `src/brisa.js` da `escena.js`: la portada, las carpetas y el viaje entre ambas.
- `src/galeria.js` da `galeria.js`: el muro de vistas de la app. Lo carga `brisa.js` al acercarse a la sección y libera su WebGL al alejarse. Las hojas salen de la lista del HTML (`data-p`) y su reparto en hiladas está en `HILADAS`.
- `src/familia*.js` da `familia*.js`: la baraja del final, común a las cuatro webs.

Las tres escenas comparten three.js en un único `trozo-*.js`. El nombre lleva una huella del contenido: al recompilar, borra los `trozo-*.js` que ya no se importen.

```bash
cd escena-3d
npm install --ignore-scripts
npm run build
```

Usa [three.js](https://threejs.org) 0.188.0, con licencia MIT (`LICENCIA-three.txt`). La web sirve los archivos ya compilados, sin CDN. Con `prefers-reduced-motion` la escena queda quieta (el muro pasa a ser un mosaico con desplazamiento horizontal) y, sin WebGL o sin JavaScript, la página muestra su versión en HTML y SVG.
