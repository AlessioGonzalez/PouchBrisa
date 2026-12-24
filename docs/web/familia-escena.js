import{E as Z,G as He,P as ge,U as Ke,Z as Xe,_ as Ye,c as ke,d as ye,e as Be,f as Ne,fa as Ze,g as je,h as We,k as _e,m as Ve,o as Ue,p as B,r as X,u as Ge,y as Ie,z as Y}from"./trozo-DZEZCW7C.js";var l=(o,e,a,s=a)=>`M${o-a} ${e}a${a} ${s} 0 1 0 ${2*a} 0a${a} ${s} 0 1 0 ${-2*a} 0z`,Qe=(o,e,a,s,i,h=0,M=Math.PI*2)=>Array.from({length:i},(F,_)=>{let S=h+(M-h)*_/i,j=Math.cos(S),C=Math.sin(S),c=_%2?.6:1,n=a+(s-a)*c;return`M${(o+j*a).toFixed(1)} ${(e+C*a).toFixed(1)}L${(o+j*n).toFixed(1)} ${(e+C*n).toFixed(1)}`}).join(""),N=(o,e,a)=>`M${o} ${e-a}q${a*.12} ${a*.88} ${a} ${a}q${-a*.88} ${a*.12} ${-a} ${a}q${-a*.12} ${-a*.88} ${-a} ${-a}q${a*.88} ${-a*.12} ${a} ${-a}z`,Je=[4.15,30,98],f=(o,e=3.4,a)=>[o,e/Je[0],Je,a],gt=[f("M58 70C78 74 86 56 78 44C70 33 66 24 74 20C79 18 84 23 81 28C86 25 85 13 75 12C62 11 55 25 62 40C68 53 66 60 58 62",3.4),f("M63 68C76 67 80 56 73 46C65 35 61 24 69 17M67 62q6-5 3-12M71 30q-5-7-1-13",1.2),f(l(21,21,9.5),3.4,!0),f(l(59,21,9.5),3.4,!0),f(l(21,21,5),1.6),f(l(59,21,5),1.6),f("M13.5 14l-3-7 7 3M66.5 14l3-7-7 3",2),f("M40 15C59 15 70 30 70 47S58 74 40 74 10 64 10 47 21 15 40 15z",4,!0),f("M40 34c13 0 21 8 21 19s-9 19-21 19-21-8-21-19 8-19 21-19z",1.6),f("M35 16q3 6 5 0q2 6 5 0",2),f(l(30,40,4.6),3),f(l(50,40,4.6),3),f(l(31.4,38.6,1.3),2.6),f(l(51.4,38.6,1.3),2.6),f(l(40,46.5,2.8,2),3.4),f("M36.5 50.5q3.5 3 3.5 0q0 3 3.5 0M38.4 51.8v3.4h3.2v-3.4",2),f("M18 49l3-3M21 52l5-5M54 49l3-3M57 52l5-5",1.1),f("M31 57h18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H31a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z",2.8,!0),f(N(40,59.5,4.5),1.6),f(l(29,63,4.4,3.8),2.4,!0),f(l(51,63,4.4,3.8),2.4,!0),f(l(28,73,6.5,3.4),2.4,!0),f(l(52,73,6.5,3.4),2.4,!0)],bt=[[l(200,300,112,46),3.4],["M88 300v34c0 25 50 46 112 46s112-21 112-46v-34",3.4],[l(200,270,78,32),3.4],["M122 270v24c0 18 35 32 78 32s78-14 78-32v-24",2.4],[l(200,266,54,21),1.4],["M96 318v26M112 330v30M132 340v30M156 347v30M244 347v30M268 340v30M288 330v30M304 318v26",1],[Qe(200,262,96,150,17,Math.PI*1.05,Math.PI*1.98),2.2],["M180 254l40 24M220 254l-40 24",5],["M88 420h224M118 434h164M150 448h100",1.2]],Tt=[["M70 232h170c34 0 46-22 40-40-7-22-42-24-50-2-4 12 6 22 17 18",4],["M84 250h178c46 0 70 24 62 52-9 30-52 30-60 4-5-17 10-30 24-23",4],["M70 268h120c28 0 40 20 32 36-9 17-34 13-34-4",3],["M92 214h112M104 196h70M96 286h66M110 304h48M76 322h98c24 0 36 14 32 30-6 20-34 20-36 0",1.8],["M150 392c20-30 60-6 100-28l-8 26 22 10c-42 22-78-6-106 20z",3],["M164 396c18-14 48 0 74-14M172 408c20-10 44 2 68-6",1.1],["M122 150q10 6 8 20q-12-8-8-20zM296 356q14 0 20 12q-16 4-20-12zM298 142q4 12-6 20q-6-12 6-20z",2]],zt=[[l(200,280,56),3.4],[l(200,280,46),1],["M186 262v36M200 248v64M214 264v32",6],[Qe(200,280,70,118,72),1.8],[l(200,280,130),1.2],[l(200,280,140),3],["M60 280c8-40 8-40 16 0s8 40 16 0M308 280c8-40 8-40 16 0s8 40 16 0",2.4],["M110 440q22-18 45 0t45 0t45 0t45 0",2],["M130 456q17-12 35 0t35 0t35 0t35 0",1]],be=(o,e,a)=>{let s=Math.cos(a),i=Math.sin(a),h=200-o*s,M=278-o*i,F=a*180/Math.PI;return`M${h.toFixed(1)} ${M.toFixed(1)}A${o} ${e} ${F} 1 0 ${(200+o*s).toFixed(1)} ${(278+o*i).toFixed(1)}A${o} ${e} ${F} 1 0 ${h.toFixed(1)} ${M.toFixed(1)}`},wt=[["M172 232h56a10 10 0 0 1 10 10v104a18 18 0 0 1-18 18h-40a18 18 0 0 1-18-18V242a10 10 0 0 1 10-10z",4],["M177 232v-40a5 5 0 0 1 5-5h36a5 5 0 0 1 5 5v40",3.4],["M187 200h9v13h-9zM204 200h9v13h-9z",2],["M172 248h56M174 344h52",1.2],[l(200,298,14),2],[l(200,298,4),4],[be(148,52,-.42),1.8],[be(150,46,.62),1.4],[be(118,40,.1),1],[l(336,222,8),3],[l(72,214,5),3],[l(318,372,4),3],[l(92,352,9),2.4],[N(96,146,14)+N(312,140,9)+N(130,430,8)+N(282,420,13)+N(56,296,6),1.8],["M96 146L150 128L232 140L312 140M130 430L204 452L282 420",.9]],Ct={kibi:gt,boton:bt,viento:Tt,onda:zt,cerebro:wt},$t=[["M58 22h284a36 36 0 0 0 36 36v444a36 36 0 0 0-36 36H58a36 36 0 0 0-36-36V58a36 36 0 0 0 36-36z",1.6]];function qt(o,e){for(let[a,s,i,h]of e){o.save(),i&&(o.translate(i[1],i[2]),o.scale(i[0],i[0]));let M=new Path2D(a);h&&(o.globalCompositeOperation="destination-out",o.fill(M),o.globalCompositeOperation="source-over"),o.lineWidth=s,o.stroke(M),o.restore()}}var et=()=>{let o=document.createElement("canvas");o.width=800,o.height=1120;let e=o.getContext("2d");return e.scale(2,2),e.strokeStyle=e.fillStyle="#fff",e.lineCap=e.lineJoin="round",[o,e]};function tt(o,e,a){let[s,i]=et();qt(i,[...$t,...Ct[o]]),i.textBaseline="middle",i.font=`700 34px ${a}`;for(let h of[0,Math.PI])i.save(),i.translate(200,280),i.rotate(h),i.translate(-200,-280),i.save(),i.translate(55,56),i.rotate(Math.PI/2),i.fillText(e,0,0),i.restore(),i.fill(new Path2D(N(55,74+i.measureText(e).width,9))),i.restore();return s}function at(){let[o,e]=et();e.save(),e.beginPath(),e.roundRect(30,30,340,500,22),e.clip(),e.lineWidth=.9,e.globalAlpha=.6;for(let s=-600;s<900;s+=17)e.beginPath(),e.moveTo(s,0),e.lineTo(s+560,560),e.moveTo(s+560,0),e.lineTo(s,560),e.stroke();e.restore(),e.lineWidth=2.4,e.beginPath(),e.roundRect(30,30,340,500,22),e.stroke();let a="M200 156L300 280 200 404 100 280z";e.globalAlpha=1,e.globalCompositeOperation="destination-out",e.fill(new Path2D(a)),e.globalCompositeOperation="source-over",e.lineWidth=3,e.stroke(new Path2D(a)),e.lineWidth=1,e.stroke(new Path2D("M200 172L287 280 200 388 113 280z")),e.lineWidth=3.4,e.stroke(new Path2D("M165 262a20 20 0 1 1 20-22q15-6 30 0a20 20 0 1 1 20 22c10 10 13 22 13 30c0 22-21 36-48 36s-48-14-48-36c0-8 3-20 13-30z")),e.fillStyle="#fff";for(let s of[183,217])e.beginPath(),e.arc(s,283,6,0,7),e.fill();return e.fill(new Path2D("M194 298h12l-6 7z")),o}var Te="varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }",ot="varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",rt=`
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
}`;var Ot={cerebro:["cerebro","Cerebro"],kit:["boton","Kit"],brisa:["viento","Brisa"],voz:["onda","Voz"]},lt=(o,e=0,a=1)=>Math.min(a,Math.max(e,o));async function Ft(o){let e=document.createElement("canvas");e.className="familia-lienzo",e.setAttribute("aria-hidden","true");let a;try{a=new Ze({canvas:e,antialias:!0})}catch{return null}let s=[...o.querySelectorAll(".familia-carta")],i=o.querySelector(".familia-titulo"),h=o.querySelector(".familia-pie"),M=o.querySelector(".familia-aqui"),F=[...i.querySelectorAll("span")].map(r=>r.textContent.trim()),_=getComputedStyle(i),S=_.fontFamily,j=_.fontWeight;await document.fonts.load(`${j} 100px ${S}`).catch(()=>{});let C=s.findIndex(r=>r.dataset.web===o.dataset.actual);o.prepend(e),o.classList.add("familia-3d"),a.autoClear=!1;let c=1,n=1,ne=1,$=1,z=!1,W=new Ye(20,1,10,3e4),ze=new Xe,V=new Ge(2,2,{depthBuffer:!1}),ie=new ge(2,2),se=new ge(1,1),ce=[V,ie,se],le=r=>new Ie().setStyle(r,Ve),b={uLuz:{value:new B},uCentro:{value:new B},uHaz:{value:1},uTiempo:{value:0},uU:{value:1},uEsp:{value:["#ff7a1f","#fff3dc","#2f7bff","#8a3dff"].map(le)},uBg:{value:V.texture},uBuf:{value:new B},uCss:{value:new B},uDpr:{value:1}},J=(r,t,u)=>{let v=new Ke({vertexShader:ot,fragmentShader:r,uniforms:t,transparent:!0,depthTest:!1,depthWrite:!1,blending:Ne,blendSrc:je,blendDst:We,...u});return ce.push(v),v},Q=r=>{let t=new He(r);return t.anisotropy=4,ce.push(t),t},ee=document.createElement("canvas"),U=Q(ee),we=Q(document.createElement("canvas"));U.generateMipmaps=!1,U.minFilter=_e;let ut={...b,uRes:b.uCss,uT0:{value:U},uT1:{value:we},uT2:{value:we},uW:{value:new X(0,1,1)},uFondo:{value:le("#000000")},uTinta:{value:le("#f4f0e4")}},vt=new Y().add(new Z(ie,J(nt,ut,{vertexShader:Te,blending:ye,transparent:!1}))),pt=new Y().add(new Z(ie,J(it,{uT:{value:V.texture}},{vertexShader:Te,blending:ye,transparent:!1}))),Ce=new Y,$e=new Y,ft=Q(at()),te=s.map(r=>{let[t,u]=Ot[r.dataset.web],v={...b,uArte:{value:Q(tt(t,u,S))},uDorso:{value:ft},uTam:{value:new B(1,1)},uGiro:{value:new B},uOp:{value:1},uArteOp:{value:1},uBrillo:{value:1}},d=new Z(se,J(st,v,{side:ke,forceSinglePass:!0}));return d.userData={u:v},Ce.add(d),d}),dt=[0,1].map(()=>{let r={uOp:{value:0}},t=new Z(se,J(ct,r,{blending:Be}));return t.userData.u=r,$e.add(t),t});function mt(){let r=Math.min($,1.5),t=ee.getContext("2d");ee.width=Math.round(c*r),ee.height=Math.round(n*r),t.scale(r,r),t.fillStyle=t.strokeStyle="#fff",t.textBaseline="middle",t.font=`${j} 100px ${S}`;let u=Math.max(...F.map(D=>t.measureText(D).width))/100,v=Math.min(c*(z?.9:.68)/u,n*(z?.11:.2));t.font=`${j} ${v}px ${S}`,t.lineWidth=v*.02;let d=F.map(D=>t.measureText(D)),T=Math.max(v*1.02,d[0].actualBoundingBoxDescent+(d[1]?.actualBoundingBoxAscent??0)+v*.1)/n,me=z?[[.05,.16,"left"],[.95,.16+T,"right"]]:[[.05,.22,"left"],[.95,.22+T,"right"]];F.forEach((D,w)=>{let[P,H,oe]=me[w];t.textAlign=oe,t.fillText(D,P*c,H*n),t.strokeText(D,P*c,H*n)}),U.dispose(),U.needsUpdate=!0}let xt=!0,G=!0,E=0,q=0,ue=0,ae=-1,I=-1,L=-1,ht=0,qe=0,ve=0,Le=-9,R={x:0,y:0,dentro:!1},g={x:0,y:0},O={x:0,y:0};function Oe(){c=o.clientWidth,n=o.clientHeight,z=c<n*.85,ne=Math.min(c,n*1.3)*(z?1.35:1),$=Math.min(devicePixelRatio||1,c<800?1.5:2),a.setPixelRatio($),a.setSize(c,n,!1),V.setSize(Math.round(c*$),Math.round(n*$)),b.uBuf.value.set(Math.round(c*$),Math.round(n*$)),b.uCss.value.set(c,n),b.uDpr.value=$,b.uU.value=ne,W.aspect=c/n,W.position.z=n/2/Math.tan(Ue.degToRad(10)),W.updateProjectionMatrix(),mt(),xt=!0}let Ae=new ResizeObserver(Oe);Ae.observe(o),Oe(),g.x=c*.85,g.y=n*.15,O.x=c/2,O.y=n*.65;let pe=new AbortController,A={signal:pe.signal,passive:!0},De=(r,t)=>{let u=o.getBoundingClientRect();R.x=r-u.left,R.y=t-u.top,R.dentro=!0,Le=q};o.addEventListener("pointermove",r=>De(r.clientX,r.clientY),A),o.addEventListener("pointerleave",()=>{R.dentro=!1},A);for(let r of["touchstart","touchmove"])o.addEventListener(r,t=>De(t.touches[0].clientX,t.touches[0].clientY),A);s.forEach((r,t)=>{r.addEventListener("pointerenter",()=>{ae=t},A),r.addEventListener("pointerleave",()=>{ae===t&&(ae=-1)},A),r.addEventListener("focus",()=>{I=t},A),r.addEventListener("blur",()=>{I===t&&(I=-1)},A),r.addEventListener("click",u=>{u.button!==0||u.metaKey||u.ctrlKey||u.shiftKey||u.altKey||t!==C&&(u.preventDefault(),!(L>=0)&&(L=t,ht=q,qe=setTimeout(()=>location.assign(r.href),720)))},{signal:pe.signal})}),addEventListener("pageshow",()=>{L=-1},A);let Pe=new IntersectionObserver(([r])=>{G=r.isIntersecting,G&&!E&&(ue=0,E=requestAnimationFrame(de))});Pe.observe(o);let Mt=(r,t,u)=>{let v=r.userData;v.s||(v.s={...t,y:t.y+n*.12,ry:t.ry+1.2},v.v=Object.fromEntries(Object.keys(t).map(d=>[d,0])));for(let d in t)for(let T=0;T<3;T++)v.v[d]+=((t[d]-v.s[d])*110-v.v[d]*16)*u/3,v.s[d]+=v.v[d]*u/3;return v.s},fe=new X;function yt(r){let t=[1e9,1e9,-1e9,-1e9];r.updateMatrixWorld();for(let[u,v]of[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){fe.set(u,v,0).applyMatrix4(r.matrixWorld).project(W);let d=(fe.x+1)/2*c,T=(1-fe.y)/2*n;t[0]=Math.min(t[0],d),t[1]=Math.min(t[1],T),t[2]=Math.max(t[2],d),t[3]=Math.max(t[3],T)}return t}function de(r){if(E=0,!G)return;E=requestAnimationFrame(de);let t=Math.min((r-ue)/1e3||.016,.05);ue=r,q+=t,ve+=t;let u=L>=0?L:I>=0?I:ae,v=R.x,d=R.y;(!R.dentro||matchMedia("(pointer: coarse)").matches&&q-Le>2.5)&&(v=c*(.5+.46*Math.cos(q*.34-.9)),d=n*(.42+.34*Math.sin(q*.49-1)));let T=1-Math.exp(-t*8);g.x+=(v-g.x)*T,g.y+=(d-g.y)*T,b.uLuz.value.set(g.x,n-g.y),b.uTiempo.value=q;let me=g.x/c-.5,D=g.y/n-.5,w=z?Math.min(c*.37,n*.172):Math.min(n*.33,c*.19);te.forEach((x,p)=>{let m=p-1.5,he=z?{x:c/2+(p%2?1:-1)*w*.62,y:n*(p<2?.37:.675)+(p%2?8:0),rz:(p%2?-1:1)*.055}:{x:c/2+m*w*1.04,y:n*.6+m*m*w*.075,rz:-m*.085},K=p===C,k=p===u?1:0,Me={x:he.x,y:he.y-(K?w*(z?.08:.3):0)-k*w*(z?.07:.2),z:10+p*3+(K?50:0)+k*90,w:w*(1+(K?.05:0)+k*.07),rz:he.rz*(k||K?.25:1),ry:me*(k?.6:.28),rx:D*(k?.35:.12)};L===p?Object.assign(Me,{x:c/2,y:n*.52,z:260,w:w*(z?1.5:1.45),rz:0,ry:Math.PI*2,rx:0}):L>=0&&(Me.y+=n*.06);let y=Mt(x,Me,t),Re=y.w*1.45,re=x.userData.u;x.position.set(y.x-c/2,n/2-y.y,y.z),x.scale.set(y.w,Re,1),x.rotation.set(y.rx,y.ry,y.rz,"ZYX"),re.uTam.value.set(y.w,Re),re.uGiro.value.set(y.rx,Math.sin(y.ry)*.5+y.rz*.1),x.renderOrder=y.z,re.uOp.value=lt(ve*2.5-p*.25),re.uBrillo.value=k?1.35:K?1.15:.9});let P=te[u>=0?u:C>=0?C:1],H=1-Math.exp(-t*7);O.x+=(P.position.x+c/2-O.x)*H,O.y+=(n/2-P.position.y-O.y)*H,b.uCentro.value.set(O.x,n-O.y),b.uHaz.value=lt(ve-.2),P.updateMatrixWorld();let oe=new X(g.x-c/2,n/2-g.y,0),Se=[[-.46,-.47],[.46,-.47],[.46,.47],[-.46,.47]].map(([x,p])=>new X(x,p,0).applyMatrix4(P.matrixWorld)).sort((x,p)=>x.distanceToSquared(oe)-p.distanceToSquared(oe));[Se[0],Se[3]].forEach((x,p)=>{let m=dt[p];m.position.copy(x),m.scale.setScalar(ne*(p?.17:.42)*(.93+.07*Math.sin(q*2.3+p*2))),m.userData.u.uOp.value=P.material.uniforms.uOp.value*(p?.4:.9)}),s.forEach((x,p)=>{let m=yt(te[p]);x.style.transform=`translate(${m[0]}px,${m[1]}px)`,x.style.width=m[2]-m[0]+"px",x.style.height=m[3]-m[1]+"px",x.style.zIndex=2+Math.round(te[p].position.z/10),p===C&&M&&(M.style.transform=`translate(${(m[0]+m[2])/2}px,${m[3]+6}px) translateX(-50%)`)}),M&&(M.style.visibility=L>=0?"hidden":"");let xe=u,Ee=xe>=0?`${s[xe].querySelector(".familia-nombre").textContent}. ${s[xe].querySelector(".familia-frase").textContent}`:h.dataset.base;h.textContent!==Ee&&(h.textContent=Ee),a.setRenderTarget(V),a.render(vt,ze),a.setRenderTarget(null),a.clear(),a.render(pt,ze),a.render(Ce,W),a.render($e,W),o.dataset.cuadros=+(o.dataset.cuadros||0)+1}E=requestAnimationFrame(de);function Fe(){G=!1,cancelAnimationFrame(E),E=0,clearTimeout(qe),pe.abort(),Ae.disconnect(),Pe.disconnect(),ce.forEach(r=>r.dispose()),a.dispose(),a.forceContextLoss(),e.remove(),o.classList.remove("familia-3d"),s.forEach(r=>r.removeAttribute("style")),M?.removeAttribute("style")}return e.addEventListener("webglcontextlost",r=>{r.preventDefault(),G&&Fe()},{once:!0}),{quita:Fe}}export{Ft as monta};
