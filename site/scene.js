/* The five-element scenes behind the page: gold palace (earth), bamboo and peonies (wood), a vermilion bird over its volcano (fire), the gate and
   its leaping carp (metal), moonlit palace (water). menu.js picks the scene through #sky's data-scene. Rendered layers (see art/) are joined in one shader, so the clouds drift and
   the view has depth. The still picture in style.css shows first, and stays for people who ask for less motion,
   save data, or have no WebGL. */
(() => {
const box = document.getElementById('sky');
if (!box) return;
const small = Math.min(innerWidth, innerHeight) < 700, dir = 'img/' + (small ? 's-' : '');
const KINDS = ['hall', 'gate', 'night', 'wood', 'fire'], CLOUDS = ['cloud-far', 'cloud-mid', 'cloud-near'];
// in the order of the shader's t0 to t6: main subject, distance, disc, three clouds, and what floats in front
const LAYERS = {hall: ['main', 'far', 'ring', ...CLOUDS, ''], gate: ['gate', 'far', 'ring', ...CLOUDS, 'carp'], night: ['main', 'far', '', ...CLOUDS, ''],
  wood: ['bamboo', 'grove', '', ...CLOUDS, 'peony'], fire: ['volcano', 'far', '', ...CLOUDS, 'bird']};
const wanted = () => LAYERS[box.dataset.scene] ? box.dataset.scene : 'hall';
const VERT = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D t0,t1,t2,t3,t4,t5,t6;uniform vec2 res,look;uniform float time,dive,kind;uniform vec3 spot;out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){return n(p)*.5+n(p*2.03+7.)*.27+n(p*4.1+3.)*.14;}
vec4 pic(sampler2D t,vec2 q,vec2 c,vec2 s){vec2 u=(q-c)/s+.5;vec4 k=texture(t,vec2(u.x,1.-u.y));vec2 e=step(0.,u)*step(u,vec2(1));return k*e.x*e.y;}
float soft(float x,float c,float w){return smoothstep(.5,.36,abs((x-c)/w));}
// one bank of cloud: repeats sideways, billows with slow noise, thins out in places
vec4 bank(sampler2D t,vec2 q,float top,float w,float v,float warp,float seed){
  float hh=w*.3418;vec2 u=vec2(q.x/w+time*v+seed,(top-q.y)/hh);
  vec2 g=vec2(fbm(q*5.+vec2(time*.05,seed*9.)),fbm(q*5.+vec2(seed*5.,-time*.06)))-.45;
  u+=g*warp*vec2(.5,1.4);
  if(u.y<0.||u.y>1.)return vec4(0);
  vec4 k=textureGrad(t,vec2(u.x,u.y),dFdx(q)/w,dFdy(q)/hh);
  return k;}
void over(inout vec3 c,vec4 k){c=c*(1.-k.a)+k.rgb;}
vec4 crisp(vec4 k){vec3 c=k.rgb/max(k.a,.001);c=mix(c,c*c*(3.-2.*c),.75);return vec4(c*k.a,k.a);}
vec4 crisp2(vec4 k){vec3 c=k.rgb/max(k.a,.001);float y=dot(c,vec3(.3,.59,.11));c*=mix(.42,1.08,smoothstep(.30,.86,y));c=mix(c*vec3(.86,.93,1.12),c,smoothstep(.25,.8,y));return vec4(c*k.a,k.a);}
vec3 tint=vec3(1);float dye=0.;       // clouds and distance take the colour of the element
vec4 tone(vec4 k,vec3 m,vec3 fog,float f){k.rgb=mix(k.rgb*m,fog*k.a,f);k.rgb=mix(k.rgb,dot(k.rgb,vec3(.3,.59,.11))*tint,dye);return k;}
void main(){
  float lamp=0.;float A=res.x/res.y;vec2 q=vec2((gl_FragCoord.x/res.x-.5)*A,gl_FragCoord.y/res.y);
  bool tall=A<.9;
  float wide=clamp(A,.4,2.2);
  vec2 hall=tall?vec2(.02,.345):vec2(.235*wide,.555);
  float size=tall?A*1.62:min(1.42,wide*.86);
  if(spot.z>0.){hall=spot.xy;size=spot.z;}
  bool gate=kind>.5&&kind<1.5,night=kind>1.5&&kind<2.5,wood=kind>2.5&&kind<3.5,fire=kind>3.5;
  vec3 low=vec3(.62,.33,.15),high=vec3(.075,.05,.075),glow=vec3(1.,.72,.38),dark=vec3(.055,.032,.04);
  if(gate){low=vec3(.50,.56,.64);high=vec3(.12,.15,.20);glow=vec3(.82,.92,1.);dark=vec3(.04,.047,.062);tint=vec3(1.12,1.20,1.32);dye=.93;}
  if(wood){low=vec3(.34,.46,.22);high=vec3(.02,.06,.04);glow=vec3(.80,1.,.48);dark=vec3(.018,.042,.028);tint=vec3(.93,1.08,.86);dye=.94;}
  if(fire){low=vec3(.55,.10,.05);high=vec3(.06,.012,.02);glow=vec3(1.,.36,.14);dark=vec3(.062,.014,.018);tint=vec3(1.12,.36,.27);dye=.88;}
  if(gate){hall=tall?vec2(.02,.255):vec2(.27*wide,.385);size=tall?A*1.15:min(1.02,wide*.60);}
  if(fire){hall=tall?vec2(.0,.24):vec2(.26*wide,.275);size=tall?A*1.9:min(1.25,wide*.76);}
  if(wood){hall=tall?vec2(.0,.45):vec2(.26*wide,.55);size=tall?A*1.5:1.2;}
  if(night){hall=tall?vec2(.04,.70):vec2(.27*wide,.44);size=tall?A*1.12:min(.95,wide*.56);}
  vec2 sun=gate?hall+vec2(size*.045,size*.03):night?hall+vec2(size*(tall?.0:-.06),size*.36):fire?hall+vec2(0,size*.36):hall+vec2(size*.10,size*.17);
  float d=dive;
  // sky
  vec2 r=q-sun-vec2(0,d*.05);float l=length(r);
  vec3 c=mix(low,high,smoothstep(.35,1.05,q.y+l*.22-d*.1));
  c+=glow*glow*exp(-l*3.1)*.75+mix(glow,vec3(1),.4)*exp(-l*9.)*.45;
  if(fire){float e=smoothstep(size*.225,size*.220,l);c=mix(c,mix(vec3(1.,.20,.05),vec3(1.,.62,.22),smoothstep(-.2,.2,r.y/size)),e);}
  if(night){          // full moon with soft grey seas
    float mr=size*.27;vec2 m=r/mr;float e=smoothstep(1.,.985,length(m));float seas=fbm(m*1.7+4.)*.7+fbm(m*5.+9.)*.25;
    c=mix(c*.55+vec3(.5)*exp(-l*3.)*.5,vec3(1.0)*(1.02-.55*smoothstep(.32,.62,seas))*(1.-.22*dot(m,m)),e);}
  float wisps=fbm(vec2(q.x*2.2+time*.012,q.y*7.-time*.004));
  c+=low*.9*smoothstep(.42,.8,wisps)*(.25+exp(-l*2.2));
  // light shafts
  float an=atan(r.y,r.x);float ray=n(vec2(an*7.+time*.03,time*.04))*n(vec2(an*17.-time*.02,3.));
  c+=glow*ray*exp(-l*1.7)*(night?.12:wood?1.1:.75);
  // bagua instrument, turning slowly behind the hall
  vec2 rc=sun+look*.006+vec2(0,d*.10);float a=time*.012,R=size*(gate?.86:tall?.78:.70);vec2 v=q-rc;v=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
  vec4 k=pic(t2,v,vec2(0),vec2(R));
  if(gate)k.rgb=dot(k.rgb,vec3(.3,.59,.11))*vec3(.80,1.02,1.5);
  c=mix(c,c*.35+k.rgb*vec3(1.5,1.15,.75),k.a*.72);c+=glow*k.a*exp(-l*4.)*.35;
  c=mix(c,(1.-exp(-c*1.6))*(gate||wood?vec3(1.):vec3(1.08,.97,.80)),night||fire?0.:smoothstep(.35,.9,c.r));   // keep the sun from burning out
  // far palaces between two banks
  float base=hall.y-(gate?.17:0.);
  over(c,tone(bank(t3,q-look*vec2(.006,.003),base+.20+d*.13,1.25,.0022,.05,.1),vec3(.98,.84,.70),vec3(.74,.45,.26),.36));
  if(wood){float w=max(2.1,wide*1.12);vec2 u=q-look*.007+vec2(sin(time*.5+q.y*3.)*.004*q.y,-d*.12);
    over(c,tone(pic(t1,vec2(-u.x-.2,u.y+.06),vec2(0,.5),vec2(w,w*.5)),vec3(.75,.85,.62),vec3(.44,.52,.40),.62));
    over(c,tone(pic(t1,u,vec2(.04,.5),vec2(w,w*.5)*1.12),vec3(.62,.80,.50),vec3(.30,.38,.27),.34));}
  else{k=pic(t1,q-look*.009,vec2(tall?.12:-.12*wide,base+.0+d*.16),vec2(2.1,.588)*(tall?.62:.92));
  k*=soft(q.x-look.x*.009,tall?.12:-.12*wide,2.1*(tall?.62:.92));over(c,tone(k,vec3(.9,.72,.6),vec3(.70,.41,.21),.52));}
  over(c,tone(bank(t3,q-look*vec2(.012,.006),base+.10+d*.2,1.7,-.003,.05,.55),vec3(1.05,.92,.78),vec3(.74,.45,.26),.18));
  // the great hall; a smaller one gets lower clouds, so they lap at its terrace and don't cover it
  float fit=spot.z>0.?clamp(size*.9-.12,.22,1.):1.;
  vec2 hp=hall-look*.016+vec2(0,d*.30);
  if(fire){           // smoke rolls up from the crater, lit red from below, with sparks thrown out of it
    vec2 m=(q-hp-size*vec2(.005,.19))/size;float up=max(m.y,0.);float x=(m.x-.10*up*up-.05*sin(up*9.-time*.5)*up)/(.045+.30*up);
    float s=smoothstep(1.,.25,abs(x)+.75-fbm(vec2(m.x*7.,m.y*6.-time*.22))*1.35)*smoothstep(-.02,.03,m.y)*smoothstep(.75,.25,up);
    c=mix(c,mix(vec3(.95,.24,.05),vec3(.10,.035,.04),smoothstep(0.,.26,up+fbm(m*9.-time*.15)*.10)),s*.88);
    c+=vec3(1.,.40,.10)*exp(-dot(m,m)*170.)*(1.1+.25*sin(time*3.));
    for(int i=0;i<26;i++){float z=h(vec2(float(i),3.)),y=h(vec2(float(i),8.)),t=fract(time*.32*(.7+.6*y)+z);vec2 e=vec2((z-.5)*.42*t,(.62+.5*y)*t*.62-.62*t*t);
      c+=vec3(1.,.55,.16)*smoothstep(.0055,.001,length(m-e))*(1.-t)*1.4;}}
  vec2 hq=q;if(wood)hq.x+=sin(time*.6+q.y*2.4)*.007*q.y*q.y;
  k=pic(t0,hq,hp,vec2(size,size*(gate?.92:wood?1.05:fire?.52:.66)));
  if(gate)k.rgb=mix(k.rgb,dot(k.rgb,vec3(.34,.56,.10))*vec3(1.45,1.52,1.62),.80),k.rgb=pow(k.rgb/max(k.a,.001),vec3(.66))*k.a*.98;if(night)lamp=k.a*smoothstep(.70,.84,k.r)*smoothstep(.28,.42,k.b)*smoothstep(.20,.28,k.r-k.b);
  if(fire)k*=soft(q.x-hp.x,0.,size);k=crisp(k);k.rgb*=gate||wood?vec3(1.02):vec3(1.14,1.0,.90);over(c,k);
  // light spilling over the roofs
  c+=glow*glow*exp(-length(q-hp-vec2(size*.1,size*.12))*4.2)*.13;
  float foot=wood?(tall?.19:.10):fire?hp.y-size*.10:gate?hp.y-size*.24:hp.y-size*.13;
  k=tone(crisp2(bank(t4,q-look*vec2(.026,.012),foot+.185*fit+d*.14,1.9,.0042,.045,.32)),vec3(.98,.87,.76),vec3(.8,.48,.24),.03);over(c,k);lamp*=1.-k.a;
  if(gate){           // the carp leaps the gate, then rests out of sight before the next leap
    float t=mod(time-37.6,11.)/4.8;if(t<1.){float s=size*(tall?.40:.35);vec2 at=hp+size*vec2(mix(-.62,.56,t),mix(-.42,.42,4.*t*(1.-t)));
      float g=atan(.82*4.*(1.-2.*t),1.14)*.72;vec2 v=q-at;v=mat2(cos(g),-sin(g),sin(g),cos(g))*v;float tail=clamp(.2-v.x/s,0.,1.);v.y+=sin(time*7.+v.x/s*4.)*.05*s*tail*tail;
      vec2 b=q-at+vec2(cos(g),sin(g))*s*.45;vec2 w=q*46.+vec2(0,time*3.);vec2 id=floor(w);float z=h(id);      // drops thrown off behind it
      c+=vec3(.9,.97,1.)*step(.80,z)*smoothstep(.30*z,.02,length(fract(w)-.5-(vec2(h(id+7.),h(id+19.))-.5)*.5))*exp(-dot(b,b)/(s*s*.10))*.95;
      k=pic(t6,v,vec2(0),vec2(s,s*.8));k.rgb*=1.06;float show=smoothstep(0.,.07,t)*smoothstep(1.,.93,t);over(c,k*show);}}
  if(wood){float s=tall?A*.95:.62;vec2 at=tall?vec2(.05,.205):vec2(min(.30*wide,.5*wide-.27),.165);vec2 u=q-at+look*-.034+vec2(sin(time*.8+q.y*4.)*.006*(q.y+.1),-d*.7);
    k=pic(t6,u,vec2(0),vec2(s,s*.86));over(c,crisp(k));}
  if(fire){           // the vermilion bird: slow beats bend the wings, and it circles a little above the crater
    float w=size*(tall?.46:.43),beat=sin(time*2.1);vec2 at=hp+size*vec2(-.03+.045*sin(time*.33),.325+.018*sin(time*.41)+.010*beat)+look*-.03;
    vec2 v=q-at;float g=.06*sin(time*.33+1.2);v=mat2(cos(g),-sin(g),sin(g),cos(g))*v;vec2 u=v/w;float x=u.x-.095;
    v.y-=beat*w*.36*x*x*smoothstep(-.20,.02,u.y);v.x+=sin(time*1.5+u.y*9.)*w*.045*smoothstep(-.05,-.5,u.y);
    c+=vec3(1.,.26,.06)*exp(-dot(u,u)*9.)*.22;
    k=pic(t6,v,vec2(0),vec2(w,w*1.05));k.rgb*=1.08;over(c,k);}
  // motes in the air: gold dust, drops, falling petals or rising sparks
  for(int i=0;i<2;i++){float s=(wood?6.:9.)+float(i)*7.;vec2 m=q*s+(wood?vec2(-time*.16,time*.34):fire?vec2(time*.12,-time*.55):vec2(time*.10,-time*.16))*(1.+float(i)*.4)+look*.2;vec2 id=floor(m);float z=h(id+float(i)*31.);
    vec2 f=fract(m)-.5-vec2(sin(time*.7+z*40.),cos(time*.5+z*30.))*.3;float on=step(wood?.80:.72,z);
    if(wood){float a=time*(.6+z)+z*20.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;f.y*=1.6+sin(a*1.7);c=mix(c,vec3(1.,.72,.76)*(.7+.3*z),on*smoothstep(.10,.075,length(f))*.85);}
    else c+=(gate?vec3(.8,.9,1.):fire?vec3(1.,.45,.12):vec3(1.,.72,.32))*on*smoothstep(.045,.0,length(f))*(.35+.65*sin(time*1.6+z*60.)*.5+.3)*(fire?1.5:1.);}
  k=tone(crisp2(bank(t5,q-look*vec2(.05,.02),foot+.06*fit+d*1.15,2.5,.0075,.04,.7)),vec3(.90,.78,.68),dark*1.8,.04);over(c,k);lamp*=1.-k.a;
  if(d>.05){          // deeper banks, met on the way down
    over(c,tone(crisp2(bank(t4,q,foot-.42+d*1.3,2.1,-.005,.04,.2)),vec3(.62,.54,.52),dark*1.8,.10));
    over(c,tone(crisp2(bank(t5,q,foot-.86+d*1.45,2.5,.006,.04,.45)),vec3(.46,.41,.43),dark*1.8,.10));
    over(c,tone(crisp2(bank(t4,q,foot-1.45+d*1.6,2.5,-.006,.04,.85)),vec3(.36,.33,.37),dark*1.8,.10));
  }
  // a dark veil in the picture itself keeps the words readable
  if(night){          // moonlight: cool silver everywhere, lamps stay warm
    float y=dot(c,vec3(.3,.59,.11));
    c=mix(y*y*vec3(.20,.24,.24)+y*vec3(.50,.62,.86)+vec3(.008,.012,.035),vec3(1.,.66,.30)*1.05,lamp*.85);}
  float veil=tall?(night?smoothstep(.66,.50,q.y)*.82:smoothstep(gate?.50:fire?.66:.47,gate?.63:fire?.80:.60,q.y)*.80):smoothstep(.02,-.62*wide*.6,q.x)*(.62+.14*smoothstep(.5,.2,q.y));
  if(spot.z>0.)veil*=.4;
  c=mix(c,dark,veil);
  c=mix(c,dark*1.35,smoothstep(.5,1.5,d)*.5);
  c*=1.-.28*dot((q-vec2(0,.5))/vec2(A,1.),(q-vec2(0,.5))/vec2(A,1.))*2.;
  o=vec4(c+(h(gl_FragCoord.xy+fract(time))-.5)*.018,1);}`;
let on = !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData;
let gl, U, raf = 0, last = 0, clock = 40, mx = 0, my = 0, lx = 0, ly = 0, dive = 0, ready = false, slow = 0, scale = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.25);
const cv = document.createElement('canvas');

// On the home page the palace stands where the Top 3 box doesn't cover it: beside the headline, or in the open space under both boxes in a narrower window.
function place() {
  const left = document.querySelector('[data-view=home] .words'), right = document.getElementById('top3'), W = box.clientWidth, H = box.clientHeight;
  let spot = [0, 0, 0];
  if (wanted() === 'hall' && document.body.dataset.at === 'home' && innerWidth >= 480 && right && !right.hidden) {
    const a = left.getBoundingClientRect(), b = right.getBoundingClientRect(), from = a.left + Math.min(a.width * .5, 480), gap = b.left - from;
    if (gap > 330) { const z = gap * 1.2 / H; spot = [((from + b.left) / 2 - gap * .05 - W / 2) / H, 1 - (a.top + scrollY + a.height * .40) / H, z]; }
    else { const low = a.bottom + scrollY + 6, z = Math.min(Math.max(innerHeight - low, 230) * 1.75 / H, W * 1.05 / H); spot = [0, 1 - low / H + z * .03, z]; }
  }
  gl.uniform3f(U.spot, ...spot);
}
function size() { cv.width = Math.round(box.clientWidth * scale); cv.height = Math.round(box.clientHeight * scale); place(); }
function draw(now = 0) {
  const gone = Math.min(scrollY / innerHeight, 1.15);   // below that the clouds hold still, to save power
  if (on) raf = requestAnimationFrame(draw);
  if (document.hidden || (gone === 1.15 && Math.abs(dive - gone) < .003)) { last = now; return; }
  const dt = now - last;
  if (on && dt < 30) return;                     // about 30 frames a second is enough for drifting cloud
  if (on && last && dt > 70 && dt < 500) { if (++slow > 25 && scale > .6) { scale *= .75; slow = 0; size(); } } else slow = Math.max(0, slow - 1);
  last = now; if (on) clock += Math.min(dt, 100) / 1000;
  lx += (mx - lx) * .06; ly += (my - ly) * .06; dive += (gone - dive) * (on ? .18 : 1);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.look, lx, ly); gl.uniform1f(U.time, clock); gl.uniform1f(U.dive, dive);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// Each picture is loaded once, the first time a scene needs it.
const held = {};
function layer(name, clouds) {
  return held[name] ||= (async () => {
    const im = name ? new Image() : new ImageData(1, 1);
    if (name) { im.src = `${dir}${name}.webp`; await im.decode(); }
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, clouds ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  })().catch(e => { delete held[name]; throw e; });
}
// Puts the wanted scene on the canvas. False when the visitor has already moved on to another one.
async function scene() {
  const kind = wanted(), all = await Promise.all(LAYERS[kind].map((n, i) => layer(n, i > 2 && i < 6)));
  if (kind !== wanted()) return false;
  all.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
  gl.uniform1f(U.kind, KINDS.indexOf(kind)); clock = 40; place(); return true;
}
async function start() {
  if (ready) return;
  gl = cv.getContext('webgl2', {alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: !!window.SCENE_TEST});
  if (!gl) throw Error('no WebGL');
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(pr, sh);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (let i = 0; i < 7; i++) gl.uniform1i(gl.getUniformLocation(pr, 't' + i), i);
  U = Object.fromEntries(['res', 'look', 'time', 'dive', 'kind', 'spot'].map(k => [k, gl.getUniformLocation(pr, k)]));
  await scene(); ready = true; size(); box.append(cv);
  // Another menu item, another scene: its still picture shows at once, then the moving one fades in over it.
  new MutationObserver(async () => {
    cv.style.transition = 'none'; cv.classList.remove('in');
    try { if (await scene()) { if (!on) draw(); requestAnimationFrame(() => { cv.style.transition = ''; cv.classList.add('in'); }); } } catch (e) { console.warn('The still picture stays:', e.message); }
  }).observe(box, {attributes: true, attributeFilter: ['data-scene']});
  const boxes = document.querySelector('[data-view=home]'); if (boxes) new ResizeObserver(() => { place(); if (!on) draw(); }).observe(boxes);
  addEventListener('resize', () => { size(); if (!on) draw(); });
  addEventListener('scroll', () => { if (!on && scrollY < innerHeight * 1.6) draw(); }, {passive: true});
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; }, {passive: true});
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); cv.remove(); });
  if (window.SCENE_TEST) { on = false; window.SCENE_TEST = (t, d = 0) => { clock = t; const g = d; dive = g; gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.look, 0, 0); gl.uniform1f(U.time, t); gl.uniform1f(U.dive, g); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv.toDataURL('image/jpeg', .92); }; }
  else draw(performance.now());
  requestAnimationFrame(() => cv.classList.add('in'));
}
const go = () => start().catch(e => { console.warn('The still picture stays:', e.message); });
if (on || window.SCENE_TEST) document.readyState === 'complete' ? go() : addEventListener('load', go);
})();
