// Kibi en volumen, con las mismas proporciones y colores que el dibujo.
import * as T from 'three';
export function kibi({felices = false, bufanda = false, tarjeta = false} = {}) {
  const g = new T.Group(), bola = new T.SphereGeometry(1, 48, 36);
  const mat = (color, r = .62, extra) => new T.MeshPhysicalMaterial({color, roughness: r, sheen: .12, sheenRoughness: .6, sheenColor: '#ffd9a8', ...extra});
  const pelo = mat('#DE8B3B'), crema = mat('#FCE8CC'), rosa = mat('#F08F80'), marron = mat('#8E4A35', .35), negro = new T.MeshPhysicalMaterial({color: '#1d110a', roughness: .12, clearcoat: 1});
  const pon = (m, p, s, padre = g) => { const x = new T.Mesh(bola, m); x.position.set(...p); x.scale.set(...(Array.isArray(s) ? s : [s, s, s])); padre.add(x); return x; };
  pon(pelo, [0, 0, 0], [1, .98, .9]);
  const C = [0, -.24, .3], S = [.76, .7, .68];
  pon(crema, C, S);
  const z = (x, y) => C[2] + S[2] * Math.sqrt(Math.max(0, 1 - ((x - C[0]) / S[0]) ** 2 - ((y - C[1]) / S[1]) ** 2));
  for (const s of [-1, 1]) {
    const o = new T.Group(); o.position.set(s * .66, .76, 0); o.rotation.z = -s * .25; g.add(o);
    pon(pelo, [0, 0, 0], [.31, .33, .17], o); pon(rosa, [0, -.01, .1], [.18, .2, .1], o);
  }
  const ojos = [];
  for (const s of [-1, 1]) {
    const x = s * .32, y = -.02;
    if (felices) {
      const a = new T.Mesh(new T.TorusGeometry(.12, .035, 12, 24, Math.PI), negro); a.position.set(x, y - .04, z(x, y) + .005); a.rotation.y = s * .35; g.add(a); ojos.push(a);
    } else {
      const o = new T.Group(); o.position.set(x, y, z(x, y) - .03); g.add(o); pon(negro, [0, 0, 0], [.13, .145, .08], o);
      pon(new T.MeshBasicMaterial({color: '#fff'}), [.045, .055, .068], .036, o); ojos.push(o);
    }
  }
  const mofletes = [-1, 1].map(s => pon(rosa, [s * .53, -.2, z(s * .53, -.2) - .01], [.16, .11, .07]));
  pon(marron, [0, -.15, z(0, -.15) + .01], [.09, .06, .06]);
  const risa = new T.Group(); g.add(risa);
  for (const s of [-1, 1]) { const a = new T.Mesh(new T.TorusGeometry(.065, .018, 8, 20, Math.PI), marron); a.rotation.z = Math.PI; a.position.set(s * .065, -.255, z(0, -.28) + .005); risa.add(a); }
  const diente = new T.Mesh(new T.BoxGeometry(.08, .08, .03), new T.MeshPhysicalMaterial({color: '#fff', roughness: .3})); diente.position.set(0, -.34, z(0, -.34)); risa.add(diente);
  const boca = pon(new T.MeshStandardMaterial({color: '#5c1f16', roughness: .6}), [0, -.32, z(0, -.32)], [.09, .1, .05]); boca.visible = false;
  for (const s of [-1, 1]) pon(crema, [s * .36, -.96, .34], [.24, .12, .32]);
  let tela = null;
  if (tarjeta) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 176; const x = c.getContext('2d'); x.fillStyle = '#EE8A2E'; x.fillRect(0, 0, 256, 176); x.strokeStyle = '#2B1A10'; x.lineWidth = 17; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(84, 54); x.lineTo(48, 88); x.lineTo(84, 122); x.moveTo(172, 54); x.lineTo(208, 88); x.lineTo(172, 122); x.moveTo(144, 44); x.lineTo(112, 132); x.stroke();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const b = mat('#B9601C');
    const k = new T.Mesh(new T.BoxGeometry(.62, .42, .09), [b, b, b, b, new T.MeshBasicMaterial({map: t, toneMapped: false}), b]); k.position.set(0, -.64, .98); k.rotation.x = -.18; g.add(k);
    for (const s of [-1, 1]) pon(crema, [s * .34, -.62, .99], [.13, .12, .12]);
  }
  if (bufanda) {
    const lana = mat('#0C6E78', .8), aro = new T.Mesh(new T.TorusGeometry(.8, .15, 20, 64), lana); aro.rotation.x = Math.PI / 2 + .1; aro.position.set(0, -.6, .1); aro.scale.set(1.06, 1, 1.1); g.add(aro);
    const geo = new T.BoxGeometry(1.5, .34, .07, 24, 2, 1); geo.translate(.75, 0, 0); tela = new T.Mesh(geo, lana); tela.position.set(.72, -.56, .3); tela.userData.base = geo.attributes.position.array.slice(); g.add(tela);
  }
  let sopla = 0;
  // mira: a dónde mira la cara; aire: cuánto sopla, de 0 a 1.
  g.userData.vive = (dt, t, mx, my, aire = 0) => {
    const k = 1 - Math.exp(-5 * dt); sopla += (aire - sopla) * k;
    g.rotation.y += (mx * .5 - g.rotation.y) * k; g.rotation.x += (-my * .22 - g.rotation.x) * k;
    const r = Math.sin(t * 2) * .012; g.scale.set(1 - r, 1 + r, 1 - r);
    const guino = Math.sin(t * 1.3 + 2) > .997 ? .1 : 1; if (!felices) ojos.forEach(o => { o.scale.y = guino; });
    boca.visible = sopla > .3; risa.visible = !boca.visible; mofletes.forEach(m => m.scale.set(.16 + sopla * .06, .11 + sopla * .08, .08 + sopla * .1));
    if (tela) {
      const a = tela.geometry.attributes.position, b = tela.userData.base, v = 2.6 + sopla * 9;
      for (let i = 0; i < a.count; i++) { const x = b[i * 3], q = x / 1.5; a.setXYZ(i, x, b[i * 3 + 1] + Math.sin(x * 3 - t * v) * .14 * q + q * q * (.1 + sopla * .25) - .06 * q, b[i * 3 + 2] + Math.cos(x * 4 - t * v) * .16 * q - q * .25); }
      a.needsUpdate = true; tela.geometry.computeVertexNormals();
    }
  };
  return g;
}
