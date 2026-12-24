// Hojas de papel: se comban, se retuercen, ondean y se despegan por la esquina. El dorso queda en blanco.
import * as T from 'three';
import {textura, limita} from './base.js';
import {GLSL} from './brisa-zonas.js';

export const ANCHO = .66, ALTO = .85;
export const papel = (nombre, color) => textura(T, 384, 496, (g, w, h) => {
  g.fillStyle = '#fbfdfc'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() < .5 ? '#0c384008' : '#ffffff'; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
  g.fillStyle = color; g.fillRect(0, 0, w, 14);
  g.beginPath(); g.arc(58, 60, 20, 0, 7); g.fill();
  g.fillStyle = '#0C3840'; g.font = '700 58px Outfit, sans-serif'; g.textBaseline = 'middle'; g.fillText(nombre, 98, 64, w - 128);
  g.fillStyle = '#c4dade'; [.84, .62, .76, .5, .72, .8, .38].forEach((a, i) => { g.beginPath(); g.roundRect(40, 138 + i * 44, (w - 80) * a, 13, 7); g.fill(); });
});

export function hoja(mapa, ancho = ANCHO, alto = ALTO, evita) {
  const geo = new T.PlaneGeometry(ancho, alto, 14, 18);
  const mat = new T.MeshStandardMaterial({map: mapa, emissive: '#fff', emissiveMap: mapa, emissiveIntensity: .24, roughness: .78, side: T.DoubleSide, envMapIntensity: .7});
  if (evita) mat.transparent = true;
  mat.customProgramCacheKey = () => evita ? 'hoja-zonas' : 'hoja';
  mat.onBeforeCompile = s => {
    if (evita) { Object.assign(s.uniforms, evita.uniforms); s.fragmentShader = GLSL + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= libre(); if (gl_FragColor.a < .01) discard;'); }
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.8, .87, .87);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (!gl_FrontFacing) totalEmissiveRadiance = emissive * vec3(.78, .86, .87);');
  };
  const h = new T.Mesh(geo, mat);
  h.userData = {base: geo.attributes.position.array.slice(), ancho, alto, mapa: m => { mat.map = mat.emissiveMap = m; }};
  return h;
}

// comba: curva a lo ancho; torsion: alabeo; onda: aleteo que recorre la hoja; esquina 0..1: cuánto se ha levantado.
export function dobla(h, {comba = 0, torsion = 0, onda = 0, fase = 0, esquina = 0}) {
  const a = h.geometry.attributes.position, {base: b, ancho, alto} = h.userData, w = ancho / 2, v = alto / 2;
  const dx = .707, dy = -.707, max = (w + v) * .707, linea = max * (1 - limita(esquina) * .92), R = ancho * .17;
  for (let i = 0; i < a.count; i++) {
    let x = b[i * 3], y = b[i * 3 + 1];
    const nx = x / w, ny = y / v;
    let z = (comba * (nx * nx - .35) * .12 + torsion * nx * ny * .09) * (ancho / ANCHO) + onda * Math.sin(y * 6 / (alto / ALTO) + x * 3 - fase) * .028 * (.4 + (1 - ny) * .5);
    if (esquina > 0) {
      const d = x * dx + y * dy - linea;
      if (d > 0) {
        const ang = d / R, nd = ang < Math.PI ? R * Math.sin(ang) : -(d - Math.PI * R);
        x -= dx * (d - nd); y -= dy * (d - nd); z += ang < Math.PI ? R * (1 - Math.cos(ang)) : 2 * R;
      }
    }
    a.setXYZ(i, x, y, z);
  }
  a.needsUpdate = true; h.geometry.computeVertexNormals(); h.geometry.boundingSphere = null;
}
