/* La portada repite el recorrido de la app: marcar, confirmar con el recuento exacto y mover a la Papelera. */
(() => {
  const $ = id => document.getElementById(id);
  const PESOS = [86.4, 212.0, 4.2, 154.8, 0.3, 31.7, 48.5, 1.1]; // en MB, en el mismo orden que las hojas del HTML
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  const lista = $('hojas'), dice = $('dice'), mover = $('mover'), cancela = $('cancela'), vuelve = $('vuelve');
  let dentro = [], confirma = false, ocupado = false;
  const mb = n => n.toLocaleString('es-ES', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' MB';
  const cuantos = n => n + (n === 1 ? ' archivo' : ' archivos');
  const hojas = PESOS.map((peso, i) => {
    const li = lista.children[i], b = li.firstElementChild;
    const h = {li, b, peso};
    b.onclick = () => { if (ocupado) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); confirma = false; estado(); };
    return h;
  });
  const marcadas = () => hojas.filter(h => !dentro.includes(h) && h.b.getAttribute('aria-pressed') === 'true');
  const suma = hs => hs.reduce((a, h) => a + h.peso, 0);

  function estado() {
    const m = marcadas();
    mover.disabled = !m.length;
    mover.textContent = confirma ? 'Mover a la Papelera' : 'A la Papelera…';
    cancela.hidden = !confirma;
    vuelve.hidden = !dentro.length || confirma;
    $('cuenta').textContent = dentro.length || '';
    dice.textContent = confirma ? `Vas a mover ${cuantos(m.length)}, ${mb(suma(m))}. ¿Seguro?`
      : m.length ? `${cuantos(m.length)} sin mover todavía: ${mb(suma(m))}.`
      : dentro.length ? `${cuantos(dentro.length)} en la Papelera. ${dentro.length === 1 ? 'Sigue' : 'Siguen'} ahí hasta que tú la vacíes.`
      : 'Nada viene marcado. Elige qué sobra.';
  }
  async function vuela(h, k) {
    if (quieto.matches || !h.b.animate) return;
    const a = h.b.getBoundingClientRect(), p = window.papelera3d?.() || $('papelera').getBoundingClientRect();
    const x = p.left + p.width / 2 - a.left - a.width / 2, y = p.top + p.height / 2 - a.top - a.height / 2, giro = k % 2 ? 1 : -1;
    h.b.style.zIndex = 5;
    await h.b.animate([
      {transform: 'none', easing: 'cubic-bezier(.3,0,.6,1)'},
      {transform: `translate(${x * .3 + 60}px,${y * .25 - 70}px) rotate(${12 * giro}deg) scale(.8)`, offset: .35, easing: 'cubic-bezier(.4,0,.6,1)'},
      {transform: `translate(${x * .75 - 30}px,${y * .6 - 30}px) rotate(${-24 * giro}deg) scale(.4)`, offset: .72, easing: 'cubic-bezier(.4,0,.9,.6)'},
      {transform: `translate(${x}px,${y}px) rotate(${8 * giro}deg) scale(.05)`, opacity: .6},
    ], {duration: 1050, delay: k * 110, fill: 'backwards'}).finished;
    h.b.style.zIndex = '';
  }
  mover.onclick = async () => {
    if (!confirma) { confirma = true; estado(); return; }
    const m = marcadas(); confirma = false; ocupado = true; mover.disabled = true; cancela.hidden = true; dice.textContent = 'Moviendo ' + cuantos(m.length) + '…';
    $('kibi').classList.toggle('sopla', !quieto.matches); dispatchEvent(new CustomEvent('sopla', {detail: m.length}));
    await Promise.all(m.map(async (h, k) => { await vuela(h, k); h.li.style.visibility = 'hidden'; dentro.push(h); $('cuenta').textContent = dentro.length; }));
    if (dentro.length === hojas.length) lista.style.visibility = 'hidden';
    $('kibi').classList.remove('sopla');
    ocupado = false; estado(); vuelve.focus({preventScroll: true});
  };
  cancela.onclick = () => { confirma = false; estado(); mover.focus(); };
  vuelve.onclick = () => { dispatchEvent(new CustomEvent('sopla', {detail: 0})); dentro.forEach(h => { h.li.style.visibility = ''; h.b.setAttribute('aria-pressed', 'false'); }); lista.style.visibility = ''; dentro = []; estado(); hojas[0].b.focus({preventScroll: true}); };
  estado();

  // Una ráfaga al llegar a «Lo que no toca»: las hojas se mecen y siguen clavadas.
  const nunca = $('nunca');
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { nunca.classList.add('viento'); o.disconnect(); } }, {threshold: .35}).observe(nunca);

  // Cuatro carpetas: sin JavaScript se leen todas seguidas.
  const donde = $('donde'), sitios = $('sitios'), bs = [...$('elige').children];
  // La palabra gigante ocupa todo el ancho, sea corta o larga.
  const fantasma = $('fantasma');
  const ajusta = () => { fantasma.style.fontSize = '100px'; const e = getComputedStyle(donde), ancho = donde.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight); fantasma.style.fontSize = Math.min(ancho / fantasma.scrollWidth * 100, innerHeight * .26, 340) + 'px'; };
  let barrido, turno;
  const carpeta = i => {
    const cambia = donde.dataset.c !== String(i + 1);
    barrido?.remove(); clearTimeout(turno);
    if (cambia && !quieto.matches) {
      // El color nuevo entra como una ráfaga desde la izquierda, con el anterior debajo.
      const antes = getComputedStyle(donde).backgroundColor;
      donde.dataset.c = i + 1; const nuevo = getComputedStyle(donde).getPropertyValue('--fondo'); donde.style.backgroundColor = antes;
      const tela = barrido = document.createElement('i'); tela.className = 'barrido'; tela.style.background = nuevo; donde.prepend(tela);
      tela.animate([{transform: 'translateX(-135%) skewX(-14deg)'}, {transform: 'translateX(0) skewX(-14deg)'}], {duration: 720, delay: 120, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'both'}).onfinish = () => { donde.style.backgroundColor = ''; tela.remove(); };
      fantasma.animate([{transform: 'none', opacity: .2}, {transform: 'translateX(6%) skewX(-10deg)', opacity: 0, offset: .35}, {transform: 'translateX(-8%) skewX(9deg)', opacity: 0, offset: .4}, {transform: 'none', opacity: .2}], {duration: 900, easing: 'cubic-bezier(.4,0,.2,1)'});
      turno = setTimeout(() => { fantasma.textContent = bs[i].textContent; ajusta(); }, 330);
    } else { donde.style.backgroundColor = ''; donde.dataset.c = i + 1; fantasma.textContent = bs[i].textContent; ajusta(); }
    bs.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); [...sitios.children].forEach((d, k) => d.classList.toggle('ya', k === i)); dispatchEvent(new CustomEvent('carpeta', {detail: i}));
  };
  document.fonts.ready.then(ajusta); addEventListener('resize', ajusta);
  $('elige').hidden = false; sitios.classList.add('una'); bs.forEach((b, i) => { b.onclick = () => carpeta(i); }); carpeta(0);

  // Sin WebGL no hay escena: se quita el hueco que la espera en el móvil.
  if (!document.createElement('canvas').getContext('webgl2')) document.querySelector('.portada').dataset.sin3d = '';

  // Cada pregunta enseña su vista. El tema se conserva al cambiar de pregunta.
  const v = {vista: 'resumen', tema: 'claro'}, preguntas = $('preguntas'), filas = [...preguntas.children], vistas = preguntas.dataset.vistas.split(' ');
  const ALT = {resumen: 'Resumen con el espacio estimado y las cuatro categorías', duplicados: 'Grupos de copias con una conservada en cada uno', apps: 'Una app y sus datos, con los personales sin marcar', proyectos: 'Carpetas de proyectos que se pueden volver a generar', estado: 'Nota de salud y medidas del Mac'};
  const pinta = () => {
    const nombre = `${v.vista}-${v.tema}.webp`;
    $('captura').src = $('reflejo').src = 'web/vista-' + nombre; $('captura-movil').srcset = 'web/movil-' + nombre;
    $('captura').alt = `${ALT[v.vista]}, en modo ${v.tema}, con datos ficticios`;
    $('mesa').classList.toggle('noche', v.tema === 'oscuro'); $('mesa').classList.toggle('cerca', v.vista !== 'resumen');
    filas.forEach((f, i) => { const ya = vistas[i] === v.vista; f.classList.toggle('ya', ya); f.querySelector('button').setAttribute('aria-expanded', ya); });
  };
  filas.forEach((f, i) => {
    const dt = f.firstElementChild, dd = f.lastElementChild, b = document.createElement('button');
    b.type = 'button'; b.textContent = dt.textContent; dd.id = 'respuesta-' + vistas[i]; b.setAttribute('aria-controls', dd.id);
    b.onclick = () => { v.vista = vistas[i]; pinta(); }; dt.replaceChildren(b);
  });
  preguntas.classList.add('una'); pinta();
  document.querySelectorAll('[data-k=tema]').forEach(g => { g.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    v.tema = b.dataset.v; g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); pinta();
  }; });
})();

