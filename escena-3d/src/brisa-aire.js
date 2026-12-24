// El aire dibujado: cintas blancas que avanzan, hacen un rizo y se deshacen, y la estela del cursor.
import * as T from 'three';
import {GLSL, zonas} from './brisa-zonas.js';

const N = 90;
const material = evita => new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide,
  uniforms: {cabeza: {value: 0}, largo: {value: .55}, fuerza: {value: 1}, ...(evita || zonas()).uniforms},
  vertexShader: 'attribute float s; attribute float lado; varying float vS, vL; void main(){ vS = s; vL = lado; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: GLSL + 'uniform float cabeza, largo, fuerza; varying float vS, vL; void main(){ float d = cabeza - vS; float a = smoothstep(0., .035, d) * (1. - smoothstep(largo * .25, largo, d)); if (a < .01) discard; vec3 c = mix(vec3(1.), vec3(.3, .68, .76), smoothstep(.0, .75, -vL)); gl_FragColor = vec4(c, a * fuerza * libre() * (1. - smoothstep(.75, 1., abs(vL)))); }',
});
function cinta(evita) {
  const geo = new T.BufferGeometry(), pos = new Float32Array(N * 6), s = new Float32Array(N * 2), lado = new Float32Array(N * 2), ind = [];
  for (let i = 0; i < N; i++) { s[i * 2] = s[i * 2 + 1] = i / (N - 1); lado[i * 2] = 1; lado[i * 2 + 1] = -1; if (i < N - 1) { const a = i * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('s', new T.BufferAttribute(s, 1)); geo.setAttribute('lado', new T.BufferAttribute(lado, 1)); geo.setIndex(ind);
  const m = new T.Mesh(geo, material(evita)); m.frustumCulled = false; return m;
}
// Extiende una línea de puntos a una tira con grosor que se afina en los extremos.
function tira(m, punto, grueso) {
  const a = m.geometry.attributes.position, p = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1); punto(u, p); punto(Math.min(1, u + .008), q); if (u > .99) { punto(u - .008, q); q[0] = 2 * p[0] - q[0]; q[1] = 2 * p[1] - q[1]; }
    let dx = q[0] - p[0], dy = q[1] - p[1]; const l = Math.hypot(dx, dy) || 1; const g = grueso * Math.sin(Math.PI * Math.min(.98, u * .9 + .05)) ** 1.3 / 2; dx *= g / l; dy *= g / l;
    a.setXYZ(i * 2, p[0] - dy, p[1] + dx, p[2]); a.setXYZ(i * 2 + 1, p[0] + dy, p[1] - dx, p[2]);
  }
  a.needsUpdate = true;
}

export function cintas(escena, evita) {
  const bolsa = Array.from({length: 14}, () => { const m = cinta(evita); m.visible = false; m.userData = {t: 0}; escena.add(m); return m; });
  let i = 0, esc = 1;
  return {
    escala(e) { esc = e; },
    // x, y: origen; dir: sentido; l: unidades por tramo; rizo: tamaño y lado del bucle.
    lanza(x, y, dir, l, rizo = .8, espera = 0, fina = false) {
      const m = bolsa[i++ % bolsa.length], L = l * 4.2, r = .34 * rizo * Math.max(.5, l), donde = .5 + Math.random() * .2, z = -.6 - Math.random() * 1.2, fase = Math.random() * 6;
      tira(m, (u, p) => {
        const th = T.MathUtils.smoothstep(u, donde - .17, donde + .17) * Math.PI * 2;
        p[0] = x + dir * (u * L + Math.abs(r) * 1.5 * Math.sin(th)); p[1] = y + r * (1 - Math.cos(th)) * 1.2 + Math.sin(u * 5 + fase) * .16 * l; p[2] = z;
      }, (fina ? .05 : .13) * esc);
      m.userData = {t: -espera, dura: 1.5 + L * .05}; m.material.uniforms.cabeza.value = 0; m.material.uniforms.fuerza.value = fina ? .7 : .95; m.visible = true;
    },
    pinta(dt) {
      for (const m of bolsa) if (m.visible) { const u = m.userData; u.t += dt; const q = Math.max(0, u.t / u.dura); m.material.uniforms.cabeza.value = (1 - (1 - q) ** 1.7) * 1.62; if (q >= 1) m.visible = false; }
    },
  };
}

export function estela(escena, evita) {
  const lineas = [0, 1].map(() => { const m = cinta(evita); m.material.uniforms.cabeza.value = 1; m.material.uniforms.largo.value = 1.1; m.visible = false; escena.add(m); return m; });
  const pts = []; let vida = 0, esc = 1;
  return {
    escala(e) { esc = e; },
    punto(p) { pts.push({x: p.x, y: p.y}); if (pts.length > 14) pts.shift(); vida = 1; },
    pinta(dt) {
      vida = Math.max(0, vida - dt * 2.2); if (pts.length > 2 && vida < .8) pts.shift();
      lineas.forEach((m, k) => {
        m.visible = pts.length > 3 && vida > 0; if (!m.visible) return;
        tira(m, (u, p) => {
          const f = u * (pts.length - 1), i = Math.min(pts.length - 2, f | 0), t = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
          for (const [n, e] of [[0, 'x'], [1, 'y']]) p[n] = .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3);
          p[1] += k ? .2 * esc * Math.sin(u * 3) : -.08 * esc * Math.sin(u * 3); p[2] = -.3;
        }, (k ? .06 : .13) * esc);
        m.material.uniforms.fuerza.value = vida * .9;
      });
    },
  };
}
