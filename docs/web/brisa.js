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
    const a = h.b.getBoundingClientRect(), p = $('papelera').getBoundingClientRect();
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
    $('kibi').classList.toggle('sopla', !quieto.matches);
    await Promise.all(m.map(async (h, k) => { await vuela(h, k); h.li.style.visibility = 'hidden'; dentro.push(h); $('cuenta').textContent = dentro.length; }));
    if (dentro.length === hojas.length) lista.style.visibility = 'hidden';
    $('kibi').classList.remove('sopla');
    ocupado = false; estado(); vuelve.focus({preventScroll: true});
  };
  cancela.onclick = () => { confirma = false; estado(); mover.focus(); };
  vuelve.onclick = () => { dentro.forEach(h => { h.li.style.visibility = ''; h.b.setAttribute('aria-pressed', 'false'); }); lista.style.visibility = ''; dentro = []; estado(); hojas[0].b.focus({preventScroll: true}); };
  estado();

  // Una ráfaga al llegar a «Lo que no toca»: las hojas se mecen y siguen clavadas.
  const nunca = $('nunca');
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { nunca.classList.add('viento'); o.disconnect(); } }, {threshold: .35}).observe(nunca);

  const v = {vista: 'resumen', tema: 'claro'};
  const ALT = {resumen: 'Resumen de PouchBrisa con el espacio estimado y las cuatro categorías', archivos: 'Lista de archivos de PouchBrisa con cuatro archivos marcados'};
  document.querySelectorAll('[data-k]').forEach(g => { g.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    v[g.dataset.k] = b.dataset.v;
    g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('captura').src = `PouchBrisa${v.vista === 'archivos' ? '-archivos' : ''}${v.tema === 'oscuro' ? '-oscuro' : ''}.webp`;
    $('reflejo').src = $('captura').src;
    $('mesa').classList.toggle('noche', v.tema === 'oscuro'); $('mesa').classList.toggle('cerca', v.vista === 'archivos');
    $('captura-movil').srcset = `web/movil-${v.vista}-${v.tema}.webp`;
    $('captura').alt = `${ALT[v.vista]}, en modo ${v.tema}, con datos ficticios`;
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
