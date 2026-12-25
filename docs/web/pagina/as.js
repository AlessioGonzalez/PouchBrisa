// La carta gira una sola vez al llegar a ella. Con movimiento reducido o ahorro de datos se queda la foto.
(() => {
  const c = document.querySelector('.carta'); if (!c) return;
  if (matchMedia('(prefers-reduced-motion:reduce)').matches || navigator.connection?.saveData) return;
  const v = c.querySelector('video'), b = document.querySelector('.girar');
  const gira = () => { if (!v.src) v.src = v.dataset.src; if (!v.paused) return; v.currentTime = 0; v.play().catch(() => {}); };
  v.addEventListener('playing', () => v.classList.add('ya'), {once: true});
  b.hidden = false; b.addEventListener('click', gira);
  const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); gira(); } }, {threshold: .6}); o.observe(c);
})();
