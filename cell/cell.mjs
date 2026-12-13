import { Cadence } from './cadence.mjs';
import { createRenderer } from './renderer.mjs';

const $ = id => document.getElementById(id);
const canvas = $('painting');
const clock = new Cadence();
const params = { ink:0, variation:1, flow:.77, brush:[0,0,0] };
let painting, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let dirty = true, maxPixels, pointer, lastFPS;

function fit() {
  const ratio = innerWidth / Math.max(1,innerHeight);
  maxPixels = Math.min(2200000 * Math.sqrt(30/clock.target), innerWidth * innerHeight * devicePixelRatio ** 2, 4096 ** 2 / Math.max(ratio,1/ratio));
  const pixels = Math.min(clock.pixels,maxPixels);
  const w = Math.max(1,Math.round(Math.sqrt(pixels*ratio)));
  const h = Math.max(1,Math.round(Math.sqrt(pixels/ratio)));
  painting.resize(w,h);
  dirty = true;
  report();
}
function report() {
  const rate = playing ? (lastFPS ? lastFPS.toFixed(1)+' fps' : 'Tuning…') : 'Paused';
  $('meter').value = rate+'  ·  '+canvas.width+' × '+canvas.height;
}
function pause(value) {
  playing = !value;
  const label = playing ? 'Pause' : 'Play';
  $('play').title = label+' (Space)';
  $('play').setAttribute('aria-label',label);
  $('symbol').setAttribute('d', playing ? 'M8 5v14M16 5v14' : 'M7 5l11 7-11 7z');
  clock.reset();
  report();
}
function frame(now) {
  if (document.hidden || !painting) return;
  if (dirty || (playing && clock.tick(now))) {
    const busy = painting.render(playing ? clock.iterations() : Number(params.brush[2]>0),params);
    dirty = false;
    if (pointer === undefined) params.brush[2] = 0;
    if (playing) {
      const previous = clock.pixels;
      const fps = clock.sample(now,busy,maxPixels);
      if (fps) {
        lastFPS = fps;
        if (previous !== clock.pixels) fit();
        else report();
      }
    }
  }
  if (playing) request();
}
let pending = false;
function request() {
  if (!pending) {
    pending = true;
    requestAnimationFrame(now => {
      pending = false;
      try { frame(now); } catch (error) { fallback(error); }
    });
  }
}
function refresh() { dirty = true; request(); }
function fallback(error) {
  console.warn(error);
  painting = null;
  canvas.hidden = document.querySelector('main').hidden = true;
  $('fallback').hidden = false;
}
function start() {
  painting = createRenderer(canvas);
  fit();
  painting.reset(.47);
  pause(!playing);
  refresh();
  canvas.onwebglcontextlost = () => fallback('WebGL context lost');
  window.addEventListener('resize', () => {
    if (!painting) return;
    clock.reset();
    clock.limit = undefined;
    fit();
    refresh();
  });
  document.addEventListener('visibilitychange', () => { clock.reset(); refresh(); });
  $('play').onclick = () => { pause(playing); refresh(); };
  $('seed').onclick = () => { painting.reset(Math.random()*32); refresh(); };
  $('ink').onchange = event => {
    params.ink = event.target.selectedIndex;
    const stops = ['#163980,#d9eeff,#fb9c04','#532361,#ff5759,#8ce9cf','#145b4a,#a2daa2,#d2dc37','#000,#888,#fff'];
    document.querySelector('.ink span').style.background = 'linear-gradient(130deg,'+stops[params.ink]+')';
    refresh();
  };
  $('tune').onclick = () => {
    $('settings').hidden = !$('settings').hidden;
    $('tune').setAttribute('aria-expanded',String(!$('settings').hidden));
  };
  for (const key of ['flow','variation']) $(key).oninput = () => {
    params[key] = +$(key).value;
    clock.limit = undefined;
  };
  $('target').oninput = () => {
    $('goal').value = $('target').value+' fps';
    $('target').setAttribute('aria-valuetext',$('goal').value);
  };
  $('target').onchange = () => {
    clock.retune(+$('target').value);
    lastFPS = null;
    fit();
    refresh();
  };
  function stir(event) {
    if (pointer !== event.pointerId) return;
    params.brush = [event.clientX/innerWidth, 1-event.clientY/innerHeight, .64];
    if (!playing) refresh();
  }
  canvas.onpointerdown = event => {
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    stir(event);
  };
  canvas.onpointermove = stir;
  canvas.onlostpointercapture = event => { if (pointer === event.pointerId) pointer = undefined; };
  $('save').onclick = () => {
    painting.render(0,params);
    canvas.toBlob(blob => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cell-'+Date.now()+'.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href),30000);
    });
  };
  window.addEventListener('keydown', e => {
    if (!painting || e.repeat || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') ||
        e.target.matches('input,select,a') || (e.code==='Space' && e.target.matches('button'))) return;
    const action = {Space:'play',KeyR:'seed',KeyS:'save'}[e.code];
    if (action) { e.preventDefault(); $(action).click(); }
  });
}
try { start(); } catch (error) { fallback(error); }
