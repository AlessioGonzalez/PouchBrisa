import{E as X,G as He,P as ye,U as Ke,Z as Xe,_ as Ye,c as ke,d as he,e as Ne,f as Be,fa as Ze,g as je,h as We,k as _e,m as Ve,o as Ue,p as R,r as H,u as Ge,y as Ie,z as K}from"./trozo-DZEZCW7C.js";var l=(o,e,t,s=t)=>`M${o-t} ${e}a${t} ${s} 0 1 0 ${2*t} 0a${t} ${s} 0 1 0 ${-2*t} 0z`,Qe=(o,e,t,s,i,h=0,y=Math.PI*2)=>Array.from({length:i},(N,W)=>{let P=h+(y-h)*W/i,B=Math.cos(P),C=Math.sin(P),c=W%2?.6:1,n=t+(s-t)*c;return`M${(o+B*t).toFixed(1)} ${(e+C*t).toFixed(1)}L${(o+B*n).toFixed(1)} ${(e+C*n).toFixed(1)}`}).join(""),k=(o,e,t)=>`M${o} ${e-t}q${t*.12} ${t*.88} ${t} ${t}q${-t*.88} ${t*.12} ${-t} ${t}q${-t*.12} ${-t*.88} ${-t} ${-t}q${t*.88} ${-t*.12} ${t} ${-t}z`,Je=[4.15,30,98],f=(o,e=3.4,t)=>[o,e/Je[0],Je,t],gt=[f("M58 70C78 74 86 56 78 44C70 33 66 24 74 20C79 18 84 23 81 28C86 25 85 13 75 12C62 11 55 25 62 40C68 53 66 60 58 62",3.4),f("M63 68C76 67 80 56 73 46C65 35 61 24 69 17M67 62q6-5 3-12M71 30q-5-7-1-13",1.2),f(l(21,21,9.5),3.4,!0),f(l(59,21,9.5),3.4,!0),f(l(21,21,5),1.6),f(l(59,21,5),1.6),f("M13.5 14l-3-7 7 3M66.5 14l3-7-7 3",2),f("M40 15C59 15 70 30 70 47S58 74 40 74 10 64 10 47 21 15 40 15z",4,!0),f("M40 34c13 0 21 8 21 19s-9 19-21 19-21-8-21-19 8-19 21-19z",1.6),f("M35 16q3 6 5 0q2 6 5 0",2),f(l(30,40,4.6),3),f(l(50,40,4.6),3),f(l(31.4,38.6,1.3),2.6),f(l(51.4,38.6,1.3),2.6),f(l(40,46.5,2.8,2),3.4),f("M36.5 50.5q3.5 3 3.5 0q0 3 3.5 0M38.4 51.8v3.4h3.2v-3.4",2),f("M18 49l3-3M21 52l5-5M54 49l3-3M57 52l5-5",1.1),f("M31 57h18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H31a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z",2.8,!0),f(k(40,59.5,4.5),1.6),f(l(29,63,4.4,3.8),2.4,!0),f(l(51,63,4.4,3.8),2.4,!0),f(l(28,73,6.5,3.4),2.4,!0),f(l(52,73,6.5,3.4),2.4,!0)],bt=[[l(200,300,112,46),3.4],["M88 300v34c0 25 50 46 112 46s112-21 112-46v-34",3.4],[l(200,270,78,32),3.4],["M122 270v24c0 18 35 32 78 32s78-14 78-32v-24",2.4],[l(200,266,54,21),1.4],["M96 318v26M112 330v30M132 340v30M156 347v30M244 347v30M268 340v30M288 330v30M304 318v26",1],[Qe(200,262,96,150,17,Math.PI*1.05,Math.PI*1.98),2.2],["M180 254l40 24M220 254l-40 24",5],["M88 420h224M118 434h164M150 448h100",1.2]],Tt=[["M70 232h170c34 0 46-22 40-40-7-22-42-24-50-2-4 12 6 22 17 18",4],["M84 250h178c46 0 70 24 62 52-9 30-52 30-60 4-5-17 10-30 24-23",4],["M70 268h120c28 0 40 20 32 36-9 17-34 13-34-4",3],["M92 214h112M104 196h70M96 286h66M110 304h48M76 322h98c24 0 36 14 32 30-6 20-34 20-36 0",1.8],["M150 392c20-30 60-6 100-28l-8 26 22 10c-42 22-78-6-106 20z",3],["M164 396c18-14 48 0 74-14M172 408c20-10 44 2 68-6",1.1],["M122 150q10 6 8 20q-12-8-8-20zM296 356q14 0 20 12q-16 4-20-12zM298 142q4 12-6 20q-6-12 6-20z",2]],zt=[[l(200,280,56),3.4],[l(200,280,46),1],["M186 262v36M200 248v64M214 264v32",6],[Qe(200,280,70,118,72),1.8],[l(200,280,130),1.2],[l(200,280,140),3],["M60 280c8-40 8-40 16 0s8 40 16 0M308 280c8-40 8-40 16 0s8 40 16 0",2.4],["M110 440q22-18 45 0t45 0t45 0t45 0",2],["M130 456q17-12 35 0t35 0t35 0t35 0",1]],Me=(o,e,t)=>{let s=Math.cos(t),i=Math.sin(t),h=200-o*s,y=278-o*i,N=t*180/Math.PI;return`M${h.toFixed(1)} ${y.toFixed(1)}A${o} ${e} ${N} 1 0 ${(200+o*s).toFixed(1)} ${(278+o*i).toFixed(1)}A${o} ${e} ${N} 1 0 ${h.toFixed(1)} ${y.toFixed(1)}`},wt=[["M172 232h56a10 10 0 0 1 10 10v104a18 18 0 0 1-18 18h-40a18 18 0 0 1-18-18V242a10 10 0 0 1 10-10z",4],["M177 232v-40a5 5 0 0 1 5-5h36a5 5 0 0 1 5 5v40",3.4],["M187 200h9v13h-9zM204 200h9v13h-9z",2],["M172 248h56M174 344h52",1.2],[l(200,298,14),2],[l(200,298,4),4],[Me(148,52,-.42),1.8],[Me(150,46,.62),1.4],[Me(118,40,.1),1],[l(336,222,8),3],[l(72,214,5),3],[l(318,372,4),3],[l(92,352,9),2.4],[k(96,146,14)+k(312,140,9)+k(130,430,8)+k(282,420,13)+k(56,296,6),1.8],["M96 146L150 128L232 140L312 140M130 430L204 452L282 420",.9]],Ct={kibi:gt,boton:bt,viento:Tt,onda:zt,cerebro:wt},$t=[["M58 22h284a36 36 0 0 0 36 36v444a36 36 0 0 0-36 36H58a36 36 0 0 0-36-36V58a36 36 0 0 0 36-36z",1.6]];function qt(o,e){for(let[t,s,i,h]of e){o.save(),i&&(o.translate(i[1],i[2]),o.scale(i[0],i[0]));let y=new Path2D(t);h&&(o.globalCompositeOperation="destination-out",o.fill(y),o.globalCompositeOperation="source-over"),o.lineWidth=s,o.stroke(y),o.restore()}}var et=()=>{let o=document.createElement("canvas");o.width=800,o.height=1120;let e=o.getContext("2d");return e.scale(2,2),e.strokeStyle=e.fillStyle="#fff",e.lineCap=e.lineJoin="round",[o,e]};function tt(o,e,t){let[s,i]=et();qt(i,[...$t,...Ct[o]]),i.textBaseline="middle",i.font=`700 34px ${t}`;for(let h of[0,Math.PI])i.save(),i.translate(200,280),i.rotate(h),i.translate(-200,-280),i.save(),i.translate(55,56),i.rotate(Math.PI/2),i.fillText(e,0,0),i.restore(),i.fill(new Path2D(k(55,74+i.measureText(e).width,9))),i.restore();return s}function at(){let[o,e]=et();e.save(),e.beginPath(),e.roundRect(30,30,340,500,22),e.clip(),e.lineWidth=.9,e.globalAlpha=.6;for(let s=-600;s<900;s+=17)e.beginPath(),e.moveTo(s,0),e.lineTo(s+560,560),e.moveTo(s+560,0),e.lineTo(s,560),e.stroke();e.restore(),e.lineWidth=2.4,e.beginPath(),e.roundRect(30,30,340,500,22),e.stroke();let t="M200 156L300 280 200 404 100 280z";e.globalAlpha=1,e.globalCompositeOperation="destination-out",e.fill(new Path2D(t)),e.globalCompositeOperation="source-over",e.lineWidth=3,e.stroke(new Path2D(t)),e.lineWidth=1,e.stroke(new Path2D("M200 172L287 280 200 388 113 280z")),e.lineWidth=3.4,e.stroke(new Path2D("M165 262a20 20 0 1 1 20-22q15-6 30 0a20 20 0 1 1 20 22c10 10 13 22 13 30c0 22-21 36-48 36s-48-14-48-36c0-8 3-20 13-30z")),e.fillStyle="#fff";for(let s of[183,217])e.beginPath(),e.arc(s,283,6,0,7),e.fill();return e.fill(new Path2D("M194 298h12l-6 7z")),o}var ge="varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }",ot="varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",rt=`
uniform vec2 uLuz, uCentro; uniform float uHaz, uTiempo, uU; uniform vec3 uEsp[4];
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// p, uLuz y uCentro en p\xEDxeles CSS, con el origen abajo a la izquierda.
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
}`,nt=`precision highp float; varying vec2 v;
uniform vec2 uRes; uniform sampler2D uT0, uT1, uT2; uniform vec3 uW; uniform vec3 uFondo, uTinta;
${rt}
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
}`,it="precision highp float; varying vec2 v; uniform sampler2D uT; void main(){ gl_FragColor = texture2D(uT, v); }",st=`precision highp float; varying vec2 v;
uniform sampler2D uArte, uDorso, uBg; uniform vec2 uTam, uBuf, uCss, uGiro; uniform float uOp, uDpr, uArteOp, uBrillo;
${rt}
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
  // cuerpo de cristal: oscurece lo de detr\xE1s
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
}`,ct=`precision highp float; varying vec2 v; uniform float uOp;
void main(){
  vec2 p = v * 2. - 1.; float r = length(p);
  float raya = exp(-abs(p.y) * 190.) * pow(max(1. - abs(p.x), 0.), 2.2) + exp(-abs(p.x) * 190.) * pow(max(1. - abs(p.y) * 2.2, 0.), 2.2);
  vec2 q = vec2(p.x + p.y, p.x - p.y) * .707;
  float diag = (exp(-abs(q.y) * 150.) * exp(-abs(q.x) * 14.) + exp(-abs(q.x) * 150.) * exp(-abs(q.y) * 14.)) * .5;
  float nucleo = exp(-r * r * 900.) + exp(-r * 22.) * .35;
  float a = (raya + diag + nucleo) * uOp;
  gl_FragColor = vec4(vec3(1., .96, .9) * a, 1.);
}`;var Ot={cerebro:["cerebro","Cerebro"],kit:["boton","Kit"],brisa:["viento","Brisa"],voz:["onda","Voz"]},lt=(o,e=0,t=1)=>Math.min(t,Math.max(e,o));async function Ft(o){let e=document.createElement("canvas");e.className="familia-lienzo",e.setAttribute("aria-hidden","true");let t;try{t=new Ze({canvas:e,antialias:!0})}catch{return null}let s=[...o.querySelectorAll(".familia-carta")],i=o.querySelector(".familia-titulo"),h=o.querySelector(".familia-pie"),y=o.querySelector(".familia-aqui"),N=[...i.querySelectorAll("span")].map(r=>r.textContent.trim()),W=getComputedStyle(i),P=W.fontFamily,B=W.fontWeight;await document.fonts.load(`${B} 100px ${P}`).catch(()=>{});let C=s.findIndex(r=>r.dataset.web===o.dataset.actual);o.prepend(e),o.classList.add("familia-3d"),t.autoClear=!1;let c=1,n=1,oe=1,$=1,z=!1,j=new Ye(20,1,10,3e4),be=new Xe,_=new Ge(2,2,{depthBuffer:!1}),re=new ye(2,2),ne=new ye(1,1),ie=[_,re,ne],se=r=>new Ie().setStyle(r,Ve),T={uLuz:{value:new R},uCentro:{value:new R},uHaz:{value:1},uTiempo:{value:0},uU:{value:1},uEsp:{value:["#ff7a1f","#fff3dc","#2f7bff","#8a3dff"].map(se)},uBg:{value:_.texture},uBuf:{value:new R},uCss:{value:new R},uDpr:{value:1}},Y=(r,a,u)=>{let v=new Ke({vertexShader:ot,fragmentShader:r,uniforms:a,transparent:!0,depthTest:!1,depthWrite:!1,blending:Be,blendSrc:je,blendDst:We,...u});return ie.push(v),v},Z=r=>{let a=new He(r);return a.anisotropy=4,ie.push(a),a},J=document.createElement("canvas"),V=Z(J),Te=Z(document.createElement("canvas"));V.generateMipmaps=!1,V.minFilter=_e;let ut={...T,uRes:T.uCss,uT0:{value:V},uT1:{value:Te},uT2:{value:Te},uW:{value:new H(0,1,1)},uFondo:{value:se("#000000")},uTinta:{value:se("#f4f0e4")}},vt=new K().add(new X(re,Y(nt,ut,{vertexShader:ge,blending:he,transparent:!1}))),pt=new K().add(new X(re,Y(it,{uT:{value:_.texture}},{vertexShader:ge,blending:he,transparent:!1}))),ze=new K,we=new K,ft=Z(at()),Q=s.map(r=>{let[a,u]=Ot[r.dataset.web],v={...T,uArte:{value:Z(tt(a,u,P))},uDorso:{value:ft},uTam:{value:new R(1,1)},uGiro:{value:new R},uOp:{value:1},uArteOp:{value:1},uBrillo:{value:1}},d=new X(ne,Y(st,v,{side:ke,forceSinglePass:!0}));return d.userData={u:v},ze.add(d),d}),dt=[0,1].map(()=>{let r={uOp:{value:0}},a=new X(ne,Y(ct,r,{blending:Ne}));return a.userData.u=r,we.add(a),a});function mt(){let r=Math.min($,1.5),a=J.getContext("2d");J.width=Math.round(c*r),J.height=Math.round(n*r),a.scale(r,r),a.fillStyle=a.strokeStyle="#fff",a.textBaseline="middle",a.font=`${B} 100px ${P}`;let u=Math.max(...N.map(M=>a.measureText(M).width))/100,v=Math.min(c*(z?.9:.68)/u,n*(z?.11:.2));a.font=`${B} ${v}px ${P}`,a.lineWidth=v*.02;let d=z?[[.05,.16,"left"],[.95,.16+v*1.02/n,"right"]]:[[.05,.22,"left"],[.95,.22+v*1.02/n,"right"]];N.forEach((M,fe)=>{let[te,w,S]=d[fe];a.textAlign=S,a.fillText(M,te*c,w*n),a.strokeText(M,te*c,w*n)}),V.dispose(),V.needsUpdate=!0}let xt=!0,U=!0,D=0,q=0,ce=0,ee=-1,G=-1,L=-1,ht=0,Ce=0,le=0,$e=-9,F={x:0,y:0,dentro:!1},b={x:0,y:0},O={x:0,y:0};function qe(){c=o.clientWidth,n=o.clientHeight,z=c<n*.85,oe=Math.min(c,n*1.3)*(z?1.35:1),$=Math.min(devicePixelRatio||1,c<800?1.5:2),t.setPixelRatio($),t.setSize(c,n,!1),_.setSize(Math.round(c*$),Math.round(n*$)),T.uBuf.value.set(Math.round(c*$),Math.round(n*$)),T.uCss.value.set(c,n),T.uDpr.value=$,T.uU.value=oe,j.aspect=c/n,j.position.z=n/2/Math.tan(Ue.degToRad(10)),j.updateProjectionMatrix(),mt(),xt=!0}let Le=new ResizeObserver(qe);Le.observe(o),qe(),b.x=c*.85,b.y=n*.15,O.x=c/2,O.y=n*.65;let ue=new AbortController,A={signal:ue.signal,passive:!0},Oe=(r,a)=>{let u=o.getBoundingClientRect();F.x=r-u.left,F.y=a-u.top,F.dentro=!0,$e=q};o.addEventListener("pointermove",r=>Oe(r.clientX,r.clientY),A),o.addEventListener("pointerleave",()=>{F.dentro=!1},A);for(let r of["touchstart","touchmove"])o.addEventListener(r,a=>Oe(a.touches[0].clientX,a.touches[0].clientY),A);s.forEach((r,a)=>{r.addEventListener("pointerenter",()=>{ee=a},A),r.addEventListener("pointerleave",()=>{ee===a&&(ee=-1)},A),r.addEventListener("focus",()=>{G=a},A),r.addEventListener("blur",()=>{G===a&&(G=-1)},A),r.addEventListener("click",u=>{u.button!==0||u.metaKey||u.ctrlKey||u.shiftKey||u.altKey||a!==C&&(u.preventDefault(),!(L>=0)&&(L=a,ht=q,Ce=setTimeout(()=>location.assign(r.href),720)))},{signal:ue.signal})}),addEventListener("pageshow",()=>{L=-1},A);let Ae=new IntersectionObserver(([r])=>{U=r.isIntersecting,U&&!D&&(ce=0,D=requestAnimationFrame(pe))});Ae.observe(o);let yt=(r,a,u)=>{let v=r.userData;v.s||(v.s={...a,y:a.y+n*.12,ry:a.ry+1.2},v.v=Object.fromEntries(Object.keys(a).map(d=>[d,0])));for(let d in a)for(let M=0;M<3;M++)v.v[d]+=((a[d]-v.s[d])*110-v.v[d]*16)*u/3,v.s[d]+=v.v[d]*u/3;return v.s},ve=new H;function Mt(r){let a=[1e9,1e9,-1e9,-1e9];r.updateMatrixWorld();for(let[u,v]of[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){ve.set(u,v,0).applyMatrix4(r.matrixWorld).project(j);let d=(ve.x+1)/2*c,M=(1-ve.y)/2*n;a[0]=Math.min(a[0],d),a[1]=Math.min(a[1],M),a[2]=Math.max(a[2],d),a[3]=Math.max(a[3],M)}return a}function pe(r){if(D=0,!U)return;D=requestAnimationFrame(pe);let a=Math.min((r-ce)/1e3||.016,.05);ce=r,q+=a,le+=a;let u=L>=0?L:G>=0?G:ee,v=F.x,d=F.y;(!F.dentro||matchMedia("(pointer: coarse)").matches&&q-$e>2.5)&&(v=c*(.5+.46*Math.cos(q*.34-.9)),d=n*(.42+.34*Math.sin(q*.49-1)));let M=1-Math.exp(-a*8);b.x+=(v-b.x)*M,b.y+=(d-b.y)*M,T.uLuz.value.set(b.x,n-b.y),T.uTiempo.value=q;let fe=b.x/c-.5,te=b.y/n-.5,w=z?Math.min(c*.37,n*.172):Math.min(n*.33,c*.19);Q.forEach((x,p)=>{let m=p-1.5,me=z?{x:c/2+(p%2?1:-1)*w*.62,y:n*(p<2?.37:.675)+(p%2?8:0),rz:(p%2?-1:1)*.055}:{x:c/2+m*w*1.04,y:n*.6+m*m*w*.075,rz:-m*.085},I=p===C,E=p===u?1:0,xe={x:me.x,y:me.y-(I?w*(z?.08:.3):0)-E*w*(z?.07:.2),z:10+p*3+(I?50:0)+E*90,w:w*(1+(I?.05:0)+E*.07),rz:me.rz*(E||I?.25:1),ry:fe*(E?.6:.28),rx:te*(E?.35:.12)};L===p?Object.assign(xe,{x:c/2,y:n*.52,z:260,w:w*(z?1.5:1.45),rz:0,ry:Math.PI*2,rx:0}):L>=0&&(xe.y+=n*.06);let g=yt(x,xe,a),Re=g.w*1.45,ae=x.userData.u;x.position.set(g.x-c/2,n/2-g.y,g.z),x.scale.set(g.w,Re,1),x.rotation.set(g.rx,g.ry,g.rz,"ZYX"),ae.uTam.value.set(g.w,Re),ae.uGiro.value.set(g.rx,Math.sin(g.ry)*.5+g.rz*.1),x.renderOrder=g.z,ae.uOp.value=lt(le*2.5-p*.25),ae.uBrillo.value=E?1.35:I?1.15:.9});let S=Q[u>=0?u:C>=0?C:1],De=1-Math.exp(-a*7);O.x+=(S.position.x+c/2-O.x)*De,O.y+=(n/2-S.position.y-O.y)*De,T.uCentro.value.set(O.x,n-O.y),T.uHaz.value=lt(le-.2),S.updateMatrixWorld();let Fe=new H(b.x-c/2,n/2-b.y,0),Se=[[-.46,-.47],[.46,-.47],[.46,.47],[-.46,.47]].map(([x,p])=>new H(x,p,0).applyMatrix4(S.matrixWorld)).sort((x,p)=>x.distanceToSquared(Fe)-p.distanceToSquared(Fe));[Se[0],Se[3]].forEach((x,p)=>{let m=dt[p];m.position.copy(x),m.scale.setScalar(oe*(p?.17:.42)*(.93+.07*Math.sin(q*2.3+p*2))),m.userData.u.uOp.value=S.material.uniforms.uOp.value*(p?.4:.9)}),s.forEach((x,p)=>{let m=Mt(Q[p]);x.style.transform=`translate(${m[0]}px,${m[1]}px)`,x.style.width=m[2]-m[0]+"px",x.style.height=m[3]-m[1]+"px",x.style.zIndex=2+Math.round(Q[p].position.z/10),p===C&&y&&(y.style.transform=`translate(${(m[0]+m[2])/2}px,${m[3]+6}px) translateX(-50%)`)}),y&&(y.style.visibility=L>=0?"hidden":"");let de=u,Ee=de>=0?`${s[de].querySelector(".familia-nombre").textContent}. ${s[de].querySelector(".familia-frase").textContent}`:h.dataset.base;h.textContent!==Ee&&(h.textContent=Ee),t.setRenderTarget(_),t.render(vt,be),t.setRenderTarget(null),t.clear(),t.render(pt,be),t.render(ze,j),t.render(we,j),o.dataset.cuadros=+(o.dataset.cuadros||0)+1}D=requestAnimationFrame(pe);function Pe(){U=!1,cancelAnimationFrame(D),D=0,clearTimeout(Ce),ue.abort(),Le.disconnect(),Ae.disconnect(),ie.forEach(r=>r.dispose()),t.dispose(),t.forceContextLoss(),e.remove(),o.classList.remove("familia-3d"),s.forEach(r=>r.removeAttribute("style")),y?.removeAttribute("style")}return e.addEventListener("webglcontextlost",r=>{r.preventDefault(),U&&Pe()},{once:!0}),{quita:Pe}}export{Ft as monta};
