// El viaje: al bajar, una cinta de aire recoge las hojas de la portada y las deja en la carpeta.
// Todo depende solo de la posición del desplazamiento, así que al subir se deshace.
import * as T from 'three';
import {quieto, limita} from './base.js';
import {hoja, dobla} from './brisa-papel.js';
import {HOJA} from './brisa-carpeta.js';
import {GLSL, zonas, cajas} from './brisa-zonas.js';

const N = 230, A = 10, CAE = .84;
const suave = t => t * t * (3 - 2 * t);

export function viaje(carpeta) {
  if (quieto.matches) return;
  let render;
  const lienzo = document.createElement('canvas'); lienzo.className = 'viaje'; lienzo.setAttribute('aria-hidden', 'true');
  try { render = new T.WebGLRenderer({canvas: lienzo, antialias: true, alpha: true}); } catch { return; }
  document.body.append(lienzo);
  const escena = new T.Scene(), camara = new T.OrthographicCamera(0, 1, 0, -1, 1, 4000); camara.position.z = 2000;
  const sol = new T.DirectionalLight('#fff1dc', 1.9); sol.position.set(-3, 5, 6); escena.add(sol, new T.HemisphereLight('#ffffff', '#6f93a8', 1.1));

  const letra = zonas(); let textos = [];
  // La cinta: una superficie translúcida que se retuerce sobre su recorrido
  const geo = new T.PlaneGeometry(1, 1, N - 1, A - 1);
  const aire = new T.Mesh(geo, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: {cabeza: {value: 0}, cola: {value: 0}, fase: {value: 0}, tenue: {value: innerWidth < 700 ? .55 : 1}, ...letra.uniforms},
    vertexShader: 'varying vec2 v; varying vec3 n; void main(){ v = uv; n = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: GLSL + `uniform float cabeza, cola, fase, tenue; varying vec2 v; varying vec3 n;
      void main(){
        float tramo = smoothstep(cola, cola + .16, v.x) * (1. - smoothstep(cabeza - .05, cabeza, v.x));
        float luz = abs(normalize(n).z), borde = pow(abs(v.y - .5) * 2., 6.);
        float hilo = pow(.5 + .5 * sin(v.y * 34. + sin(v.x * 17. - fase) * 2.2), 9.);
        float a = tramo * (.2 + .42 * pow(1. - luz, 2.) + .5 * borde + .22 * hilo);
        vec3 c = mix(vec3(.2, .66, .76), vec3(1.), clamp(luz * .55 + borde + hilo * .6, 0., 1.));
        if (a < .01) discard; gl_FragColor = vec4(c, a * tenue * libre());
      }`,
  }));
  aire.frustumCulled = false; escena.add(aire);
  const hojas = [0, 1, 2, 3, 4].map(i => { const h = hoja(carpeta.mapas[0][i], ...HOJA, letra); h.visible = false; h.frustumCulled = false; escena.add(h); return h; });

  let w = 0, h = 0, ini = 0, fin = 1, p = 0, meta = 0, raf = 0, curva, sitios, sucio = false;
  const progreso = () => limita((scrollY - ini) / (fin - ini));
  carpeta.llega = i => limita((p - (CAE - (4 - i) * .034)) / (1 - CAE));

  function traza() {
    w = document.documentElement.clientWidth; h = innerHeight;
    render.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 2)); render.setSize(w, h, false);
    Object.assign(camara, {left: 0, right: w, top: 0, bottom: -h}); camara.updateProjectionMatrix();
    textos = cajas('.portada h1, .donde h2', '.portada .entrada p, .portada .entrada .boton, .donde .grande, .sitios .ya dt, .sitios .ya dd, .elige button').map(c => ({left: c.left, right: c.right, top: c.top + scrollY, bottom: c.bottom + scrollY}));
    // Puntos en coordenadas de la página: del mazo de la portada a la boca de la carpeta
    sitios = hojas.map((_, i) => { const s = carpeta.sitio(i); return {...s, y: s.y + scrollY}; });
    // acaba con la sección arriba; en móvil la carpeta queda más abajo y el viaje sigue hasta verla
    const arriba = carpeta.seccion.getBoundingClientRect().top + scrollY - h * .06;
    fin = Math.max(200, w > 700 ? arriba : carpeta.seccion.getBoundingClientRect().bottom + scrollY - h - 24);
    // no empieza hasta que se deja atrás la demo; en móvil las hojas entran por el borde
    const bajo = document.querySelector('.portada').getBoundingClientRect().bottom + scrollY;
    ini = Math.max(30, Math.min(fin - 300, bajo - h * (w > 700 ? .86 : .55)));
    const m = w > 700 && window.mazo3d?.(), a = m ? {x: m.x, y: m.y + scrollY} : {x: w * 1.1, y: bajo - h * .12};
    const d = sitios[2], dy = d.y - a.y, movil = w < 700;
    const P = (x, y, z) => new T.Vector3(x, -y, z);
    curva = new T.CatmullRomCurve3([
      P(a.x, a.y, 0),
      P(w * (movil ? .92 : .93), a.y + dy * .04, 140),
      P(w * (movil ? .86 : .8), a.y + dy * .34, -90),
      P(w * (movil ? .3 : .42), a.y + dy * .43, 110),
      P(w * (movil ? .12 : .24), a.y + dy * .63, -40),
      P(w * (movil ? .4 : .48), a.y + dy * .8, 160),
      P(d.x - w * .02, d.y - d.alto * .9, 80),
      P(d.x, d.y, 0),
    ], false, 'centripetal');
    pinta();
  }

  const o = new T.Vector3(), tg = new T.Vector3(), lado = new T.Vector3(), z = new T.Vector3(0, 0, 1), fin3 = new T.Vector3();
  function pinta() {
    const activo = p > .002 && p < .999;
    if (!activo) { if (sucio) { render.clear(); sucio = false; lienzo.style.display = 'none'; } return; }
    sucio = true; lienzo.style.display = 'block';
    camara.position.y = -scrollY;
    letra.pon(textos.map(c => ({left: c.left, right: c.right, top: c.top - scrollY, bottom: c.bottom - scrollY})), {left: 0, bottom: h}, render.getPixelRatio());
    const u = aire.material.uniforms; u.cabeza.value = Math.min(1.02, p * 1.55); u.cola.value = Math.max(0, p * 1.75 - .75); u.fase.value = p * 40;
    const ancho = Math.min(150, w * (w < 700 ? .1 : .14)), a = geo.attributes.position;
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1); curva.getPointAt(s, o); curva.getTangentAt(s, tg);
      lado.crossVectors(tg, z).normalize().applyAxisAngle(tg, s * 13 - p * 7);
      const g = ancho * Math.sin(Math.PI * (.05 + s * .9)) ** .7 * (.75 + .25 * Math.sin(s * 23 - p * 16));
      for (let j = 0; j < A; j++) { const k = j / (A - 1) - .5, onda = Math.sin(s * 34 - p * 26 + k * 5) * g * .08; a.setXYZ(j * N + i, o.x + lado.x * k * g, o.y + lado.y * k * g + onda, o.z + lado.z * k * g); }
    }
    a.needsUpdate = true; geo.computeVertexNormals();
    const c = Number(carpeta.seccion.dataset.c) - 1, base = w < 700 ? .34 : .44;
    hojas.forEach((hh, i) => {
      const inicio = .02 + i * .045, llega = CAE - (4 - i) * .034, q = limita((p - inicio) / (llega - inicio));
      hh.visible = q > 0 && p < llega; if (!hh.visible) return;
      if (hh.material.map !== carpeta.mapas[c][i]) hh.userData.mapa(carpeta.mapas[c][i]);
      const s = suave(q), d = sitios[i], junta = suave(limita((s - .62) / .38)), suelta = Math.sin(Math.PI * s);
      curva.getPointAt(s, o); curva.getTangentAt(s, tg); lado.crossVectors(tg, z).normalize();
      // cada hoja cabalga a un lado de la cinta y al final va a su sitio
      o.addScaledVector(lado, Math.sin(s * 9 + i * 2.1) * ancho * .55 * suelta); fin3.set(d.x, -d.y, 0); o.lerp(fin3, junta);
      hh.position.set(o.x, o.y, o.z + 60 + i * 4);
      const escala = d.alto / HOJA[1] * (base + (1 - base) * junta) * Math.min(1, .35 + q * 4);
      hh.scale.setScalar(escala);
      hh.rotation.set(Math.sin(s * 11 + i) * 1.1 * suelta, Math.sin(s * 8 + i * 2) * 1.3 * suelta, d.giro * junta + Math.sin(s * 6 + i * 1.7) * 1.2 * (1 - junta) * suelta);
      hh.material.opacity = Math.min(1, q * 12);
      dobla(hh, {comba: .25 + suelta * 2.4 + (1 - junta) * .4, torsion: Math.sin(s * 13 + i) * 2 * suelta, onda: suelta * 2.5 + 1 - junta, fase: s * 60 + i});
    });
    render.render(escena, camara);
  }
  const bucle = () => {
    raf = 0; meta = progreso(); p += (meta - p) * .28; if (Math.abs(meta - p) < .0015) p = meta;
    pinta(); if (p !== meta) pide();
  };
  const pide = () => { if (!raf) raf = requestAnimationFrame(bucle); };
  lienzo.addEventListener('webglcontextlost', () => { carpeta.llega = () => 1; lienzo.remove(); });
  addEventListener('scroll', pide, {passive: true});
  let espera; const rehace = () => { clearTimeout(espera); espera = setTimeout(() => { traza(); pide(); }, 120); };
  addEventListener('resize', rehace); addEventListener('carpeta', rehace); addEventListener('letra', rehace); new ResizeObserver(rehace).observe(document.body);
  p = meta = progreso(); traza(); carpeta.refresca();
}
