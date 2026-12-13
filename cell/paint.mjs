export const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

const header = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 frag;
uniform sampler2D field;
uniform vec2 size;
uniform float seed;

float hash(vec2 p){
  vec3 q = fract(p.xyx * vec3(.1031,.11369,.13787) + seed);
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p){
  vec2 a=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
             mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float cloud(vec2 p){
  float f=0., w=.56;
  for(int i=0;i<6;++i){
    f += w*(noise(p)-.5);
    p=mat2(1.73,1.21,-1.21,1.73)*p+3.2;
    w *= .55;
  }
  return f;
}
`;

export const initial = header + `
void main(){
  vec2 p = uv*size/min(size.x,size.y)*5.;
  p+=vec2(cloud(p*1.4),cloud(p-45.))*1.9;
  float a=cloud(p)*2.4, b=cloud(2.4*p+21.)*2.3;
  frag=vec4(a,cloud(p+14.)*.45,b,cloud(p*2.-12.)*.35);
}`;

export const evolve = header + `
uniform sampler2D past;
uniform vec3 brush;
uniform float flow, variation;
void main(){
  vec2 dx=vec2(1./size.x,0), dy=vec2(0,1./size.y);
  vec2 p=.5+(uv-.5)*(1.-flow*.00013);
  vec4 memory=texture(past,.5+(p-.5)*.974);
  vec4 a=texture(field,p-dx), b=texture(field,p+dx);
  vec4 c=texture(field,p-dy), d=texture(field,p+dy);
  // Transport fine structures along boundaries of the slower fields.
  vec4 s=texture(field,p+vec2((d.y-c.y)+(d.x-c.x)*.18,
                              (a.y-b.y)+(a.x-b.x)*.18)*flow*.55/size);
  vec4 lap=(a+b+c+d)*.25-s;
  vec4 h=tanh(memory*2.)*variation;
  // Two excitable pairs. Each column feeds all four reaction rates.
  mat4 rates=mat4(
    .062+.016*h.z, .011, .009*h.x, .0016,
    -.085, -.012+.003*h.w, -.011, .002*h.x,
    .008*h.z, .002*h.z, .106+.039*h.x-.043*h.y, .027,
    .015, -.003, -.195, -.036+.007*h.y);
  vec4 reaction=rates*s;
  reaction.xz-=vec2(.073,.176)*s.xz*s.xz*s.xz;
  reaction.xz+=.003*h.yw;
  reaction.x+=.005*(noise(p*size*.034)-.5);
  reaction.z+=.004*(noise(uv*size*.41)-.5);
  vec4 next=s+lap*vec4(.29,.92,.076,.90)+reaction;
  if(brush.z>0.){
    vec2 v=(uv-brush.xy)*size/min(size.x,size.y);
    float paint=exp(-dot(v,v)*780.)*brush.z;
    next=mix(next,vec4(.9,-.18,-.84,.22),paint);
  }
  frag=clamp(next,vec4(-1.3),vec4(1.3));
}`;

export const display = header + `
uniform int ink;
vec3 pigments(float u){
  vec3 a=vec3(.033,.025,.08), b=vec3(.24,.33,.70), c=vec3(.56,.83,.98),
       d=vec3(1.,.97,.86), e=vec3(.93,.68,.23), f=vec3(.36,.22,.18);
  if(ink==1){
    a=vec3(.04,.025,.095); b=vec3(.33,.08,.36); c=vec3(1.,.35,.33);
    d=vec3(1.,.91,.65); e=vec3(.41,.8,.72); f=vec3(.02,.23,.35);
  }else if(ink==2){
    a=vec3(.01,.06,.09); b=vec3(.015,.26,.24); c=vec3(.51,.79,.59);
    d=vec3(.99,.99,.79); e=vec3(.72,.78,.13); f=vec3(.15,.22,.11);
  }else if(ink==3){
    a=vec3(.016); b=vec3(.13); c=vec3(.7); d=vec3(.99); e=vec3(.56); f=vec3(.21);
  }
  float v=fract(u)*6.;
  return mix(mix(mix(mix(mix(mix(a,b,min(v,1.)),c,clamp(v-1.,0.,1.)),d,
    clamp(v-2.,0.,1.)),e,clamp(v-3.,0.,1.)),f,clamp(v-4.,0.,1.)),a,clamp(v-5.,0.,1.));
}
void main(){
  vec4 s=texture(field,uv);
  float v=.43*s.x+.24*s.z+.78*s.y-.34*s.w;
  float veins=sin(24.*v+3.2*s.z);
  float elevation=v+.016*veins+.008*sin(v*68.);
  vec2 slope=vec2(dFdx(elevation),dFdy(elevation));
  vec3 n=normalize(vec3(slope*min(size.x,size.y)*.043,1.));
  float light=dot(n,normalize(vec3(-.48,.57,.87)));
  vec3 base=pigments(.33+v+.046*veins+.015*sin(78.*v));
  vec3 color=base*(.85+.31*light)+.45*pow(max(0.,light),19.);
  color+=.052*(hash(gl_FragCoord.xy)-.5);
  frag=vec4(color,1.);
}`;
