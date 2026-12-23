// Base común de las escenas: luz de estudio, tamaño, pausa fuera de pantalla y quietud si se pide.
import {WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, NeutralToneMapping, Timer} from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

export const quieto = matchMedia('(prefers-reduced-motion:reduce)');
export const mezcla = (a, b, t) => a + (b - a) * t;
export const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const suave = t => { t = limita(t); return t * t * (3 - 2 * t); };
export const acerca = (a, b, k, dt) => mezcla(a, b, 1 - Math.exp(-k * dt));

export function monta(lienzo, {fov = 32, luz = .75, crea}) {
  let render;
  try { render = new WebGLRenderer({canvas: lienzo, antialias: true, alpha: true}); } catch { return null; }
  render.toneMapping = NeutralToneMapping;
  const escena = new Scene(), camara = new PerspectiveCamera(fov, 1, .1, 60), pm = new PMREMGenerator(render), cuarto = new RoomEnvironment();
  escena.environment = pm.fromScene(cuarto, .04).texture; escena.environmentIntensity = luz; pm.dispose();
  const puntero = {x: 0, y: 0, vx: 0, vy: 0}, reloj = new Timer();
  const paso = crea({escena, camara, render, puntero});
  let visible = false, raf = 0, t = 0;
  const pinta = dt => { t += dt; paso(dt, t); render.render(escena, camara); };
  const bucle = ahora => { raf = 0; reloj.update(ahora); pinta(Math.min(.05, reloj.getDelta())); if (visible && !quieto.matches) pide(); };
  const pide = () => { if (!raf) raf = requestAnimationFrame(bucle); };
  const talla = () => {
    const w = lienzo.clientWidth, h = lienzo.clientHeight; if (!w || !h) return;
    render.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.75 : 1.5)); render.setSize(w, h, false);
    camara.aspect = w / h; camara.updateProjectionMatrix(); paso.talla?.(w, h); pinta(0);
  };
  new ResizeObserver(talla).observe(lienzo);
  const mira = v => { visible = v; if (v) pide(); };
  let dentro = false;
  new IntersectionObserver(es => { dentro = es.at(-1).isIntersecting; mira(dentro && !document.hidden); }).observe(lienzo);
  document.addEventListener('visibilitychange', () => mira(dentro && !document.hidden));
  addEventListener('pointermove', e => { const x = e.clientX / innerWidth * 2 - 1, y = 1 - e.clientY / innerHeight * 2; puntero.vx = x - puntero.x; puntero.vy = y - puntero.y; puntero.x = x; puntero.y = y; }, {passive: true});
  lienzo.addEventListener('webglcontextlost', () => { visible = false; lienzo.closest('[data-3d]')?.removeAttribute('data-listo'); });
  // Con movimiento reducido la escena da el salto al estado final y se queda quieta.
  const refresca = () => { if (quieto.matches) { for (let i = 0; i < 40; i++) paso(.05, t += .05); pinta(0); } else pide(); };
  talla(); refresca(); lienzo.closest('[data-3d]')?.setAttribute('data-listo', '');
  return {refresca, camara, escena};
}

export function textura(T, w, h, dibuja) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibuja(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Sombra de contacto: una mancha suave debajo del objeto.
export function sombra(T, w, h, color, fuerza) {
  const t = textura(T, 128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, color); r.addColorStop(.45, color + '88'); r.addColorStop(1, color + '00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: t, transparent: true, opacity: fuerza, depthWrite: false, toneMapped: false}));
}
