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
vec3 ground(vec2 p){
  vec2 q=vec2(noise(4.*p+13.),noise(5.*p+3.));
  vec2 st=p+.16*q;
  return vec3(noise(4.4*st),noise(7.*st-7.),noise(12.*st+15.))-.5;
}
`;

export const initial = header + `
void main(){
  vec2 p = uv*size/min(size.x,size.y)*5.;
  p+=vec2(cloud(p*1.4),cloud(p-45.))*1.9;
  float a=cloud(p)*2.4, b=cloud(2.4*p+21.)*2.3;
  frag=vec4(a,cloud(p+14.)*.45,b,cloud(p*2.-12.)*.35);
}`;

export const remember = header + `
uniform sampler2D past;
uniform float flow;
void main(){
  vec2 d=1./size;
  vec2 p=.5+(uv-.5)*(1.-.003*flow);
  vec4 older=texture(past,p);
  vec4 group=(texture(field,uv+d)+texture(field,uv-d)
             +texture(field,uv+vec2(d.x,-d.y))+texture(field,uv+vec2(-d.x,d.y)))*.25;
  frag=mix(older,group,.026);
}`;

export const evolve = header + `
uniform sampler2D past;
uniform vec3 brush;
uniform float flow, variation,phase;
void main(){
  vec2 dx=vec2(1./size.x,0), dy=vec2(0,1./size.y);
  vec2 p=.5+(uv-.5)*(1.-flow*.000126);
  vec3 local=ground(uv+.085*vec2(sin(phase*1.3+uv.y*6.8),cos(phase+uv.x*5.)));
  vec4 history=texture(past,p);
  vec2 driftLocal=vec2(history.w,-history.y)*.026;
  vec4 inherited=texture(past,.5+(p-.5)*.952+driftLocal);
  vec4 a=texture(field,p-dx),b=texture(field,p+dx);
  vec4 c=texture(field,p-dy),d=texture(field,p+dy);
  vec4 corners=texture(field,p+dx+dy)+texture(field,p+dx-dy)
              +texture(field,p-dx+dy)+texture(field,p-dx-dy);
  vec2 drift=vec2((d.y-c.y)+(d.x-c.x)*.13,(a.y-b.y)+(a.x-b.x)*.13);
  vec4 s=texture(field,p+drift*flow*.44/size);
  vec4 lap=(4.*(a+b+c+d)+corners)*.05-s;
  vec4 h=tanh(1.65*history+.76*inherited)*variation;
  float climate=tanh(variation*(4.*local.x+2.*local.z+.67*inherited.x-.51*history.z+1.4*inherited.w));
  float births=tanh(variation*(4.*local.y+local.z+1.6*inherited.z+.8*history.x-1.7*inherited.y));
  mat4 rates=mat4(
    .064+.013*h.z+.018*births,.011+.003*births,.009*h.x,.0016,
    -.085,-.012+.003*h.w,-.011,.002*h.x,
    .008*h.z,.002*h.z,.098+.021*h.x-.026*h.y+.034*climate,.027,
    .015,-.003,-.195,-.036+.007*h.y);
  vec4 reaction=rates*s;
  reaction.xz-=vec2(.073,.176)*s.xz*s.xz*s.xz;
  reaction.xz+=.003*h.yw;
  reaction.x+=.003*climate+.002*births+.012*(noise(p*size*.019)-.5);
  reaction.z+=.005*births+.007*(noise(uv*size*.41)-.5);
  reaction.x+=.007*h.z*h.z-.003;
  vec4 next=s+lap*vec4(.26-.13*births,.88,.092-.036*climate,.90)+reaction;
  if(brush.z>0.){
    vec2 v=(uv-brush.xy)*size/min(size.x,size.y);
    float paint=exp(-dot(v,v)*780.)*brush.z;
    next=mix(next,vec4(.9,-.18,-.84,.22),paint);
  }
  frag=clamp(next,vec4(-1.3),vec4(1.3));
}`;

export const display = header + `
uniform sampler2D past;
uniform float hue, richness;
void main(){
  vec4 s=texture(field,uv);
  vec4 h=texture(past,uv);
  vec4 ancestor=texture(past,.5+(uv-.5)*.89);
  vec4 change=s-h;
  float v=dot(s,vec4(.35,.73,.27,-.49));
  float shell=exp(-85.*s.x*s.x);
  float core=dot(change,vec4(.53,.27,-.48,.46));
  float edge=exp(-105.*(s.x+.115)*(s.x+.115));
  float veins=sin(19.*v+3.4*s.z+4.*h.y)+.33*sin(58.*v-6.*s.z);
  float elevation=v+.048*shell+.017*veins+.009*sin(v*58.);
  vec2 tilt=vec2(dFdx(elevation),dFdy(elevation));
  vec3 n=normalize(vec3(tilt*min(size.x,size.y)*.034,1.));
  float light=dot(n,normalize(vec3(-.48,.57,.87)));
  vec3 ink=vec3(
    dot(h,vec4(1.2,-.48,.37,1.44)),
    dot(h,vec4(-.95,1.3,-.63,-.31)),
    dot(h,vec4(.21,-1.91,1.17,-.41)));
  vec3 r=ground(uv);
  vec3 hueFields=ink+ancestor.zxy*.66+ancestor.wyz*.59+r*1.67;
  vec3 signal=sin(2.6*hueFields+vec3(s.z-s.y,s.w+s.x,-s.x-s.w)*1.17+seed*7.+vec3(.3,.74,1.41));
  signal+=.63*cos(r.yzx*3.4+2.7*ancestor.yzx+4.1*vec3(s.y,-s.w,change.z)+vec3(0.,2.1,4.2));
  float lum=.57+.315*sin(6.*v+core*2.+veins*.5)+.18*cos(12.*core+4.*s.y);
  vec3 chroma=signal-dot(signal,vec3(.29,.55,.16));
  vec3 axis=normalize(vec3(1.));
  chroma=chroma*cos(hue)+cross(axis,chroma)*sin(hue)+axis*dot(axis,chroma)*(1.-cos(hue));
  float pigmentNoise=noise(uv*size*.29+change.xz*6.)-.5;
  float pigmentDensity=.72+.27*cos(4.*core+2.4*r.y)+.22*pigmentNoise;
  vec3 pigment=lum+chroma*.19*pigmentDensity*richness;
  pigment+=.13*pigmentNoise*(.25+abs(core));
  pigment=mix(pigment,vec3(.035),edge*.77);
  pigment+=shell*.21;
  vec3 color=pigment*(.84+.31*light)+.25*pow(max(0.,light),21.);
  color+=.064*(hash(gl_FragCoord.xy)-.5);
  frag=vec4(color,1.);
}`;
