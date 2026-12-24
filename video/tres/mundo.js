// El mundo 3D del vídeo: cielo, suelo, Kibi, la papelera, las carpetas y las hojas al viento.
// Kibi, el papel y el aire son los mismos módulos de la web (escena-3d/src). Se dibuja fotograma a
// fotograma y en orden (tres/placas.py), así que los muelles y la bufanda son repetibles.
import * as T from 'three';
import {RoomEnvironment} from '../../escena-3d/node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import {kibi} from '../../escena-3d/src/kibi.js';
import {pelo, bufanda} from '../../escena-3d/src/brisa-kibi.js';
import {hoja, papel, dobla} from '../../escena-3d/src/brisa-papel.js';
import {cintas} from '../../escena-3d/src/brisa-aire.js';
import {textura, sombra, limita} from '../../escena-3d/src/base.js';

const reel = innerHeight > innerWidth, FPS = 30;
const mez = (a, b, t) => a + (b - a) * t;
const suave = t => { t = limita(t); return t * t * (3 - 2 * t); };
const atras = t => { t = limita(t) - 1; return 1 + t * t * (2.4 * t + 1.4); };
const muelle = (m, meta, k, c, dt) => { m[1] += ((meta - m[0]) * k - m[1] * c) * dt; m[0] += m[1] * dt; return m[0]; };
let semilla = 11; Math.random = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };

const TIPOS = [['.cache', '#2459c4'], ['.log', '#a84807'], ['.crash', '#0b6e54'], ['.dmg', '#8c3394'], ['.pkg', '#8c3394'], ['.log.gz', '#a84807']];
const COL = ['#2459c4', '#a84807', '#0b6e54', '#8c3394'], CARTON = ['#4f86ee', '#ee8a3a', '#27b08a', '#bd5cc6'];
const NOMBRE = ['Cachés', 'Registros', 'Diagnósticos', 'Instaladores'], RUTA = ['~/Library/Caches', '~/Library/Logs', 'DiagnosticReports', '~/Downloads'];

// Por escena: k = Kibi [u, v, alto] en fracción de pantalla; b = papelera; viento; hojas que vuelan.
const PLANOS = reel ? {
  gancho: {k: [.5, .625, .2], hojas: 14, viento: .25, pila: 1},
  marca: {k: [.5, .59, .29], hojas: 20, viento: .6, pila: .5},
  analizar: {k: null, hojas: 4, viento: .35},
  anillo: {k: [.17, .69, .095], hojas: 8, viento: .35},
  lista: {k: [.83, .69, .095], hojas: 6, viento: .35},
  marcar: {k: [.17, .71, .085], hojas: 5, viento: .3},
  confirmar: {k: [.18, .66, .13], b: [.82, .66, .14], hojas: 5, viento: .3},
  papelera: {k: [.29, .6, .2], b: [.73, .615, .22], hojas: 7, viento: .5},
  comprueba: {k: null, b: [.77, .68, .13], hojas: 5, viento: .35},
  quieto: {k: [.5, .69, .11], hojas: 16, viento: 1.5},
  velocidad: {k: [.2, .732, .078], hojas: 18, viento: 2.2},
  apariencia: {k: null, hojas: 8, viento: .4},
  privacidad: {k: [.2, .69, .12], hojas: 5, viento: .25},
  beta: {k: [.5, .62, .2], hojas: 9, viento: .5},
  final: {k: [.34, .55, .22], b: [.76, .565, .18], hojas: 12, viento: .6},
} : {
  gancho: {k: [.79, .7, .4], hojas: 18, viento: .25, pila: 1},
  marca: {k: [.69, .63, .5], b: [.93, .74, .24], hojas: 20, viento: .6, pila: .35},
  analizar: {k: null, hojas: 4, viento: .35},
  anillo: {k: [.09, .8, .2], hojas: 10, viento: .35},
  lista: {k: [.075, .81, .19], hojas: 8, viento: .35},
  marcar: {k: [.08, .8, .2], hojas: 6, viento: .3},
  confirmar: {k: [.11, .73, .3], b: [.9, .74, .3], hojas: 6, viento: .3},
  papelera: {k: [.27, .6, .46], b: [.73, .63, .46], hojas: 9, viento: .5},
  comprueba: {k: null, b: [.86, .66, .34], hojas: 6, viento: .35},
  quieto: {k: [.09, .83, .2], hojas: 24, viento: 1.5},
  velocidad: {k: [.075, .81, .19], hojas: 26, viento: 2.2},
  apariencia: {k: null, hojas: 9, viento: .4},
  privacidad: {k: [.86, .74, .28], hojas: 6, viento: .25},
  beta: {k: [.5, .66, .34], hojas: 14, viento: .5},
  final: {k: [.63, .6, .46], b: [.89, .66, .32], hojas: 14, viento: .6},
};