/* El vídeo enseña su carátula limpia con un botón. Los controles del navegador salen al reproducir. */
for (const v of document.querySelectorAll('video[controls]')) {
  const m = document.createElement('div'), b = document.createElement('button');
  m.className = 'marco'; b.type = 'button'; b.className = 'ver'; b.setAttribute('aria-label', 'Reproducir el vídeo');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4l14 8-14 8z"/></svg>';
  v.replaceWith(m); m.append(v, b); v.controls = false;
  const abre = () => { v.controls = true; b.remove(); };
  b.onclick = () => { abre(); v.focus(); v.play().catch(() => {}); };
  v.addEventListener('play', abre, {once: true});
}

/* Las cifras soplan una vez al llegar: cada racha tarda en proporción a lo que midió. */
(() => {
  const s = document.getElementById('cifras'); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  s.classList.add('calma');
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { s.classList.replace('calma', 'sopla'); o.disconnect(); } }, {threshold: .2}).observe(s.querySelector('tbody'));
})();

/* El muro de vistas. Aquí está lo ligero: los botones, la hoja abierta y cuándo cargar la escena. */
(() => {
  const $ = id => document.getElementById(id), sec = $('muro'), visor = $('visor'), hoja = visor.querySelector('.visor-hoja'), marco = visor.querySelector('.visor-marco');
  const quieto = matchMedia('(prefers-reduced-motion:reduce)'), lis = [...$('muro-hojas').children];
  let muro = null, cargando = false, cerca = false, falla = false, abierta = -1, vuelta;
  // Sin JavaScript cada hoja enlaza su imagen; con él, es un botón que la abre aquí mismo.
  const botones = lis.map((li, k) => { const b = document.createElement('button'); b.type = 'button'; b.append(...li.firstElementChild.childNodes); li.firstElementChild.replaceWith(b); b.setAttribute('aria-label', li.querySelector('b').textContent); b.onclick = () => abre(k); return b; });

  async function abre(k) {
    if (visor.open) return;
    const li = lis[k], im = li.querySelector('img'), g = $('visor-img'), r = im.getAttribute('width') / im.getAttribute('height');
    abierta = k; vuelta = botones[k];
    g.width = im.getAttribute('width'); g.height = im.getAttribute('height'); g.src = im.src; g.alt = im.alt;
    $('visor-nombre').textContent = li.querySelector('b').textContent; $('visor-frase').textContent = li.querySelector('span').textContent;
    hoja.style.setProperty('--r', r); hoja.style.setProperty('--n', g.width);
    // En el móvil una vista entera se ve grande y se recorre con el dedo; los detalles caben enteros.
    const larga = r > 1.4 && r < 2; larga ? hoja.style.setProperty('--movil', '44rem') : hoja.style.removeProperty('--movil');
    visor.classList.remove('posa'); visor.classList.toggle('vuela', !!muro); visor.showModal(); marco.scrollLeft = 0;
    marco.scrollWidth > marco.clientWidth + 1 ? (marco.tabIndex = 0, marco.setAttribute('role', 'region'), marco.setAttribute('aria-label', 'Imagen ampliada')) : (marco.removeAttribute('tabindex'), marco.removeAttribute('role'), marco.removeAttribute('aria-label'));
    if (!muro) return;
    await Promise.all([muro.vuela(k, () => hoja.getBoundingClientRect()), g.decode().catch(() => {})]);
    if (visor.open && abierta === k) { visor.classList.add('posa'); visor.classList.remove('vuela'); }
  }
  $('visor-cierra').onclick = () => visor.close();
  visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });
  visor.addEventListener('close', () => { visor.classList.remove('vuela', 'posa'); muro?.vuelve(); abierta = -1; if (quieto.matches) suelta(); vuelta?.focus({preventScroll: true}); });

  const carga = async () => {
    if (!cerca || muro || cargando || falla || quieto.matches) return;
    cargando = true;
    try { const m = await import(new URL('web/galeria.js', document.baseURI).href); if (cerca && !quieto.matches) muro = await m.monta(sec, botones); }
    catch (e) { falla = true; sec.classList.remove('muro-3d'); console.warn('muro: se queda el mosaico', e); }
    cargando = false; if (muro && (!cerca || quieto.matches)) suelta();
  };
  const suelta = () => { if (!muro || visor.open) return; muro.quita(); muro = null; sec.classList.toggle('muro-3d', !quieto.matches); };
  const prueba = document.createElement('canvas').getContext('webgl2');
  if (!prueba) return;
  prueba.getExtension('WEBGL_lose_context')?.loseContext();
  sec.classList.toggle('muro-3d', !quieto.matches);
  quieto.addEventListener('change', () => { if (quieto.matches) { suelta(); sec.classList.remove('muro-3d'); } else if (!falla) { sec.classList.add('muro-3d'); carga(); } });
  new IntersectionObserver(([e]) => { cerca = e.isIntersecting; if (cerca) carga(); }, {rootMargin: '90% 0px'}).observe(sec);
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) suelta(); }, {rootMargin: '180% 0px'}).observe(sec);
})();
