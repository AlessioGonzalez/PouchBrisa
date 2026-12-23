// Lo que el viento mueve en Kibi: el pelo, con retardo de muelle, y una bufanda de punto simulada (Verlet).
import * as T from 'three';
import {textura} from './base.js';

export function pelo(k, total) {
  const L = .056, geo = new T.ConeGeometry(.0105, L, 3, 2, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, L / 2);
  const viento = {value: new T.Vector3()};
  const mat = new T.MeshStandardMaterial({roughness: .85, envMapIntensity: .8});
  mat.onBeforeCompile = s => {
    s.uniforms.viento = viento;
    s.vertexShader = 'uniform vec3 viento;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float punta = position.z / ${L.toFixed(3)};
      transformed += (viento * mat3(instanceMatrix)) * punta * punta * ${L.toFixed(3)};`);
  };
  const sitios = [], n = new T.Vector3(), p = new T.Vector3(), d = new T.Vector3(), z = new T.Vector3(0, 0, 1);
  const C = new T.Vector3(0, -.24, .3), SC = new T.Vector3(.76, .7, .68), SB = new T.Vector3(1, .98, .9), O = new T.Vector3();
  const dentro = (q, c, s) => Math.hypot((q.x - c.x) / s.x, (q.y - c.y) / s.y, (q.z - c.z) / s.z);
  const cara = q => q.z > .35 && [[.32, -.02, .17], [-.32, -.02, .17], [.53, -.2, .17], [-.53, -.2, .17], [0, -.25, .23]].some(([x, y, r]) => Math.hypot(q.x - x, q.y - y) < r);
  const esfera = (cuantos, centro, s, color, vale, matriz) => {
    for (let i = 0; i < cuantos; i++) {
      const y = 1 - (i + .5) / cuantos * 2, r = Math.sqrt(1 - y * y), f = i * 2.39996;
      n.set(Math.cos(f) * r, y, Math.sin(f) * r); p.copy(n).multiply(s).add(centro);
      if (!vale(p)) continue;
      n.divide(s).normalize();
      if (matriz) { p.applyMatrix4(matriz); n.transformDirection(matriz); }
      // el pelo se peina hacia abajo, pegado a la piel
      d.set(0, -1, 0).addScaledVector(n, n.y).multiplyScalar(3.2).add(n).normalize();
      sitios.push({p: p.clone().addScaledVector(n, -.008), q: new T.Quaternion().setFromUnitVectors(z, d), c: color, l: .75 + (i * .618 % 1) * .6});
    }
  };
  const naranja = new T.Color('#E69342'), crema = new T.Color('#FDEBD0');
  esfera(total, O, SB, naranja, q => dentro(q, C, SC) > 1.03 && !cara(q));
  esfera(Math.round(total * .55), C, SC, crema, q => dentro(q, O, SB) > 1.0 && !cara(q));
  for (const lado of [-1, 1]) {
    const o = new T.Object3D(); o.position.set(lado * .66, .76, 0); o.rotation.z = -lado * .25; o.updateMatrix();
    esfera(Math.round(total * .07), O, new T.Vector3(.31, .33, .17), naranja, q => !(q.z > .03 && Math.hypot(q.x, q.y) < .22), o.matrix);
  }
  const m = new T.InstancedMesh(geo, mat, sitios.length), o = new T.Object3D(), c = new T.Color();
  sitios.forEach((s, i) => { o.position.copy(s.p); o.quaternion.copy(s.q); o.scale.set(1, 1, s.l); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.copy(s.c).offsetHSL(0, 0, ((i * .754) % 1 - .5) * .07)); });
  m.frustumCulled = false; m.receiveShadow = true; k.add(m);
  const vel = new T.Vector3(), meta = new T.Vector3(), a = new T.Vector3();
  return (dt, t, x, y, zz) => {
    meta.set(x * .34 + Math.sin(t * 7) * .05 * Math.abs(x), y * .2 + Math.sin(t * 9 + 1) * .04 * x, zz * .2);
    a.copy(meta).sub(viento.value).multiplyScalar(90).addScaledVector(vel, -7); vel.addScaledVector(a, dt); viento.value.addScaledVector(vel, dt).clampLength(0, 1.4);
  };
}

export function bufanda(k, nido) {
  const punto = textura(T, 128, 256, (g, w, h) => {
    g.fillStyle = '#0F7F8A'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 9) for (let x = 0; x < w; x += 12) { g.strokeStyle = '#0a616c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y + 7); g.lineTo(x + 12, y); g.stroke(); }
    g.fillStyle = '#FCE8CC'; g.fillRect(0, h - 52, w, 9); g.fillRect(0, h - 36, w, 9);
  });
  const lana = (map, rep) => { const m = map.clone(); m.wrapS = m.wrapT = T.RepeatWrapping; m.repeat.set(...rep); m.needsUpdate = true; return new T.MeshPhysicalMaterial({map: m, roughness: .9, sheen: .6, sheenColor: '#9fe3e8', sheenRoughness: .5, bumpMap: m, bumpScale: 1.4, side: T.DoubleSide}); };
  const aroTex = textura(T, 128, 64, g => { g.fillStyle = '#0F7F8A'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#0a616c'; g.lineWidth = 4; for (let x = -64; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 32, 32); g.lineTo(x, 64); g.stroke(); } });
  const curva = new T.CatmullRomCurve3(Array.from({length: 12}, (_, i) => { const a = i / 12 * Math.PI * 2, s = Math.sin(a); return new T.Vector3(Math.cos(a) * .87, -.63 - s * .09, .07 + s * (s > 0 ? .92 : .78)); }), true);
  const aro = new T.Mesh(new T.TubeGeometry(curva, 96, .125, 16, true), lana(aroTex, [14, 1])); k.add(aro);
  const nudo = new T.Mesh(new T.SphereGeometry(.17, 24, 18), lana(aroTex, [2, 2])); nudo.position.set(.74, -.66, .5); nudo.scale.set(1, .9, .8); k.add(nudo);

  const M = 14, ancla = new T.Vector3(), lado = new T.Vector3(), dir = new T.Vector3(), eje = new T.Vector3(0, 0, 1), d = new T.Vector3();
  const colas = [{o: [.74, -.7, .62], l: .078, f: 0, w: .32}, {o: [.84, -.6, .36], l: .062, f: 2.1, w: .27}].map(c => {
    const geo = new T.PlaneGeometry(1, 1, 3, M - 1), malla = new T.Mesh(geo, lana(punto, [1, 1])); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true; nido.add(malla);
    const p = Array.from({length: M}, (_, i) => new T.Vector3(c.o[0] + i * c.l, c.o[1] - i * .02, c.o[2]));
    return {...c, geo, malla, p, a: p.map(v => v.clone())};
  });
  const paso = (c, dt, t, fuerza) => {
    k.updateMatrix(); k.parent.updateMatrix(); ancla.set(...c.o).applyMatrix4(k.matrix).applyMatrix4(k.parent.matrix);
    for (let i = 1; i < M; i++) {
      const p = c.p[i], q = c.a[i], x = p.x, y = p.y, z = p.z, f = t * 7.5 - i * .75 + c.f;
      p.x += (x - q.x) * .93 + (4.5 + fuerza * 6) * dt * dt;
      p.y += (y - q.y) * .93 + (-1.2 + Math.sin(f) * (2.2 + fuerza * 3.4)) * dt * dt;
      p.z += (z - q.z) * .93 + (Math.cos(f * .8) * (1.2 + fuerza * 2.4) + (.75 - z) * 3) * dt * dt;
      q.set(x, y, z);
    }
    c.p[0].copy(ancla);
    for (let it = 0; it < 5; it++) for (let i = 1; i < M; i++) {
      const a = c.p[i - 1], b = c.p[i]; d.copy(b).sub(a); const l = d.length() || 1, m = (l - c.l) / l;
      if (i === 1) b.addScaledVector(d, -m); else { a.addScaledVector(d, m * .5); b.addScaledVector(d, -m * .5); }
      const r = b.length(); if (i > 1 && r < 1.06) b.multiplyScalar(1.06 / r);
    }
  };
  const viste = (c, t) => {
    const a = c.geo.attributes.position;
    for (let i = 0; i < M; i++) {
      dir.copy(c.p[Math.min(M - 1, i + 1)]).sub(c.p[Math.max(0, i - 1)]).normalize();
      lado.crossVectors(dir, eje).normalize().applyAxisAngle(dir, Math.sin(t * 3.4 - i * .42 + c.f) * .8 * Math.min(1, i / 4));
      const w = c.w * (.62 + .38 * Math.min(1, i / 5));
      for (let j = 0; j < 4; j++) { const u = j / 3 - .5; a.setXYZ(i * 4 + j, c.p[i].x + lado.x * u * w, c.p[i].y + lado.y * u * w, c.p[i].z + lado.z * u * w + (.25 - u * u) * .05); }
    }
    a.needsUpdate = true; c.geo.computeVertexNormals();
  };
  let t0 = 0;
  return (dt, t, fuerza) => {
    const pasos = Math.max(1, Math.ceil(dt / .017));
    for (const c of colas) { for (let i = 0; i < pasos; i++) if (dt > 0) paso(c, dt / pasos, t0 + i * dt / pasos, fuerza); viste(c, t); }
    t0 = t;
  };
}
