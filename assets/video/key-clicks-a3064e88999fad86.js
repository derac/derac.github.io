// Delay the first strong reflection so the wall flutter swells in clearly.
// The quieter replies spread apart and lose treble across the aisle.
export function aisleEcho(mono,rate){
 const length=mono.length+Math.ceil(rate*2.6);
 return [-1,1].map(side=>{
  const out=new Float32Array(length);
  for(let i=0;i<mono.length;i++)out[i]=mono[i]*.82;
  for(const [seconds,spread,gain,hz] of [
   [.148,.006,.54,4300],[.308,-.010,.39,3400],[.461,.014,.27,2700],
   [.633,-.020,.17,2200],[.818,.023,.095,1900],
  ]){
   const delay=Math.round(rate*(seconds+side*spread));
   const cutoff=1-Math.exp(-2*Math.PI*hz/rate);
   let low=0;
   for(let i=0;i<mono.length+64;i++){
    low+=cutoff*((mono[i]??0)-low);
    out[i+delay]+=low*gain;
   }
  }
  // The diffuse tail starts behind the ticks. Damping acts on each
  // round trip, leaving the first wall reflections crisp.
  const tail=new Float32Array(length);
  for(const seconds of [.0731,.0817,.0967,.1093,.1291,.1523]){
   const n=Math.round(rate*(seconds+side*.0023));
   const feedback=Math.pow(.001,n/(rate*2.85));
   const damping=1-Math.exp(-2*Math.PI*4300/rate);
   const delay=new Float32Array(n);
   let low=0;
   for(let i=n;i<length;i++){
    const j=i%n;
    low+=damping*((mono[i-n]??0)+feedback*delay[j]-low);
    delay[j]=low;
    tail[i]+=low*.24;
   }
  }
  for(const seconds of [.0137,.0193,.0277]){
   const delay=new Float32Array(Math.round(rate*(seconds+side*.0011)));
   for(let i=0;i<length;i++){
    const j=i%delay.length,reflected=delay[j]-.57*tail[i];
    delay[j]=tail[i]+.57*reflected;
    tail[i]=reflected;
   }
  }
  for(let i=0;i<length;i++)out[i]+=tail[i];
  return out;
 });
}

// The user's keys include their own room return. Only the short electronic
// panel recordings go through the longer, directional aisle reflections.
export function createKeyClicks(context,output){
 let disposed=false,index=0,lastHover=-Infinity;
 async function load(name){
  const response=await fetch(`${new URL('../../',import.meta.url).href}assets/audio/cut1/${name}.wav`);
  if(!response.ok)throw new Error('Sound unavailable: '+name);
  return context.decodeAudioData(await response.arrayBuffer());
 }
 const strokes=[1,2,3].map(i=>load('stroke-'+i).catch(()=>null));
 const panels=[1,2,3].map(async i=>{
  const dry=await load('panel-'+i);
  const echoes=aisleEcho(dry.getChannelData(0),context.sampleRate);
  const aisle=context.createBuffer(2,echoes[0].length,context.sampleRate);
  echoes.forEach((channel,i)=>aisle.getChannelData(i).set(channel));
  return aisle;
 }).map(promise=>promise.catch(()=>null));
 return {
  async play(kind,terminal){
   const now=context.currentTime;
   if(kind==='hover'&&now-lastHover<.09)return;
   if(kind==='hover')lastHover=now;
   const sample=await (terminal?panels[terminal.sample]:strokes[index++%strokes.length]);
   if(disposed||!sample||context.currentTime-now>(terminal?.12:.3))return;
   const source=context.createBufferSource(),level=context.createGain();
   source.buffer=sample;
   source.playbackRate.value=terminal?.speed??(kind==='hover'?1.04:.96);
   level.gain.value=terminal?.level??(kind==='hover'?.125:.255);
   const pan=terminal && context.createStereoPanner?.();
   if(pan){
    pan.pan.value=terminal.pan;
    source.connect(pan);pan.connect(level);
   }else source.connect(level);
   level.connect(output);
   source.onended=()=>{source.disconnect();pan?.disconnect();level.disconnect();};
   source.start();
  },
  dispose(){disposed=true;},
 };
}
