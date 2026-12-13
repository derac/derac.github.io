import {createKeyClicks} from './key-clicks-a3064e88999fad86.js';
async function loadScore(context,file="gibson-techno.ogg"){
 const response=await fetch(`${new URL('../../',import.meta.url).href}assets/audio/${file}`);
 if(!response.ok)throw new Error('Score could not load');
 return context.decodeAudioData(await response.arrayBuffer());
}
// One source persists across arrival, mute and rate changes. Loading/decoding
// happens asynchronously so the first interaction never synthesizes the score.
export function createSound(onFailure=()=>{},{loadBuffer=loadScore,loadPasses=loadScore,createClicks=createKeyClicks}={}){
 let context,source,gain,loading,keys,effectGain,effectsUsed=false,enabled=false,disposed=false;
 let passLoad,passBuffer,passes,passGain;
 function stopFlight(){
  if(!passes)return;
  const player=passes,level=passGain;
  passes=passGain=null;
  player.onended=()=>{player.disconnect();level?.disconnect();};
  level?.gain.setTargetAtTime(0,context.currentTime,.008);
  try{player.stop(context.currentTime+.05);}catch{player.disconnect();level?.disconnect();}
 }
 function automate(player,{duration,values}){
   if(!context||!player)return;
   const param=player.playbackRate,now=context.currentTime;
   try{
    // Interruptible linear segments approximate the same eased visual curve.
    // setValueCurveAtTime rejects a new curve overlapping an in-flight curve.
    param.cancelScheduledValues(now);
    param.setValueAtTime(values[0],now);
    if(duration>0)for(let i=1;i<values.length;i++)param.linearRampToValueAtTime(values[i],now+duration*i/(values.length-1));
   }catch{
    // Rate automation failure must never change the user's mute preference.
    try{param.cancelScheduledValues(now);param.setValueAtTime(values.at(-1),now);}catch{}
   }
  }
 // Begin decoding alongside the score. A first click should not have to
 // wait for the stereo keyboard recording to download.
 function prepareEffects(){
  if(keys)return;
  try{
   effectGain=context.createGain();
   effectGain.gain.value=.7;
   effectGain.connect(context.destination);
   keys=createClicks(context,effectGain);
  }catch{/* Optional effects must not block the score. */}
 }
 function fail(){enabled=false;onFailure();}
 return {
  get running(){return context?.state==='running';},
  async enable(value,rate=1){
   if(disposed)return false;
   enabled=value;
   if(!value)stopFlight();
   if(effectsUsed && !value)effectGain.gain.setTargetAtTime(0,context.currentTime,.01);
   try{
    if(value&&!context){
     context=new AudioContext();gain=context.createGain();gain.gain.value=0;gain.connect(context.destination);
    }
    if(!context)return false;
    // Invoke resume in the click's call stack, before waiting for the asset.
    const resumed=value?context.resume():Promise.resolve();
    if(value)prepareEffects();
    if(value&&!loading){
     loading=loadBuffer(context).then(buffer=>{
      if(disposed)return;
      source=context.createBufferSource();source.buffer=buffer;source.loop=true;
      source.playbackRate.value=rate;source.connect(gain);source.start();
     }).catch(error=>{loading=null;throw error;});
    }
    await Promise.all([resumed,loading]);
    if(!disposed)gain.gain.setTargetAtTime(enabled?.7:0,context.currentTime,.06);
    return enabled;
   }catch(error){
    if(error?.name==='NotAllowedError')return enabled;
    fail();return false;
   }
  },
  cue(kind,terminal){
   if(!enabled||!context||disposed)return;
   if((terminal||kind==='hover')&&context.state!=='running')return;
   try{
    if(!keys)return;
    effectsUsed=true;
    effectGain.gain.setTargetAtTime(.7,context.currentTime,.01);Promise.resolve(keys.play(kind,terminal)).catch(()=>{});
   }catch{/* Optional feedback must never interrupt navigation or the score. */}
  },
  // Loading can finish well after the click. Start from the current
  // picture time on a live frame, never from a stale decode callback.
  followFlight(seconds,clock){
   if(!enabled||disposed||!context||passes||context.state!=='running')return;
   if(!passLoad){
    passLoad=loadPasses(context,'gibson-passes.ogg').then(buffer=>{
     if(!disposed)passBuffer=buffer;
    }).catch(()=>{}); // Optional sound design cannot block the intro.
   }
   if(!passBuffer||seconds>=passBuffer.duration)return;
   try{
    passes=context.createBufferSource();passes.buffer=passBuffer;
    passGain=context.createGain();passGain.gain.value=0;
    passes.connect(passGain);passGain.connect(gain);
    automate(passes,clock.automation());
    passes.start(0,seconds);
    passGain.gain.setTargetAtTime(1,context.currentTime,.012);
   }catch{stopFlight();passBuffer=null;}
  },
  stopFlight,
  rate(schedule){
   automate(source,schedule);
   automate(passes,schedule);
  },
  async suspend(hidden){try{if(context){if(hidden)await context.suspend();else await context.resume();}}catch{fail();}},
  dispose(){disposed=true;stopFlight();keys?.dispose();source?.stop();context?.close().catch(()=>{});},
 };
}
