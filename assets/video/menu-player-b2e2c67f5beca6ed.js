import {createSound} from './sound-caa519379da28ab1.js';
import {installAudioStart} from './audio-start-99e71e80e6ca4ddc.js';

export function startMenu(keys,motion){
 if(document.body.dataset.audioInitialized)return;
 document.body.dataset.audioInitialized='true';
 const audio=createSound();

 const still=document.querySelector('img.world');
 let loop, origin=performance.now();
 function background(){
  if(motion.matches){
   if(loop?.isConnected)loop.replaceWith(still);
   loop=null;
   return;
  }
  if(loop)return;
  const image=new Image();
  loop=image;
  image.className='world';
  image.alt='';
  image.onload=()=>{
   if(image!==loop || motion.matches)return;
   still.replaceWith(image);
   origin=performance.now();
   schedule();
  };
  image.onerror=()=>{if(image===loop)loop=null;};
  image.src=still.dataset.loop;
 }
 function activate(){
  motion.addEventListener('change',background);
  requestAnimationFrame(background);
 }
 if(document.readyState==='complete')activate();
 else window.addEventListener('load',activate,{once:true});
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
