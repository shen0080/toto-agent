/* The Heavenly Palace behind the page. Rendered layers (see art/) are joined in one shader, so the clouds drift and
   the view has depth. The still picture in style.css shows first, and stays for people who ask for less motion,
   save data, or have no WebGL. */
(() => {
const box = document.getElementById('sky'), btn = document.getElementById('motion');
if (!box) return;
const small = Math.min(innerWidth, innerHeight) < 700, dir = 'img/' + (small ? 's-' : '');
const kind = box.dataset.scene || 'hall', LAYERS = [kind === 'gate' ? 'gate' : 'main', 'far', 'ring', 'cloud-far', 'cloud-mid', 'cloud-near'];
const VERT = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D t0,t1,t2,t3,t4,t5;uniform vec2 res,look;uniform float time,dive,kind;out vec4 o;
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
vec4 tone(vec4 k,vec3 m,vec3 fog,float f){k.rgb=mix(k.rgb*m,fog*k.a,f);return k;}
void main(){
  float lamp=0.;float A=res.x/res.y;vec2 q=vec2((gl_FragCoord.x/res.x-.5)*A,gl_FragCoord.y/res.y);
  bool tall=A<.9;
  float wide=clamp(A,.4,2.2);
  vec2 hall=tall?vec2(.02,.345):vec2(.235*wide,.555);
  float size=tall?A*1.62:min(1.42,wide*.86);
  bool gate=kind>.5&&kind<1.5,night=kind>1.5;
  if(gate){hall=tall?vec2(.02,.36):vec2(.27*wide,.50);size=tall?A*1.25:min(1.12,wide*.62);}
  if(night){hall=tall?vec2(.04,.70):vec2(.27*wide,.44);size=tall?A*1.12:min(.95,wide*.56);}
  vec2 sun=gate?hall+vec2(size*.045,size*.03):night?hall+vec2(size*(tall?.0:-.06),size*.36):hall+vec2(size*.10,size*.17);
  float d=dive;
  // sky
  vec2 r=q-sun-vec2(0,d*.05);float l=length(r);
  vec3 c=mix(vec3(.62,.33,.15),vec3(.075,.05,.075),smoothstep(.35,1.05,q.y+l*.22-d*.1));
  c+=vec3(1.,.62,.26)*exp(-l*3.1)*.75+vec3(1.,.85,.55)*exp(-l*9.)*.45;
  if(night){          // full moon with soft grey seas
    float mr=size*.27;vec2 m=r/mr;float e=smoothstep(1.,.985,length(m));float seas=fbm(m*1.7+4.)*.7+fbm(m*5.+9.)*.25;
    c=mix(c*.55+vec3(.5)*exp(-l*3.)*.5,vec3(1.0)*(1.02-.55*smoothstep(.32,.62,seas))*(1.-.22*dot(m,m)),e);}
  float wisps=fbm(vec2(q.x*2.2+time*.012,q.y*7.-time*.004));
  c+=vec3(.55,.30,.15)*smoothstep(.42,.8,wisps)*(.25+exp(-l*2.2));
  // light shafts
  float an=atan(r.y,r.x);float ray=n(vec2(an*7.+time*.03,time*.04))*n(vec2(an*17.-time*.02,3.));
  c+=vec3(1.,.70,.36)*ray*exp(-l*1.7)*(night?.12:.75);
  // bagua instrument, turning slowly behind the hall
  vec2 rc=sun+look*.006+vec2(0,d*.10);float a=time*.012,R=size*(gate?.86:tall?.78:.70);vec2 v=q-rc;v=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
  vec4 k=pic(t2,v,vec2(0),vec2(R));
  if(night)k*=0.;
  c=mix(c,c*.35+k.rgb*vec3(1.5,1.15,.75),k.a*.72);c+=vec3(1.,.6,.2)*k.a*exp(-l*4.)*.35;
  c=mix(c,(1.-exp(-c*1.6))*vec3(1.08,.97,.80),night?0.:smoothstep(.35,.9,c.r));   // keep the sun from burning out
  // far palaces between two banks
  float base=hall.y-(gate?.17:0.);
  over(c,tone(bank(t3,q-look*vec2(.006,.003),base+.20+d*.13,1.25,.0022,.05,.1),vec3(.98,.84,.70),vec3(.74,.45,.26),.36));
  k=pic(t1,q-look*.009,vec2(tall?.12:-.12*wide,base+.0+d*.16),vec2(2.1,.588)*(tall?.62:.92));
  k*=soft(q.x-look.x*.009,tall?.12:-.12*wide,2.1*(tall?.62:.92));over(c,tone(k,vec3(.9,.72,.6),vec3(.70,.41,.21),.52));
  over(c,tone(bank(t3,q-look*vec2(.012,.006),base+.10+d*.2,1.7,-.003,.05,.55),vec3(1.05,.92,.78),vec3(.74,.45,.26),.18));
  // the great hall
  vec2 hp=hall-look*.016+vec2(0,d*.30);
  k=pic(t0,q,hp,vec2(size,size*(gate?.92:.66)));if(night)lamp=k.a*smoothstep(.70,.84,k.r)*smoothstep(.28,.42,k.b)*smoothstep(.20,.28,k.r-k.b);
  over(c,tone(crisp(k),vec3(1.14,1.0,.90),vec3(.75,.42,.2),.05));
  // light spilling over the roofs
  c+=vec3(1.,.55,.2)*exp(-length(q-hp-vec2(size*.1,size*.12))*4.2)*.13;
  float foot=gate?hp.y-size*.24:hp.y-size*.13;
  k=tone(crisp2(bank(t4,q-look*vec2(.026,.012),foot+.185+d*.14,1.9,.0042,.045,.32)),vec3(.98,.87,.76),vec3(.8,.48,.24),.03);over(c,k);lamp*=1.-k.a;
  // motes of gold in the air
  for(int i=0;i<2;i++){float s=9.+float(i)*7.;vec2 m=q*s+vec2(time*.10,-time*.16)*(1.+float(i)*.4)+look*.2;vec2 id=floor(m);float z=h(id+float(i)*31.);
    vec2 f=fract(m)-.5-vec2(sin(time*.7+z*40.),cos(time*.5+z*30.))*.3;c+=vec3(1.,.72,.32)*step(.72,z)*smoothstep(.045,.0,length(f))*(.35+.65*sin(time*1.6+z*60.)*.5+.3);}
  k=tone(crisp2(bank(t5,q-look*vec2(.05,.02),foot+.06+d*1.15,2.5,.0075,.04,.7)),vec3(.90,.78,.68),vec3(.10,.06,.07),.04);over(c,k);lamp*=1.-k.a;
  if(d>.05){          // deeper banks, met on the way down
    over(c,tone(crisp2(bank(t4,q,foot-.42+d*1.3,2.1,-.005,.04,.2)),vec3(.62,.54,.52),vec3(.10,.06,.07),.10));
    over(c,tone(crisp2(bank(t5,q,foot-.86+d*1.45,2.5,.006,.04,.45)),vec3(.46,.41,.43),vec3(.10,.06,.07),.10));
    over(c,tone(crisp2(bank(t4,q,foot-1.45+d*1.6,2.5,-.006,.04,.85)),vec3(.36,.33,.37),vec3(.10,.06,.07),.10));
  }
  // a dark veil in the picture itself keeps the words readable
  if(night){          // moonlight: cool silver everywhere, lamps stay warm
    float y=dot(c,vec3(.3,.59,.11));
    c=mix(y*y*vec3(.20,.24,.24)+y*vec3(.50,.62,.86)+vec3(.008,.012,.035),vec3(1.,.66,.30)*1.05,lamp*.85);}
  float veil=tall?(night?smoothstep(.66,.50,q.y)*.82:smoothstep(.47,.60,q.y)*.80):smoothstep(.02,-.62*wide*.6,q.x)*(.62+.14*smoothstep(.5,.2,q.y));
  c=mix(c,vec3(.055,.032,.04),veil);
  c=mix(c,vec3(.075,.045,.05),smoothstep(.5,1.5,d)*.5);
  c*=1.-.28*dot((q-vec2(0,.5))/vec2(A,1.),(q-vec2(0,.5))/vec2(A,1.))*2.;
  o=vec4(c+(h(gl_FragCoord.xy+fract(time))-.5)*.018,1);}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), key = 'toto-motion';
let saved = null; try { saved = localStorage.getItem(key); } catch {}
let on = saved ? saved === 'on' : !calm.matches && !navigator.connection?.saveData;
let gl, U, raf = 0, last = 0, clock = 40, mx = 0, my = 0, lx = 0, ly = 0, dive = 0, ready = false, slow = 0, scale = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.25);
const cv = document.createElement('canvas');
const label = () => { if (btn) { btn.textContent = on ? 'Pause motion' : 'Play motion'; btn.hidden = false; } };

