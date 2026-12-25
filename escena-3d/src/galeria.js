// El muro de vistas: hojas de papel sobre la cara interior de una esfera, sin principio ni fin.
// Se arrastra con inercia, la velocidad comba las hojas y cada racha lo recorre como una ola.
import {WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, Mesh, ShaderMaterial, Texture, LinearMipmapLinearFilter, NoColorSpace, Vector2, Vector3, Vector4, Color} from 'three';
import {limita, suave, acerca} from './base.js';

// Tres hiladas de altura distinta. Una lista dentro de otra es una columna con dos hojas apiladas.
const HILADAS = [['anillo', 'resumen', ['barras', 'papelera']], ['duplicados', ['fila', 'muestras'], 'archivos', 'ajustes', 'apps'], ['actividad', 'categorias', 'proyectos']];
const ANCHO = 12, HUECO = .2, SALTO = ANCHO * .43, DESFASE = [0, 1.55, 3.3], ONDAS = 4;

function reparte(razon) {
  const sitios = []; let y = 0;
  HILADAS.forEach((h, f) => {
    // Cada columna mide a·alto + b de ancho; el alto común hace que la hilada cierre justo en ANCHO.
    const col = h.map(c => { if (!Array.isArray(c)) return {c: [c], a: razon[c], b: 0}; const s = 1 / c.reduce((n, p) => n + 1 / razon[p], 0); return {c, a: s, b: -s * HUECO * (c.length - 1)}; });
    const alto = (ANCHO - HUECO * h.length - col.reduce((n, c) => n + c.b, 0)) / col.reduce((n, c) => n + c.a, 0);
    let x = DESFASE[f];
    for (const c of col) { const w = c.a * alto + c.b; let yy = y; for (const p of c.c) { const hh = w / razon[p]; sitios.push({p, x: x + w / 2, y: yy - hh / 2, w, h: hh}); yy -= hh + HUECO; } x += w + HUECO; }
    y -= alto + HUECO;
  });
  return {sitios, alto: -y};
}

