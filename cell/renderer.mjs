import { vertex, initial, evolve, display } from './paint.mjs';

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
    const keys = ['size','seed','past','flow','variation','brush','ink'];
    const uniforms = Object.fromEntries(keys.map(key => [key,gl.getUniformLocation(id,key)]));
    return () => {
      gl.useProgram(id);
      gl.uniform2f(uniforms.size, canvas.width, canvas.height);
      gl.uniform1f(uniforms.seed, seed);
      return uniforms;
    };
  }
  const init = program(initial), step = program(evolve), color = program(display);
  let ring = [], seed = .47, fence;

  function target() {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,canvas.width,canvas.height);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Surface unavailable');
    return { texture, buffer };
  }

  // Linear blit resizes all time slices together, including the lagged sample.
  function resize(width,height) {
    if (ring.length && canvas.width === width && canvas.height === height) return;
    const w = canvas.width, h = canvas.height;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0,0,width,height);
    const old = ring;
    ring = [target(),target(),target()];
    old.forEach(({buffer,texture},i) => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,buffer);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,ring[i].buffer);
      gl.blitFramebuffer(0,0,w,h,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.LINEAR);
      gl.deleteFramebuffer(buffer);
      gl.deleteTexture(texture);
    });
  }
  function draw(buffer) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function reset(value) {
    seed = value;
    init();
    draw(ring[0].buffer);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ring[0].buffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,ring[1].buffer);
    const w = canvas.width, h = canvas.height;
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  }
  function bind(slot,surface) {
    gl.activeTexture(gl.TEXTURE0+slot);
    gl.bindTexture(gl.TEXTURE_2D,surface.texture);
  }
  function render(iterations, { ink, flow, variation, brush }) {
    const busy = fence && gl.getSyncParameter(fence,gl.SYNC_STATUS) === gl.UNSIGNALED;
    if (fence) gl.deleteSync(fence);
    // Drop work when a previous frame is still queued instead of building latency.
    if (busy && iterations && !brush[2]) iterations = 0;
    const u = step();
    gl.uniform1i(u.past,1);
    gl.uniform1f(u.flow,flow);
    gl.uniform1f(u.variation,variation);
    gl.uniform3fv(u.brush,brush);
    for (let i=0;i<iterations;i++) {
      bind(0,ring[0]);
      bind(1,ring[1]);
      const next = ring.pop();
      draw(next.buffer);
      ring.unshift(next);
    }
    bind(0,ring[0]);
    gl.uniform1i(color().ink,ink);
    draw(null);
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    return busy;
  }
  return { resize, reset, render };
}
