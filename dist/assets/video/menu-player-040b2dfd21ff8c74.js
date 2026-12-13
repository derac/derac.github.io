import {createSound} from './sound-ba23ef0525829edb.js';
import {installAudioStart} from './audio-start-761d805329a64f32.js';
// Navigation and hover are native HTML/CSS. JavaScript only owns audio lifecycle.
export function startMenu(keys=[]){
 if(document.body.dataset.audioInitialized)return;
 document.body.dataset.audioInitialized='true';
 const audio=createSound();
 // Follow the captured directory's eight-second loop. Vary which
 // electronic bursts carry so an identical sequence doesn't repeat indefinitely.
 const origin=performance.now();
 let timer;
 function schedule(){
  clearTimeout(timer);
  if(document.hidden || !keys.length)return;
  const phase=(performance.now()-origin)%8000;
  const key=keys.find(k=>k.time*1000>phase)??keys[0];
  const delay=(key.time*1000-phase+8000)%8000;
  timer=setTimeout(()=>{
   if(!document.hidden && audio.running && Math.random()<.77)audio.cue('terminal',key);
   schedule();
  },Math.ceil(delay)+1);
 }
 schedule();
 const stopAudioStart=installAudioStart(()=>{if(!audio.running)return audio.enable(true);});
 document.addEventListener('pointerover',event=>{const link=event.target.closest('a');if(link&&!link.contains(event.relatedTarget))audio.cue('hover');});
 document.addEventListener('focusin',event=>{if(event.target.matches('a:focus-visible'))audio.cue('hover');});
 document.addEventListener('click',event=>{if(event.target.closest('a'))audio.cue('click');});
 document.addEventListener('visibilitychange',()=>{audio.suspend(document.hidden);schedule();});
 window.addEventListener('pageshow',event=>{if(event.persisted){audio.suspend(document.hidden);schedule();}});
 window.addEventListener('pagehide',event=>{clearTimeout(timer);if(event.persisted)audio.suspend(true);else{stopAudioStart();audio.dispose();}});
}
