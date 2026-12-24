// Escenas del vídeo de PouchBrisa (16:9 y 9:16). Debajo va el mundo 3D (planos/mundo-*.mp4, ver tres/);
// encima, titulares, hojas de papel con capturas reales de la app y subtítulos palabra a palabra.
// Cada fotograma depende solo del instante t. Los momentos clave (L.marcas) son palabras de la narración.
(() => {
  const L = window.LINEA, K = L.marcas;
  const R = window.FORMATO === 'reel';
  const W = R ? 1080 : 1920, H = R ? 1920 : 1080;
  const E = Object.fromEntries(L.escenas.map(e => [e.id, e]));
  const PAL = L.palabras;
  const { prog: P, mezcla: M, clamp: C } = PF;
  const raiz = document.getElementById('raiz');
  raiz.dataset.width = W; raiz.dataset.height = H;
  raiz.style.width = W + 'px'; raiz.style.height = H + 'px';
  raiz.classList.toggle('reel', R);
  const escenas = [];
  const COL = { cach: '#2459c4', reg: '#a84807', diag: '#0b6e54', inst: '#8c3394' };

  const nodo = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const px = (web, reel) => (R ? reel : web);
  const caja = ([x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  // entra llevada por el viento: desde la izquierda, con un leve giro
  const vuela = (el, t, t0, giro = 0, d = .55, dx = 90) => {
    const p = P(t, t0, t0 + d, 'rebote'), q = P(t, t0, t0 + d, 'salida');
    el.style.opacity = C(P(t, t0, t0 + d * .35, 'lineal'));
    el.style.translate = `${(1 - q) * -dx}px ${(1 - q) * 30}px`;
    el.style.rotate = `${giro + (1 - p) * -5}deg`;
  };
  const sube = (el, t, t0, d = .45) => { const p = P(t, t0, t0 + d, 'salida'); el.style.opacity = C(p * 1.5); el.style.translate = `0 ${(1 - p) * 46}px`; };

  // Hoja con una captura: `vista` es el rectángulo [x, y, ancho] de la captura original que se ve.
  // La cámara recorre las vistas; la imagen se escala desde 2000 px, así que no se ablanda.
  const lamina = (id, src, marco, ancho = 2000, alto = 1360) =>
    `<figure class="lamina" id="${id}" style="${caja(marco)}" data-w="${ancho}" data-h="${alto}"><div><img src="fuentes/${src}" alt=""></div></figure>`;
  const mira = (lam, vista) => {
    const hueco = lam.firstElementChild, img = hueco.firstElementChild, w = hueco.clientWidth, h = hueco.clientHeight;
    const s = w / vista[2], iw = +lam.dataset.w * s, ih = +lam.dataset.h * s;
    img.style.width = iw + 'px';
    img.style.left = -C(vista[0] * s, 0, Math.max(0, iw - w)) + 'px';
    img.style.top = -C(vista[1] * s, 0, Math.max(0, ih - h)) + 'px';
  };
  const viaje = (claves, t) => {
    let i = 0; while (i < claves.length - 2 && t > claves[i + 1][0]) i++;
    const [t0, a] = claves[i], [t1, b] = claves[i + 1], p = P(t, t0, t1, 'suave');
    return a.map((v, k) => M(v, b[k], p));
  };

  const titular = (html, cls = '') => `<h2 class="titular ${cls}">${html}</h2>`;

  function escena(id, html, fn) {
    const e = E[id];
    const sec = nodo(`<section class="escena clip" id="esc-${id}" data-start="${e.s}" data-duration="${e.d}">${html}</section>`);
    raiz.appendChild(sec);
    const q = s => sec.querySelector(s), qa = s => [...sec.querySelectorAll(s)];
    escenas.push({ e, sec, fn: fn(q, qa, e.s, e) });
  }

  raiz.appendChild(nodo(`<video class="mundo" src="planos/mundo-${R ? 'reel' : 'web'}.mp4" data-start="0" data-media-start="0.0167" muted playsinline preload="auto"></video>`));

  // ---------- 1. gancho ----------
  escena('gancho', titular('<span>Tu Mac</span><br><span>lo guarda</span><br><span>todo.</span>', 'grande'), (q, qa, s) => t => {
    qa('.titular span').forEach((w, i) => sube(w, t, s + .15 + i * .28, .5));
  });

  // ---------- 2. marca ----------
  escena('marca', `<div class="firma"><img src="../docs/web/logo.svg" alt=""><b>PouchBrisa</b></div>
    ${titular('Tú marcas<br>cuáles se van.', 'media bajo')}`, (q, qa, s) => t => {
    vuela(q('.firma'), t, s + .15); sube(q('.titular'), t, K.marcas2 - .35);
  });

  // ---------- 3. analizar: las cuatro carpetas son 3D ----------
  escena('analizar', `${titular('Pulsa Analizar.')}<p class="nota" id="a-n">Mira en cuatro carpetas. Instaladores viene desactivada.</p>`, (q, qa, s) => t => {
    sube(q('.titular'), t, K.analizar - .25); sube(q('#a-n'), t, K.carpetas[1]);
  });

  // ---------- 4. anillo ----------
  const M4 = px([330, 300, 1260, 620], [60, 540, 960, 680]);
  escena('anillo', `${titular('Más de 30 días<br>sin cambios.')}${lamina('an', 'PouchBrisa.png', M4)}`, (q, qa, s, e) => {
    const vistas = R
      ? [[s, [430, 170, 800]], [K.anillo - .4, [440, 190, 780]], [K.anillo + .7, [1200, 170, 780]]]
      : [[s, [360, 0, 1640]], [K.anillo - .4, [430, 130, 1570]], [s + e.d, [470, 190, 1500]]];
    return t => { sube(q('.titular'), t, s + .2); vuela(q('#an'), t, s + .1, -.8); mira(q('#an'), viaje(vistas, t)); };
  });

  // ---------- 5. lista ----------
  const M5 = px([330, 300, 1260, 620], [50, 480, 980, 740]);
  escena('lista', `${titular('Archivo por archivo.')}${lamina('li', 'PouchBrisa-archivos.png', M5)}`, (q, qa, s, e) => {
    const vistas = R
      ? [[s, [440, 180, 1080]], [K.categoria, [450, 260, 1040]], [K.tamano + .5, [890, 260, 1100]], [s + e.d, [900, 310, 1090]]]
      : [[s, [360, 20, 1640]], [K.categoria, [400, 240, 1600]], [s + e.d, [430, 330, 1560]]];
    return t => { sube(q('.titular'), t, s + .2); vuela(q('#li'), t, s + .1, .7); mira(q('#li'), viaje(vistas, t)); };
  });

  // ---------- 6. marcar: hojas como las de la web y el pie real de la app ----------
  const HOJAS = [['miniaturas.cache', 'Caché', COL.cach, '86,4 MB, hace 71 días', 1], ['Editor-2.1.dmg', 'Instalador', COL.inst, '212,0 MB, hace 140 días', 1],
    ['sincroniza.log', 'Registro', COL.reg, '4,2 MB, hace 45 días', 0], ['Visor_2026-10-02.crash', 'Diagnóstico', COL.diag, '0,3 MB, hace 82 días', 0]];
  const hojaPos = i => px([150 + i * 415, 300, 385, 220], [60 + (i % 2) * 495, 500 + Math.floor(i / 2) * 265, 465, 240]);
  const PIE = px([330, 640, 1260, 145], [50, 1050, 980, 200]);
  escena('marcar', `${titular('Solo lo que<br class="r"> marcas.')}
    ${HOJAS.map(([n, c, col, d]) => `<div class="ficha"><b>${n}</b><span><i style="background:${col}"></i>${c}</span><span>${d}</span><em></em></div>`).join('')}
    ${lamina('pie', 'PouchBrisa-archivos.png', PIE)}`, (q, qa, s) => {
    const fichas = qa('.ficha');
    fichas.forEach((f, i) => { f.style.cssText += caja(hojaPos(i)); });
    return t => {
      sube(q('.titular'), t, s + .2);
      fichas.forEach((f, i) => {
        vuela(f, t, s + .1 + i * .08, 0);
        const toca = [K.marcas, K.marcas + .35][i];
        f.classList.toggle('si', !!HOJAS[i][4] && t >= toca);
        if (HOJAS[i][4] && t >= toca) f.style.scale = M(.95, 1, P(t, toca, toca + .3, 'rebote')); else f.style.scale = 1;
      });
      vuela(q('#pie'), t, K.total - .5);
      mira(q('#pie'), viaje([[K.total - .5, px([430, 1210, 1570], [430, 1210, 820])], [K.total + 1, px([440, 1212, 1550], [432, 1212, 790])]], t));
    };
  });

  // ---------- 7. confirmar ----------
  const M7 = px([510, 330, 900, 560], [70, 500, 940, 620]);
  escena('confirmar', `${titular('Antes de mover,<br>te pregunta.')}
    <div class="aviso" style="${caja(M7)}"><h3>¿Enviar 4 archivos a la Papelera?</h3><p>Se enviarán 4 archivos (88,78 MB). Puedes recuperarlos desde la Papelera de Finder mientras no la vacíes.</p>
      <div><span class="b">Cancelar</span><span class="b si">Enviar a la Papelera</span></div></div>`, (q, qa, s) => t => {
    sube(q('.titular'), t, s + .2); vuela(q('.aviso'), t, K.papelera - .45);
    q('.aviso .si').style.scale = 1 + .08 * Math.sin(C((t - K.confirmar) / .35) * Math.PI);
  });

  // ---------- 8. papelera: Kibi sopla y las hojas vuelan a la papelera verde ----------
  escena('papelera', `${titular('Nunca<br class="r"> la vacía.', 'centro')}<p class="nota centro" id="pa-n">Lo que mueves se puede recuperar hasta que la vacíes tú.</p>`, (q, qa, s) => t => {
    sube(q('.titular'), t, K.nunca - .2); sube(q('#pa-n'), t, K.recuperar - .3);
  });

  // ---------- 9. comprueba ----------
  const PASOS = [['1', 'Mueve', 'Solo lo marcado.'], ['2', 'Comprueba', '¿Es el mismo archivo?'], ['3', 'Si no lo es', 'Lo devuelve sin pisar nada.']];
  escena('comprueba', `${titular('Comprueba<br class="r"> después.')}
    <ol class="pasos">${PASOS.map(([n, b, d]) => `<li><i>${n}</i><div><b>${b}</b><span>${d}</span></div></li>`).join('')}</ol>`, (q, qa, s) => t => {
    sube(q('.titular'), t, s + .2);
    [s + .35, K.comprueba - .2, K.ocupo - .15].forEach((t0, i) => vuela(qa('.pasos li')[i], t, t0));
  });

  // ---------- 10. lo que no toca: hojas clavadas que el viento mece y no se lleva ----------
  const NO = [['Enlaces', K.enlaces, COL.cach], ['Bloqueados', K.bloqueados, COL.reg], ['Ocultos', K.ocultos, COL.diag], ['De otro usuario', K.usuario, COL.inst]];
  escena('quieto', `${titular('Aunque sople,<br>esto se queda.')}
    ${NO.map(([n, , c]) => `<div class="clavada" style="--c:${c}"><em></em><b>${n}</b><i></i><i></i><i></i></div>`).join('')}`, (q, qa, s) => {
    const cl = qa('.clavada');
    cl.forEach((c, i) => { c.style.cssText += caja(px([215 + i * 400, 340, 345, 420], [70 + (i % 2) * 485, 500 + Math.floor(i / 2) * 360, 455, 330])); });
    return t => {
      sube(q('.titular'), t, s + .2);
      cl.forEach((c, i) => vuela(c, t, NO[i][1] - .3, Math.sin(t * 5 + i * 2) * 1.6 + Math.sin(t * 2.3 + i) * 1.1));
    };
  });

  // ---------- 11. velocidad ----------
  escena('velocidad', `${titular('300.000 archivos<br>de prueba.')}
    <div class="cifra" style="${caja(px([330, 390, 570, 400], [130, 600, 820, 310]))}"><b>39 ms</b><span>buscar</span></div>
    <div class="cifra" style="${caja(px([1020, 390, 570, 400], [130, 950, 820, 310]))}"><b>209 ms</b><span>ordenar por nombre</span></div>
    <p class="nota centro pie">Mediana de tres repeticiones. Depende del equipo.</p>`, (q, qa, s) => t => {
    sube(q('.titular'), t, s + .2);
    const c = qa('.cifra'); vuela(c[0], t, K.buscar - .2, -1.2); vuela(c[1], t, K.ms209 - .9, 1.2);
    c[0].firstElementChild.textContent = Math.round(39 * P(t, K.buscar - .2, K.ms39 + .1, 'salida')) + ' ms';
    c[1].firstElementChild.textContent = Math.round(209 * P(t, K.ms209 - .9, K.ms209 + .1, 'salida')) + ' ms';
    sube(q('.pie'), t, K.ms39);
  });

  // ---------- 12. apariencia ----------
  escena('apariencia', `${titular('A tu manera.')}
    ${lamina('a1', 'ajustes-apariencia-oscuro.png', px([150, 260, 560, 650], [60, 430, 600, 660]), 972, 1072)}
    ${lamina('a2', 'fondo-degradado-violeta.png', px([760, 250, 1010, 620], [330, 800, 700, 430]))}
    ${lamina('a3', 'fondo-paisaje-ambar-oscuro.png', px([880, 430, 910, 530], [60, 930, 740, 420]))}`, (q, qa, s) => t => {
    sube(q('.titular'), t, s + .2);
    vuela(q('#a1'), t, s + .1, -2.2); vuela(q('#a2'), t, K.fondo - .35, 1.8); vuela(q('#a3'), t, K.brillo - .35, -1);
    mira(q('#a1'), [0, 110, 972]); mira(q('#a2'), [360, 0, 1640]); mira(q('#a3'), [360, 0, 1640]);
  });

  // ---------- 13. privacidad ----------
  const M13 = px([150, 300, 1150, 610], [50, 450, 980, 640]);
  escena('privacidad', `${titular('Nada sale<br class="r"> de tu Mac.')}${lamina('ac', 'estado-actividad.png', M13)}
    <div class="sellos" style="${px('left:1345px;top:270px;width:440px', 'left:430px;top:1140px;width:580px')}"><span>Sin red</span><span>Sin telemetría</span></div>`, (q, qa, s, e) => t => {
    sube(q('.titular'), t, s + .2); vuela(q('#ac'), t, s + .1, -.7);
    mira(q('#ac'), viaje([[s, px([360, 0, 1640], [420, 0, 1400])], [s + e.d, px([390, 60, 1600], [430, 80, 1340])]], t));
    const sp = qa('.sellos span'); vuela(sp[0], t, K.red - .2, -3); vuela(sp[1], t, K.telemetria - .2, 2);
  });

  // ---------- 14. beta ----------
  escena('beta', `${titular('Beta de<br class="r"> código abierto.', 'centro')}
    <div class="chips" style="top:${px(290, 560)}px"><span>Licencia MIT</span><span>Apple Silicon e Intel</span><span>macOS 14 o posterior</span><span>Versión 0.3.1</span></div>`, (q, qa, s) => t => {
    sube(q('.titular'), t, s + .15);
    qa('.chips span').forEach((c, i) => vuela(c, t, [K.mit - .2, K.silicon - .2, K.silicon + .15, K.silicon + .4][i], i % 2 ? 1.5 : -1.5));
  });

  // ---------- 15. final ----------
  escena('final', `<div class="firma"><img src="../docs/web/logo.svg" alt=""><b>PouchBrisa</b></div>
    ${titular('Limpia tu Mac.<br>Solo lo que<br class="r"> tú marques.', 'media bajo')}
    <div class="boton">Descárgala en GitHub</div>
    <p class="voz">Narración: voz clonada con permiso.</p>`, (q, qa, s) => t => {
    vuela(q('.firma'), t, s + .15); sube(q('.titular'), t, K.limpia - .2);
    sube(q('.boton'), t, K.limpia + 1.2); sube(q('.voz'), t, s + .9);
  });

  // ---------- subtítulos palabra a palabra ----------
  const subs = nodo('<div id="subs"><p></p></div>');
  raiz.appendChild(subs);
  const maxLetras = R ? 27 : 52;
  const grupos = [];
  PAL.forEach(ws => {
    let g = [], n = 0;
    ws.forEach((w, i) => {
      g.push(w); n += w.w.length + 1;
      const sig = ws[i + 1];
      const queda = ws.length - i - 1;
      if (!sig || (n + sig.w.length > maxLetras && !(queda === 1 && n + sig.w.length < maxLetras + 7)) || /[.:;?]$/.test(w.w) || (/,$/.test(w.w) && n > maxLetras * .5)) { grupos.push(g); g = []; n = 0; }
    });
  });
  grupos.forEach((g, i) => {
    g.ini = g[0].s - 0.1;
    const sig = grupos[i + 1];
    g.fin = sig ? Math.min(sig[0].s - 0.1, g[g.length - 1].e + 0.6) : g[g.length - 1].e + 0.6;
  });

  let pintado = '';
  PF.on(t => {
    for (const { e, sec, fn } of escenas) {
      if (t < e.s || t >= e.s + e.d) continue;
      // Cada plano se va soplado hacia la derecha antes del corte.
      const sale = e.id === 'final' ? 0 : P(t, e.s + e.d - .3, e.s + e.d, 'entrada');
      sec.style.opacity = 1 - sale;
      sec.style.transform = `translateX(${sale * W * .14}px) skewX(${sale * -5}deg)`;
      fn(t);
    }
    const g = grupos.find(g => t >= g.ini && t < g.fin);
    const html = g ? g.map(w => {
      const viva = t >= w.s && t < (g[g.indexOf(w) + 1]?.s ?? w.e + .25);
      return `<span class="${viva ? 'ya' : t >= w.s ? 'dicha' : ''}">${esc(w.w)}</span>`;
    }).join(' ') : '';
    if (html !== pintado) { subs.firstElementChild.innerHTML = html; pintado = html; }
    subs.style.display = g ? '' : 'none';
  });

  // ---------- audio ----------
  const audio = (src, attrs) => raiz.appendChild(nodo(`<audio src="${src}" ${attrs}></audio>`));
  audio('audio/musica.wav', `data-start="0" data-duration="${L.total}" data-volume="0.45" data-duck="voz"`);
  audio('audio/efectos.wav', `data-start="0" data-duration="${L.total}" data-volume="0.55"`);
  L.frases.forEach(f => audio(f.src, `data-start="${f.s}" data-group="voz" data-volume="1"`));
})();
