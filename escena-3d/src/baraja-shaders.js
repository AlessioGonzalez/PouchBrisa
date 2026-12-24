export const PANTALLA = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const PLANO = `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const HAZ = `
uniform vec2 uLuz, uCentro; uniform float uHaz, uTiempo, uU; uniform vec3 uEsp[4];
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// p, uLuz y uCentro en píxeles CSS, con el origen abajo a la izquierda.
vec3 haz(vec2 p){
  vec2 d = uLuz - uCentro; float L = max(length(d), 1.); d /= L;
  vec2 q = p - uCentro, n = vec2(-d.y, d.x);
  float a = dot(q, d), t = dot(q, n);
  vec3 c = vec3(0);
  if (a > 0.) { // haz fino de entrada
    float f = smoothstep(0., uU * .03, a) * (.55 + .45 * smoothstep(uU * 1.6, 0., a));
    c += vec3(1., .97, .92) * f * (exp(-pow(t / (uU * .0022), 2.)) * .95 + exp(-pow(t / (uU * .012 + a * .012), 2.)) * .16);
  } else { // espectro en abanico
    float l = -a, ancho = uU * .012 + l * .17, s = t / ancho;
    float vetas = .82 + .18 * sin(s * 23. + sin(s * 7. + uTiempo * .4) * 2.);
    float w = clamp(s * .5 + .5, 0., 1.) * 3.;
    vec3 k = mix(uEsp[0], uEsp[1], clamp(w, 0., 1.)); k = mix(k, uEsp[2], clamp(w - 1., 0., 1.)); k = mix(k, uEsp[3], clamp(w - 2., 0., 1.));
    float borde = smoothstep(1.25, .55, abs(s));
    c += k * borde * vetas * smoothstep(0., uU * .12, l) * (1.15 - smoothstep(0., uU * 2.4, l) * .7);
    c += k * exp(-s * s * .7) * .14 * smoothstep(0., uU * .2, l);
  }
  return c * uHaz;
}`;

export const FONDO = `precision highp float; varying vec2 v;
uniform vec2 uRes; uniform sampler2D uT0, uT1, uT2; uniform vec3 uW; uniform vec3 uFondo, uTinta;
${HAZ}
// barrido por franjas: w 0 = entero, 1 = borrado
float titulo(sampler2D t, vec2 uv, float w){
  if (w >= .999) return 0.;
  float n = 17., b = floor(uv.y * n), r = h21(vec2(b, 3.));
  float k = clamp(w * 1.7 - r * .7, 0., 1.);
  vec2 q = uv; q.x -= k * k * (.12 + r * .25) * (mod(b, 2.) * 2. - 1.);
  float x = mod(b, 2.) < 1. ? q.x : 1. - q.x;
  float corte = smoothstep(k * 1.08 - .06, k * 1.08, x);
  float linea = step(k * .42, abs(fract(uv.y * n) - .5));
  return texture2D(t, q).a * corte * mix(1., linea, step(.01, k));
}
void main(){
  vec2 p = v * uRes;
  vec3 col = uFondo;
  float luz = exp(-pow(length(p - uLuz) / (uU * .85), 2.));
  col += vec3(.028, .027, .03) * exp(-pow(length(p - uCentro) / (uU * .7), 2.));
  float a = max(titulo(uT0, v, uW.x), max(titulo(uT1, v, uW.y), titulo(uT2, v, uW.z)));
  vec3 h = haz(p);
  vec3 tinta = uTinta * (.78 + .3 * luz) * mix(.93, 1.04, v.y);
  col = mix(col + h, tinta + h * .25, a);
  col += (h21(gl_FragCoord.xy + fract(uTiempo)) - .5) / 90.;
  gl_FragColor = vec4(col, 1.);
}`;

export const COPIA = `precision highp float; varying vec2 v; uniform sampler2D uT; void main(){ gl_FragColor = texture2D(uT, v); }`;

export const CARTA = `precision highp float; varying vec2 v;
uniform sampler2D uArte, uDorso, uBg; uniform vec2 uTam, uBuf, uCss, uGiro; uniform float uOp, uDpr, uArteOp, uBrillo;
${HAZ}
float caja(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 iris(float x){ return .5 + .5 * cos(6.2831 * (x + vec3(0., .33, .66))); }
void main(){
  vec2 uv = v; float atras = gl_FrontFacing ? 0. : 1.; if (atras > .5) uv.x = 1. - uv.x;
  vec2 p = (v - .5) * uTam; float r = uTam.x * .08;
  float d = caja(p, uTam * .5, r), aa = 1. / uDpr;
  float dentro = smoothstep(aa, -aa, d);
  if (dentro <= 0.) discard;
  vec2 sp = gl_FragCoord.xy / uBuf, spx = sp * uCss;
  vec2 haciaL = normalize(uLuz - spx + .001);
  vec2 n = normalize(vec2(caja(p + vec2(1, 0), uTam * .5, r), caja(p + vec2(0, 1), uTam * .5, r)) - d + 1e-5);
  float cara = max(dot(n, haciaL), 0.), contra = max(dot(n, -haciaL), 0.);
  float ang = atan(p.y, p.x) / 6.2831;
  vec3 ir = iris(ang * 2. + dot(haciaL, vec2(.22, .31)) + uGiro.y * .6);
  float fuerza = .3 + 1.25 * pow(cara, 3.) + .65 * pow(contra, 5.);
  // cuerpo de cristal: oscurece lo de detrás
  vec3 col = vec3(.014, .016, .022) + vec3(.02, .022, .03) * smoothstep(.0, 1., v.y); float alfa = .5;
  // bisel que dobla el fondo, con los canales separados
  float bisel = smoothstep(-uTam.x * .075, 0., d);
  vec2 off = -n * bisel * bisel * uTam.x * .16 / uCss;
  vec3 ref = vec3(texture2D(uBg, sp + off * 1.14).r, texture2D(uBg, sp + off).g, texture2D(uBg, sp + off * .86).b);
  col = mix(col, ref * .85 + ir * .035, bisel * .92); alfa = mix(alfa, .94, bisel);
  // reflejo ancho sobre la superficie
  float banda = dot(v - .5, normalize(vec2(1., .55))) + uGiro.y * 1.5 - uGiro.x * .8;
  col += vec3(.75, .82, 1.) * (exp(-pow((banda - .2) * 7., 2.)) * .085 + exp(-pow((banda - .36) * 34., 2.)) * .055);
  col += haz(spx) * .2 * (1. - bisel);
  // grabado
  float a = mix(texture2D(uArte, uv).a * uArteOp, texture2D(uDorso, uv).a * .62, atras);
  float lit = exp(-pow(length(spx - uLuz) / (uU * .75), 2.));
  vec3 tinta = vec3(.82, .84, .86) + .25 * lit + (iris(uv.x * .8 + uv.y * .5 + uGiro.y) - .5) * .16;
  vec2 sombra = uGiro.yx * vec2(.03, -.02);
  col += (atras > .5 ? texture2D(uDorso, uv + sombra).a * .5 : texture2D(uArte, uv + sombra).a * uArteOp) * .09 * ir;
  col = mix(col, tinta, a); alfa = max(alfa, a);
  // canto: dos filos (cara delantera y trasera) y un halo interior
  vec2 grosor = vec2(sin(uGiro.y), -sin(uGiro.x)) * uTam.x * .06 + vec2(2.5, -2.5);
  float filo = exp(-pow((d + 1.3) / 1.15, 2.));
  float filo2 = exp(-pow(caja(p - grosor, uTam * .5 - 4., r) / 1.1, 2.));
  float halo = exp(d / (uTam.x * .028));
  vec3 luzCanto = mix(ir, vec3(1.), pow(cara, 6.) * .85 + .15);
  col += luzCanto * (filo * fuerza * 1.25 + filo2 * (.16 + .4 * contra) + halo * (.06 + .3 * pow(cara, 4.))) * uBrillo;
  alfa = clamp(max(alfa, filo), 0., 1.);
  gl_FragColor = vec4(col * dentro * uOp, alfa * dentro * uOp);
}`;

export const DESTELLO = `precision highp float; varying vec2 v; uniform float uOp;
void main(){
  vec2 p = v * 2. - 1.; float r = length(p);
  float raya = exp(-abs(p.y) * 190.) * pow(max(1. - abs(p.x), 0.), 2.2) + exp(-abs(p.x) * 190.) * pow(max(1. - abs(p.y) * 2.2, 0.), 2.2);
  vec2 q = vec2(p.x + p.y, p.x - p.y) * .707;
  float diag = (exp(-abs(q.y) * 150.) * exp(-abs(q.x) * 14.) + exp(-abs(q.x) * 150.) * exp(-abs(q.y) * 14.)) * .5;
  float nucleo = exp(-r * r * 900.) + exp(-r * 22.) * .35;
  float a = (raya + diag + nucleo) * uOp;
  gl_FragColor = vec4(vec3(1., .96, .9) * a, 1.);
}`;

export const MARCO_F = `precision highp float; varying vec2 v; uniform vec2 uTam, uLuzL; uniform float uOp, uR, uTiempo;
vec3 iris(float x){ return .5 + .5 * cos(6.2831 * (x + vec3(0., .33, .66))); }
void main(){
  vec2 p = (v - .5) * (uTam + 80.); vec2 q = abs(p) - uTam * .5 + uR; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uR;
  vec2 l = normalize(uLuzL - p + .001), n = normalize(p / uTam);
  float cara = max(dot(n, l), 0.);
  vec3 c = mix(iris(atan(n.y, n.x) / 6.2831 * 2. + uTiempo * .02 + .1), vec3(1), pow(cara, 5.) * .8 + .12);
  float a = exp(-pow(d / 1.5, 2.)) * (.85 + cara) + exp(-pow((d + 7.) / 1., 2.)) * .42 + exp(-abs(d) / 12.) * .26 * (.4 + cara);
  gl_FragColor = vec4(c * a * uOp, 1.);
}`;

export const ROTO_V = `attribute vec3 aC; attribute vec3 aR; uniform float uP; varying vec2 v; varying float vF; varying vec3 vR;
void main(){
  v = uv; vR = aR;
  float k = clamp(uP * 1.5 - aR.z * .5, 0., 1.), e = k * k;
  vec3 q = position - aC; float an = e * (aR.x - .5) * 14.;
  q.xy = mat2(cos(an), sin(an), -sin(an), cos(an)) * q.xy;
  q.x *= cos(e * (aR.y - .5) * 11.);
  q *= 1. - e * .5;
  vec3 m = aC + q;
  m.xy += (aC.xy * (.5 + aR.z) + (aR.xy - .5) * .55) * e * 1.5;
  m.z += e * (aR.x - .3) * 300.;
  vF = 1. - smoothstep(.55, 1., k);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(m, 1.);
}`;
export const ROTO_F = `precision highp float; uniform sampler2D uArte; uniform float uP; varying vec2 v; varying float vF; varying vec3 vR;
void main(){
  float a = texture2D(uArte, v).a * vF;
  vec3 c = mix(vec3(.9), .5 + .5 * cos(6.28 * (vR.x + vec3(0., .33, .66))), smoothstep(0., .5, uP) * .7);
  gl_FragColor = vec4(c * a, a);
}`;

export const CROMO_V = `varying vec3 vN, vP, vO; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const CROMO_F = `precision highp float; varying vec3 vN, vP, vO;
uniform vec3 uL; uniform float uClaro, uNace, uTiempo, uDpr, uU; uniform vec3 uEsp[4];
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tira(float x, float c, float a){ return smoothstep(a, a * .35, abs(x - c)); }
// estudio procedural: cajas de luz finas sobre negro
vec3 estudio(vec3 r){
  float az = atan(r.x, r.z), el = asin(clamp(r.y, -1., 1.));
  vec3 c = vec3(.006, .007, .012) + vec3(.05, .045, .07) * smoothstep(-.2, 1., -r.y);
  c += vec3(1.) * tira(az, -1.15, .2) * smoothstep(1.1, .6, abs(el)) * 1.1;
  c += uEsp[2] * tira(az, 1.45, .3) * smoothstep(1., .3, abs(el)) * 1.05;
  c += uEsp[0] * tira(el, -.62 + .12 * sin(az * 2.), .09) * .95;
  c += uEsp[3] * tira(az, 2.45, .22) * .9 + uEsp[0] * tira(az, -2.2, .12) * .7;
  c += vec3(1., .97, .93) * tira(el, .93, .16) * smoothstep(2.2, .4, abs(az));
  c += uEsp[1] * tira(el, .2 + .1 * sin(az * 3.), .022) * .8;
  c += vec3(.75, .78, .9) * tira(az, .42, .045) * smoothstep(.9, .2, abs(el - .15)) * .55;
  return c;
}
vec3 claro(vec3 r){
  float az = atan(r.x, r.z), el = asin(clamp(r.y, -1., 1.));
  float s = .5 + .5 * sin(el * 6.5 + sin(az * 2.3) * 1.7);
  vec3 c = mix(vec3(.02, .02, .018), vec3(.96, .95, .88), smoothstep(.36, .62, s));
  c += tira(az, -.9, .25) + tira(el, .9, .2);
  c *= 1. - .85 * tira(az, 1.0, .16) - .7 * tira(el, -.05, .05);
  return c;
}
void main(){
  // bloques cuadrados: cambio de cromo oscuro a claro y aparición
  vec2 celda = floor(gl_FragCoord.xy / (uU * .026 * uDpr));
  float paso = floor(uTiempo * 9.), az1 = h21(celda), az2 = h21(celda + paso * .37);
  float cambia = smoothstep(0., 1., uClaro * 1.35 - az1 * .35);
  float bordeG = uClaro * (1. - uClaro) * 4.;
  float glitch = step(.94 - bordeG * .3 - (1. - uNace) * .5, az2);
  if (h21(celda * 1.7) > uNace * 1.25 - .1) discard;
  vec3 N = normalize(vN);
  N = normalize(N + glitch * (vec3(h21(celda + 2.), h21(celda + 5.), .5) - .5) * (bordeG + (1. - uNace)) * 1.6);
  vec3 V = normalize(cameraPosition - vP);
  vec3 r = reflect(-V, N);
  float f = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 film = .5 + .5 * cos(6.2831 * (dot(N, V) * 1.6 + N.y * .35 + vec3(0., .33, .66)));
  vec3 osc = estudio(r) * mix(vec3(1), film * 1.5, f * .8) + film * f * .5;
  vec3 cl = claro(r) + film * f * .35;
  vec3 c = mix(osc, cl, step(.5, cambia));
  vec3 L = normalize(uL - vP);
  float s = max(dot(r, L), 0.);
  c += vec3(1., .96, .9) * (pow(s, 90.) * 1.4 + pow(s, 12.) * .14);
  c += uEsp[0] * pow(max(dot(r, normalize(vec3(-L.x, -L.y, .2))), 0.), 18.) * .5;
  c *= mix(.45, 1., smoothstep(-.02, .2, abs(vO.y + .5))); // oclusión bajo la cabeza
  if (glitch > .5 && az1 > .72) c = mix(c, uEsp[int(mod(az1 * 40., 4.))], .5 * max(bordeG, 1. - uNace));
  gl_FragColor = vec4(c / (1. + max(c - .85, 0.) * .7), 1.);
}`;