function size() { cv.width = Math.round(box.clientWidth * scale); cv.height = Math.round(box.clientHeight * scale); }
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
async function start() {
  if (ready) return;
  gl = cv.getContext('webgl2', {alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: !!window.SCENE_TEST});
  if (!gl) throw Error('no WebGL');
  const pics = await Promise.all(LAYERS.map(async n => { const i = new Image(); i.src = `${dir}${n}.webp`; await i.decode(); return i; }));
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
  pics.forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i > 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(pr, 't' + i), i);
  });
  U = Object.fromEntries(['res', 'look', 'time', 'dive', 'kind'].map(k => [k, gl.getUniformLocation(pr, k)]));
  gl.uniform1f(U.kind, ['hall', 'gate', 'night'].indexOf(kind)); ready = true; size(); box.append(cv);
  addEventListener('resize', () => { size(); if (!on) draw(); });
  addEventListener('scroll', () => { if (!on && scrollY < innerHeight * 1.6) draw(); }, {passive: true});
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; }, {passive: true});
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); cv.remove(); if (btn) btn.hidden = true; });
  if (window.SCENE_TEST) { on = false; window.SCENE_TEST = (t, d = 0) => { clock = t; const g = d; dive = g; gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.look, 0, 0); gl.uniform1f(U.time, t); gl.uniform1f(U.dive, g); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv.toDataURL('image/jpeg', .92); }; }
  else draw(performance.now());
  requestAnimationFrame(() => cv.classList.add('in'));
}
const go = () => start().catch(e => { console.warn('The still picture stays:', e.message); if (btn) btn.hidden = true; });
btn?.addEventListener('click', () => {
  on = !on; try { localStorage.setItem(key, on ? 'on' : 'off'); } catch {}
  label(); cancelAnimationFrame(raf); last = 0;
  if (on) ready ? raf = requestAnimationFrame(draw) : go();
});
label();
if (on || window.SCENE_TEST) document.readyState === 'complete' ? go() : addEventListener('load', go);
})();
