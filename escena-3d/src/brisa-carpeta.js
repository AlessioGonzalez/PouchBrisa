// La carpeta de cartón satinado. Al cambiar de categoría, una ráfaga la vacía y otra la llena.
import * as T from 'three';
import {monta, quieto, limita, textura, sombra} from './base.js';
import {cintas} from './brisa-aire.js';
import {hoja, papel, dobla} from './brisa-papel.js';
import {hayGL} from './brisa-zonas.js';

const EXT = [['.cache', '.data', '.db', '.tmp', '.cache'], ['.log', '.log.gz', '.log', '.log.gz', '.log'], ['.crash', '.ips', '.diag', '.crash', '.ips'], ['.dmg', '.pkg', '.dmg', '.pkg', '.dmg']];
const COL = ['#2F6BE0', '#C85A0C', '#0F8566', '#A03FA8'], CARTON = ['#6a9df5', '#f59548', '#3fc39c', '#d070da'];
const NOMBRE = ['Cachés', 'Registros', 'Diagnósticos', 'Instaladores'], RUTA = ['~/Library/Caches', '~/Library/Logs', 'DiagnosticReports', '~/Downloads'];
// Cada hoja queda más baja que la de detrás: así todos los nombres se leen.
const PUESTO = [[-.56, 3.5, -.21], [.46, 3.12, -.14], [-.42, 2.74, -.07], [.54, 2.36, 0], [-.2, 1.98, .07]];
export const HOJA = [1.5, 1.7], SUBE = 1.25;
const atras = t => { t = limita(t) - 1; return 1 + t * t * (2.5 * t + 1.5); };
const inclina = i => i % 2 ? -.028 : .028;

