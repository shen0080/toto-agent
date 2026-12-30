/* The moving picture behind every page: one cloud of light points that rearranges itself into a different figure for each part of the site.
   globe: an armillary sphere, the old Chinese model of the sky, with the Sun, Moon and five planets on their rings. bagua: eight trigrams around
   the taiji. luoshu: the nine-palace square as 45 lights. galaxy: a two-armed spiral. helix: DNA, for the agent's revisions. orbital: a hydrogen
   3d electron cloud, which is a map of chance. pillars: the Four Pillars, two blocks each. moon: the Moon over water. dipper: the Northern Dipper.
   tesseract: a cube in four dimensions, turning through the fourth, for 4D.
   The 4D side is drawn by day: fewer, larger dots in solid colours on white, with no glow. Each edge of the
   tesseract takes the colour of the dimension it runs along.
   #sky's data-shape names the figure, unless a [data-shape] chapter on the home page is in view or the page has views (AT below).
   People who ask for less motion get a still picture. Without WebGL 2 the plain background in scene.css stays. */
(() => {
const box = document.getElementById('sky');
if (!box) return;
const TAU = Math.PI * 2, small = Math.min(innerWidth, innerHeight) < 700, DAY = document.documentElement.dataset.side === '4d', N = DAY ? small ? 5000 : 9500 : small ? 11000 : 24000;
const AT = {reading: 'bagua', picks: 'luoshu', winning: 'luoshu', test: 'galaxy', live: 'galaxy', versions: 'helix', how: 'orbital'};
// Always the same picture, so nothing jumps between visits.
let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, G = () => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(TAU * R());
const ball = r => { const z = 2 * R() - 1, a = TAU * R(), s = Math.sqrt(1 - z * z); return [r * s * Math.cos(a), r * z, r * s * Math.sin(a)]; };

/* Each figure: how it moves (kind in the shader), how fast it spins, how far it swings, its tilt, and at(i, u) giving a point's place and brightness. */
const FIGURE = {
  globe: {kind: 1, spin: .07, tilt: .30, at(i, u) {
    if (u < .74) { const n = N * .74, y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a), .8]; }
    const k = Math.floor((u - .74) / .26 * 4), a = TAU * R(), rr = [1.38, 1.42, 1.62, 1.66][k] + (R() - .5) * .012, c = rr * Math.cos(a), s = rr * Math.sin(a), e = k < 2 ? .41 : 2.2;
    return k < 2 ? [c, s * Math.sin(e), s * Math.cos(e), 1.25] : [c, s * Math.sin(e), s * Math.cos(e), 1.15]; }},
  bagua: {kind: 0, spin: 0, swing: .42, tilt: -.5, at(i, u) {
    const thick = (R() - .5) * .07;
    if (u < .5) {                                                  // the taiji: the bright half is dense, the dark half is only an edge and an eye
      for (;;) { const r = .62 * Math.sqrt(R()), a = TAU * R(), x = r * Math.cos(a), y = r * Math.sin(a), h = .31;
        const top = Math.hypot(x, y - h), low = Math.hypot(x, y + h), yang = top < h ? true : low < h ? false : x < 0, eye = top < .085 || low < .085;
        if (yang !== eye) return [x, y, thick, .95];
        if (R() < .07) return [x, y, thick, .3]; } }
    if (u < .6) { const a = TAU * R(), r = [.66, 1.42][+(R() < .62)]; return [r * Math.cos(a), r * Math.sin(a), thick * .3, 1.1]; }
    const g = Math.floor(R() * 8), row = Math.floor(R() * 3), solid = [[1,0,1],[0,0,0],[1,1,0],[1,1,1],[0,1,0],[0,0,1],[1,0,0],[0,1,1]][g][row];
    let x = (R() - .5) * .56; if (!solid) x = Math.sign(x) * (.055 + Math.abs(x) * .8);
    const y = .84 + row * .17 + (R() - .5) * .075, a = -g * TAU / 8; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), thick, 1]; }},
  luoshu: {kind: 0, spin: 0, swing: .55, tilt: .28, at(i) {
    const SQ = [4, 9, 2, 3, 5, 7, 8, 1, 6]; let d = i % 45, c = 0; while (d >= SQ[c]) d -= SQ[c++];
    const n = SQ[c], a = TAU * d / Math.max(n - (n % 2), 1) + .4, mid = n % 2 && d === n - 1, r = mid ? 0 : n > 6 ? .25 : .2, b = ball(.062);
    return [(c % 3 - 1) * .82 + r * Math.cos(a) + b[0], (1 - Math.floor(c / 3)) * .82 + r * Math.sin(a) + b[1], (n - 5) * .07 + b[2], n % 2 ? 1.1 : .62]; }},
  galaxy: {kind: 2, spin: 0, tilt: 1.0, at(i, u) {
    if (u < .16) { const b = ball(Math.abs(G()) * .17); return [b[0], b[1] * .7, b[2], 1.15]; }
    const r = .14 + 1.62 * Math.pow(R(), .72), dust = u > .82, arm = Math.floor(R() * 2) * Math.PI, a = dust ? TAU * R() : arm + 2.5 * Math.log(r / .14 + .4) + G() * .2 / (r * .5 + .5);
    return [r * Math.cos(a), G() * .035, r * Math.sin(a), dust ? .45 : 1.05 - r * .22]; }},
  helix: {kind: 0, spin: .32, tilt: .22, at(i, u) {
    const turns = 2.1;
    if (u < .66) { const y = 2 * R() - 1, a = y * Math.PI * turns + (i % 2) * 2.4, b = ball(.055); return [.56 * Math.cos(a) + b[0], y * 1.55 + b[1], .56 * Math.sin(a) + b[2], 1]; }
    const y = 2 * Math.floor(R() * 23) / 22 - 1, a = y * Math.PI * turns, t = R(), x0 = Math.cos(a), z0 = Math.sin(a), x1 = Math.cos(a + 2.4), z1 = Math.sin(a + 2.4);
    return [.56 * (x0 + (x1 - x0) * t) + G() * .008, y * 1.55 + G() * .008, .56 * (z0 + (z1 - z0) * t) + G() * .008, .75]; }},
  orbital: {kind: 0, spin: .16, tilt: .3, at() {                    // points thrown by the real odds: density r^4 exp(-2r/3) (3cos²θ - 1)²
    for (;;) { const r = 22 * R(), c = 2 * R() - 1, f = Math.pow(r / 6, 4) * Math.exp(4 - 2 * r / 3) * (3 * c * c - 1) ** 2 / 4;
      if (R() < f) { const a = TAU * R(), s = Math.sqrt(1 - c * c), k = r / 10.5; return [k * s * Math.cos(a), k * c, k * s * Math.sin(a), .8]; } } }},
  pillars: {kind: 0, spin: .12, tilt: .2, at(i, u) {
    const p = i % 4, low = R() < .5, y = low ? -.62 : .62, a = TAU * R(), x = (p - 1.5) * .64, w = .2;
    if (u < .2) return [x + w * 1.22 * Math.cos(a), y + (R() < .5 ? -.5 : .5), w * 1.22 * Math.sin(a), 1.25];
    if (u < .3) { const r = w * 1.22 * Math.sqrt(R()); return [x + r * Math.cos(a), y + (R() < .5 ? -.5 : .5), r * Math.sin(a), .6]; }
    const f = Math.round(a / TAU * 14) / 14 * TAU; return [x + w * Math.cos(f) + G() * .004, y + (R() - .5), w * Math.sin(f) + G() * .004, .85]; }},
  moon: {kind: 4, spin: 0, tilt: .14, at(i, u) {
    if (u < .56) { const n = N * .56, y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963, p = [r * Math.cos(a), y, r * Math.sin(a)];
      const seas = [[-.35, .45, .82, .34], [.3, .5, .8, .26], [.45, .1, .88, .24], [-.6, 0, .8, .3], [-.2, -.3, .93, .2]].some(s => Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) < s[3]);
      const lit = Math.max(0, Math.min(1, (p[0] * .62 + p[2] * .72 + .42) * 1.5)); return [p[0] * .82, p[1] * .82 + .42, p[2] * .82, (seas ? .1 : 1.15) * lit + .04]; }
    const x = (R() - .5) * (DAY ? 2.9 : 4.6), z = (R() - .5) * 2.6; return [x, -.92, z, .28 + .95 * Math.exp(-x * x * 5)]; }},
  dipper: {kind: 0, spin: 0, swing: .3, tilt: 0, at(i, u) {
    const S = [[1.38, .62, .1], [1.3, .08, -.1], [.56, -.1, .12], [.42, .36, -.12], [-.22, .4, .08], [-.76, .5, -.05], [-1.42, .1, .1]], L = [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]];
    if (u < .42) { const s = S[i % 7], b = ball(Math.abs(G()) * (i % 7 === 3 ? .035 : .055)); return [s[0] + b[0], s[1] + b[1], s[2] + b[2], 1.3]; }
    if (u < .66) { const [a, b] = L[i % 7], t = R(); return [0, 1, 2].map(k => S[a][k] + (S[b][k] - S[a][k]) * t + G() * .004).concat(.6); }
    const r = 1.1 + R() * 1.1, b = ball(r); return [b[0] * 1.1, b[1] * .8, b[2] * .6, .4]; }},
  tesseract: {kind: 3, spin: .1, tilt: .28, at(i, u) {
    const e = i % 32, ax = e >> 3, bits = e & 7, t = 2 * R() - 1, v = []; let k = 0;
    for (let d = 0; d < 4; d++) v.push(d === ax ? t : (bits >> k++ & 1) * 2 - 1);
    const j = u < .24 ? .05 : .012; if (u < .24) v[ax] = Math.sign(t);
    return v.map(x => x + G() * j); }}};

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec3 hue;
uniform vec2 res,ptr,off;uniform vec3 c0,c1;uniform vec4 turnA,turnB;uniform vec3 pal[4],ground;uniform mediump float day;uniform float mixy,time,zoom,size_,flat_,gain,reach,mute;
out vec3 col;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
mat2 r2(float t){float c=cos(t),s=sin(t);return mat2(c,-s,s,c);}
// turn: kind, yaw, tilt
vec4 form(vec4 p,vec4 turn){
  vec3 q=p.xyz;float w=p.w,k=turn.x;
  if(k>.5&&k<1.5&&dot(q,q)<1.1){           // the globe breathes in slow standing waves
    float la=asin(clamp(q.y,-1.,1.)),lo=atan(q.z,q.x),c=cos(la);
    float f=.13*sin(6.*lo+time*.4)*c*c*c*cos(2.*la+time*.3)+.07*sin(5.*la-time*.7)*c+.045*sin(2.*lo-time*.5)*c*c;q*=1.+f;w*=.72+f*2.6;}
  else if(k>1.5&&k<2.5){float r=length(q.xz);q.xz=r2(time*.16/(r+.35))*q.xz;}
  else if(k>2.5&&k<3.5){vec4 v=vec4(q,w);v.xw=r2(time*.31)*v.xw;v.yz=r2(time*.19)*v.yz;v.zw=r2(time*.23)*v.zw;float d=2.05/(3.1-v.w);q=v.xyz*d;w=.28+d*.62;}
  else if(k>3.5&&q.y<-.9){float d=length(q.xz-vec2(0.,.2));q.y+=.045*sin(d*9.-time*1.5)+.03*sin(q.x*5.+time)*cos(q.z*6.-time*.7);w*=.75+.5*sin(d*9.-time*1.5+1.);}
  q.xz=r2(turn.y)*q.xz;q.yz=r2(turn.z)*q.yz;return vec4(q,w);}
