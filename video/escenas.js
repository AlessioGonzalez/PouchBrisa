// Escenas del vídeo de PouchBrisa (16:9 y 9:16). Estructura tomada del vídeo v2 de Obsidian portable.
// Todo se mueve con PF.on(t): cada fotograma depende solo del instante t (render determinista con PouchFrames).
// Cifras y hechos salen de README.md y docs/informe.md. Las capturas usan archivos ficticios.
(() => {
  const L = window.LINEA;
  const R = window.FORMATO === 'reel';
  const W = R ? 1080 : 1920, H = R ? 1920 : 1080;
  const E = Object.fromEntries(L.escenas.map(e => [e.id, e]));
  const PAL = L.palabras;
  const { prog: P, mezcla: M, clamp: C } = PF;
  const raiz = document.getElementById('raiz');
  raiz.dataset.width = W; raiz.dataset.height = H;
  raiz.style.width = W + 'px'; raiz.style.height = H + 'px';
  const actualizar = [];
  const CAT = { cach: '#2A6FDB', reg: '#E0660C', diag: '#0E9A7E', inst: '#A8399C', acc: '#6fc2c6' };

  // ---------- utilidades ----------
  const nodo = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const miles = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const px = (wide, reel) => (R ? reel : wide);
  const caja = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ.]/g, '').replace(/\.$/, '');
  const aparece = (el, lt, t0, dur = 0.45, dy = 30) => {
    const p = P(lt, t0, t0 + dur, 'salida');
    el.style.opacity = p;
    el.style.transform = `translateY(${(1 - p) * dy}px)`;
    return p;
  };
  const brota = (el, lt, t0, dur = 0.45) => {
    const p = P(lt, t0, t0 + dur, 'rebote');
    el.style.opacity = C(P(lt, t0, t0 + dur * 0.5, 'lineal'));
    el.style.transform = `scale(${M(0.6, 1, p)})`;
    return p;
  };
  const video = (src, inicio, css, clase = 'lleno') =>
    `<video class="${clase}" src="${src}" data-start="${inicio.toFixed(3)}" muted playsinline preload="auto" style="${css}"></video>`;
  const ventana = (src, inicio, x, y, w, h, id) =>
    `<div class="ventana" id="${id}" style="${caja(x, y, w, h)}">${video(src, inicio, '', '')}</div>`;
  // instante (en segundos de la escena e) de la palabra de la frase f cuyo texto es txt
  const tx = (f, txt, e) => {
    const w = PAL[f - 1].find(x => norm(x.w) === norm(txt));
    if (!w) throw new Error('palabra no encontrada: ' + f + ' ' + txt);
    return w.s - E[e].s;
  };
  const chip = (txt, color, extra = '', cls = '') =>
    `<div class="chip ${cls}" style="${extra}">${color ? `<i style="background:${color};box-shadow:0 0 14px ${color}"></i>` : ''}${txt}</div>`;

  function escena(id, html, fn) {
    const e = E[id];
    const sec = nodo(`<section class="escena clip" id="esc-${id}" data-start="${e.s}" data-duration="${e.d}">${html}</section>`);
    raiz.appendChild(sec);
    const q = s => sec.querySelector(s);
    const qa = s => [...sec.querySelectorAll(s)];
    actualizar.push({ e, sec, fn: fn(sec, q, qa) || (() => {}) });
  }

  // columna de chips junto a una ventana: en 16:9 a la derecha, en 9:16 debajo en dos columnas
  const colX = i => px(1420, 40 + (i % 2) * 510);
  const colY = i => px(250 + i * 120, 960 + Math.floor(i / 2) * 110);

  // ---------- fondo: manchas de color de las cuatro categorías que flotan despacio ----------
  const fc = nodo(`<canvas id="fondo" width="${W}" height="${H}" style="width:${W}px;height:${H}px"></canvas>`);
  raiz.prepend(fc);
  const fctx = fc.getContext('2d');
  const azar = PF.semilla(7);
  const manchas = [CAT.cach, CAT.reg, CAT.diag, CAT.inst, CAT.acc].map((c, i) => ({ c, x: azar(), y: azar(), fx: 0.05 + azar() * 0.05, fy: 0.04 + azar() * 0.05, ph: i * 1.7 }));
  const motas = Array.from({ length: 160 }, () => ({ x: azar(), y: azar(), s: 1 + azar() * 2.2, f: azar() * 6.28 }));
  PF.on(t => {
    fctx.fillStyle = '#080d0f';
    fctx.fillRect(0, 0, W, H);
    for (const m of manchas) {
      const x = (0.5 + 0.42 * Math.sin(t * m.fx * 6.28 + m.ph) + (m.x - 0.5) * 0.4) * W;
      const y = (0.5 + 0.42 * Math.cos(t * m.fy * 6.28 + m.ph) + (m.y - 0.5) * 0.4) * H;
      const r = Math.max(W, H) * 0.42;
      const g = fctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, m.c + '30'); g.addColorStop(1, m.c + '00');
      fctx.fillStyle = g; fctx.fillRect(0, 0, W, H);
    }
    for (const s of motas) {
      fctx.globalAlpha = 0.12 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.2 + s.f));
      fctx.fillStyle = '#cfe9ea';
      fctx.fillRect(s.x * W, ((s.y + t * 0.004 * s.s) % 1) * H, s.s, s.s);
    }
    fctx.globalAlpha = 1;
    const v = fctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.65)');
    fctx.fillStyle = v; fctx.fillRect(0, 0, W, H);
  });

  // ---------- 1. gancho: archivos olvidados sobre la app ----------
  const OLV = [['previa-0001.cache', CAT.cach], ['Cuaderno-2.4.dmg', CAT.inst], ['sistema.log', CAT.reg], ['informe.ips', CAT.diag],
    ['region-norte.tiles', CAT.cach], ['Editor-5.0.dmg', CAT.inst], ['lote-a.thumbs', CAT.cach], ['temporal-3318.part', CAT.cach]];
  const posO = R ? [[60, 250], [560, 330], [80, 1130], [600, 1180], [40, 1000], [560, 1060], [300, 1250], [90, 380]]
    : [[110, 150], [1380, 170], [150, 820], [1250, 760], [60, 480], [1500, 470], [620, 880], [900, 120]];
  escena('gancho', `
    ${video('planos/gancho.mp4', E.gancho.s, 'opacity:.55;filter:blur(2px)')}
    <div class="velo"></div>
    ${OLV.map(([n, c], i) => `<div class="flota o-f" style="left:${posO[i][0]}px;top:${posO[i][1]}px"><i style="background:${c}"></i>${n}</div>`).join('')}
    <div class="abs centro titular" id="g-tit" style="top:${px(350, 640)}px;font-size:${px(138, 124)}px;padding:0 ${px(180, 50)}px">
      ${PAL[0].map((w, i) => `<span class="palabra ${i >= 3 ? 'acc' : ''}">${esc(w.w)}${i < PAL[0].length - 1 ? ' ' : ''}</span>`).join('')}
    </div>
  `, (sec, q, qa) => {
    const ws = qa('#g-tit .palabra'), fl = qa('.o-f'), v = q('video');
    return (lt, t) => {
      ws.forEach((w, i) => aparece(w, t, PAL[0][i].s - 0.06, 0.32, 36));
      fl.forEach((f, i) => {
        const p = aparece(f, lt, 0.2 + i * 0.12, 0.4, 20);
        f.style.opacity = p * 0.85;
        f.style.transform += ` translateY(${Math.sin(lt * 1.1 + i) * 8}px)`;
      });
      v.style.transform = `scale(${M(1.0, 1.08, P(lt, 0, E.gancho.d, 'lineal'))})`;
    };
  });

  // ---------- 2. PouchBrisa ----------
  escena('marca', `
    <div class="abs fila" style="left:0;right:0;top:${px(210, 520)}px;flex-direction:column;gap:34px">
      <div class="logo" id="m-logo"><img src="fuentes/Icon.png"></div>
      <div class="titular" id="m-nom" style="font-size:${px(150, 130)}px">PouchBrisa</div>
    </div>
    <div class="abs centro titular" id="m-fr" style="top:${px(700, 1010)}px;font-size:${px(66, 62)}px;font-weight:700;padding:0 ${px(220, 60)}px">
      ${PAL[1].slice(1).map(w => `<span class="palabra">${esc(w.w)} </span>`).join('')}
    </div>
  `, (sec, q, qa) => {
    const ws = qa('#m-fr .palabra');
    return (lt, t) => {
      brota(q('#m-logo'), lt, 0.05, 0.6);
      aparece(q('#m-nom'), lt, tx(2, PAL[1][0].w, 'marca') - 0.05, 0.5, 30);
      ws.forEach((w, i) => aparece(w, t, PAL[1][i + 1].s - 0.05, 0.3, 24));
    };
  });

  // ---------- 3. analizar y categorías ----------
  const vw = px([100, 90, 1260, 857], [40, 200, 1000, 680]);
  const CATS3 = [['Cachés de apps', CAT.cach, 'cachés'], ['Registros', CAT.reg, 'registros'], ['Diagnósticos', CAT.diag, 'diagnósticos'], ['Instaladores', CAT.inst, 'instaladores']];
  escena('analizar', `
    ${ventana('planos/resumen.mp4', E.analizar.s, ...vw, 'a-v')}
    ${chip('Analizar  ⌘R', CAT.acc, `left:${px(1420, 40)}px;top:${px(130, 910)}px`, 'abs grande').replace('class="chip', 'id="a-btn" class="chip')}
    ${CATS3.map(([n, c], i) => chip(n, c, `left:${colX(i)}px;top:${colY(i) + px(0, 40)}px`, 'abs a-c')).join('')}
  `, (sec, q, qa) => {
    const e = 'analizar';
    return (lt) => {
      aparece(q('#a-v'), lt, 0, 0.5, 40);
      aparece(q('#a-btn'), lt, tx(3, 'Analizar', e) - 0.1, 0.4, 18);
      qa('.a-c').forEach((c, i) => brota(c, lt, tx(3, CATS3[i][2], e) - 0.1, 0.4));
    };
  });

  // ---------- 4. el anillo ----------
  const va = px([90, 90, 1300, 731], [40, 250, 1000, 563]);
  const REP = [['Cachés', CAT.cach, '50 %'], ['Registros', CAT.reg, '5 %'], ['Diagnósticos', CAT.diag, '4 %'], ['Instaladores', CAT.inst, '41 %']];
  escena('anillo', `
    ${ventana('planos/anillo.mp4', E.anillo.s, ...va, 'r-v')}
    ${REP.map(([n, c, p], i) => chip(`${n} <span class="mute">${p}</span>`, c, `left:${colX(i)}px;top:${colY(i) + px(30, -90)}px`, 'abs r-c')).join('')}
  `, (sec, q, qa) => {
    const e = 'anillo';
    return (lt) => {
      aparece(q('#r-v'), lt, 0, 0.5, 40);
      qa('.r-c').forEach((c, i) => aparece(c, lt, tx(4, 'anillo', e) + 0.5 + i * 0.35, 0.4, 20));
    };
  });

  // ---------- 5. la lista ----------
  escena('lista', `
    ${ventana('planos/lista.mp4', E.lista.s, ...vw, 'l-v')}
    ${chip('Categoría', CAT.cach, `left:${colX(0)}px;top:${colY(0) + px(40, 0)}px`, 'abs l-c')}
    ${chip('Barra de tamaño', CAT.inst, `left:${colX(1)}px;top:${colY(1) + px(40, 0)}px`, 'abs l-c')}
    ${chip('Fecha', CAT.reg, `left:${colX(2)}px;top:${colY(2) + px(40, 0)}px`, 'abs l-c')}
  `, (sec, q, qa) => {
    const e = 'lista', K = ['categoría', 'barra', 'fecha'];
    return (lt) => {
      aparece(q('#l-v'), lt, 0, 0.5, 40);
      qa('.l-c').forEach((c, i) => brota(c, lt, tx(5, K[i], e) - 0.1, 0.4));
    };
  });

  // ---------- 6. marcar y confirmar ----------
  escena('marcar', `
    ${ventana('planos/marcar.mp4', E.marcar.s, ...vw, 'm-v')}
    ${chip('Solo lo que marcas', CAT.diag, `left:${colX(0)}px;top:${colY(0) + px(10, -20)}px`, 'abs mk-c')}
    ${chip('Total al momento', CAT.acc, `left:${colX(1)}px;top:${colY(1) + px(10, -20)}px`, 'abs mk-c')}
    ${chip('A la Papelera…', '', `left:${colX(2)}px;top:${colY(2) + px(40, 40)}px`, 'abs mk-c rojo grande')}
    ${chip('Confirmas recuento y tamaño', CAT.reg, `left:${colX(3)}px;top:${colY(3) + px(60, 40)}px;${R ? 'font-size:26px' : ''}`, 'abs mk-c')}
  `, (sec, q, qa) => {
    const e = 'marcar', T = [tx(6, 'reconoces', e), tx(6, 'momento', e) - 0.4, tx(7, 'Papelera', e), tx(7, 'confirmar', e)];
    return (lt) => {
      aparece(q('#m-v'), lt, 0, 0.5, 40);
      qa('.mk-c').forEach((c, i) => brota(c, lt, T[i] - 0.1, 0.4));
    };
  });

  // ---------- 7. la Papelera ----------
  escena('papelera', `
    ${ventana('planos/papelera.mp4', E.papelera.s, ...va, 'p-v')}
    ${chip('Nada se borra', CAT.diag, `left:${colX(0)}px;top:${colY(0) + px(30, -90)}px`, 'abs p-c')}
    ${chip('Se recupera desde la Papelera', CAT.acc, `left:${px(1420, 40)}px;top:${px(380, 900)}px;${px(' width:440px;white-space:normal;font-size:28px', '')}`, 'abs p-c')}
    ${chip('Hasta que la vacíes', CAT.reg, `left:${px(1420, 40)}px;top:${px(540, 1010)}px`, 'abs p-c')}
  `, (sec, q, qa) => {
    const e = 'papelera', T = [tx(8, 'Nada', e) - 0.1, tx(8, 'recuperarlo', e) - 0.1, tx(8, 'vacíes', e) - 0.9];
    return (lt) => {
      aparece(q('#p-v'), lt, 0, 0.5, 40);
      qa('.p-c').forEach((c, i) => brota(c, lt, T[i], 0.4));
    };
  });

  // ---------- 8. seguridad ----------
  const PASOS = [['1 · MUEVE', 'A la Papelera', 'Solo lo que marcaste.'], ['2 · COMPRUEBA', '¿Es el mismo archivo?', 'Se compara con el analizado.'],
    ['3 · SI NO COINCIDE', 'Lo devuelve a su sitio', 'Sin pisar nada.']];
  const NOT = ['Enlaces', 'Bloqueados', 'Ocultos', 'De otro usuario'];
  const pasoX = i => px(110 + i * 590, 140), pasoY = i => px(230, 170 + i * 250);
  escena('seguridad', `
    ${PASOS.map(([a, b, c], i) => `<div class="abs tarjeta paso s-p" style="left:${pasoX(i)}px;top:${pasoY(i)}px;${R ? 'width:800px' : ''}">
      <small>${a}</small><b>${b}</b><span>${c}</span></div>`).join('')}
    ${R ? '' : [0, 1].map(i => `<div class="abs flecha s-f" style="left:${pasoX(i) + 530}px;top:${pasoY(i) + 70}px">→</div>`).join('')}
    <div class="abs centro mute" id="s-no" style="top:${px(620, 960)}px;font-size:${px(40, 44)}px;font-weight:650;letter-spacing:.1em;text-transform:uppercase">No toca</div>
    <div class="abs fila" id="s-nots" style="left:${px(160, 40)}px;right:${px(160, 40)}px;top:${px(710, 1040)}px;gap:22px">
      ${NOT.map(n => chip(n, CAT.reg, 'font-size:34px', 's-n')).join('')}</div>
  `, (sec, q, qa) => {
    const e = 'seguridad', T = [tx(9, 'moverlo', e) - 0.3, tx(9, 'mismo', e) - 0.7, tx(9, 'ocupó', e) - 0.2];
    const K = ['enlaces', 'bloqueados', 'ocultos', 'usuario'];
    return (lt) => {
      qa('.s-p').forEach((c, i) => aparece(c, lt, T[i], 0.5, 30));
      qa('.s-f').forEach((c, i) => aparece(c, lt, T[i + 1] - 0.1, 0.4, 0));
      aparece(q('#s-no'), lt, tx(10, 'toca', e) - 0.4, 0.4, 16);
      qa('.s-n').forEach((c, i) => brota(c, lt, tx(10, K[i], e) - 0.15, 0.4));
    };
  });

  // ---------- 9. velocidad ----------
  const CIF = [['300.000', 'archivos de prueba', 300000, 'trescientos'], ['39 ms', 'buscar', 39, '39'], ['209 ms', 'ordenar por nombre', 209, '209']];
  const cifX = i => px(130 + i * 580, 140), cifY = i => px(400, 220 + i * 330);
  escena('velocidad', `
    <div class="abs centro mute" style="top:${px(150, 120)}px;font-size:${px(44, 48)}px;font-weight:650;letter-spacing:.1em;text-transform:uppercase">Con 300.000 archivos</div>
    ${CIF.map((c, i) => `<div class="abs cifra v-c" style="left:${cifX(i)}px;top:${cifY(i)}px;width:${px(520, 800)}px">
      <b>${i === 0 ? '0' : c[0]}</b><span>${c[1]}</span></div>`).join('')}
  `, (sec, q, qa) => {
    const e = 'velocidad', T = [tx(11, '300.000', e), tx(11, '39', e), tx(11, '209', e)];
    return (lt) => {
      qa('.v-c').forEach((c, i) => brota(c, lt, T[i] - 0.1, 0.45));
      const b = qa('.v-c b');
      b[0].textContent = miles(300000 * P(lt, T[0], T[0] + 1.0, 'salida'));
      b[1].textContent = Math.round(39 * P(lt, T[1], T[1] + 0.6, 'salida')) + ' ms';
      b[2].textContent = Math.round(209 * P(lt, T[2], T[2] + 0.8, 'salida')) + ' ms';
    };
  });

  // ---------- 10. Apariencia ----------
  const ap = px([[90, 90, 600, 593], [740, 90, 560, 381], [1330, 90, 560, 381]], [[40, 230, 480, 474], [560, 230, 480, 326], [560, 580, 480, 326]]);
  const APA = [['Tema', CAT.acc, 'tema'], ['Fondo', CAT.inst, 'fondo'], ['Brillo de color', CAT.reg, 'brillo'], ['Densidad', CAT.diag, 'densidad']];
  escena('apariencia', `
    ${ventana('planos/ajustes.mp4', E.apariencia.s, ...ap[0], 'ap-1')}
    ${ventana('planos/degradado.mp4', E.apariencia.s, ...ap[1], 'ap-2')}
    ${ventana('planos/ambar.mp4', E.apariencia.s, ...ap[2], 'ap-3')}
    <div class="abs fila" id="ap-ch" style="left:${px(740, 40)}px;width:${px(1150, 1000)}px;top:${px(550, 990)}px;justify-content:flex-start;gap:18px">
      ${APA.map(([n, c]) => chip(n, c, '', 'ap-c')).join('')}</div>
  `, (sec, q, qa) => {
    const e = 'apariencia';
    return (lt) => {
      aparece(q('#ap-1'), lt, 0, 0.5, 40);
      aparece(q('#ap-2'), lt, tx(12, 'fondo', e) - 0.6, 0.5, 40);
      aparece(q('#ap-3'), lt, tx(12, 'brillo', e) - 0.6, 0.5, 40);
      qa('.ap-c').forEach((c, i) => brota(c, lt, tx(12, APA[i][2], e) - 0.1, 0.4));
    };
  });

  // ---------- 11. privacidad ----------
  const vp = px([80, 90, 1100, 748], [40, 230, 1000, 680]);
  escena('privacidad', `
    ${ventana('planos/actividad.mp4', E.privacidad.s, ...vp, 'pv-v')}
    ${chip('Todo en tu Mac', CAT.acc, `left:${colX(0)}px;top:${px(250, 960)}px`, 'abs pv-c')}
    ${chip('Sin red', CAT.diag, `left:${px(1280, 40)}px;top:${px(400, 1070)}px`, 'abs pv-c')}
    ${chip('Sin telemetría', CAT.diag, `left:${px(1280, 40)}px;top:${px(550, 1180)}px`, 'abs pv-c')}
    ${chip('Sin nombres ni rutas', CAT.reg, `left:${px(1280, 40)}px;top:${px(700, 1290)}px;${R ? 'font-size:28px' : 'font-size:28px'}`, 'abs pv-c')}
  `, (sec, q, qa) => {
    const e = 'privacidad', T = [tx(13, 'Mac', e), tx(13, 'red', e), tx(13, 'telemetría', e), tx(13, 'telemetría', e) + 0.5];
    return (lt) => {
      aparece(q('#pv-v'), lt, 0, 0.5, 40);
      qa('.pv-c').forEach((c, i) => brota(c, lt, T[i] - 0.1, 0.4));
    };
  });

  // ---------- 12. final ----------
  escena('final', `
    ${video('planos/final.mp4', E.final.s, 'opacity:.2;filter:blur(3px)')}
    <div class="velo"></div>
    <div class="abs fila" style="left:0;right:0;top:${px(110, 330)}px;flex-direction:column;gap:26px">
      <div class="logo" id="f-logo"><img src="fuentes/Icon.png"></div>
      <div class="titular" id="f-nom" style="font-size:${px(120, 104)}px">PouchBrisa</div>
      <div id="f-tag" style="font-size:${px(52, 46)}px;font-weight:650;text-align:center">Limpia tu Mac. <span class="acc">Tú decides.</span></div>
    </div>
    <div class="abs fila" id="f-chips" style="left:${px(240, 40)}px;right:${px(240, 40)}px;top:${px(640, 1020)}px;gap:16px">
      ${chip('Código abierto · MIT', CAT.acc, 'font-size:28px')}${chip('Apple Silicon e Intel', CAT.cach, 'font-size:28px')}
      ${chip('macOS 14 o posterior', CAT.diag, 'font-size:28px')}${chip('Beta 0.3.0', CAT.reg, 'font-size:28px')}</div>
    <div class="abs centro titular" id="f-gh" style="top:${px(800, 1250)}px;font-size:${px(64, 58)}px">Descárgala en <span class="acc">GitHub</span></div>
    <div class="abs" id="f-negro" style="inset:0;background:#000;opacity:0"></div>
  `, (sec, q) => (lt, t, d) => {
    const e = 'final';
    brota(q('#f-logo'), lt, 0.1, 0.6);
    aparece(q('#f-nom'), lt, 0.3, 0.6, 30);
    aparece(q('#f-tag'), lt, 0.8, 0.6, 24);
    [...q('#f-chips').children].forEach((ch, i) => aparece(ch, lt, tx(14, 'código', e) + i * 0.5, 0.45, 18));
    aparece(q('#f-gh'), lt, tx(15, 'Descárgala', e) - 0.1, 0.5, 24);
    q('#f-negro').style.opacity = P(lt, d - 0.9, d, 'lineal');
  });

  // ---------- subtítulos palabra a palabra ----------
  const subs = nodo('<div id="subs"></div>');
  Object.assign(subs.style, R ? { left: '60px', right: '60px', top: '1470px', fontSize: '78px' }
    : { left: '140px', right: '140px', bottom: '40px', fontSize: '56px' });
  raiz.appendChild(subs);
  const SIN_SUBS = new Set([0, 1, 14]);   // esas frases ya salen como titular
  const maxW = R ? 4 : 7;
  const grupos = [];
  PAL.forEach((ws, fi) => {
    if (SIN_SUBS.has(fi)) return;
    let g = [];
    ws.forEach((w, i) => {
      g.push(w);
      if (g.length >= maxW || /[.,:;?]$/.test(w.w) && g.length >= 2 || i === ws.length - 1) { grupos.push(g); g = []; }
    });
  });
  grupos.forEach((g, i) => {
    g.ini = g[0].s - 0.1;
    const sig = grupos[i + 1];
    g.fin = sig ? Math.min(sig[0].s - 0.1, g[g.length - 1].e + 0.5) : g[g.length - 1].e + 0.5;
  });

  // ---------- reloj común: transiciones de escena y subtítulos ----------
  PF.on(t => {
    for (const { e, sec, fn } of actualizar) {
      if (t < e.s || t >= e.s + e.d) continue;
      const lt = t - e.s;
      const entra = P(lt, 0, 0.3, 'salida'), sale = P(lt, e.d - 0.25, e.d, 'entrada');
      sec.style.opacity = e.id === 'gancho' ? 1 - sale : entra * (1 - sale);
      sec.style.transform = `scale(${M(1.03, 1, entra) * M(1, 0.985, sale)})`;
      fn(lt, t, e.d);
    }
    const g = grupos.find(g => t >= g.ini && t < g.fin);
    if (!g) { subs.innerHTML = ''; return; }
    subs.innerHTML = g.map(w => {
      const color = t >= w.s && t < w.e + 0.05 ? 'var(--acc)' : t >= w.s ? 'var(--ink)' : 'rgba(242,246,247,.4)';
      return `<span class="w" style="color:${color}">${esc(w.w)}</span>`;
    }).join(' ');
    subs.style.opacity = P(t, g.ini, g.ini + 0.1) * (1 - P(t, g.fin - 0.1, g.fin));
  });

  // ---------- audio ----------
  const audio = (src, attrs) => raiz.appendChild(nodo(`<audio src="${src}" ${attrs}></audio>`));
  audio('audio/musica.wav', `data-start="0" data-duration="${L.total}" data-volume="0.5" data-fade-out="1.2" data-duck="voz"`);
  audio('audio/efectos.wav', `data-start="0" data-duration="${L.total}" data-volume="0.5"`);
  L.frases.forEach(f => audio(f.src, `data-start="${f.s}" data-group="voz" data-volume="1"`));
})();
