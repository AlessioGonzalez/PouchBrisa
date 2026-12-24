// Escena de la sección «familia»: cuatro cartas de cristal, una luz y el espectro.
import * as T from 'three';
import {cara, dorso} from './baraja-arte.js';
import * as S from './baraja-shaders.js';

const ARTE = {cerebro: ['cerebro', 'Cerebro'], kit: ['boton', 'Kit'], brisa: ['viento', 'Brisa'], voz: ['onda', 'Voz']};
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t;

export async function monta(sec) {
  const lienzo = document.createElement('canvas'); lienzo.className = 'familia-lienzo'; lienzo.setAttribute('aria-hidden', 'true');
  let gl;
  try { gl = new T.WebGLRenderer({canvas: lienzo, antialias: true}); } catch { return null; }
  const enlaces = [...sec.querySelectorAll('.familia-carta')], h2 = sec.querySelector('.familia-titulo'), pie = sec.querySelector('.familia-pie'), aqui = sec.querySelector('.familia-aqui');
  const lineas = [...h2.querySelectorAll('span')].map(s => s.textContent.trim());
  const estiloH = getComputedStyle(h2), fuente = estiloH.fontFamily, peso = estiloH.fontWeight;
  await document.fonts.load(`${peso} 100px ${fuente}`).catch(() => {});
  const actual = enlaces.findIndex(a => a.dataset.web === sec.dataset.actual);
  sec.prepend(lienzo); sec.classList.add('familia-3d'); gl.autoClear = false;

  let W = 1, H = 1, U = 1, dpr = 1, vertical = false;
  const cam = new T.PerspectiveCamera(20, 1, 10, 30000), orto = new T.Camera();
  const rt = new T.WebGLRenderTarget(2, 2, {depthBuffer: false});
  const cuad = new T.PlaneGeometry(2, 2), plano = new T.PlaneGeometry(1, 1), recursos = [rt, cuad, plano];
  const color = c => new T.Color().setStyle(c, T.NoColorSpace);
  const com = {uLuz: {value: new T.Vector2()}, uCentro: {value: new T.Vector2()}, uHaz: {value: 1}, uTiempo: {value: 0}, uU: {value: 1},
    uEsp: {value: ['#ff7a1f', '#fff3dc', '#2f7bff', '#8a3dff'].map(color)}, uBg: {value: rt.texture}, uBuf: {value: new T.Vector2()}, uCss: {value: new T.Vector2()}, uDpr: {value: 1}};
  const sm = (fs, u, extra) => { const m = new T.ShaderMaterial({vertexShader: S.PLANO, fragmentShader: fs, uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, ...extra}); recursos.push(m); return m; };
  const tex = c => { const t = new T.CanvasTexture(c); t.anisotropy = 4; recursos.push(t); return t; };

  const titulo = document.createElement('canvas'), tTit = tex(titulo), vacio = tex(document.createElement('canvas'));
  tTit.generateMipmaps = false; tTit.minFilter = T.LinearFilter;
  const fondoU = {...com, uRes: com.uCss, uT0: {value: tTit}, uT1: {value: vacio}, uT2: {value: vacio}, uW: {value: new T.Vector3(0, 1, 1)}, uFondo: {value: color('#000000')}, uTinta: {value: color('#f4f0e4')}};
  const escFondo = new T.Scene().add(new T.Mesh(cuad, sm(S.FONDO, fondoU, {vertexShader: S.PANTALLA, blending: T.NoBlending, transparent: false})));
  const escCopia = new T.Scene().add(new T.Mesh(cuad, sm(S.COPIA, {uT: {value: rt.texture}}, {vertexShader: S.PANTALLA, blending: T.NoBlending, transparent: false})));
  const escCartas = new T.Scene(), escFx = new T.Scene(), texDorso = tex(dorso());
  const cartas = enlaces.map(a => {
    const [dibujo, indice] = ARTE[a.dataset.web];
    const u = {...com, uArte: {value: tex(cara(dibujo, indice, fuente))}, uDorso: {value: texDorso}, uTam: {value: new T.Vector2(1, 1)}, uGiro: {value: new T.Vector2()}, uOp: {value: 1}, uArteOp: {value: 1}, uBrillo: {value: 1}};
    const m = new T.Mesh(plano, sm(S.CARTA, u, {side: T.DoubleSide, forceSinglePass: true}));
    m.userData = {u}; escCartas.add(m); return m;
  });
  const destellos = [0, 1].map(() => { const u = {uOp: {value: 0}}; const m = new T.Mesh(plano, sm(S.DESTELLO, u, {blending: T.AdditiveBlending})); m.userData.u = u; escFx.add(m); return m; });

  function pintaTitulo() {
    const e = Math.min(dpr, 1.5), x = titulo.getContext('2d');
    titulo.width = Math.round(W * e); titulo.height = Math.round(H * e);
    x.scale(e, e); x.fillStyle = x.strokeStyle = '#fff'; x.textBaseline = 'middle';
    x.font = `${peso} 100px ${fuente}`;
    const ancho = Math.max(...lineas.map(l => x.measureText(l).width)) / 100;
    const px = Math.min(W * (vertical ? .9 : .68) / ancho, H * (vertical ? .11 : .2));
    x.font = `${peso} ${px}px ${fuente}`; x.lineWidth = px * .02;
    // La coma de la primera línea no puede tocar la segunda: el salto depende de la letra de cada web.
    const m = lineas.map(l => x.measureText(l)), salto = Math.max(px * 1.02, m[0].actualBoundingBoxDescent + (m[1]?.actualBoundingBoxAscent ?? 0) + px * .1) / H;
    const pos = vertical ? [[.05, .16, 'left'], [.95, .16 + salto, 'right']] : [[.05, .22, 'left'], [.95, .22 + salto, 'right']];
    lineas.forEach((l, i) => { const [fx, fy, al] = pos[i]; x.textAlign = al; x.fillText(l, fx * W, fy * H); x.strokeText(l, fx * W, fy * H); });
    tTit.dispose(); tTit.needsUpdate = true;
  }
  let sucio = true, visible = true, raf = 0, t = 0, antes = 0, encima = -1, foco = -1, pulsada = -1, tPulsada = 0, ido = 0, entra = 0, ultimo = -9;
  const raton = {x: 0, y: 0, dentro: false}, luz = {x: 0, y: 0}, centro = {x: 0, y: 0};
  function medir() {
    W = sec.clientWidth; H = sec.clientHeight; vertical = W < H * .85; U = Math.min(W, H * 1.3) * (vertical ? 1.35 : 1);
    dpr = Math.min(devicePixelRatio || 1, W < 800 ? 1.5 : 2);
    gl.setPixelRatio(dpr); gl.setSize(W, H, false); rt.setSize(Math.round(W * dpr), Math.round(H * dpr));
    com.uBuf.value.set(Math.round(W * dpr), Math.round(H * dpr)); com.uCss.value.set(W, H); com.uDpr.value = dpr; com.uU.value = U;
    cam.aspect = W / H; cam.position.z = H / 2 / Math.tan(T.MathUtils.degToRad(10)); cam.updateProjectionMatrix();
    pintaTitulo(); sucio = true;
  }
  const ro = new ResizeObserver(medir); ro.observe(sec); medir();
  luz.x = W * .85; luz.y = H * .15; centro.x = W / 2; centro.y = H * .65;

  const corta = new AbortController(), op = {signal: corta.signal, passive: true};
  const apunta = (cx, cy) => { const r = sec.getBoundingClientRect(); raton.x = cx - r.left; raton.y = cy - r.top; raton.dentro = true; ultimo = t; };
  sec.addEventListener('pointermove', e => apunta(e.clientX, e.clientY), op);
  sec.addEventListener('pointerleave', () => { raton.dentro = false; }, op);
  for (const ev of ['touchstart', 'touchmove']) sec.addEventListener(ev, e => apunta(e.touches[0].clientX, e.touches[0].clientY), op);
  enlaces.forEach((a, i) => {
    a.addEventListener('pointerenter', () => { encima = i; }, op);
    a.addEventListener('pointerleave', () => { if (encima === i) encima = -1; }, op);
    a.addEventListener('focus', () => { foco = i; }, op);
    a.addEventListener('blur', () => { if (foco === i) foco = -1; }, op);
    a.addEventListener('click', e => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // como cualquier enlace
      if (i === actual) return; // el cargador ya sube arriba
      e.preventDefault(); if (pulsada >= 0) return;
      pulsada = i; tPulsada = t; ido = setTimeout(() => location.assign(a.href), 720);
    }, {signal: corta.signal});
  });
  addEventListener('pageshow', () => { pulsada = -1; }, op);
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible && !raf) { antes = 0; raf = requestAnimationFrame(cuadro); } });
  io.observe(sec);

  const muelle = (m, meta, dt) => {
    const u = m.userData;
    if (!u.s) { u.s = {...meta, y: meta.y + H * .12, ry: meta.ry + 1.2}; u.v = Object.fromEntries(Object.keys(meta).map(n => [n, 0])); }
    for (const n in meta) for (let i = 0; i < 3; i++) { u.v[n] += ((meta[n] - u.s[n]) * 110 - u.v[n] * 16) * dt / 3; u.s[n] += u.v[n] * dt / 3; }
    return u.s;
  };
  const v3 = new T.Vector3();
  function caja(m) {
    const r = [1e9, 1e9, -1e9, -1e9]; m.updateMatrixWorld();
    for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { v3.set(a, b, 0).applyMatrix4(m.matrixWorld).project(cam); const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); }
    return r;
  }

  function cuadro(ms) {
    raf = 0; if (!visible) return; raf = requestAnimationFrame(cuadro);
    const dt = Math.min((ms - antes) / 1000 || .016, .05); antes = ms; t += dt; entra += dt;
    const elegida = pulsada >= 0 ? pulsada : foco >= 0 ? foco : encima;
    let lx = raton.x, ly = raton.y;
    if (!raton.dentro || (matchMedia('(pointer: coarse)').matches && t - ultimo > 2.5)) { lx = W * (.5 + .46 * Math.cos(t * .34 - .9)); ly = H * (.42 + .34 * Math.sin(t * .49 - 1)); }
    const kl = 1 - Math.exp(-dt * 8); luz.x += (lx - luz.x) * kl; luz.y += (ly - luz.y) * kl;
    com.uLuz.value.set(luz.x, H - luz.y); com.uTiempo.value = t;
    const mx = luz.x / W - .5, my = luz.y / H - .5;

    const cw = vertical ? Math.min(W * .37, H * .172) : Math.min(H * .33, W * .19);
    cartas.forEach((m, i) => {
      const k = i - 1.5;
      const s = vertical
        ? {x: W / 2 + (i % 2 ? 1 : -1) * cw * .62, y: H * (i < 2 ? .37 : .675) + (i % 2 ? 8 : 0), rz: (i % 2 ? -1 : 1) * .055}
        : {x: W / 2 + k * cw * 1.04, y: H * .6 + k * k * cw * .075, rz: -k * .085};
      const aqui_ = i === actual, sube = i === elegida ? 1 : 0;
      const meta = {x: s.x, y: s.y - (aqui_ ? cw * (vertical ? .08 : .3) : 0) - sube * cw * (vertical ? .07 : .2), z: 10 + i * 3 + (aqui_ ? 50 : 0) + sube * 90,
        w: cw * (1 + (aqui_ ? .05 : 0) + sube * .07), rz: s.rz * (sube || aqui_ ? .25 : 1), ry: mx * (sube ? .6 : .28), rx: my * (sube ? .35 : .12)};
      if (pulsada === i) Object.assign(meta, {x: W / 2, y: H * .52, z: 260, w: cw * (vertical ? 1.5 : 1.45), rz: 0, ry: Math.PI * 2, rx: 0});
      else if (pulsada >= 0) { meta.y += H * .06; }
      const e = muelle(m, meta, dt), h = e.w * 1.45, u = m.userData.u;
      m.position.set(e.x - W / 2, H / 2 - e.y, e.z); m.scale.set(e.w, h, 1); m.rotation.set(e.rx, e.ry, e.rz, 'ZYX');
      u.uTam.value.set(e.w, h); u.uGiro.value.set(e.rx, Math.sin(e.ry) * .5 + e.rz * .1); m.renderOrder = e.z;
      u.uOp.value = lim(entra * 2.5 - i * .25);
      u.uBrillo.value = sube ? 1.35 : aqui_ ? 1.15 : .9;
    });

    // el haz sigue a la carta señalada; sin señalar, sale de la carta actual
    const sel = cartas[elegida >= 0 ? elegida : actual >= 0 ? actual : 1];
    const kc = 1 - Math.exp(-dt * 7); centro.x += (sel.position.x + W / 2 - centro.x) * kc; centro.y += (H / 2 - sel.position.y - centro.y) * kc;
    com.uCentro.value.set(centro.x, H - centro.y); com.uHaz.value = lim(entra - .2);
    sel.updateMatrixWorld();
    const lw = new T.Vector3(luz.x - W / 2, H / 2 - luz.y, 0);
    const esq = [[-.46, -.47], [.46, -.47], [.46, .47], [-.46, .47]].map(([a, b]) => new T.Vector3(a, b, 0).applyMatrix4(sel.matrixWorld)).sort((p, q) => p.distanceToSquared(lw) - q.distanceToSquared(lw));
    [esq[0], esq[3]].forEach((p, i) => { const d = destellos[i]; d.position.copy(p); d.scale.setScalar(U * (i ? .17 : .42) * (.93 + .07 * Math.sin(t * 2.3 + i * 2))); d.userData.u.uOp.value = sel.material.uniforms.uOp.value * (i ? .4 : .9); });

    // los enlaces van encima de sus cartas, en el mismo orden
    enlaces.forEach((a, i) => {
      const r = caja(cartas[i]); a.style.transform = `translate(${r[0]}px,${r[1]}px)`; a.style.width = r[2] - r[0] + 'px'; a.style.height = r[3] - r[1] + 'px'; a.style.zIndex = 2 + Math.round(cartas[i].position.z / 10);
      if (i === actual && aqui) { aqui.style.transform = `translate(${(r[0] + r[2]) / 2}px,${r[3] + 6}px) translateX(-50%)`; }
    });
    if (aqui) aqui.style.visibility = pulsada >= 0 ? 'hidden' : '';
    const n = elegida;
    const texto = n >= 0 ? `${enlaces[n].querySelector('.familia-nombre').textContent}. ${enlaces[n].querySelector('.familia-frase').textContent}` : pie.dataset.base;
    if (pie.textContent !== texto) pie.textContent = texto;

    gl.setRenderTarget(rt); gl.render(escFondo, orto); gl.setRenderTarget(null);
    gl.clear(); gl.render(escCopia, orto); gl.render(escCartas, cam); gl.render(escFx, cam);
    sec.dataset.cuadros = +(sec.dataset.cuadros || 0) + 1;
  }
  raf = requestAnimationFrame(cuadro);

  function quita() {
    visible = false; cancelAnimationFrame(raf); raf = 0; clearTimeout(ido); corta.abort(); ro.disconnect(); io.disconnect();
    recursos.forEach(r => r.dispose()); gl.dispose(); gl.forceContextLoss(); lienzo.remove();
    sec.classList.remove('familia-3d'); enlaces.forEach(a => a.removeAttribute('style')); aqui?.removeAttribute('style');
  }
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); if (visible) quita(); }, {once: true});
  return {quita};
}