window.prepara = async () => {
  await Promise.all([document.fonts.load('400 40px Outfit'), document.fonts.load('700 40px Outfit')]);
  const L = window.LINEA, E = Object.fromEntries(L.escenas.map(e => [e.id, e]));
  const W = innerWidth, H = innerHeight;
  const render = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
  render.setPixelRatio(1); render.setSize(W, H); render.toneMapping = T.NeutralToneMapping;
  render.shadowMap.enabled = true; render.shadowMap.type = T.PCFShadowMap;
  document.body.append(render.domElement);
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(26, W / H, .1, 80);
  const pm = new T.PMREMGenerator(render); escena.environment = pm.fromScene(new RoomEnvironment(), .04).texture; escena.environmentIntensity = .42;
  // cielo: degradado claro con un sol blando
  escena.background = textura(T, 512, 512, g => {
    const c = g.createLinearGradient(0, 0, 0, 512); c.addColorStop(0, '#d7eef2'); c.addColorStop(.6, '#cfe9ee'); c.addColorStop(1, '#bfe0e6'); g.fillStyle = c; g.fillRect(0, 0, 512, 512);
    const s = g.createRadialGradient(400, 90, 0, 400, 90, 320); s.addColorStop(0, '#ffffffaa'); s.addColorStop(1, '#ffffff00'); g.fillStyle = s; g.fillRect(0, 0, 512, 512);
  });
  render.toneMappingExposure = 1;
  const D = 16, inc = 9 * Math.PI / 180;
  camara.position.set(0, D * Math.sin(inc), D * Math.cos(inc)); camara.lookAt(0, 0, 0); camara.updateMatrixWorld();
  const rayo = new T.Raycaster(), plano = new T.Plane(new T.Vector3(0, 0, 1), 0);
  const mundo = (u, v, z = 0) => { rayo.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), camara); plano.constant = -z; return rayo.ray.intersectPlane(plano, new T.Vector3()); };
  const HM = mundo(.5, 0).y - mundo(.5, 1).y, WM = mundo(1, .5).x - mundo(0, .5).x;

  const sol = new T.DirectionalLight('#ffedcf', 2.3); sol.position.set(-5, 9, 7); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 6; sol.shadow.bias = -.0005; sol.shadow.normalBias = .02;
  Object.assign(sol.shadow.camera, {left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 30});
  const contra = new T.DirectionalLight('#c4ecff', 1.9); contra.position.set(5, 3, -5);
  escena.add(sol, contra, new T.HemisphereLight('#eaf7ff', '#8fbfbd', .55));

  // ---------- Kibi ----------
  const nido = new T.Group(), salto = new T.Group(), k = kibi({felices: true}); salto.add(k); nido.add(salto); escena.add(nido);
  const piel = pelo(k, 5200), buf = bufanda(k, nido);
  k.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const sueloDe = () => { const s = new T.Mesh(new T.PlaneGeometry(7, 5), new T.ShadowMaterial({color: '#14505c', opacity: .18, depthWrite: false})); s.rotation.x = -Math.PI / 2; s.receiveShadow = true; const c = sombra(T, 2.7, 1.7, '#24606c', .5); c.rotation.x = -Math.PI / 2; const g = new T.Group(); g.add(s, c); escena.add(g); return g; };
  const pisoK = sueloDe(), pisoB = sueloDe();

  // ---------- papelera verde ----------
  const bote = new T.Group(), aplasta = new T.Group(); bote.add(aplasta); escena.add(bote);
  const met = new T.MeshPhysicalMaterial({color: '#0d5560', metalness: .35, roughness: .45, clearcoat: .8, clearcoatRoughness: .18, side: T.DoubleSide});
  const acero = new T.MeshPhysicalMaterial({color: '#bfe0e2', metalness: .9, roughness: .24});
  const torno = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 96);
  aplasta.add(new T.Mesh(torno([[0, -.8], [.5, -.8], [.545, -.78], [.565, -.72], [.66, .56], [.7, .6], [.7, .66], [.645, .67], [.62, .6], [.52, -.7], [0, -.72]]), met));
  for (const [r, y, g] of [[.69, .645, .03], [.575, -.7, .024]]) { const a = new T.Mesh(new T.TorusGeometry(r, g, 16, 96), acero); a.rotation.x = Math.PI / 2; a.position.y = y; aplasta.add(a); }
  const costilla = new T.MeshPhysicalMaterial({color: '#247f8b', metalness: .35, roughness: .32, clearcoat: .6});
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, c = new T.Mesh(new T.CapsuleGeometry(.017, .98, 4, 8), costilla); c.position.set(Math.cos(a) * .625, -.08, Math.sin(a) * .625); c.rotation.set(Math.sin(a) * .075, 0, -Math.cos(a) * .075, 'YXZ'); aplasta.add(c); }
  const bis = new T.Group(); bis.position.set(.5, .68, -.5); aplasta.add(bis);
  const tapa = new T.Group(); tapa.position.set(-.5, 0, .5); bis.add(tapa);
  tapa.add(new T.Mesh(torno([[0, .19], [.22, .18], [.52, .11], [.68, .06], [.74, .03], [.74, -.04], [.69, -.05], [0, -.02]]), met));
  const filo = new T.Mesh(new T.TorusGeometry(.74, .022, 12, 96), acero); filo.rotation.x = Math.PI / 2; tapa.add(filo);
  const asa = new T.Mesh(new T.TorusGeometry(.14, .032, 16, 40, Math.PI), acero); asa.position.y = .17; tapa.add(asa);
  aplasta.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- hojas ----------
  const mapas = TIPOS.map(([n, c]) => papel(n, c));
  const nueva = i => { const h = hoja(mapas[i % 6]); h.castShadow = true; escena.add(h); return h; };
  const azar = () => Math.random();
  const vuelo = Array.from({length: 28}, (_, i) => { const h = nueva(i); h.userData = {...h.userData, x: (i * .618) % 1, y: (i * .381 + .07) % 1, z: -6 + (i * .271 % 1) * 3.4, f: i * 2.4, v: .7 + (i * .43 % 1) * .7, a: 0}; return h; });
  // hojas amontonadas en el suelo del gancho: caen una a una
  const pila = Array.from({length: 24}, (_, i) => { const h = nueva(i + 2); h.receiveShadow = true; h.userData = {...h.userData, dx: azar() - .5, dz: azar() - .5, giro: azar() * 6.3, t: .1 + i * .09}; return h; });
  const tiro = Array.from({length: 9}, (_, i) => nueva(i));
  const rafaga = Array.from({length: 7}, (_, i) => { const h = nueva(i + 1); h.castShadow = false; return h; });
  const vuelta = nueva(3);

  // ---------- carpetas ----------
  const forma = (w, h, r, ceja) => {
    const s = new T.Shape(), x = w / 2;
    s.moveTo(-x + r, 0); s.lineTo(x - r, 0); s.quadraticCurveTo(x, 0, x, r); s.lineTo(x, h - r); s.quadraticCurveTo(x, h, x - r, h);
    if (ceja) { s.lineTo(-x + 1.5, h); s.bezierCurveTo(-x + 1.3, h, -x + 1.3, h + .3, -x + 1.08, h + .3); s.lineTo(-x + r, h + .3); s.quadraticCurveTo(-x, h + .3, -x, h + .3 - r); }
    else { s.lineTo(-x + r, h); s.quadraticCurveTo(-x, h, -x, h - r); }
    s.lineTo(-x, r); s.quadraticCurveTo(-x, 0, -x + r, 0);
    return new T.ExtrudeGeometry(s, {depth: .045, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 20});
  };
  const canto = new T.MeshStandardMaterial({color: '#fff3e2', roughness: .75});
  const carpetas = NOMBRE.map((n, i) => {
    const g = new T.Group(), carton = c => new T.MeshPhysicalMaterial({color: c, roughness: .55, clearcoat: .4, clearcoatRoughness: .3, envMapIntensity: .7});
    const tras = new T.Mesh(forma(3.1, 1.86, .14, true), [carton(new T.Color(CARTON[i]).multiplyScalar(.6)), canto]); tras.position.z = -.3; g.add(tras);
    const solapa = new T.Group(); solapa.position.z = .16; g.add(solapa);
    solapa.add(new T.Mesh(forma(3.12, 1.56, .14, false), [carton(CARTON[i]), canto]));
    const et = textura(T, 640, 224, (c, w, h) => {
      c.fillStyle = '#fffaf1'; c.beginPath(); c.roundRect(0, 0, w, h, [8, 56, 8, 8]); c.fill(); c.fillStyle = COL[i]; c.fillRect(34, 34, 14, h - 68);
      c.fillStyle = '#0C3840'; c.textBaseline = 'middle'; c.font = '700 80px Outfit'; c.fillText(n, 78, 84, w - 110);
      c.font = '400 42px Menlo, monospace'; c.fillStyle = '#3f646b'; c.fillText(RUTA[i], 80, 162, w - 110);
    });
    const e = new T.Mesh(new T.PlaneGeometry(2.3, .8), new T.MeshBasicMaterial({map: et, transparent: true, toneMapped: false})); e.position.set(-.12, .74, .08); e.rotation.z = .02; solapa.add(e);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const hs = [0, 1, 2].map(j => { const h = hoja(papel(['.cache .data .tmp', '.log .log.gz .log', '.crash .ips .diag', '.dmg .pkg .dmg'][i].split(' ')[j], COL[i]), 1.2, 1.4); h.castShadow = h.receiveShadow = true; g.add(h); return h; });
    const s = sombra(T, 4.4, 1.5, '#24606c', .42); s.rotation.x = -Math.PI / 2; g.add(s);
    escena.add(g); g.userData = {solapa, hs, s: [0, 0]}; return g;
  });

  const aire = cintas(escena);
  const saltoM = [3, 0], cara = [0, 0], golpe = [0, 0], tapaM = [0, 0];
  let n = -1, actual = null, desde = null, hasta = null, fase = 0, proxima = .2, tirados = new Set();
  const fuera = lado => [lado, .7, .1];

  // Estado de un objeto [u, v, alto]: entra y sale por los lados al cambiar de plano.
  const interpola = (a, b, q, lado) => {
    if (!a && !b) return null;
    const x = a || fuera(lado), y = b || fuera(lado), e = suave(q);
    if (!b && q >= 1) return null;
    return [mez(x[0], y[0], atras(q)), mez(x[1], y[1], e) - Math.sin(Math.PI * limita(q)) * .08 * (a && b ? 1 : 0), mez(x[2], y[2], e)];
  };

  window.pinta = () => {
    n++; const t = n / FPS, dt = 1 / FPS;
    let e = L.escenas.findLast(x => t >= x.s) || L.escenas[0];
    if (e !== actual) { desde = actual ? PLANOS[actual.id] : {k: null}; actual = e; hasta = PLANOS[e.id]; }
    const lt = t - e.s, q = e.id === 'gancho' ? 1 : limita(lt / .8);
    const viento = mez(desde.viento ?? hasta.viento, hasta.viento, suave(q));
    const corte = L.escenas.slice(1).map(x => t - x.s).find(d => d > -.35 && d < .55);
    fase += dt * (viento + (corte !== undefined ? 3 : 0));
    const soplo = L.soplos.find(([a, d]) => t >= a && t < a + d), toma = L.soplos.some(([a]) => t >= a - .28 && t < a);

    // Kibi
    const kk = interpola(desde.k, hasta.k, q, -.25);
    nido.visible = pisoK.visible = !!kk;
    let K = new T.Vector3(), esc = 1;
    if (kk) {
      esc = kk[2] * HM / 2.2; K = mundo(kk[0], kk[1]);
      nido.position.copy(K); nido.scale.setScalar(esc);
      pisoK.position.set(K.x, K.y - 1.1 * esc, 0); pisoK.scale.setScalar(esc);
      muelle(cara, toma ? 1.2 : soplo ? -.55 : 0, 170, 13, dt);
      const sy = 1 + cara[0] * .1 + (L.pops.some(([a]) => t >= a && t < a + .09) ? .03 : 0);
      salto.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); salto.position.y = sy - 1;
      salto.rotation.z += ((toma ? .2 : soplo ? -.17 : 0) - salto.rotation.z) * .28;
      const mira = soplo || toma ? (soplo?.[2] ?? 1) * .8 : (.5 - kk[0]) * .9 + Math.sin(t * .7) * .18;
      const ry = k.rotation.y;
      k.userData.vive(dt, t, mira, Math.sin(t * .9) * .15, soplo ? 1 : 0);
      const fuerza = .4 + .35 * Math.sin(t * 1.7) * Math.sin(t * .63) + (soplo ? 2.2 : 0) + viento * .4;
      piel(dt, t, fuerza - (k.rotation.y - ry) / dt * 1.4, 0, soplo ? -1.4 : 0);
      buf(dt, t, fuerza);
      if (soplo && t - dt < soplo[0]) { const d = soplo[2] ?? 1; aire.escala(esc); aire.lanza(K.x + .3 * d * esc, K.y - .2 * esc, d, esc * 1.6, .9); aire.lanza(K.x + .2 * d * esc, K.y + .5 * esc, d, esc * 1.4, -.6, .12); aire.lanza(K.x + .2 * d * esc, K.y - .6 * esc, d, esc * 1.2, .5, .24); }
    }

    // Papelera
    const bb = interpola(desde.b, hasta.b, q, 1.25);
    bote.visible = pisoB.visible = !!bb;
    let B = mundo(1.2, .7), be = 1;
    if (bb) { be = bb[2] * HM / 1.75; B = mundo(bb[0], bb[1]); bote.position.copy(B); bote.scale.setScalar(be); pisoB.position.set(B.x, B.y - .8 * be, 0); pisoB.scale.setScalar(be * .75); }

    // Hojas lanzadas a la papelera
    let abre = false;
    tiro.forEach((h, i) => {
      const a = L.tiros[i];
      if (a === undefined || !bb || t < a - .05 || t > a + .75) { h.visible = false; if (a !== undefined && t > a + .75 && !tirados.has(i)) { tirados.add(i); golpe[1] -= 2.4; tapaM[1] += 3; aire.escala(be); aire.lanza(B.x, B.y + .9 * be, i % 2 ? 1 : -1, be * .5, 1.2); } if (a !== undefined && t > a - .25 && t < a + .75) abre = true; return; }
      abre = true; h.visible = true;
      const p = limita((t - a) / .75), e2 = p * p * (1.7 - .7 * p);
      const ox = kk ? K.x + 1.1 * esc : B.x - 4 * be, oy = kk ? K.y - .2 * esc : B.y;
      h.position.set(mez(ox, B.x, e2), mez(oy, B.y + .55 * be, e2) + Math.sin(Math.PI * p) * (1.5 + (i % 3) * .45) * be, .4 + Math.sin(i * 2) * .3);
      h.scale.setScalar(be * mez(.95, .55, suave((p - .7) / .3)));
      h.rotation.set(p * 4 + i, p * 3, -p * 5 + i);
      dobla(h, {comba: 1.2, torsion: Math.sin(i + p * 7) * 1.5, onda: 1.4, fase: t * 15 + i});
    });
    if (L.escenas.some(x => x.id === 'final' && t > x.s)) abre ||= false;
    // La hoja que vuelve a su sitio
    const dv = t - L.marcas.devuelve;
    vuelta.visible = !!bb && actual.id === 'comprueba' && t > L.marcas.ocupo;
    if (vuelta.visible) {
      const sube = atras((t - L.marcas.ocupo) / .5), baja = suave(dv / .8);
      const fx = B.x - (reel ? 1.5 : 2.3) * be;
      vuelta.position.set(mez(B.x, fx, baja), mez(B.y + (.3 + sube * 1.1) * be, B.y - .2 * be, baja) + Math.sin(Math.PI * baja) * 1.2 * be, .8);
      vuelta.scale.setScalar(be * .9); vuelta.rotation.set(0, Math.sin(Math.PI * baja) * 2, mez(Math.sin(t * 3) * .1, -.06, baja));
      dobla(vuelta, {comba: .2 + (1 - baja) * .5, onda: 1 - baja * .7, fase: t * 6});
      if (dv < .8) abre = true;
    }
    muelle(tapaM, abre ? -1.8 : 0, 150, 13, dt); if (tapaM[0] > 0) { tapaM[0] = 0; if (tapaM[1] > 1.4) golpe[1] -= tapaM[1] * .16; tapaM[1] *= -.42; }
    bis.rotation.z = tapaM[0] * .22; bis.rotation.x = Math.min(0, tapaM[0]);
    muelle(golpe, 0, 260, 11, dt); const g = limita(golpe[0], -.22, .22); aplasta.scale.set(1 - g * .5, 1 + g, 1 - g * .5); aplasta.position.y = .8 * g; aplasta.rotation.z = golpe[1] * .012;

    // Viento de fondo
    const cuantas = Math.round(mez(desde.hojas ?? hasta.hojas, hasta.hojas, q));
    vuelo.forEach((h, i) => {
      const u = h.userData; h.visible = i < cuantas; if (!h.visible) return;
      const prof = (D - u.z) / D, ancho = WM * prof + 2;
      const x = ((u.x * ancho + fase * u.v * 1.3) % ancho) - ancho / 2;
      h.position.set(x, (u.y - .5) * HM * prof * .95 + Math.sin(t * .9 + u.f) * .35, u.z);
      h.scale.setScalar(reel ? .62 : .8);
      h.rotation.set(Math.sin(t * 1.3 + u.f) * .6 * (.4 + viento * .4), Math.sin(t * .9 + u.f) * .8, u.f + Math.sin(t * .7 + u.f) * .5 - fase * .5 * u.v);
      dobla(h, {comba: Math.sin(t * 2 + u.f) * .7, torsion: Math.sin(t * 1.4 + u.f), onda: .7 + viento * .3, fase: t * (4 + viento * 3) + u.f});
    });
    // Ráfaga en cada corte: hojas grandes que cruzan y llevan la mirada al plano siguiente
    rafaga.forEach((h, i) => {
      h.visible = corte !== undefined; if (!h.visible) return;
      const p = limita((corte + .35 - i * .025) / .75), z = 3.2 + (i % 3), prof = (D - z) / D;
      h.position.set(mez(-.75, .75, p) * WM * prof, ((i * .37 % 1) - .5) * HM * prof * .9 + Math.sin(p * 4 + i) * .4, z);
      h.scale.setScalar(reel ? .8 : 1.15); h.rotation.set(p * 5 + i, p * 3 + i, -p * 6 + i);
      dobla(h, {comba: 1.5, torsion: Math.sin(i + p * 8) * 2, onda: 1.5, fase: t * 14 + i});
    });
    proxima -= dt;
    if (proxima <= 0) { proxima = viento > 1 ? .45 : 2.2; aire.escala(1); aire.lanza(-WM * .5 + Math.random() * WM * .4, (Math.random() - .45) * HM * .8, 1, WM / (6 + Math.random() * 3), Math.random() < .5 ? .9 : -.7); }
    if (corte !== undefined && corte > -.35 && corte - dt <= -.3) { aire.escala(1); for (const y of [.3, -.05, -.32]) aire.lanza(-WM * .55, y * HM, 1, WM / 4.5, y > 0 ? .8 : -.8, Math.random() * .12); }
    aire.pinta(dt);

    // Montón del gancho
    const monton = mez(desde.pila || 0, hasta.pila || 0, q);
    const base = kk ? K.y - 1.1 * esc : -HM * .32;
    pila.forEach((h, i) => {
      const u = h.userData; h.visible = monton > 0 && i < 24 * monton && t > u.t; if (!h.visible) return;
      const c = suave((t - u.t) / .8), cx = kk ? K.x : 0, amp = reel ? WM * .95 : WM * .34;
      let x = cx + u.dx * amp, y = base + .03 + i * .006 + (1 - c) * (HM * .7), z = u.dz * 2.4 + .4;
      const vuela = e.id === 'marca' ? suave((t - L.soplos[0][0] - i * .02) / .9) : 0;
      x += vuela * (i % 2 ? 1 : -1) * WM * (.5 + i * .03); y += vuela * (2 + i % 4);
      h.position.set(x, y, z); h.scale.setScalar(reel ? .7 : 1);
      h.rotation.set(mez(1.4, -Math.PI / 2 + .12, c) + vuela * 3, Math.sin(u.giro) * (1 - c) * 2, u.giro + vuela * 5);
      dobla(h, {comba: (1 - c) * 1.5 + .15 + vuela, onda: (1 - c) + vuela, fase: t * 9 + i});
    });

    // Carpetas del análisis
    carpetas.forEach((c, i) => {
      const u = c.userData, a = L.marcas.carpetas[i], ve = actual.id === 'analizar' && t >= a - .35; c.visible = ve; if (!ve) return;
      const sitio = reel ? [[.27, .47], [.73, .47], [.27, .695], [.73, .695]][i] : [[.14, .7], [.38, .7], [.62, .7], [.86, .7]][i];
      const tam = reel ? WM * .43 / 3.1 : WM * .215 / 3.1;
      const s = atras((t - a + .35) / .55), P = mundo(sitio[0], sitio[1]);
      c.position.set(P.x, P.y - (1 - s) * HM * .5, 0); c.scale.setScalar(tam * (i === 3 ? .96 : 1)); c.rotation.set(.02, (sitio[0] - .5) * -.35 + Math.sin(t * 1.1 + i) * .05, Math.sin(t * 1.4 + i * 2) * .012);
      muelle(u.s, t > a + .9 ? .14 : .48, 130, 9, dt); u.solapa.rotation.x = Math.max(.1, u.s[0]);
      u.hs.forEach((h, j) => {
        const l = limita((t - a - j * .16) / .7), r = 1 - atras(l);
        h.visible = l > 0;
        h.position.set([-.65, .62, 0][j] + r * -2.5, [2.0, 1.75, 1.5][j] + r * 2.6, [-.16, -.08, 0][j]);
        h.rotation.set(r * 1.5, r * -2, [.09, -.08, .02][j] + r * 2);
        dobla(h, {comba: .15 + r * 2, onda: .3 + r * 2, fase: t * 3 + j, esquina: j === 2 ? .22 : 0});
      });
    });
    render.render(escena, camara);
  };
};