export async function carpetas() {
  const lienzo = document.getElementById('carpeta'); if (!lienzo || !hayGL()) return;
  await Promise.all([document.fonts.load('400 40px Outfit'), document.fonts.load('700 40px Outfit')]).catch(() => {});
  const seccion = lienzo.closest('[data-c]');
  let viene = Number(seccion.dataset.c) - 1;
  // El viaje (si lo hay) decide cuánto ha bajado cada hoja hasta su sitio: 0 aún no está, 1 colocada.
  const api = {llega: () => 1, mapas: null, seccion};
  const e = monta(lienzo, {fov: 28, luz: .5, crea({escena, camara, render, puntero}) {
    render.shadowMap.enabled = true; render.shadowMap.type = T.PCFShadowMap;
    const sol = new T.DirectionalLight('#fff1dc', 2); sol.position.set(-3.5, 5, 5); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.radius = 6; sol.shadow.bias = -.0005; sol.shadow.normalBias = .02;
    Object.assign(sol.shadow.camera, {left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16});
    const contra = new T.DirectionalLight('#d6ecff', 1.6); contra.position.set(4, 2.5, -4); escena.add(sol, contra, new T.HemisphereLight('#ffffff', '#3a4a70', .4));

    const fibra = textura(T, 256, 256, g => { g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { const v = 90 + Math.random() * 165; g.strokeStyle = `rgba(${v},${v},${v},.7)`; const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 2); g.stroke(); } });
    fibra.colorSpace = T.NoColorSpace; fibra.wrapS = fibra.wrapT = T.RepeatWrapping; fibra.repeat.set(.8, .8);
    const carton = o => new T.MeshPhysicalMaterial({color: CARTON[viene], roughness: .62, roughnessMap: fibra, bumpMap: fibra, bumpScale: 1.6, clearcoat: .45, clearcoatRoughness: .28, envMapIntensity: .7, ...o});
    const cara = carton(), fondo = carton(), canto = new T.MeshStandardMaterial({color: '#fff3e2', roughness: .75});
    const forma = (w, h, r, ceja) => {
      const s = new T.Shape(), x = w / 2;
      s.moveTo(-x + r, 0); s.lineTo(x - r, 0); s.quadraticCurveTo(x, 0, x, r); s.lineTo(x, h - r); s.quadraticCurveTo(x, h, x - r, h);
      if (ceja) { s.lineTo(-x + 1.5, h); s.bezierCurveTo(-x + 1.3, h, -x + 1.3, h + .3, -x + 1.08, h + .3); s.lineTo(-x + r, h + .3); s.quadraticCurveTo(-x, h + .3, -x, h + .3 - r); }
      else { s.lineTo(-x + r, h); s.quadraticCurveTo(-x, h, -x, h - r); }
      s.lineTo(-x, r); s.quadraticCurveTo(-x, 0, -x + r, 0);
      return new T.ExtrudeGeometry(s, {depth: .045, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 20});
    };
    const g = new T.Group(), cuerpo = new T.Group(); g.add(cuerpo); escena.add(g);
    const tras = new T.Mesh(forma(3.1, 1.86, .14, true), [fondo, canto]); tras.position.z = -.3; cuerpo.add(tras);
    const solapa = new T.Group(); solapa.position.z = .16; cuerpo.add(solapa);
    solapa.add(new T.Mesh(forma(3.12, 1.56, .14, false), [cara, canto]));
    const pliegue = new T.Mesh(new T.BoxGeometry(2.9, .012, .006), new T.MeshBasicMaterial({color: '#000', transparent: true, opacity: .16})); pliegue.position.set(0, .13, .06); solapa.add(pliegue);
    const lomo = new T.Mesh(new T.CylinderGeometry(.25, .25, 3.08, 32, 1, true, Math.PI, Math.PI), carton({side: T.DoubleSide})); lomo.rotation.z = Math.PI / 2; lomo.position.set(0, .02, -.07); lomo.scale.set(.3, 1, .92); cuerpo.add(lomo);
    const etiquetas = NOMBRE.map((n, i) => textura(T, 640, 224, (c, w, h) => {
      c.fillStyle = '#fffaf1'; c.beginPath(); c.roundRect(0, 0, w, h, 22); c.fill();
      c.fillStyle = COL[i]; c.fillRect(34, 34, 14, h - 68);
      c.fillStyle = '#0C3840'; c.textBaseline = 'middle'; c.font = '700 76px Outfit, sans-serif'; c.fillText(n, 78, 82, w - 110);
      c.font = '400 40px ui-monospace, Menlo, monospace'; c.fillStyle = '#3f646b'; c.fillText(RUTA[i], 80, 160, w - 110);
    }));
    const etiqueta = new T.Mesh(new T.PlaneGeometry(1.5, .525), new T.MeshPhysicalMaterial({map: etiquetas[viene], emissiveMap: etiquetas[viene], emissive: '#fff', emissiveIntensity: .2, roughness: .5, clearcoat: .3, transparent: true, alphaTest: .1})); etiqueta.position.set(-.52, .84, .075); etiqueta.rotation.z = .025; solapa.add(etiqueta);
    cuerpo.traverse(o => { if (o.isMesh && o !== pliegue) { o.castShadow = true; o.receiveShadow = true; } });

    const mapas = api.mapas = EXT.map((x, c) => x.map(n => papel(n, COL[c])));
    const hojas = PUESTO.map((p, i) => {
      const h = hoja(mapas[viene][i], ...HOJA); h.castShadow = h.receiveShadow = true; g.add(h);
      h.userData = {...h.userData, i, de: new T.Vector3(), giro: new T.Euler(), cual: viene}; return h;
    });
    const suelo = new T.Mesh(new T.PlaneGeometry(14, 6), new T.ShadowMaterial({color: '#000', opacity: .2, depthWrite: false})); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -.02; suelo.receiveShadow = true; g.add(suelo);
    const so = sombra(T, 4.6, 1.7, '#000000', .38); so.rotation.x = -Math.PI / 2; so.position.y = -.015; g.add(so);
    const aire = cintas(escena); aire.escala(.8);

    let cual = viene, c = 9, t = 0; const color = new T.Color(), m = [0, 0], tapa = [.22, 0], p = new T.Vector3();
    const casa = i => p.set(PUESTO[i][0], PUESTO[i][1] - .85, PUESTO[i][2]);
    // Dónde queda en pantalla la entrada de cada hoja (encima de la carpeta) y cuánto mide.
    api.sitio = i => {
      const r = lienzo.getBoundingClientRect(); g.updateMatrixWorld();
      const en = y => { casa(i); p.y += y; g.localToWorld(p).project(camara); return {x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height}; };
      const a = en(SUBE), b = en(SUBE + HOJA[1]);
      return {x: a.x, y: a.y, alto: Math.hypot(b.x - a.x, b.y - a.y), giro: inclina(i)};
    };
    function paso(dt) {
      t += dt; const quieta = quieto.matches;
      if (viene !== cual) {
        cual = viene;
        if (quieta) c = 9; else {
          c = 0; hojas.forEach(h => { h.userData.de.copy(h.position); h.userData.giro.copy(h.rotation); }); m[1] += 5;
          aire.lanza(-3.6, 1.3, 1, 1.7, .9, .08); aire.lanza(-4, .2, 1, 1.9, -.7, .18); aire.lanza(-3.2, -.7, 1, 1.6, .6, .3); aire.lanza(-4.4, 2, 1, 2, .7, .72);
        }
      }
      c += dt;
      color.set(CARTON[cual]); cara.color.lerp(color, quieta ? 1 : c > .28 ? 1 - Math.exp(-9 * dt) : 0); fondo.color.copy(cara.color).multiplyScalar(.7); lomo.material.color.copy(fondo.color);
      if ((quieta || c > .4) && etiqueta.material.map !== etiquetas[cual]) etiqueta.material.map = etiqueta.material.emissiveMap = etiquetas[cual];
      // La carpeta toma impulso contra el viento y vuelve; la solapa se abre y cierra de golpe
      m[1] += (((c < .2 ? -.22 : 0) - m[0]) * 120 - m[1] * 8) * dt; m[0] += m[1] * dt;
      const esperando = api.llega(0) < 1 || api.llega(4) < 1;
      tapa[1] += (((c < 1.5 || esperando ? .5 : .2) - tapa[0]) * 130 - tapa[1] * 9) * dt; tapa[0] += tapa[1] * dt;
      if (tapa[0] < .13) { tapa[0] = .13; tapa[1] *= -.4; }
      solapa.rotation.x = quieta ? .2 : tapa[0];
      g.rotation.y = -.3 + puntero.x * .22 + (quieta ? 0 : m[0] * .5); g.rotation.x = .04 - puntero.y * .06; g.rotation.z = quieta ? 0 : m[0] * .12;
      cuerpo.scale.set(1 + m[0] * .05, 1 - m[0] * .08, 1);

      hojas.forEach(h => {
        const u = h.userData, i = u.i, sale = (c - .14 - (4 - i) * .055) / .58, entra = (c - .82 - i * .09) / .7;
        const bamb = quieta ? 0 : Math.sin(t * 1.5 + i * 1.3);
        if (!quieta && c < 3 && sale < 1) { // todavía es la hoja vieja
          const q = limita(sale), s = q * q * (1.6 * q - .6);
          h.visible = true; h.position.set(u.de.x + s * (6 + i * .4), u.de.y + s * (1.3 + Math.sin(i * 2)) + q * .25, u.de.z + q * .7 * Math.sin(i * 1.7 + 1));
          h.rotation.set(u.giro.x + s * 3.5, u.giro.y + s * (2 + i * .3), u.giro.z - s * 2.6);
          dobla(h, {comba: .3 + q * 2, torsion: q * Math.sin(i + q * 7) * 2, onda: q * 2, fase: t * 15 + i});
          return;
        }
        if (u.cual !== cual) { u.cual = cual; u.mapa(mapas[cual][i]); }
        casa(i);
        if (!quieta && c < 3 && entra < 1) {
          const q = limita(entra), s = atras(q), r = 1 - q;
          h.visible = entra > 0;
          h.position.set(p.x - r * r * (5.4 - i * .3), p.y + (1 - s) * .5 + Math.sin(r * Math.PI) * 1.1 + r * r * 1.2, p.z + Math.sin(q * Math.PI) * .25);
          h.rotation.set(r * r * 2.6 * Math.sin(i * 2 + 1), r * r * -2.4, inclina(i) + r * r * 2);
          dobla(h, {comba: .25 + r * 2.2, torsion: r * Math.sin(i + q * 8) * 1.6, onda: r * 2, fase: t * 14 + i});
          return;
        }
        const l = api.llega(i), falta = 1 - atras(l);
        h.visible = l > 0; h.position.set(p.x, p.y + bamb * .018 + falta * SUBE, p.z);
        h.rotation.set(0, 0, inclina(i) + bamb * .006);
        dobla(h, {comba: .08 + .05 * bamb + (1 - l) * 1.2, onda: .25 + (1 - l), fase: t * 2 + i, esquina: i === 4 ? (.2 + .05 * bamb) * l : 0});
      });
      aire.pinta(dt);
    }
    paso.talla = (w, h) => {
      const a = w / h, ancho = w > 700;
      // En escritorio la carpeta va a la derecha, pero el lienzo ocupa toda la sección para que las hojas crucen.
      const d = ancho ? Math.max(11.8, 13 / a) : Math.max(10.8, 8.8 / a);
      camara.position.set(0, 1.5, d); camara.lookAt(0, 0, 0); g.position.y = ancho ? -1.8 : -1.85;
      if (ancho) camara.setViewOffset(w, h, -w * .215, 0, w, h); else camara.clearViewOffset();
      camara.updateMatrixWorld();
    };
    return paso;
  }});
  if (!e) return;
  addEventListener('carpeta', ev => { viene = ev.detail; e.refresca(); });
  api.refresca = e.refresca;
  return api;
}
