# Escenas 3D de la web

Código fuente de `docs/web/escena.js` (la escena de esta web) y de `docs/web/familia*.js` (la baraja de cristal del final, común a las cuatro webs).

```bash
cd escena-3d
npm install --ignore-scripts
npm run build
```

Usa [three.js](https://threejs.org) 0.188.0, con licencia MIT (`LICENCIA-three.txt`). La web sirve los archivos ya compilados, sin CDN. Con `prefers-reduced-motion` la escena queda quieta y, sin WebGL o sin JavaScript, la página muestra su versión en HTML y SVG.
