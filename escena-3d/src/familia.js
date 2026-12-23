// Cargador de la sección «familia»: marca la carta actual y trae la escena solo cuando hace falta.
for (const sec of document.querySelectorAll('section.familia')) {
  const actual = sec.querySelector(`[data-web="${sec.dataset.actual}"]`);
  if (actual) {
    actual.setAttribute('aria-current', 'page');
    actual.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    });
  }
  // el titular usa la tipografía de los titulares de la web anfitriona
  const h = [...document.querySelectorAll('h1,h2')].find(e => !e.closest('.familia'));
  if (h) { const s = getComputedStyle(h); sec.style.setProperty('--familia-titular', s.fontFamily); sec.style.setProperty('--familia-peso', Math.max(700, +s.fontWeight || 700)); }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGL2RenderingContext) continue;
  // el hueco del 3D se reserva desde el principio: si se cambiase al llegar la escena, la página saltaría
  sec.classList.add('familia-3d');
  let escena = null, pidiendo = false, cerca = false;
  new IntersectionObserver(async ([x]) => {
    cerca = x.isIntersecting;
    if (!cerca || escena || pidiendo) return;
    pidiendo = true;
    delete window.__THREE__; // las dos escenas llevan su copia de three: evita el aviso de duplicado
    try { const m = await import(new URL('./familia-escena.js', import.meta.url).href); if (cerca) escena = await m.monta(sec); }
    catch (e) { sec.classList.remove('familia-3d'); console.warn('familia: se queda la versión sin 3D', e); }
    pidiendo = false;
  }, {rootMargin: '80% 0px'}).observe(sec);
  // lejos: se libera el contexto para no competir con la otra escena de la página
  new IntersectionObserver(([x]) => { if (!x.isIntersecting && escena) { escena.quita(); escena = null; sec.classList.add('familia-3d'); } }, {rootMargin: '150% 0px'}).observe(sec);
}
