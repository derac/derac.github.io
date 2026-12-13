import { vertex, initial, remember, evolve, display } from './paint.mjs';

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false, powerPreference:'low-power'});
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('Float rendering unavailable');

  function shader(type, source) {
    const id = gl.createShader(type);
    gl.shaderSource(id, source);
    gl.compileShader(id);
    if (!gl.getShaderParameter(id, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(id));
    return id;
  }
  const shape = shader(gl.VERTEX_SHADER, vertex);
  function program(source) {
    const id = gl.createProgram();
    gl.attachShader(id, shape);
    gl.attachShader(id, shader(gl.FRAGMENT_SHADER, source));
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
    const keys = ['size','seed','past','flow','variation','phase','brush','hue','richness'];
    const uniforms = Object.fromEntries(keys.map(key => [key,gl.getUniformLocation(id,key)]));
    return () => {
      gl.useProgram(id);
      gl.uniform2f(uniforms.size, canvas.width, canvas.height);
      gl.uniform1f(uniforms.seed, seed);
      return uniforms;
    };
  }
  const init = program(initial), store = program(remember), step = program(evolve), color = program(display);
  let current, next, memory, older, seed = .47, age = 0, fence;

  function target(w,h,previous) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Surface unavailable');
    if(previous){
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous.buffer);
      gl.blitFramebuffer(0,0,previous.w,previous.h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.LINEAR);
      gl.deleteFramebuffer(previous.buffer);
      gl.deleteTexture(previous.texture);
    }
    return {texture,buffer,w,h};
  }

  function resize(w,h) {
    if(current && canvas.width===w && canvas.height===h)return;
    canvas.width=w;
    canvas.height=h;
    current=target(w,h,current);
    next=target(w,h,next);
    const mw=Math.max(1,w>>2), mh=Math.max(1,h>>2);
    memory=target(mw,mh,memory);
    older=target(mw,mh,older);
  }
  function draw(dst) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst?.buffer??null);
    gl.viewport(0,0,dst?.w??canvas.width,dst?.h??canvas.height);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function reset(value) {
    seed=value;
    age=0;
    init();
    draw(current);
    draw(memory);
  }
  function bind(slot,surface) {
    gl.activeTexture(gl.TEXTURE0+slot);
    gl.bindTexture(gl.TEXTURE_2D,surface.texture);
  }
  function render(iterations, {hue,richness,flow,variation,brush}) {
    const busy = fence && gl.getSyncParameter(fence,gl.SYNC_STATUS) === gl.UNSIGNALED;
    if(fence)gl.deleteSync(fence);
    if(busy && !brush[2])iterations=0;
    bind(0,current);
    bind(1,memory);
    for(let i=0;i<iterations;i++){
      if(age%6===5){
        const capture=store();
        gl.uniform1i(capture.past,1);
        gl.uniform1f(capture.flow,flow);
        draw(older);
        [memory,older]=[older,memory];
        bind(1,memory);
      }
      const u=step();
      gl.uniform1i(u.past,1);
      gl.uniform1f(u.flow,flow);
      gl.uniform1f(u.variation,variation);
      gl.uniform3fv(u.brush,brush);
      gl.uniform1f(u.phase,age++*.0014);
      draw(next);
      [current,next]=[next,current];
      bind(0,current);
    }
    const u=color();
    gl.uniform1i(u.past,1);
    gl.uniform1f(u.hue,hue);
    gl.uniform1f(u.richness,richness);
    draw(null);
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    return busy;
  }
  return {resize,reset,render};
}
