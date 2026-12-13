const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const displays=[];
function canvas(){
  const surface=document.createElement('canvas');
  surface.setAttribute('aria-hidden','true');
  return surface;
}
function scope(ctx,width,height,t) {
  const cx=width/2, cy=height/2;
  ctx.lineWidth=1;
  for(let row=0;row<9;row++){
    const z=row/8;
    ctx.beginPath();
    for(let i=0;i<=54;i++){
      const u=i/54;
      const x=(u-.5)*(width-4);
      const wave=Math.sin(8*u-z*3.5+t)*Math.sin(5*u+t*.58+z);
      const y=.44*(z-.5)-.29*wave*Math.sin(Math.PI*u);
      ctx.lineTo(cx+x,cy+y*height);
    }
    ctx.strokeStyle=row===3?'#ca9dff':'rgba(114,255,201,'+(.23+.65*z)+')';
    ctx.stroke();
  }
}

function panel(node){
  const lines=node.matches('h2') ? [...node.childNodes].map(n=>n.textContent.trim()).filter(Boolean) : [node.textContent.trim()];
  if(!lines.length)return;
  const face=canvas(), master=canvas();
  const g=face.getContext('2d'), p=master.getContext('2d');
  if(!g || !p)return;
  const title=node.matches('h1,.brand span'), poster=node.matches('h2');
  const item={};
  function resize(){
    const box=node.getBoundingClientRect();
    if(box.width<2 || box.height<2)return;
    const d=poster?Math.min(1,920/box.width):1.7;
    const w=Math.ceil(box.width*d),h=Math.ceil(box.height*d);
    face.width=master.width=w;
    face.height=master.height=h;
    const row=h/lines.length;
    const padding=title&&w>h*3.05?Math.min(w*.23,h*1.15):0;
    const fontSize=Math.min(row*(poster?1.03:.74),poster?220:35);
    p.font='700 '+fontSize+'px Syncopate, sans-serif';
    p.textBaseline='middle';
    const length=Math.max(...lines.map(line=>p.measureText(line.toUpperCase()).width));
    const edge=Math.max(2,fontSize*.11);
    const scale=(w-padding-2*edge)/length;
    p.save();
    p.translate(padding+edge,0);
    p.scale(scale,1);
    for(const [i,line] of lines.entries()){
      const y=(i+.53)*row;
      const label=line.toUpperCase();
      const glow=poster&&i===0?'#c9ffed':'#68ffc7';
      p.fillStyle='#c572dbaa';p.fillText(label,-fontSize*.047,y);
      p.fillStyle='#449aff9e';p.fillText(label,fontSize*.054,y);
      p.shadowBlur=fontSize*.23;p.shadowColor=glow;
      const fill=p.createLinearGradient(0,y-fontSize*.42,0,y+fontSize*.4);
      fill.addColorStop(0,'#eefff6');fill.addColorStop(.52,glow);fill.addColorStop(1,'#22c5a3');
      p.fillStyle=fill;p.fillText(label,0,y);
      p.shadowBlur=0;
    }
    p.restore();
    item.draw=t=>{
      g.clearRect(0,0,w,h);
      g.drawImage(master,0,0);
      if(padding){
        g.save();
        scope(g,padding*.92,h,t*1.35);
        g.restore();
      }
      const y=Math.floor((t*17+h*.64)%h);
      if(!reduce.matches && y+2<h){
        g.drawImage(master,0,y,w,2,Math.sin(t*9)*1.35,y,w,2);
      }
      g.globalCompositeOperation='destination-out';
      g.fillStyle='#0004';
      for(let i=1;i<h;i+=poster?3:4)g.fillRect(0,i,w,1);
      g.globalCompositeOperation='source-over';
    };
    item.draw(0);
    node.classList.add('phosphor');
  }
  face.className='readout';
  node.append(face);
  new ResizeObserver(resize).observe(node);
  document.fonts.ready.then(resize);
  displays.push(item);
  resize();
}
for(const node of document.querySelectorAll('.path a,.path h1,.poster h2,header.slab h1,.topbar .brand span,.top .brand h1'))panel(node);
let timer;
function paint(){
  clearTimeout(timer);
  if(document.hidden)return;
  const t=performance.now()*.001;
  for(const d of displays)d.draw?.(t);
  if(!reduce.matches)timer=setTimeout(paint,85);
}
reduce.addEventListener('change',paint);
document.addEventListener('visibilitychange',paint);
paint();
