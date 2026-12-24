// El viento de PouchBrisa. Portada: aire dibujado como en un corto, hojas que se despegan por la
// esquina, Kibi con pelo y bufanda que responden con retardo y una papelera que acusa cada golpe.
// Al bajar, una cinta de aire lleva las hojas hasta la carpeta (brisa-viaje.js).
import * as T from 'three';
import {monta, quieto, acerca, limita, textura, sombra} from './base.js';
import {kibi} from './kibi.js';
import {estela, cintas} from './brisa-aire.js';
import {hoja, papel, dobla} from './brisa-papel.js';
import {pelo, bufanda} from './brisa-kibi.js';
import {carpetas} from './brisa-carpeta.js';
import {viaje} from './brisa-viaje.js';
import {zonas, cajas, hayGL} from './brisa-zonas.js';

const TIPOS = [['.cache', '#2F6BE0'], ['.log', '#C85A0C'], ['.crash', '#0F8566'], ['.dmg', '#A03FA8'], ['.pkg', '#A03FA8'], ['.log.gz', '#C85A0C']];
const fuera = t => 1 - (1 - limita(t)) ** 3;
// Muelle: estado [posición, velocidad].
const muelle = (m, meta, k, c, dt) => { m[1] += ((meta - m[0]) * k - m[1] * c) * dt; m[0] += m[1] * dt; return m[0]; };

