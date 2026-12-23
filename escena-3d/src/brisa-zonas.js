// El viento rodea la letra: lo que vuela se desvanece antes de entrar en el texto y los botones.
import * as T from 'three';

export const hayGL = () => !!document.createElement('canvas').getContext('webgl2');
const N = 16, MARGEN = 16;
export const GLSL = `uniform vec4 zonas[${N}]; uniform float margen;
float libre() { float a = 1.; for (int i = 0; i < ${N}; i++) { vec4 z = zonas[i]; if (z.z <= z.x) continue; vec2 d = max(max(z.xy - gl_FragCoord.xy, gl_FragCoord.xy - z.zw), 0.); a *= smoothstep(margen * .25, margen, length(d)); } return a; }\n`;

export function zonas() {
  const uniforms = {zonas: {value: Array.from({length: N}, () => new T.Vector4())}, margen: {value: MARGEN}};
  return {
    uniforms,
    // cajas en píxeles CSS de la ventana; lienzo: rectángulo del lienzo; dpr: su densidad.
    pon(cajas, lienzo, dpr) {
      uniforms.margen.value = MARGEN * dpr;
      uniforms.zonas.value.forEach((v, i) => { const c = cajas[i]; if (c) v.set((c.left - lienzo.left) * dpr, (lienzo.bottom - c.bottom) * dpr, (c.right - lienzo.left) * dpr, (lienzo.bottom - c.top) * dpr); else v.set(0, 0, 0, 0); });
    },
  };
}
// Los títulos se miden renglón a renglón; el resto, por su caja.
export function cajas(renglones, bloques) {
  const r = document.createRange(), sale = [];
  for (const e of document.querySelectorAll(renglones)) { r.selectNodeContents(e); sale.push(...r.getClientRects()); }
  for (const e of document.querySelectorAll(bloques)) sale.push(e.getBoundingClientRect());
  return sale.filter(c => c.width > 1 && c.height > 1);
}