const COMUN = /* glsl */`
uniform float uR, uD, uT; uniform vec2 uVel; uniform vec4 uOnda[${ONDAS}]; uniform vec2 uRumbo[${ONDAS}];
uniform vec2 uC, uS; uniform float uFase, uAlza, uVuelo, uZ; uniform vec4 uMeta; uniform float uSombra;
vec2 empuja;
float alza(vec2 p, vec2 q) {
  empuja = vec2(0.);
  float h = .035 * sin(p.x * .9 + uT * .9 + uFase) + .03 * sin(q.x * 1.8 - q.y * 1.2 + uT * 1.3 + uFase * 2.);
  float v = length(uVel);
  if (v > .001) { vec2 d = uVel / v; float e = dot(q, d); h += v * (e * e * .62 - e * .3 - .12) + v * .1 * sin(e * 5. + uT * 11. + uFase); }
  for (int i = 0; i < ${ONDAS}; i++) { if (uOnda[i].w < .002) continue;
    vec2 o = p - uOnda[i].xy, d = uRumbo[i]; float s = dot(o, d) - uOnda[i].z, l = dot(o, vec2(-d.y, d.x)), g = exp(-s * s * 1.5 - l * l * .07);
    h += uOnda[i].w * g * (1.2 + .3 * sin(dot(q, d) * 4. - uT * 11.)); empuja += d * uOnda[i].w * g * .34; }
  float c = max(0., q.x + q.y - 1.05); h += c * c * (.16 + .05 * sin(uT * 1.7 + uFase) + uAlza * .3);
  c = max(0., -q.x - q.y - 1.25); h += c * c * .12;
  float lejos = smoothstep(2.4, 5., length(p * vec2(1., 1.15))); h += lejos * dot(q, normalize(p + .001)) * dot(q, normalize(p + .001)) * .4;
  return h + uAlza * .14;
}
vec3 pared(vec2 p, float h) { float a = p.x / uR, b = p.y / uR; return vec3(sin(a) * cos(b), sin(b), -cos(a) * cos(b)) * (uR - h) + vec3(0., 0., uR - uD); }
vec3 punto(vec2 q) {
  vec2 p = uC + q * uS;
  float h = alza(p, q); p += empuja * (uSombra > .5 ? .5 : 1.);
  vec3 a = pared(p, uSombra > .5 ? h * .15 - .03 : h);
  if (uVuelo <= 0.) return a;
  float f = uVuelo * uVuelo * (3. - 2. * uVuelo), m = sin(3.14159 * uVuelo);
  vec3 b = vec3(uMeta.xy + q * uMeta.zw, -uZ + m * uZ * (.1 * q.x * q.x + .05 * sin(q.x * 3. + q.y * 2. + uT * 9.)));
  return mix(a, b, f);
}`;
const VERTICE = COMUN + /* glsl */`
varying vec2 vQ; varying float vLuz;
void main() {
  vec2 q = position.xy * 2.; vQ = q;
  vec3 a = punto(q), n = normalize(cross(punto(q + vec2(.03, 0.)) - a, punto(q + vec2(0., .03)) - a));
  vLuz = dot(n, normalize(vec3(-.42, .62, .66))) - .66;
  gl_Position = projectionMatrix * vec4(a, 1.);
}`;
const BRUMA = /* glsl */`
uniform vec4 uVano; uniform vec3 uCielo; uniform float uT, uVela;
float azar(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(azar(i), azar(i + vec2(1., 0.)), f.x), mix(azar(i + vec2(0., 1.)), azar(i + 1.), f.x), f.y); }
// 0 en el centro del vano y 1 donde la bruma se lo come todo; el borde respira.
float bruma(vec2 px) {
  vec2 p = (px - uVano.xy) / uVano.zw * 2. - 1.; float n = ruido(px / uVano.w * 5. + vec2(uT * .06, 0.)) * .6 + ruido(px / uVano.w * 11. - vec2(uT * .09, 0.)) * .4 - .5;
  float lado = smoothstep(.84, 1.1, abs(p.x) + n * .1), alto = smoothstep(.82, 1.02, abs(p.y) + n * .08);
  return 1. - (1. - lado) * (1. - alto);
}`;
const FRAGMENTO = BRUMA + /* glsl */`
uniform sampler2D uMapa; uniform vec2 uS; uniform float uM, uVuelo, uSombra, uAlza, uFuerza; varying vec2 vQ; varying float vLuz;
// Hoja con la esquina superior derecha redonda, como las de la portada.
float hoja(vec2 l, vec2 s, float k) { float r = l.x > 0. && l.y > 0. ? k * 5.6 : k; vec2 d = abs(l) - s + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
void main() {
  float f = smoothstep(0., 1., uVuelo), libre = (1. - bruma(gl_FragCoord.xy)) * mix(uVela, 1., step(.0001, uVuelo)); libre = mix(libre, 1., min(1., f * 8.));
  if (uSombra > .5) {
    float b = .16 + uAlza * .1, d = hoja(vQ * uS, uS - b, .05); gl_FragColor = vec4(.047, .22, .25, smoothstep(b, -b, d) * .3 * libre * (1. - f)); return;
  }
  vec2 l = vQ * uS; float r = uS.x * .016, d = hoja(l, uS, r), aa = fwidth(d) + 1e-5;
  float a = 1. - smoothstep(-aa, 0., d);
  vec2 s = uS - uM; float dentro = 1. - smoothstep(-aa, 0., hoja(l, s, r * .8));
  vec3 papel = vec3(.995, .995, .985), c = mix(papel, texture2D(uMapa, l / s * .5 + .5, -.35).rgb, dentro * uFuerza);
  float luz = clamp(vLuz, -.75, .4) * (1. - f * f * f), umbra = smoothstep(.02, .75, -luz) * .62;
  // La sombra del papel es azul, del color del cielo que la rellena.
  c = mix(c * mix(vec3(1.), vec3(.5, .73, .8), umbra), vec3(1.), max(0., luz) * .4);
  // Las hojas oscuras se aclaran antes: si no, la bruma deja borrones negros en el borde.
  float oscura = 1. - dot(c, vec3(.333)); gl_FragColor = vec4(mix(uCielo, c, mix(.35 + .65 * libre, libre * libre, oscura)), a * libre);
}`;
const CIELO = BRUMA + /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / uVano.w, m = p * vec2(1.5, 2.6) + vec2(-uT * .025, 0.); float n = ruido(m) * .55 + ruido(m * 2.1 + 7.) * .3 + ruido(m * 4.3) * .15;
  float y = gl_FragCoord.y / uVano.w; gl_FragColor = vec4(mix(uCielo, vec3(.965, .988, .993), smoothstep(.42, .78, n) * .8 * smoothstep(0., .18, y)), 1.);
}`;

const quieta = f => new Promise(r => setTimeout(r, f));

export async function monta(sec, botones) {
  const vano = sec.querySelector('.muro-vano'), lienzo = document.createElement('canvas'), nombre = document.createElement('p'), fuera = new AbortController(), oye = {signal: fuera.signal}, pasiva = {signal: fuera.signal, passive: true};
  lienzo.setAttribute('aria-hidden', 'true'); nombre.className = 'muro-nombre'; nombre.setAttribute('aria-hidden', 'true');
  const render = new WebGLRenderer({canvas: lienzo, antialias: true, powerPreference: 'high-performance'});
  sec.prepend(lienzo); vano.append(nombre); sec.classList.add('muro-3d');

  const piezas = {}; botones.forEach((b, k) => { const im = b.querySelector('img'), w = +im.getAttribute('width'), h = +im.getAttribute('height'); piezas[b.parentElement.dataset.p] = {k, b, im, w, h, nombre: b.getAttribute('aria-label')}; });
  // El margen de papel es un 1,1 % del ancho, igual que en la hoja abierta (visor-hoja).
  const MARGEN = .011, razon = Object.fromEntries(Object.entries(piezas).map(([p, z]) => { const m = MARGEN / (1 - 2 * MARGEN); return [p, (1 + 2 * m) / (z.h / z.w + 2 * m)]; }));
  const {sitios, alto: ALTO} = reparte(razon);
  sitios.forEach((s, i) => { Object.assign(s, piezas[s.p], {w: s.w, h: s.h, i, alza: 0, vuelo: 0, copia: null, fuerza: 0, caja: null}); });
  const porK = []; sitios.forEach(s => { porK[s.k] = s; });

  const escena = new Scene(), camara = new PerspectiveCamera(45, 1, .1, 50), geo = new PlaneGeometry(1, 1, 30, 22);
  const cielo = getComputedStyle(sec).backgroundColor.match(/[\d.]+/g).map(n => n / 255);
  const G = {uR: {value: 6.2}, uD: {value: 5}, uT: {value: 0}, uVel: {value: new Vector2()}, uVano: {value: new Vector4()}, uCielo: {value: new Color().setRGB(...cielo.slice(0, 3), '')}, uVela: {value: 0}, uZ: {value: 2.4},
    uOnda: {value: Array.from({length: ONDAS}, () => new Vector4())}, uRumbo: {value: Array.from({length: ONDAS}, () => new Vector2(1, 0))}};
  G.uCielo.value = new Vector3(...cielo.slice(0, 3));
  const fondo = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({uniforms: G, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: CIELO, depthTest: false, depthWrite: false}));
  fondo.frustumCulled = false; fondo.renderOrder = -1; escena.add(fondo);
  const vacia = new Texture();
  const material = sombra => new ShaderMaterial({vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthTest: false, depthWrite: false,
    uniforms: {...G, uC: {value: new Vector2()}, uS: {value: new Vector2()}, uM: {value: 0}, uFase: {value: 0}, uAlza: {value: 0}, uVuelo: {value: 0}, uMeta: {value: new Vector4()}, uSombra: {value: sombra}, uFuerza: {value: 0}, uMapa: {value: vacia}}});
  const copias = [];
  const copia = n => copias[n] ||= [1, 0].map(s => { const m = new Mesh(geo, material(s)); m.frustumCulled = false; escena.add(m); return m; });

  // ---- cámara, tamaño y medidas ----
  const c = {x: 0, y: 0}, v = {x: 0, y: 0}, ve = {x: 0, y: 0}, medida = {w: 1, h: 1, cab: 0, u: .01, tx: .5, ty: .5}; let meta = null, topeX = 5, topeY = 4;
  const talla = () => {
    const W = lienzo.clientWidth, H = lienzo.clientHeight, w = vano.clientWidth, h = vano.clientHeight; if (!W || !H || !h) return;
    const movil = w < 700, razonV = w / h, pr = Math.min(devicePixelRatio || 1, movil ? 2 : 1.75);
    render.setPixelRatio(pr); render.setSize(W, H, false);
    const D = movil ? 6 : 5, visto = limita(movil ? 7 : 8.4 / razonV, 3.6, 7.2);
    G.uD.value = D; G.uR.value = movil ? 7 : 6.2; camara.fov = 2 * Math.atan(visto / 2 / D) * 180 / Math.PI;
    Object.assign(medida, {w, h, cab: H - h, u: visto / h, ty: visto / 2 / D, tx: visto / 2 / D * razonV});
    camara.aspect = razonV; camara.setViewOffset(w, h, 0, h - H, W, H); camara.updateProjectionMatrix();
    G.uVano.value.set(0, 0, w * pr, h * pr);
    const e = enPared(1, 0), a = enPared(0, 1); topeX = Math.abs(e.x) + .4; topeY = Math.abs(a.y) + (H - h) * medida.u * .35 + .3;
  };
  // Del vano (−1…1) al muro y del muro a píxeles del vano.
  const enPared = (nx, ny) => { const R = G.uR.value, D = G.uD.value, d = new Vector3(nx * medida.tx, ny * medida.ty, -1).normalize(), o = R - D, b = -d.z * o, t = b + Math.sqrt(b * b + R * R - o * o); const x = d.x * t, y = d.y * t, z = d.z * t - o; return {x: Math.atan2(x, -z) * R, y: Math.asin(limita(y / R, -1, 1)) * R}; };
  const enPixel = (x, y) => { const R = G.uR.value, a = x / R, b = y / R, z = Math.cos(a) * Math.cos(b) * R - R + G.uD.value; return [(Math.sin(a) * Math.cos(b) * R / z / medida.tx + 1) / 2 * medida.w, (1 - Math.sin(b) * R / z / medida.ty) / 2 * medida.h]; };
  // Copias de una hoja en la red infinita: cada piso va corrido SALTO para que nada se repita en columna.
  const pos = (s, i, j) => ({x: s.x + i * ANCHO + j * SALTO - c.x, y: s.y - j * ALTO - c.y});
  const cercana = s => { let mejor = null; const j0 = Math.round((s.y - c.y) / ALTO); for (let j = j0 - 1; j <= j0 + 1; j++) { const i0 = Math.round((c.x - s.x - j * SALTO) / ANCHO); for (let i = i0 - 1; i <= i0 + 1; i++) { const p = pos(s, i, j), d = Math.hypot(p.x, p.y * 1.3); if (!mejor || d < mejor.d) mejor = {i, j, d, ...p}; } } return mejor; };
  const bajo = (px, py) => { const p = enPared(px / medida.w * 2 - 1, 1 - py / medida.h * 2); for (const s of vistas) if (Math.abs(s.px - p.x) < (s.s.w + HUECO) / 2 && Math.abs(s.py - p.y) < (s.s.h + HUECO) / 2) return s; return null; };
  let vistas = [];

  // ---- rachas ----
  const ondas = Array.from({length: ONDAS}, () => ({x: 0, y: 0, d: 0, a: 0, r: 7})); let turno = 0, ultima = -9;
  const racha = (x, y, dx, dy, fuerza) => { const n = Math.hypot(dx, dy) || 1, o = ondas[turno = (turno + 1) % ONDAS]; Object.assign(o, {x: x + c.x, y: y + c.y, d: -1.2, a: fuerza, r: 3.4 + fuerza * 2.4}); G.uRumbo.value[turno].set(dx / n, dy / n); ultima = G.uT.value; };

  // ---- vuelo de la hoja elegida ----
  let elegida = null, destino = null, llega = null, vela = 1;
  const api = {
    vuela(k, rect) {
      const s = porK[k], q = s.copia && Math.abs(pos(s, s.copia.i, s.copia.j).x) < 7 ? s.copia : cercana(s);
      if (elegida && elegida !== s) elegida.vuelo = 0;
      elegida = s; s.copia = {i: q.i, j: q.j}; destino = rect; s.sentido = 1; v.x = v.y = 0; nombre.classList.remove('ya');
      const p = pos(s, q.i, q.j); meta = {x: c.x + p.x * .6, y: c.y + p.y * .6};
      // El lienzo tiene que cubrir la ventana para que el vuelo no se corte.
      const r = lienzo.getBoundingClientRect(); if (r.top > 0) scrollBy({top: r.top, behavior: 'smooth'}); else if (r.bottom < innerHeight) scrollBy({top: r.bottom - innerHeight, behavior: 'smooth'});
      vela = .1; pide(); return Promise.race([new Promise(f => { llega = f; }), quieta(2500)]);
    },
    vuelve() { vela = 1; if (elegida) elegida.sentido = -1; llega?.(); llega = null; pide(); },
    quita() { fuera.abort(); mira.disconnect(); mide.disconnect(); cancelAnimationFrame(raf); raf = -1; sitios.forEach(s => { s.mapa?.dispose(); s.b.removeAttribute('style'); }); copias.flat().forEach(m => m.material.dispose()); geo.dispose(); fondo.geometry.dispose(); fondo.material.dispose(); render.dispose(); render.forceContextLoss(); lienzo.remove(); nombre.remove(); sec.removeAttribute('data-listo'); sec.classList.remove('muro-vuela'); },
  };

  // ---- dedo, ratón y rueda ----
  let coge = null, sobre = null, foco = porK[botones.indexOf(document.activeElement)] || null; const raton = {x: 0, y: 0, t: 0, v: 0};
  const local = e => { const r = vano.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  vano.addEventListener('pointerdown', e => { if (e.button || visorAbierto()) return; const [x, y] = local(e); coge = {id: e.pointerId, x, y, x0: x, y0: y, t: performance.now(), lejos: false}; meta = null; }, oye);
  vano.addEventListener('pointermove', e => {
    const [x, y] = local(e), t = performance.now();
    if (coge && e.pointerId === coge.id) {
      const dt = Math.max(8, t - coge.t) / 1000, dx = -(x - coge.x) * medida.u, dy = (y - coge.y) * medida.u * (e.pointerType === 'touch' ? .0 : 1);
      if (!coge.lejos && Math.hypot(x - coge.x0, y - coge.y0) > 6) { coge.lejos = true; vano.setPointerCapture(e.pointerId); vano.classList.add('coge'); nombre.classList.remove('ya'); }
      if (coge.lejos) { c.x += dx; c.y += dy; const f = Math.min(1, dt * 18); v.x += (dx / dt - v.x) * f; v.y += (dy / dt - v.y) * f; }
      Object.assign(coge, {x, y, t}); pide(); return;
    }
    if (e.pointerType === 'touch') return;
    // Un gesto rápido con el cursor levanta una ola en su misma dirección.
    const dt = Math.max(1, t - raton.t), dx = x - raton.x, dy = y - raton.y, rapido = dt < 90 ? Math.hypot(dx, dy) / dt : 0; raton.v += (rapido - raton.v) * .35; Object.assign(raton, {x, y, t});
    if (raton.v > 1.5 && G.uT.value - ultima > .4) { const p = enPared(x / medida.w * 2 - 1, 1 - y / medida.h * 2); racha(p.x, p.y, dx, -dy, limita(raton.v * .22, .4, .95)); }
    sobre = bajo(x, y); vano.classList.toggle('sobre', !!sobre);
  }, pasiva);
  const suelta = e => {
    if (!coge || e.pointerId !== coge.id) return; const g = coge; coge = null; vano.classList.remove('coge');
    if (g.lejos) { if (performance.now() - g.t > 80) v.x = v.y = 0; const n = Math.hypot(v.x, v.y); if (n > 7) racha(-v.x * .2, -v.y * .2, -v.x, -v.y, limita(n * .03, .25, .6)); if (n > 22) { v.x *= 22 / n; v.y *= 22 / n; } return; }
    if (e.type === 'pointerup') pulsa = [g.x, g.y];
  };
  // Se abre en el «click», no al soltar: si no, el toque caería también sobre la hoja recién abierta.
  let pulsa = null;
  vano.addEventListener('click', e => {
    if (!pulsa || e.target.closest('button')) return; const s = bajo(...pulsa); pulsa = null; if (!s) return;
    s.s.copia = {i: s.i, j: s.j}; s.s.b.focus({preventScroll: true}); meta = null; s.s.b.click();
  }, oye);
  vano.addEventListener('pointerup', suelta, oye); vano.addEventListener('pointercancel', suelta, oye);
  vano.addEventListener('pointerleave', () => { sobre = null; vano.classList.remove('sobre'); }, oye);
  vano.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); meta = null; c.x += e.deltaX * medida.u; v.x += (e.deltaX * medida.u * 14 - v.x) * .25; }, {signal: fuera.signal, passive: false});
  const visorAbierto = () => elegida?.sentido === 1;

  // ---- teclado: al enfocar un botón el muro lleva su hoja al centro; las flechas saltan a la vecina ----
  const centra = s => { const p = cercana(s); s.copia = {i: p.i, j: p.j}; meta = {x: c.x + p.x, y: c.y + p.y}; v.x = v.y = 0; pide(); };
  botones.forEach((b, k) => {
    b.addEventListener('focus', () => { foco = porK[k]; if (b.matches(':focus-visible') && !visorAbierto()) centra(foco); }, oye);
    b.addEventListener('blur', () => { foco = null; }, oye);
    b.addEventListener('keydown', e => {
      const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key]; if (!d) return; e.preventDefault();
      const yo = porK[k], aqui = cercana(yo); let mejor = null;
      for (const s of sitios) { if (s === yo) continue; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = pos(s, aqui.i + i, aqui.j + j), dx = p.x - aqui.x, dy = p.y - aqui.y, a = dx * d[0] + dy * d[1], l = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (a < .3) continue; const n = a + l * 2.2; if (!mejor || n < mejor.n) mejor = {n, s, i: aqui.i + i, j: aqui.j + j}; } }
      if (mejor) { mejor.s.b.focus({preventScroll: true}); const p = pos(mejor.s, mejor.i, mejor.j); mejor.s.copia = {i: mejor.i, j: mejor.j}; meta = {x: c.x + p.x, y: c.y + p.y}; racha(-d[0] * 3, -d[1] * 2, d[0], d[1], .22); }
    }, oye);
  });

  // ---- cada fotograma ----
  let raf = 0, antes = 0, visible = false, rueda = scrollY;
  const pinta = ahora => {
    const dt = Math.min(.05, (ahora - antes) / 1000 || .016); antes = ahora; const T = G.uT.value += dt;
    const baja = scrollY - rueda; rueda = scrollY; if (Math.abs(baja) < 400 && !elegida) c.y -= baja * medida.u * .22;
    const x0 = c.x, y0 = c.y;
    if (meta) { c.x = acerca(c.x, meta.x, 5, dt); c.y = acerca(c.y, meta.y, 5, dt); if (Math.hypot(c.x - meta.x, c.y - meta.y) < .004) meta = null; ve.x = acerca(ve.x, (c.x - x0) / dt, 9, dt); ve.y = acerca(ve.y, (c.y - y0) / dt, 9, dt); }
    else { if (!coge?.lejos) { c.x += v.x * dt; c.y += v.y * dt; const f = Math.exp(-2.1 * dt); v.x *= f; v.y *= f; } else if (performance.now() - coge.t > 60) { v.x *= .8; v.y *= .8; } ve.x = acerca(ve.x, v.x, 10, dt); ve.y = acerca(ve.y, v.y, 10, dt); }
    const n = Math.hypot(ve.x, ve.y), k = n ? Math.min(.95, n * .085) / n : 0; G.uVel.value.set(-ve.x * k, -ve.y * k);
    ondas.forEach((o, i) => { o.d += o.r * dt; o.a *= Math.exp(-.5 * dt); if (o.d > 14) o.a = 0; G.uOnda.value[i].set(o.x - c.x, o.y - c.y, o.d, o.a); });
    G.uVela.value = acerca(G.uVela.value, vela, vela < 1 ? 4 : 3, dt);

    vistas = []; const lejos = topeY + 2;
    for (const s of sitios) {
      const jm = Math.round((s.y - c.y) / ALTO);
      for (let j = jm - 2; j <= jm + 2; j++) { const im = Math.round((c.x - s.x - j * SALTO) / ANCHO); for (let i = im - 1; i <= im + 1; i++) { const p = pos(s, i, j), suya = s === elegida && s.copia.i === i && s.copia.j === j; if (suya || Math.abs(p.x) - s.w / 2 < topeX && Math.abs(p.y) - s.h / 2 < Math.min(lejos, topeY)) vistas.push({s, i, j, px: p.x, py: p.y, suya}); } }
      s.alza = acerca(s.alza, (sobre?.s === s || foco === s && s.b.matches(':focus-visible')) && !coge?.lejos ? 1 : 0, 9, dt); s.fuerza = s.mapa ? acerca(s.fuerza, 1, 6, dt) : 0;
    }
    if (elegida) { elegida.vuelo = limita(elegida.vuelo + dt / .85 * elegida.sentido); if (elegida.vuelo >= 1 && llega) { llega(); llega = null; } if (elegida.vuelo <= 0 && elegida.sentido < 0) elegida = null; }
    copias.forEach(p => p.forEach(m => { m.visible = false; }));
    vistas.forEach((o, n) => {
      const {s} = o; copia(n).forEach((m, q) => {
        const u = m.material.uniforms, S = q === 0; m.visible = true; m.renderOrder = o.suya ? 900 : S ? 0 : 1 + n;
        u.uC.value.set(o.px + (S ? .05 : 0), o.py - (S ? .1 + s.alza * .07 : 0)); u.uS.value.set(s.w / 2 + (S ? .1 : 0), s.h / 2 + (S ? .1 : 0)); u.uM.value = s.w * MARGEN; u.uFase.value = s.i * 1.7 + o.i + o.j * 2; u.uAlza.value = s.alza; u.uFuerza.value = s.fuerza; u.uMapa.value = s.mapa || vacia; u.uVuelo.value = o.suya ? s.vuelo : 0;
        if (o.suya && destino) { const r = destino(), l = lienzo.getBoundingClientRect(), cy = r.top + r.height / 2 - l.top - medida.cab, cx = r.left + r.width / 2 - l.left, z = G.uZ.value; if (r.width) s.rect = [(cx / medida.w * 2 - 1) * medida.tx * z, (1 - cy / medida.h * 2) * medida.ty * z, r.width / medida.w * medida.tx * z, r.height / medida.h * medida.ty * z]; if (s.rect) u.uMeta.value.fromArray(s.rect); }
      });
    });
    render.render(escena, camara); botonera();
  };
  // Los botones de la lista siguen a su hoja más céntrica, para el foco y los lectores de pantalla.
  const botonera = () => {
    for (const s of sitios) {
      const q = foco === s && s.copia ? {...s.copia, ...pos(s, s.copia.i, s.copia.j)} : cercana(s), a = s.w / 2, b = s.h / 2, e = [[-a, b], [0, b], [a, b], [-a, -b], [0, -b], [a, -b]].map(([x, y]) => enPixel(limita(q.x + x, -7, 7), limita(q.y + y, -7, 7)));
      const xs = e.map(p => p[0]), ys = e.map(p => p[1]), x0 = limita(Math.min(...xs), 0, medida.w - 48), y0 = limita(Math.min(...ys), 0, medida.h - 48), x1 = limita(Math.max(...xs), x0 + 48, medida.w), y1 = limita(Math.max(...ys), y0 + 48, medida.h), caja = [x0, y0, x1 - x0, y1 - y0].map(Math.round);
      s.real = [Math.min(...xs), Math.max(...ys)]; if (caja.join() !== s.caja) { s.caja = caja.join(); s.b.style.cssText = `transform:translate(${caja[0]}px,${caja[1]}px);width:${caja[2]}px;height:${caja[3]}px`; }
    }
    const f = !coge?.lejos && !elegida && (sobre || foco && foco.b.matches(':focus-visible') && {s: foco, ...cercana(foco), foco: true}); nombre.classList.toggle('ya', !!f); sec.classList.toggle('muro-vuela', !!elegida);
    if (f) { if (nombre.textContent !== f.s.nombre) nombre.textContent = f.s.nombre; const p = pos(f.s, f.i, f.j), [x, y] = enPixel(p.x - f.s.w / 2, p.y - f.s.h / 2); nombre.style.transform = `translate(${Math.round(limita(x + 6, 12, medida.w - nombre.offsetWidth - 12))}px,${Math.round(limita(y - 6, 12, medida.h - 60))}px)`; }
  };
  const bucle = t => { raf = 0; pinta(t); if (visible) pide(); };
  const pide = () => { if (!raf && visible) raf = requestAnimationFrame(bucle); };
  const mira = new IntersectionObserver(es => { visible = es.at(-1).isIntersecting && !document.hidden; dentro = es.at(-1).isIntersecting; if (visible) { antes = performance.now(); pide(); } }); let dentro = false, saludo = false;
  document.addEventListener('visibilitychange', () => { visible = dentro && !document.hidden; antes = performance.now(); pide(); }, oye);
  lienzo.addEventListener('webglcontextlost', () => { if (!fuera.signal.aborted) { visible = false; sec.classList.remove('muro-3d'); sec.removeAttribute('data-listo'); } }, oye);
  // Primera ráfaga, al llegar al muro.
  const llegada = new IntersectionObserver(([e]) => { if (e.isIntersecting && !saludo) { saludo = true; racha(-5, .5, 1, -.15, .85); llegada.disconnect(); } }, {threshold: .35}); llegada.observe(vano);
  fuera.signal.addEventListener('abort', () => llegada.disconnect());

  // Arranca con el resumen en el centro.
  const r0 = sitios.find(s => s.p === 'resumen'); c.x = r0.x + .7; c.y = r0.y - r0.h * .32;
  talla(); const mide = new ResizeObserver(() => { talla(); if (!visible) pinta(performance.now()); }); mide.observe(sec); mide.observe(vano);
  // Las imágenes suben a la gráfica de una en una, primero las que se van a ver.
  const orden = [...sitios].sort((a, b) => cercana(a).d - cercana(b).d);
  const sube = async s => { const im = new Image(); im.src = s.im.src; await im.decode(); if (fuera.signal.aborted) return; const t = new Texture(im); t.colorSpace = NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = Math.min(8, render.capabilities.getMaxAnisotropy()); t.needsUpdate = true; render.initTexture(t); s.mapa = t; };
  await Promise.all(orden.slice(0, 4).map(s => sube(s).catch(() => {})));
  mira.observe(lienzo); G.uVela.value = 1; pinta(performance.now()); sec.setAttribute('data-listo', '');
  (async () => { for (const s of orden.slice(4)) { await sube(s).catch(() => {}); await quieta(30); } })();
  return api;
}