async function portada() {
  const lienzo = document.getElementById('aire'), sitio = document.getElementById('sitio'); if (!lienzo || !hayGL()) return;
  await document.fonts.load('400 40px Outfit').catch(() => {});
  const movil = innerWidth < 700, seccion = lienzo.parentElement;
  let medir = () => {}, sopla = () => {};
  const letra = zonas();

  const e = monta(lienzo, {fov: 26, luz: .42, crea({escena, camara, render}) {
    render.shadowMap.enabled = true; render.shadowMap.type = T.PCFShadowMap;
    // Luz de mañana: sol cálido y bajo, cielo frío de relleno y contra azulada.
    const sol = new T.DirectionalLight('#ffedcf', 2.3); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.radius = 5; sol.shadow.bias = -.0006; sol.shadow.normalBias = .02; escena.add(sol, sol.target);
    const contra = new T.DirectionalLight('#c4ecff', 1.9); contra.position.set(5, 3, -5); escena.add(contra, new T.HemisphereLight('#eaf7ff', '#8fbfbd', .55));

    const nido = new T.Group(), salto = new T.Group(), k = kibi({felices: true}); salto.add(k); nido.add(salto); escena.add(nido);
    const piel = pelo(k, movil ? 2200 : 4200), buf = bufanda(k, nido);
    k.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });

    // Papelera: chapa esmaltada con aros, costillas y tapa de bisagra
    const bote = new T.Group(), aplasta = new T.Group(); bote.add(aplasta); escena.add(bote);
    const grano = textura(T, 128, 128, g => { for (let i = 0; i < 2600; i++) { const v = 120 + Math.random() * 135; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); } });
    grano.colorSpace = T.NoColorSpace; grano.wrapS = grano.wrapT = T.RepeatWrapping; grano.repeat.set(4, 2);
    const met = new T.MeshPhysicalMaterial({color: '#0d5560', metalness: .35, roughness: .5, roughnessMap: grano, clearcoat: .8, clearcoatRoughness: .18, side: T.DoubleSide});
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

    const suelo = new T.Mesh(new T.PlaneGeometry(40, 14), new T.ShadowMaterial({color: '#14505c', opacity: .2, depthWrite: false})); suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; escena.add(suelo);
    const sk = sombra(T, 2.5, 1.5, '#24606c', .5), sb = sombra(T, 1.9, 1.15, '#24606c', .55); for (const s of [sk, sb]) { s.rotation.x = -Math.PI / 2; s.renderOrder = -1; escena.add(s); }

    const aire = cintas(escena, letra), rastro = estela(escena, letra);
    const mapas = TIPOS.map(([n, c]) => papel(n, c));
    const N = movil ? 9 : 17;
    const vuelan = Array.from({length: N}, (_, i) => {
      const h = hoja(mapas[i % 6], undefined, undefined, letra), s = (i * .618) % 1;
      h.userData = {...h.userData, s, alto: (i * .381) % 1 - .5, f: i * 2.4, hondo: i % 6 === 5 ? .9 + (i % 3) * .3 : -3.2 + (i * .27 % 1) * 2.6, p: new T.Vector3(), v: new T.Vector3(.6, 0, 0), comba: [.4, 0], giro: i * 1.7, modo: 'aire', q: 0};
      escena.add(h); return h;
    });
    // El mazo del suelo y la hoja que se despega
    const mazo = new T.Group(); escena.add(mazo);
    for (let i = 0; i < 4; i++) { const h = hoja(mapas[(i + 2) % 6]); h.rotation.set(-Math.PI / 2, 0, [-.25, .16, -.08, .2][i]); h.position.set((i % 2) * .05, .012 + i * .016, (i % 3) * .03); h.receiveShadow = true; mazo.add(h); }
    const suelta = hoja(mapas[0], undefined, undefined, letra); suelta.castShadow = true; escena.add(suelta);
    const S = {t: quieto.matches ? .7 : 0};

    let W = 12, H = 7, ancho = 0, esc = 1, piso = -2; const K = new T.Vector3(), B = new T.Vector3(), M = new T.Vector3(), v = new T.Vector3(), a = new T.Vector3();
    const rayo = new T.Raycaster(), plano = new T.Plane(new T.Vector3(0, 0, 1), 0), ndc = new T.Vector2();
    const enMundo = (x, y, w, h) => { ndc.set(x / w * 2 - 1, 1 - y / h * 2); rayo.setFromCamera(ndc, camara); return rayo.ray.intersectPlane(plano, new T.Vector3()); };
    const enPantalla = p => { const r = lienzo.getBoundingClientRect(); v.copy(p).project(camara); return {x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height}; };

    // Cursor y desplazamiento levantan aire
    const raton = {x: 0, y: 0, vx: 0, vy: 0, nuevo: false, p: new T.Vector3(1e3, 0, 0)};
    addEventListener('pointermove', ev => { const r = lienzo.getBoundingClientRect(); raton.x = ev.clientX - r.left; raton.y = ev.clientY - r.top; raton.nuevo = true; }, {passive: true});
    let rueda = scrollY, racha = 0;

    let tira = [], soplo = 0, dur = 0, esperaTapa = 0, t0 = 0, proxima = .15;
    const golpeB = [0, 0], tapaM = [0, 0], saltoM = [quieto.matches ? 0 : 3.2, 0], cara = [0, 0];
    let cayendo = !quieto.matches;
    sopla = n => {
      if (!n) { // Devolver: las hojas salen disparadas de la papelera
        vuelan.slice(0, 8).forEach((h, i) => { const u = h.userData; u.modo = 'aire'; h.visible = true; u.p.copy(B).y += .7 * esc; u.v.set(-2.5 - i * .5, 3 + (i % 3), (i % 2 ? 1 : -1)); });
        tapaM[1] -= 16; esperaTapa = .5; golpeB[1] += 3; aire.lanza(B.x, B.y + .9 * esc, -1, 1.4 * esc, 1); return;
      }
      soplo = 1.5 + n * .11; dur = 0; esperaTapa = soplo + .15;
      tira = [];
      vuelan.slice(0, Math.min(N, n * 2)).forEach((h, i) => { const u = h.userData; u.modo = 'cae'; u.q = -.18 - i * .055; u.de = u.p.clone(); u.r = h.rotation.clone(); });
      for (let i = 0; i < n; i++) tira.push(1.05 + i * .11);
      aire.lanza(K.x + .2 * esc, K.y - .1 * esc, 1, (B.x - K.x) / 3.4, .9, .28); aire.lanza(K.x, K.y + .4 * esc, 1, (B.x - K.x) / 3, -.6, .42); aire.lanza(K.x + .1 * esc, K.y - .5 * esc, 1, (B.x - K.x) / 3.8, .5, .55);
    };
    window.papelera3d = () => { const p = enPantalla(a.copy(B).setY(B.y + .72 * esc)); return {left: p.x - 5, top: p.y - 5, width: 10, height: 10}; };
    window.mazo3d = () => enPantalla(a.copy(M).setY(piso + .1));

    const sale = h => { const u = h.userData; u.modo = 'aire'; h.visible = true; u.p.set(-W / 2 - 1 - Math.random() * 2, K.y + u.alto * H * .6, u.hondo); u.v.set(1 + Math.random(), 0, 0); };

    function paso(dt) {
      t0 += dt; const t = t0, quieta = quieto.matches;
      // Ráfagas: desplazamiento, cursor y la brisa de cada pocos segundos
      const dy = scrollY - rueda; rueda = scrollY; racha = acerca(racha, limita(Math.abs(dy) * .06, 0, 3), 6, dt);
      if (Math.abs(dy) > 24 && !quieta) aire.lanza(-W * .45 + Math.random() * W * .2, K.y + (Math.random() - .5) * H * .5, 1, W / 8, Math.sign(dy) * .8, 0, true);
      if (raton.nuevo) { raton.nuevo = false; const p = enMundo(raton.x, raton.y, lienzo.clientWidth, lienzo.clientHeight); if (p && raton.p.x < 999) { raton.vx = (p.x - raton.p.x) / Math.max(dt, .016); raton.vy = (p.y - raton.p.y) / Math.max(dt, .016); } if (p) { raton.p.copy(p); if (!quieta) rastro.punto(p); } }
      raton.vx *= .9; raton.vy *= .9; rastro.pinta(dt);
      proxima -= dt; if (proxima <= 0 && !quieta) { proxima = 2.6 + Math.random() * 1.8; aire.lanza(-W * .42 + Math.random() * W * .5, K.y + (Math.random() - .35) * H * .4, 1, W / (7 + Math.random() * 3), Math.random() < .5 ? .9 : -.7); aire.lanza(K.x - 2.4 * esc, K.y + .8 * esc, 1, esc * .9, .6, .25); }
      aire.pinta(dt);

      // Entrada: Kibi cae, se aplasta y rebota
      const antes = saltoM[1]; muelle(saltoM, 0, 90, 9, dt);
      if (cayendo && saltoM[0] <= .02) { cayendo = false; cara[1] -= 5; golpeB[1] += 2.2; aire.lanza(K.x, piso + .25 * esc, 1, esc * .8, .3); aire.lanza(K.x, piso + .25 * esc, -1, esc * .8, .3); }
      salto.position.y = Math.max(0, saltoM[0]);
      // Soplido: primero toma aire y se echa atrás, luego suelta
      soplo = Math.max(0, soplo - dt); dur += dt; const toma = soplo > 0 && dur < .24, expulsa = soplo > 0 && !toma;
      muelle(cara, toma ? 1.3 : expulsa ? -.55 : 0, 170, 13, dt);
      const sy = 1 + cara[0] * .1 + limita(antes * -.012, 0, .07); salto.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); salto.position.y += (sy - 1); salto.rotation.z = acerca(salto.rotation.z, toma ? .2 : expulsa ? -.17 : 0, 9, dt);
      const ry = k.rotation.y, rx = k.rotation.x;
      k.userData.vive(dt, t, soplo > 0 ? .9 : limita((raton.p.x - K.x) / (W * .5), -1, 1) * .8, soplo > 0 ? 0 : limita((raton.p.y - K.y) / (H * .5), -1, 1), expulsa ? 1 : 0);
      const vr = (k.rotation.y - ry) / Math.max(dt, .001), vx = (k.rotation.x - rx) / Math.max(dt, .001);
      const fuerza = .5 + .45 * Math.sin(t * 1.7) * Math.sin(t * .63) + racha + (expulsa ? 2.2 : 0) + limita(Math.abs(raton.vx) * .1, 0, 1.6);
      piel(dt, t, fuerza - vr * 1.4, -saltoM[1] * .5 + vx, expulsa ? -1.5 : 0);
      buf(dt, t, fuerza);

      // Papelera: encaja los golpes y la tapa rebota al cerrar
      for (let i = tira.length - 1; i >= 0; i--) if ((tira[i] -= dt) <= 0) { tira.splice(i, 1); golpeB[1] -= 2.6; tapaM[1] += 3; aire.lanza(B.x, B.y + .85 * esc, i % 2 ? 1 : -1, esc * .5, 1.2); }
      esperaTapa = Math.max(0, esperaTapa - dt);
      muelle(tapaM, esperaTapa > 0 && !quieta ? (toma ? .06 : -1.9) : 0, 150, 12, dt); if (tapaM[0] > 0 && !toma) { tapaM[0] = 0; if (tapaM[1] > 1.4) golpeB[1] -= tapaM[1] * .16; tapaM[1] *= -.42; }
      bis.rotation.z = tapaM[0] * .22; bis.rotation.x = Math.min(0, tapaM[0]);
      muelle(golpeB, 0, 260, 11, dt); const g = limita(golpeB[0], -.22, .22); aplasta.scale.set(1 - g * .5, 1 + g, 1 - g * .5); aplasta.position.y = .8 * g; aplasta.rotation.z = golpeB[1] * .012;

      // Hojas en el aire
      for (const h of vuelan) {
        const u = h.userData; let px, py, pz, escala = (u.p.x < K.x - 2.6 * esc && W > 9 ? .72 : 1) * Math.max(.7, esc), rel = 1;
        if (u.modo === 'cae') {
          u.q += dt / 1.05; if (u.q >= 1) { u.modo = 'dentro'; u.q = -1.1; h.visible = false; continue; }
          const q = limita(u.q);
          if (q <= 0) { h.position.x += dt * .5; dobla(h, {comba: 1.1, onda: 1, fase: t * 14 + u.f}); continue; }
          const s = q * q * (3 - 2 * q), c = u.de;
          px = T.MathUtils.lerp(c.x, B.x, s) + Math.sin(q * Math.PI) * .5 * Math.sin(u.f); py = T.MathUtils.lerp(c.y, B.y + .62 * esc, q ** 2.2) + Math.sin(q * Math.PI) * (1.3 + .5 * Math.sin(u.f)) * esc; pz = T.MathUtils.lerp(c.z, .05, s);
          h.position.set(px, py, pz); h.rotation.set(u.r.x + q * q * 5, u.r.y + q * 4, u.r.z + q * 3); h.scale.setScalar(escala * (1 - .72 * q ** 4)); dobla(h, {comba: 1.3 + q, torsion: Math.sin(q * 9), onda: 1, fase: t * 16 + u.f}); continue;
        }
        if (u.modo === 'dentro') { u.q += dt; if (u.q > 0) sale(h); else continue; }
        const onda = Math.sin(t * .9 + u.f + u.p.x * .5), meta = K.y + u.alto * H * .66 + Math.sin(u.p.x * .7 + u.f) * .45;
        a.set((.55 + u.s * .5 + racha * 2.2 - u.v.x) * 1.3, (meta - u.p.y) * .9 - u.v.y * 1.2 + onda * .7, (u.hondo - u.p.z) * 1.4 - u.v.z * 1.5);
        const d = Math.hypot(u.p.x - raton.p.x, u.p.y - raton.p.y);
        if (d < 1.9) { const f = (1 - d / 1.9) * 7; a.x += (raton.vx * .9 + (u.p.x - raton.p.x) * 1.5) * f * .35; a.y += (raton.vy * .9 + (u.p.y - raton.p.y) * 1.5) * f * .35; }
        if (expulsa) { const dx = u.p.x - K.x; if (dx > 0 && dx < 4 * esc && Math.abs(u.p.y - K.y) < 2 * esc) { a.x += 9; a.y += Math.sin(u.f * 3) * 4; } }
        u.v.addScaledVector(a, dt); u.v.clampLength(0, 9); u.p.addScaledVector(u.v, dt);
        if (u.p.x > W / 2 + 1.2) sale(h); else if (u.p.x < -W / 2 - 4) u.p.x = W / 2 + 1;
        rel = u.v.length(); muelle(u.comba, .35 + limita(a.length() * .12, 0, 1.4), 60, 5, dt);
        u.giro += dt * (.25 + rel * .3);
        h.position.copy(u.p); h.rotation.set(Math.sin(t * .8 + u.f) * .7 - u.v.y * .25, Math.sin(u.giro * .7 + u.f) * 1.15, Math.cos(t * .5 + u.f) * .55 - u.v.x * .12); h.scale.setScalar(escala);
        dobla(h, {comba: u.comba[0], torsion: Math.sin(u.giro) * u.comba[0] * .7, onda: .5 + u.comba[0], fase: t * (4 + rel * 2.5) + u.f});
      }

      // La hoja del mazo: se levanta por la esquina, se suelta, gira y se va; otra baja a ocupar su sitio
      S.t += dt; const ciclo = 7.6; if (S.t > ciclo) { S.t -= ciclo; suelta.userData.mapa(mapas[(suelta.userData.n = ((suelta.userData.n || 0) + 1) % 6)]); }
      const c = S.t, alto = .085 * esc, ms = Math.max(.7, esc * 1.05);
      suelta.scale.setScalar(ms);
      if (c < 2.6) { // quieta mientras el aire le busca la esquina
        const q = limita((c - .7) / 1.9), aleteo = Math.sin(t * 17) * .07 * q;
        suelta.position.set(M.x, piso + alto, M.z); suelta.rotation.set(-Math.PI / 2, 0, -.14); dobla(suelta, {esquina: quieta ? .55 : limita(q * q * .78 + aleteo + limita(racha, 0, .2)), comba: q * .25});
      } else if (c < 5.4) {
        const q = (c - 2.6) / 2.8, s = q * q;
        suelta.position.set(M.x + s * W * .5 + q * .4, piso + alto + fuera(q * 1.6) * 1.6 * esc + Math.sin(q * 7) * .22 * q, M.z + Math.sin(q * Math.PI) * .6);
        suelta.rotation.set(-Math.PI / 2 + q * q * 9, Math.sin(q * 6) * .9, -.14 - q * 4); dobla(suelta, {esquina: .78 * (1 - limita(q * 3)), comba: .5 + 1.1 * Math.sin(q * 9) ** 2, torsion: Math.sin(q * 11), onda: 1, fase: t * 13});
      } else {
        const q = limita((c - 5.4) / 1.7), r = 1 - q;
        suelta.position.set(M.x - r * r * 2.2 * esc + Math.sin(q * 9) * .35 * r, piso + alto + r * r * 2.4 * esc, M.z);
        suelta.rotation.set(-Math.PI / 2 + Math.sin(q * 8) * .9 * r, Math.sin(q * 7 + 1) * .5 * r, -.14 + r * 1.2); dobla(suelta, {comba: r * 1.2, onda: r, fase: t * 9});
        suelta.scale.setScalar(ms * fuera(q * 5));
      }
    }

    medir = () => {
      const c = lienzo.getBoundingClientRect(), r = sitio.getBoundingClientRect(); if (!c.width || !r.width) return;
      const w = c.width, h = c.height, Z = 17;
      letra.pon(cajas('.portada h1', '.portada .entrada p, .portada .entrada .boton, .cab .marca, .cab nav a, #dice, .pie-demo'), c, render.getPixelRatio());
      camara.position.set(0, 4.6, Z); camara.lookAt(0, 0, 0); camara.updateMatrixWorld();
      H = 2 * Z * Math.tan(camara.fov * Math.PI / 360); W = H * w / h; const px = H / h;
      const x = r.left - c.left, y = r.top - c.top;
      esc = Math.min(r.height * px / 2.9, r.width * px / 4.15);
      K.copy(enMundo(x + r.width * (movil ? .34 : .36), y + r.height * .53, w, h)); piso = K.y - 1.07 * esc;
      B.copy(enMundo(x + r.width * .81, y + r.height * .66, w, h)); B.y = piso + .815 * .94 * esc;
      M.set((K.x + B.x) / 2 + .05 * esc, piso, 1.05 * esc);
      nido.position.set(K.x, K.y, 0); nido.scale.setScalar(esc);
      bote.position.copy(B); bote.scale.setScalar(esc * .94);
      suelo.position.set(K.x, piso, 0); sk.position.set(K.x, piso + .005, .1); sk.scale.setScalar(esc); sb.position.set(B.x, piso + .006, 0); sb.scale.setScalar(esc);
      mazo.position.set(M.x, piso, M.z); mazo.scale.setScalar(Math.max(.7, esc * 1.05));
      const cx = (K.x + B.x) / 2; sol.position.set(cx - 4.5 * esc, piso + 7 * esc, 5 * esc); sol.target.position.set(cx, piso, 0);
      Object.assign(sol.shadow.camera, {left: -3.6 * esc, right: 3.6 * esc, top: 3.4 * esc, bottom: -3 * esc, near: .5, far: 22 * esc}); sol.shadow.camera.updateProjectionMatrix();
      aire.escala(Math.max(.6, esc)); rastro.escala(Math.max(.6, esc));
      if (Math.abs(W - ancho) > 1) { ancho = W; vuelan.forEach(h => { const u = h.userData; if (u.modo === 'aire') u.p.set((u.s - .5) * (W + 2), K.y + u.alto * H * .66, u.hondo); }); }
    };
    paso.talla = () => medir();
    return paso;
  }});
  if (!e) return;
  addEventListener('sopla', ev => { sopla(ev.detail); if (quieto.matches) e.refresca(); });
  // El sitio de Kibi puede moverse sin que el lienzo cambie de talla (fuentes, estados de la demo).
  const mide = () => { medir(); e.refresca(); };
  addEventListener('letra', mide); new ResizeObserver(mide).observe(sitio); new ResizeObserver(mide).observe(seccion.querySelector('.entrada'));
}
document.fonts.ready.then(() => dispatchEvent(new Event('letra')));
Promise.all([portada(), carpetas()]).then(([, carpeta]) => { if (carpeta) viaje(carpeta); });
