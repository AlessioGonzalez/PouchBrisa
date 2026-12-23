// Dibujos de línea propios, en una carta de 400 x 560. Cada trazo: [d, grosor, [escala, x, y]?].
const circ = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0z`;
const rayos = (x, y, r1, r2, n, a0 = 0, a1 = Math.PI * 2) => Array.from({length: n}, (_, i) => {
  const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a), f = i % 2 ? .6 : 1, r = r1 + (r2 - r1) * f;
  return `M${(x + c * r1).toFixed(1)} ${(y + s * r1).toFixed(1)}L${(x + c * r).toFixed(1)} ${(y + s * r).toFixed(1)}`;
}).join('');
export const estrella = (x, y, r) => `M${x} ${y - r}q${r * .12} ${r * .88} ${r} ${r}q${-r * .88} ${r * .12} ${-r} ${r}q${-r * .12} ${-r * .88} ${-r} ${-r}q${r * .88} ${-r * .12} ${r} ${-r}z`;

// Kibi: las proporciones salen de su logo (lienzo de 80), con cola y rayado de grabado.
const K = [4.15, 30, 98];
const k = (d, w = 3.4, hueco) => [d, w / K[0], K, hueco]; // "hueco" tapa lo que queda detrás
const kibi = [
  // cola de ardilla, detrás del cuerpo
  k('M58 70C78 74 86 56 78 44C70 33 66 24 74 20C79 18 84 23 81 28C86 25 85 13 75 12C62 11 55 25 62 40C68 53 66 60 58 62', 3.4),
  k('M63 68C76 67 80 56 73 46C65 35 61 24 69 17M67 62q6-5 3-12M71 30q-5-7-1-13', 1.2),
  k(circ(21, 21, 9.5), 3.4, true), k(circ(59, 21, 9.5), 3.4, true), k(circ(21, 21, 5), 1.6), k(circ(59, 21, 5), 1.6),
  k('M13.5 14l-3-7 7 3M66.5 14l3-7-7 3', 2),
  k('M40 15C59 15 70 30 70 47S58 74 40 74 10 64 10 47 21 15 40 15z', 4, true),
  k('M40 34c13 0 21 8 21 19s-9 19-21 19-21-8-21-19 8-19 21-19z', 1.6),
  k('M35 16q3 6 5 0q2 6 5 0', 2),
  k(circ(30, 40, 4.6), 3), k(circ(50, 40, 4.6), 3), k(circ(31.4, 38.6, 1.3), 2.6), k(circ(51.4, 38.6, 1.3), 2.6),
  k(circ(40, 46.5, 2.8, 2), 3.4), k('M36.5 50.5q3.5 3 3.5 0q0 3 3.5 0M38.4 51.8v3.4h3.2v-3.4', 2),
  k('M18 49l3-3M21 52l5-5M54 49l3-3M57 52l5-5', 1.1),
  k('M31 57h18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H31a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z', 2.8, true),
  k(estrella(40, 59.5, 4.5), 1.6),
  k(circ(29, 63, 4.4, 3.8), 2.4, true), k(circ(51, 63, 4.4, 3.8), 2.4, true), k(circ(28, 73, 6.5, 3.4), 2.4, true), k(circ(52, 73, 6.5, 3.4), 2.4, true),
];
const boton = [
  [circ(200, 300, 112, 46), 3.4], ['M88 300v34c0 25 50 46 112 46s112-21 112-46v-34', 3.4], [circ(200, 270, 78, 32), 3.4],
  ['M122 270v24c0 18 35 32 78 32s78-14 78-32v-24', 2.4], [circ(200, 266, 54, 21), 1.4], ['M96 318v26M112 330v30M132 340v30M156 347v30M244 347v30M268 340v30M288 330v30M304 318v26', 1],
  [rayos(200, 262, 96, 150, 17, Math.PI * 1.05, Math.PI * 1.98), 2.2], ['M180 254l40 24M220 254l-40 24', 5],
  ['M88 420h224M118 434h164M150 448h100', 1.2],
];
const viento = [
  ['M70 232h170c34 0 46-22 40-40-7-22-42-24-50-2-4 12 6 22 17 18', 4], ['M84 250h178c46 0 70 24 62 52-9 30-52 30-60 4-5-17 10-30 24-23', 4],
  ['M70 268h120c28 0 40 20 32 36-9 17-34 13-34-4', 3], ['M92 214h112M104 196h70M96 286h66M110 304h48M76 322h98c24 0 36 14 32 30-6 20-34 20-36 0', 1.8],
  ['M150 392c20-30 60-6 100-28l-8 26 22 10c-42 22-78-6-106 20z', 3], ['M164 396c18-14 48 0 74-14M172 408c20-10 44 2 68-6', 1.1],
  ['M122 150q10 6 8 20q-12-8-8-20zM296 356q14 0 20 12q-16 4-20-12zM298 142q4 12-6 20q-6-12 6-20z', 2],
];
const onda = [
  [circ(200, 280, 56), 3.4], [circ(200, 280, 46), 1], ['M186 262v36M200 248v64M214 264v32', 6],
  [rayos(200, 280, 70, 118, 72), 1.8], [circ(200, 280, 130), 1.2], [circ(200, 280, 140), 3],
  ['M60 280c8-40 8-40 16 0s8 40 16 0M308 280c8-40 8-40 16 0s8 40 16 0', 2.4],
  ['M110 440q22-18 45 0t45 0t45 0t45 0', 2], ['M130 456q17-12 35 0t35 0t35 0t35 0', 1],
];
// Memoria USB en el centro de un pequeño universo (Obsidian portable).
const orbita = (rx, ry, giro) => { const c = Math.cos(giro), s = Math.sin(giro), x = 200 - rx * c, y = 278 - rx * s, g = giro * 180 / Math.PI; return `M${x.toFixed(1)} ${y.toFixed(1)}A${rx} ${ry} ${g} 1 0 ${(200 + rx * c).toFixed(1)} ${(278 + rx * s).toFixed(1)}A${rx} ${ry} ${g} 1 0 ${x.toFixed(1)} ${y.toFixed(1)}`; };
const cerebro = [
  ['M172 232h56a10 10 0 0 1 10 10v104a18 18 0 0 1-18 18h-40a18 18 0 0 1-18-18V242a10 10 0 0 1 10-10z', 4],
  ['M177 232v-40a5 5 0 0 1 5-5h36a5 5 0 0 1 5 5v40', 3.4], ['M187 200h9v13h-9zM204 200h9v13h-9z', 2], ['M172 248h56M174 344h52', 1.2],
  [circ(200, 298, 14), 2], [circ(200, 298, 4), 4], [orbita(148, 52, -.42), 1.8], [orbita(150, 46, .62), 1.4], [orbita(118, 40, .1), 1],
  [circ(336, 222, 8), 3], [circ(72, 214, 5), 3], [circ(318, 372, 4), 3], [circ(92, 352, 9), 2.4],
  [estrella(96, 146, 14) + estrella(312, 140, 9) + estrella(130, 430, 8) + estrella(282, 420, 13) + estrella(56, 296, 6), 1.8],
  ['M96 146L150 128L232 140L312 140M130 430L204 452L282 420', .9],
];
export const ARTE = {kibi, boton, viento, onda, cerebro};

export const MARCO = [['M58 22h284a36 36 0 0 0 36 36v444a36 36 0 0 0-36 36H58a36 36 0 0 0-36-36V58a36 36 0 0 0 36-36z', 1.6]];

export function svgCarta(clave, nombre) {
  const p = ([d, w, m, hueco]) => `<path d="${d}"${hueco ? ' style="fill:#08090b"' : ''} stroke-width="${+w.toFixed(3)}"${m ? ` transform="translate(${m[1]} ${m[2]}) scale(${m[0]})"` : ''}/>`;
  return `<svg viewBox="0 0 400 560" aria-hidden="true" focusable="false">${[...MARCO, ...ARTE[clave]].map(p).join('')}<text transform="translate(55 56) rotate(90)">${nombre}</text><text transform="translate(345 504) rotate(-90)">${nombre}</text></svg>`;
}

function trazar(x, trazos) {
  for (const [d, w, m, hueco] of trazos) {
    x.save(); if (m) { x.translate(m[1], m[2]); x.scale(m[0], m[0]); }
    const p = new Path2D(d); if (hueco) { x.globalCompositeOperation = 'destination-out'; x.fill(p); x.globalCompositeOperation = 'source-over'; }
    x.lineWidth = w; x.stroke(p); x.restore();
  }
}
const lienzo = () => { const c = document.createElement('canvas'); c.width = 800; c.height = 1120; const x = c.getContext('2d'); x.scale(2, 2); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; return [c, x]; };

export function cara(clave, nombre, fuente) {
  const [c, x] = lienzo();
  trazar(x, [...MARCO, ...ARTE[clave]]);
  x.textBaseline = 'middle'; x.font = `700 34px ${fuente}`;
  for (const giro of [0, Math.PI]) {
    x.save(); x.translate(200, 280); x.rotate(giro); x.translate(-200, -280);
    x.save(); x.translate(55, 56); x.rotate(Math.PI / 2); x.fillText(nombre, 0, 0); x.restore();
    x.fill(new Path2D(estrella(55, 74 + x.measureText(nombre).width, 9)));
    x.restore();
  }
  return c;
}
export function dorso() {
  const [c, x] = lienzo();
  x.save(); x.beginPath(); x.roundRect(30, 30, 340, 500, 22); x.clip(); x.lineWidth = .9; x.globalAlpha = .6;
  for (let i = -600; i < 900; i += 17) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 560, 560); x.moveTo(i + 560, 0); x.lineTo(i, 560); x.stroke(); }
  x.restore(); x.lineWidth = 2.4; x.beginPath(); x.roundRect(30, 30, 340, 500, 22); x.stroke();
  const rombo = 'M200 156L300 280 200 404 100 280z';
  x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out'; x.fill(new Path2D(rombo)); x.globalCompositeOperation = 'source-over'; x.lineWidth = 3; x.stroke(new Path2D(rombo)); x.lineWidth = 1; x.stroke(new Path2D('M200 172L287 280 200 388 113 280z'));
  x.lineWidth = 3.4; x.stroke(new Path2D('M165 262a20 20 0 1 1 20-22q15-6 30 0a20 20 0 1 1 20 22c10 10 13 22 13 30c0 22-21 36-48 36s-48-14-48-36c0-8 3-20 13-30z'));
  x.fillStyle = '#fff'; for (const s of [183, 217]) { x.beginPath(); x.arc(s, 283, 6, 0, 7); x.fill(); }
  x.fill(new Path2D('M194 298h12l-6 7z'));
  return c;
}