void main(){
  float s=h(float(gl_VertexID)+1.),s2=h(float(gl_VertexID)+91.);
  vec4 p=form(a,turnA);
  if(mixy>0.){float m=clamp(mixy*1.55-s*.55,0.,1.);m=m*m*m*(m*(m*6.-15.)+10.);vec4 q=form(b,turnB);p=mix(p,q,m);
    float air=sin(m*3.14159);p.xyz+=air*.34*vec3(sin(p.y*3.1+s*6.3+time),cos(p.z*2.7+s2*6.3),sin(p.x*2.9+s2*5.));}
  float z=4.2-p.z;vec2 v=p.xy*zoom*3.6/z;float A=res.x/res.y;
  vec2 c=vec2(v.x/A,v.y)+off;
  vec2 away=(c-ptr)*vec2(A,1.);float push=reach*exp(-dot(away,away)*26.);c+=normalize(away+1e-4)*push/vec2(A,1.);
  gl_Position=vec4(c,day*clamp((z-4.2)/7.,-.99,.99),1.);
  float near=clamp(1.45-.42*(z-3.2),.22,1.5),tw=.8+.2*sin(time*(1.+s*2.)+s2*40.);
  gl_PointSize=size_*res.y/900.*(.75+.6*s)*(3.8/z)*(1.+push*5.);
  col=flat_>.5?hue*p.w:mix(c1,c0,smoothstep(-1.15,1.15,p.y+(s-.5)*.35))*max(p.w,0.)*near*tw*(1.+push*4.);
  if(day<.5){col*=gain*mute;return;}
  gl_PointSize*=clamp(p.w,0.,1.25);
  int n=turnA.x>2.5&&turnA.x<3.5&&mixy<.5||turnB.x>2.5&&turnB.x<3.5&&mixy>=.5?(gl_VertexID%32)/8:int(clamp((p.y+1.25)/2.5+(s2-.5)*.34,0.,.999)*4.);
  col=flat_>.5?hue:pal[n];col=mix(ground,col,mute*clamp(1.5-.24*(z-3.),.35,1.));}`;
const DOT = `#version 300 es
precision mediump float;in vec3 col;uniform float soft,day;out vec4 o;
void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;if(day>.5){float a=1.-smoothstep(.7,1.,d);o=vec4(col*a,a);return;}float k=exp(-d*soft)*(1.-d);o=vec4(col*k,1.);}`;
const QUAD = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;
const BLUR = `#version 300 es
precision mediump float;uniform sampler2D t;uniform vec2 step_;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/vec2(textureSize(t,0));vec4 s=texture(t,u)*.16;for(int i=1;i<7;i++){float w=.16*exp(-float(i*i)*.075);s+=(texture(t,u+step_*float(i)*1.4)+texture(t,u-step_*float(i)*1.4))*w;}o=s*.62;}`;
const BACK = `#version 300 es
precision highp float;uniform sampler2D t;uniform vec2 res,off;uniform vec3 c0,c1,ground;uniform float mute,zoom;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/res;vec2 q=(u*2.-1.-off)*vec2(res.x/res.y,1.)/zoom;
  float d=length(q);vec3 c=ground+mix(c1,c0,smoothstep(-1.2,1.2,q.y))*(.10*exp(-d*d*.55)+.035*exp(-d*.55))*(.45+.55*mute);
  vec3 g=texture(t,u).rgb;c+=g*1.5+g*g*.8;
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);o=vec4(c+(n-.5)/170.,1.);}`;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData;
const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', {alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: !!window.SCENE_TEST});
if (!gl) return;
function program(v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return {p, u};
}
const points = program(VERT, DOT), blur = program(QUAD, BLUR), back = program(QUAD, BACK), empty = gl.createVertexArray();
const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
const made = {};
function figure(name) {
  return made[name] ||= (() => { seed = 7; const d = new Float32Array(N * 4); for (let i = 0; i < N; i++) d.set(FIGURE[name].at(i, i / N), i * 4); return buffer(d); })();
}
const vao = gl.createVertexArray();
function bind(a, b, hue) {
  gl.bindVertexArray(vao);
  [[a, 4], [b, 4], [hue, 3]].forEach(([x, n], i) => { if (!x) return gl.disableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); });
}
// Far stars, and the seven lights of old sky-watching: Sun, Moon and the five planets, each in the colour of its element.
seed = 21;
const FAR = 260, far = buffer(new Float32Array(Array.from({length: FAR}, () => [(R() - .5) * 13, (R() - .5) * 8, -2 - R() * 3, .2 + .9 * R() ** 4]).flat()));
const WANDER = [[1.40, .10, 0, [1, .84, .5], 1.5], [1.64, .33, 2, [.92, .95, 1], 1.15], [1.40, .21, 1.1, [.5, .68, 1], .7], [1.64, .17, 4.4, [1, .97, .9], .95], [1.40, .13, 3.0, [1, .42, .3], .8], [1.64, .07, .9, [.55, 1, .66], .95], [1.40, .05, 4.9, [1, .77, .42], .8]];
const seven = new Float32Array(28), sevenAt = gl.createBuffer(), sevenHue = gl.createBuffer();

const COLOURS = {earth: [[.60, .70, 1], [1, .74, .42]], wood: [[.42, 1, .72], [.86, 1, .50]], fire: [[1, .74, .38], [1, .30, .22]], metal: [[.90, .95, 1], [.48, .66, 1]], water: [[.52, .70, 1], [.78, .56, 1]]};
// By day: four solid colours for each element, and the white ground they stand on (--bg in style.css).
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const SOLID = Object.fromEntries(Object.entries({earth: ['#2f55ff', '#12a66a', '#ffb000', '#ff4f38', '#ffffff'], wood: ['#0b6b46', '#12a66a', '#8cc820', '#ffb000', '#ffffff'], fire: ['#a8123c', '#ff4326', '#ff8412', '#ffbe0a', '#ffffff'],
  metal: ['#1b2350', '#3554d1', '#8298f5', '#ff5a3c', '#ffffff'], water: ['#1d1a66', '#6a45f0', '#2f7dff', '#cf4be0', '#ffffff']}).map(([k, v]) => [k, v.flatMap(hex)]));
const DAYLIGHT = ['#ff7a12', '#1b2350', '#2f7dff', '#8b99c4', '#ff3322', '#12a66a', '#c98a12'].flatMap(hex);
const now = {pal: [...SOLID.earth], c0: [...COLOURS.earth[0]], c1: [...COLOURS.earth[1]], x: 0, y: 0, zoom: .6, mute: 1};
let W = 0, H = 0, scale = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5), glow = [];
function size() {
  cv.width = W = Math.max(2, Math.round(box.clientWidth * scale)); cv.height = H = Math.max(2, Math.round(box.clientHeight * scale));
  glow.forEach(g => { gl.deleteTexture(g.t); gl.deleteFramebuffer(g.f); });
  const w = Math.max(1, W >> 2), h = Math.max(1, H >> 2);
  glow = [0, 1].map(() => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f, w, h}; });
}

// Which figure belongs on screen now, and where it stands. side: right, left or centre, beside the words.
const chapters = [...document.querySelectorAll('.chapter')];
function wanted() {
  const at = document.body.dataset.at, tall = box.clientWidth / box.clientHeight < .95;
  let shape = AT[at] || box.dataset.shape, side = 'right', quiet = at ? at !== 'home' : !box.dataset.shape;
  if (at === 'home') {
    const mid = innerHeight * .55, c = chapters.find(x => { const r = x.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }) || (scrollY > innerHeight ? chapters[chapters.length - 1] : null);
    if (c) { shape = c.dataset.shape; side = c.dataset.side || side; }
  } else if (box.dataset.shape && !at) quiet = scrollY > innerHeight * .35;
  if (!FIGURE[shape]) shape = 'globe';
  const deep = Math.min(1, scrollY / innerHeight);
  return {shape, x: tall ? 0 : side === 'left' ? -.47 : side === 'centre' ? 0 : .47, y: tall ? .36 : -.03, zoom: tall ? Math.min(.36, box.clientWidth / box.clientHeight * .62) : Math.min(.56, box.clientWidth / box.clientHeight * .34),
    mute: at === 'home' ? 1 : tall ? .1 - .05 * deep : box.clientWidth < 1000 ? .22 - .14 * Math.min(1, deep * 2) : quiet ? .28 - .2 * Math.min(1, deep * 2) : .85};
}
let from = null, to = null, mixy = 0, clock = 20, last = 0, slow = 0, px = 9, py = 9, reach = 0, lx = 0, ly = 0, tx = 0, ty = 0;
const turn = name => { const f = FIGURE[name]; return [f.kind, f.spin ? clock * f.spin + lx * .5 : Math.sin(clock * .35) * (f.swing || 0) + lx * .5, f.tilt + ly * .25, 0]; };
function cloud(u, dot, gain, soft) {
  const f = made[from], t = made[to];
  bind(f, t); gl.uniform4fv(u.turnA, turn(from)); gl.uniform4fv(u.turnB, turn(to)); gl.uniform1f(u.mixy, mixy);
  gl.uniform1f(u.size_, dot); gl.uniform1f(u.gain, gain); gl.uniform1f(u.soft, soft); gl.uniform1f(u.flat_, 0); gl.drawArrays(gl.POINTS, 0, N);
}
function daylight() {
  const u = points.u;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(...now.pal.slice(12), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.useProgram(points.p);
  gl.uniform1f(u.day, 1); gl.uniform3fv(u['pal[0]'], now.pal.slice(0, 12)); gl.uniform3fv(u.ground, now.pal.slice(12));
  gl.uniform2f(u.res, W, H); gl.uniform2f(u.ptr, px, py); gl.uniform1f(u.time, clock); gl.uniform1f(u.reach, reach); gl.uniform1f(u.mute, .5);
  bind(far, far); gl.uniform2f(u.off, -lx * .02, scrollY / innerHeight * .05 - .05); gl.uniform1f(u.zoom, .62); gl.uniform4fv(u.turnA, [0, 0, 0, 0]); gl.uniform1f(u.mixy, 0); gl.uniform1f(u.flat_, 0); gl.uniform1f(u.size_, 13); gl.drawArrays(gl.POINTS, 0, FAR);
  gl.uniform2f(u.off, now.x, now.y); gl.uniform1f(u.zoom, now.zoom); gl.uniform1f(u.mute, now.mute); cloud(u, 8.2, 1, 1);
  if (seven[3] > .03) { bind(sevenAt, sevenAt, sevenHue); gl.uniform4fv(u.turnA, [0, ...turn('globe').slice(1)]); gl.uniform1f(u.mixy, 0); gl.uniform1f(u.flat_, 1); gl.uniform1f(u.size_, 24); gl.drawArrays(gl.POINTS, 0, 7); }
}
function render() {
  // the wanderers follow the globe's own rings and fade with it
  const sky = (from === 'globe' ? 1 - mixy : 0) + (to === 'globe' ? mixy : 0);
  WANDER.forEach(([r, v, p, , b], i) => { const a = clock * v + p, e = r < 1.5 ? .41 : 2.2; seven.set([r * Math.cos(a), r * Math.sin(a) * Math.sin(e), r * Math.sin(a) * Math.cos(e), b * sky], i * 4); });
  gl.bindBuffer(gl.ARRAY_BUFFER, sevenAt); gl.bufferData(gl.ARRAY_BUFFER, seven, gl.DYNAMIC_DRAW);
  if (DAY) return daylight();
  const u = points.u, all = (big, gain) => {
    cloud(u, big ? 13 : 4.6, gain, big ? 2.5 : 4.5);
    if (sky > .02) { bind(sevenAt, sevenAt, sevenHue); gl.uniform4fv(u.turnA, [0, ...turn('globe').slice(1)]); gl.uniform1f(u.mixy, 0); gl.uniform1f(u.flat_, 1); gl.uniform1f(u.size_, big ? 60 : 24); gl.uniform1f(u.gain, big ? 1 : 1.6); gl.uniform1f(u.soft, 5); gl.drawArrays(gl.POINTS, 0, 7); }
  };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(points.p);
  gl.uniform2f(u.res, W, H); gl.uniform2f(u.ptr, px, py); gl.uniform2f(u.off, now.x, now.y); gl.uniform3fv(u.c0, now.c0); gl.uniform3fv(u.c1, now.c1);
  gl.uniform1f(u.time, clock); gl.uniform1f(u.zoom, now.zoom); gl.uniform1f(u.mute, now.mute); gl.uniform1f(u.reach, reach);
  const [g, k] = glow;
  gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.viewport(0, 0, g.w, g.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); all(true, .11 * 17000 / N);
  gl.disable(gl.BLEND); gl.bindVertexArray(empty); gl.useProgram(blur.p); gl.activeTexture(gl.TEXTURE0);
  for (const [a, b, x, y] of [[g, k, 1, 0], [k, g, 0, 1], [g, k, 2.6, 0], [k, g, 0, 2.6]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(blur.u.step_, x / g.w, y / g.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  gl.useProgram(back.p); gl.bindTexture(gl.TEXTURE_2D, g.t); gl.uniform2f(back.u.res, W, H); gl.uniform2f(back.u.off, now.x, now.y); gl.uniform3fv(back.u.c0, now.c0); gl.uniform3fv(back.u.c1, now.c1);
  gl.uniform3f(back.u.ground, .022, .027, .052); gl.uniform1f(back.u.mute, now.mute); gl.uniform1f(back.u.zoom, now.zoom); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND); gl.useProgram(points.p); all(false, 1.25);
  // stars, drifting a little as the page scrolls
  bind(far, far); gl.uniform2f(u.off, -lx * .02, scrollY / innerHeight * .05 - .05); gl.uniform1f(u.zoom, .62); gl.uniform4fv(u.turnA, [0, 0, 0, 0]); gl.uniform1f(u.mixy, 0); gl.uniform1f(u.flat_, 0); gl.uniform1f(u.mute, 1);
  gl.uniform3f(u.c0, .85, .9, 1); gl.uniform3f(u.c1, .85, .9, 1); gl.uniform1f(u.size_, 7); gl.uniform1f(u.gain, 2.2); gl.uniform1f(u.soft, 6); gl.drawArrays(gl.POINTS, 0, FAR);
}
function step(dt) {
  const w = wanted(), solid = SOLID[document.body.dataset.element] || SOLID.earth, hue = COLOURS[document.body.dataset.element] || COLOURS.earth, ease = still ? 1 : 1 - Math.exp(-dt * 2.6);
  if (!to) { from = to = w.shape; figure(to); Object.assign(now, {x: w.x, y: w.y, zoom: w.zoom, mute: w.mute, pal: [...solid], c0: [...hue[0]], c1: [...hue[1]]}); }
  if (from !== to) { mixy += dt / (to === w.shape ? 2.1 : .8); if (still || mixy >= 1) { from = to; mixy = 0; } }
  if (from === to && w.shape !== to) { figure(w.shape); if (still) from = to = w.shape; else { to = w.shape; mixy = 0; } }
  for (const k of ['x', 'y', 'zoom', 'mute']) now[k] += (w[k] - now[k]) * ease;
  for (let i = 0; i < 3; i++) { now.c0[i] += (hue[0][i] - now.c0[i]) * ease; now.c1[i] += (hue[1][i] - now.c1[i]) * ease; }
  if (DAY) for (let i = 0; i < 15; i++) now.pal[i] += (solid[i] - now.pal[i]) * ease;
  lx += (tx - lx) * ease; ly += (ty - ly) * ease; reach *= Math.exp(-dt * 1.1);
}
function frame(t) {
  requestAnimationFrame(frame);
  const dt = t - last; if (document.hidden || dt < 15) return; last = t;
  // On a slow machine the picture gets coarser instead of jerky.
  if (dt > 45 && dt < 500) { if (++slow > 25 && scale > .55) { scale *= .78; slow = 0; size(); } } else slow = Math.max(0, slow - 1);
  const s = Math.min(dt, 60) / 1000; clock += s; step(s); render();
}
gl.bindBuffer(gl.ARRAY_BUFFER, sevenHue); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(DAY ? DAYLIGHT : WANDER.flatMap(w => w[3])), gl.STATIC_DRAW);
try {
  size(); step(0); render(); box.append(cv); requestAnimationFrame(() => cv.classList.add('in'));
  if (window.SCENE_TEST) window.SCENE_TEST = {step(s) { for (; s > 0; s -= .05) { clock += .05; step(.05); } render(); }};
  else if (still) { const again = () => requestAnimationFrame(() => { step(0); render(); }); addEventListener('scroll', again, {passive: true}); new MutationObserver(again).observe(document.body, {attributes: true, attributeFilter: ['data-at', 'data-element']}); }
  else requestAnimationFrame(frame);
  new ResizeObserver(() => { size(); if (still || window.SCENE_TEST) render(); }).observe(box);
  if (!still) addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; px = tx; py = -ty; reach = Math.min(.07, reach + .012); }, {passive: true});
} catch (e) { console.error(e); cv.remove(); }
})();
