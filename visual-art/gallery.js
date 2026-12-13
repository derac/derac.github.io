const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function setCardFoil(card, event, touchAmount = 1, bounds = card.getBoundingClientRect()) {
  const x = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
  const y = clamp((event.clientY - bounds.top) / bounds.height, 0, 1);

  const tiltX = (0.5 - y) * 10 * touchAmount;
  const tiltY = (x - 0.5) * 12 * touchAmount;
  card.style.setProperty("--rx", tiltX + "deg");
  card.style.setProperty("--ry", tiltY + "deg");
  card.style.setProperty("--mx", (x * 100) + "%");
  card.style.setProperty("--my", (y * 100) + "%");
  card.style.setProperty("--shine-x", (20 + x * 60) + "%");
  card.style.setProperty("--shine-y", (20 + y * 60) + "%");
  card.style.setProperty("--glare", Math.min(0.68, 0.3 + Math.hypot(x - 0.5, y - 0.5) * 0.48));
  card.style.setProperty("--foil-x", (x * 100) + "%");
  card.style.setProperty("--foil-y", (y * 100) + "%");
}

function resetCardFoil(card) {
  card.classList.remove("is-touching");
  card.classList.remove("is-mousing");
  card.style.setProperty("--rx", "0deg");
  card.style.setProperty("--ry", "0deg");
  card.style.setProperty("--mx", "50%");
  card.style.setProperty("--my", "42%");
  card.style.setProperty("--shine-x", "50%");
  card.style.setProperty("--shine-y", "50%");
  card.style.setProperty("--glare", "0");
  card.style.setProperty("--foil-x", "50%");
  card.style.setProperty("--foil-y", "45%");
}

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const pointer=[.5,.5], cards=document.querySelectorAll('.business-card,.project-card');
for(const card of cards){
  const move=event=>{
    if(reduced.matches)return;
    card.classList.add(event.pointerType==='touch'?'is-touching':'is-mousing');
    setCardFoil(card,event);
  };
  card.addEventListener('pointerdown',move);
  card.addEventListener('pointermove',move);
  for(const name of ['pointerleave','pointercancel','blur'])card.addEventListener(name,()=>resetCardFoil(card));
  card.addEventListener('pointerup',event=>{if(event.pointerType!=='mouse')resetCardFoil(card)});
}
window.addEventListener('pointermove',event=>{
  pointer[0]=event.clientX/innerWidth;
  pointer[1]=1-event.clientY/innerHeight;
},{passive:true});

const vertex=`#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=p;
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;
const sky=`#version 300 es
precision highp float;
in vec2 uv;
uniform float aspect,time;
uniform vec2 eye,drag;
out vec4 frag;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1073,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float soft(vec2 p){
  vec2 a=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float mass(vec2 p){
  float a=0.,w=.54;
  for(int i=0;i<7;i++){
    a+=w*soft(p);
    p=mat2(1.68,1.23,-1.23,1.68)*p+vec2(.132,.34)*time+13.;
    w*=.49;
  }
  return a;
}
void main(){
  vec2 scale=vec2(aspect,1.);
  vec2 delta=(uv-eye)*scale;
  vec2 v=(uv-.5)*scale+.5;
  vec2 eddy=(vec2(-delta.y,delta.x)*.48-drag*.55)*exp(-dot(delta,delta)*11.);
  vec2 p=v+eye*.11+eddy+vec2(time*.019,time*.002);
  vec2 wind=vec2(soft(p*3.),soft(p*3.+15.));
  p+=.142*wind;
  vec2 q=p*vec2(2.9,3.6)+vec2(4.,7.);
  float cloud=mass(q);
  float depth=mass(q+vec2(-.052,.115));
  float back=mass(v*2.4+eye*.029+vec2(time*.007,3.));
  float sun=exp(-2.4*length(v-vec2(.2,.78)));
  vec3 blue=mix(vec3(.68,.86,.96),vec3(.135,.48,.82),uv.y)+vec3(.20,.13,.03)*sun;
  blue=mix(blue,vec3(.96,.97,1.),.66*smoothstep(.43,.77,back));
  float density=smoothstep(.404,.659,cloud+.06*(1.-uv.y));
  float shadow=smoothstep(.37,.71,depth);
  float rim=smoothstep(-.04,.165,cloud-depth);
  vec3 light=mix(vec3(.98,.994,1.),vec3(.55,.69,.84),shadow*.88);
  light=mix(light,vec3(1.,.998,.965),rim);
  vec3 rgb=mix(blue,light,density);
  frag=vec4(rgb+(hash(gl_FragCoord.xy)-.5)*.009,1.);
}`;

function runSky(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
  if(!gl)return;
  const program=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,sky]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
  gl.useProgram(program);
  const [aspect,time,eye,drag]=['aspect','time','eye','drag'].map(n=>gl.getUniformLocation(program,n));
  let x=.5,y=.5,seconds=0,last=0,request;
  function resize(){
    const scale=Math.min(devicePixelRatio,Math.sqrt(1150000/(innerWidth*innerHeight)));
    canvas.width=Math.max(1,Math.round(innerWidth*scale));
    canvas.height=Math.max(1,Math.round(innerHeight*scale));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform1f(aspect,canvas.width/canvas.height);
    restart();
  }
  function frame(now){
    if(document.hidden || gl.isContextLost())return;
    if(!reduced.matches)request=requestAnimationFrame(frame);
    if(last && now-last<32)return;
    const dt=last?Math.min(.1,(now-last)*.001):0;
    last=now;
    if(!reduced.matches){
      seconds+=dt;
      const blend=1-Math.exp(-5*dt);
      x+=(pointer[0]-x)*blend;
      y+=(pointer[1]-y)*blend;
    }
    gl.uniform1f(time,seconds);
    gl.uniform2f(eye,x,y);
    gl.uniform2f(drag,pointer[0]-x,pointer[1]-y);
    gl.drawArrays(gl.TRIANGLES,0,3);
    canvas.parentElement.classList.add('ready');
  }
  function restart(){
    cancelAnimationFrame(request);
    last=0;
    request=requestAnimationFrame(frame);
  }
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',restart);
  reduced.addEventListener('change',restart);
  canvas.addEventListener('webglcontextlost',()=>canvas.parentElement.classList.remove('ready'));
  resize();
}
runSky(document.getElementById('clouds'));
