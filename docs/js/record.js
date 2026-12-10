// Draws the spinning record animation in the "Listen" section.
// index.html starts it with: initFWRecord(document.getElementById("record-canvas"))

function initFWRecord(cv){
"use strict";
const ctx=cv.getContext("2d");

const O={ trio:true, rpm33:true, tilt:1.00, spec:0.75, glow:0.38, grain:true, light:true };

let W=0,H=0,DPR=1;

const SPECTRUM=[
  [0.000,"255,0,255",0.00],
  [0.014,"255,0,255",0.55],
  [0.030,"120,0,255",0.62],
  [0.046,"0,80,255",0.60],
  [0.064,"0,255,255",0.55],
  [0.082,"0,255,120",0.42],
  [0.100,"255,255,0",0.26],
  [0.124,"255,120,0",0.00]
];

function buildBody(R){
  const s=Math.ceil(R*2)+4, c=document.createElement("canvas");
  c.width=c.height=s; const x=c.getContext("2d");
  x.translate(s/2,s/2);

  const g=x.createRadialGradient(0,0,R*0.08,0,0,R);
  g.addColorStop(0,"#17131c"); g.addColorStop(.42,"#0d0a13");
  g.addColorStop(.86,"#0a0710"); g.addColorStop(1,"#06040b");
  x.beginPath(); x.arc(0,0,R,0,7); x.fillStyle=g; x.fill();

  const inner=R*0.345, outer=R*0.982;
  for(let r=inner;r<outer;r+=1.25){
    const n=Math.sin(r*0.31)*0.5+Math.sin(r*1.7)*0.5;
    x.beginPath(); x.arc(0,0,r,0,7);
    x.strokeStyle=`rgba(255,255,255,${(0.030+0.026*n).toFixed(4)})`;
    x.lineWidth=0.7; x.stroke();
    x.beginPath(); x.arc(0,0,r+0.62,0,7);
    x.strokeStyle="rgba(0,0,0,0.55)"; x.lineWidth=0.55; x.stroke();
  }
  const bands=[0.40,0.525,0.63,0.725,0.815,0.90];
  for(const b of bands){
    const r=R*b;
    x.beginPath(); x.arc(0,0,r,0,7);
    x.strokeStyle="rgba(0,0,0,0.75)"; x.lineWidth=R*0.012; x.stroke();
    x.beginPath(); x.arc(0,0,r-R*0.008,0,7);
    x.strokeStyle="rgba(255,255,255,0.055)"; x.lineWidth=0.9; x.stroke();
  }
  x.beginPath(); x.arc(0,0,R*0.995,0,7);
  x.strokeStyle="rgba(255,255,255,.16)"; x.lineWidth=1.1; x.stroke();
  x.beginPath(); x.arc(0,0,R*0.962,0,7);
  x.strokeStyle="rgba(0,0,0,.7)"; x.lineWidth=R*0.02; x.stroke();
  return c;
}

function buildMarks(R,seed){
  const s=Math.ceil(R*2)+4, c=document.createElement("canvas");
  c.width=c.height=s; const x=c.getContext("2d");
  x.translate(s/2,s/2);
  const rnd=i=>{const v=Math.sin(i*127.1+seed*311.7)*43758.5453; return v-Math.floor(v);};
  for(let i=0;i<130;i++){
    const r=R*(0.37+rnd(i)*0.60);
    const a0=rnd(i*3.1)*6.283, len=(0.02+rnd(i*7.7)*0.16);
    x.beginPath(); x.arc(0,0,r,a0,a0+len);
    x.strokeStyle=`rgba(255,255,255,${(0.03+rnd(i*5.5)*0.10).toFixed(3)})`;
    x.lineWidth=0.5+rnd(i*2.3)*0.7; x.stroke();
  }
  for(let i=0;i<3;i++){
    const a=rnd(i*13.3)*6.283;
    x.save(); x.rotate(a);
    x.beginPath(); x.moveTo(R*0.4,0); x.lineTo(R*0.95,0);
    x.strokeStyle="rgba(255,255,255,.07)"; x.lineWidth=0.7; x.stroke();
    x.restore();
  }
  return c;
}

let logoImg=null, logoReady=false;
function getLogoImg(){
  if(!logoImg){
    logoImg=new Image();
    logoImg.onload=()=>{ logoReady=true; layout(); if(!running) render(0); };
    logoImg.src="assets/logo-mark.png";
  }
  return logoImg;
}

function buildLabel(R,hue){
  const LR=R*0.335, s=Math.ceil(LR*2)+4, c=document.createElement("canvas");
  c.width=c.height=s; const x=c.getContext("2d");
  x.translate(s/2,s/2);
  x.beginPath(); x.arc(0,0,LR,0,7); x.fillStyle=hue; x.fill();
  x.beginPath(); x.arc(0,0,LR*0.97,0,7);
  x.strokeStyle="rgba(0,0,0,.28)"; x.lineWidth=1; x.stroke();
  x.fillStyle="#000"; x.textAlign="center"; x.textBaseline="middle";
  const img=getLogoImg();
  if(logoReady){
    const lw=LR*1.55, lh=lw*(img.height/img.width);
    x.drawImage(img,-lw/2,-LR*0.42-lh/2,lw,lh);
  }else{
    x.font=`700 ${(LR*0.4).toFixed(1)}px Anton, Impact, sans-serif`;
    x.fillText("4FW",0,-LR*0.42);
  }
  x.font=`700 ${(LR*0.135).toFixed(1)}px "Courier Prime", monospace`;
  x.fillText("FOURTH FLOOR WALKUP",0,LR*0.30);
  x.fillText("33⅓ · SIDE A",0,LR*0.52);
  x.beginPath(); x.arc(0,0,LR*0.085,0,7); x.fillStyle="#05000f"; x.fill();
  x.beginPath(); x.arc(0,0,LR*0.085,0,7);
  x.strokeStyle="rgba(0,0,0,.6)"; x.lineWidth=1.4; x.stroke();
  return c;
}

const bloomC=document.createElement("canvas"), bx=bloomC.getContext("2d");

function sheenLayer(rc,R,lightAng,intensity,specAmt){
  const cvs=rc.sheen, sx=cvs.getContext("2d");
  const SW=cvs.width, HW=SW/2;
  sx.setTransform(1,0,0,1,0,0);
  sx.clearRect(0,0,SW,SW);
  sx.save(); sx.translate(HW,HW);

  const p=new Path2D();
  p.arc(0,0,R*0.985,0,7);
  p.arc(0,0,R*0.345,0,7);
  sx.clip(p,"evenodd");

  const A=intensity, M=intensity*0.30;
  const cg=sx.createConicGradient(lightAng,0,0);
  cg.addColorStop(0.00,`rgba(255,255,255,${A.toFixed(3)})`);
  cg.addColorStop(0.06,`rgba(255,250,240,${M.toFixed(3)})`);
  cg.addColorStop(0.14,"rgba(255,255,255,0)");
  cg.addColorStop(0.36,"rgba(255,255,255,0)");
  cg.addColorStop(0.44,`rgba(255,250,240,${M.toFixed(3)})`);
  cg.addColorStop(0.50,`rgba(255,255,255,${A.toFixed(3)})`);
  cg.addColorStop(0.56,`rgba(255,250,240,${M.toFixed(3)})`);
  cg.addColorStop(0.64,"rgba(255,255,255,0)");
  cg.addColorStop(0.86,"rgba(255,255,255,0)");
  cg.addColorStop(0.94,`rgba(255,250,240,${M.toFixed(3)})`);
  cg.addColorStop(1.00,`rgba(255,255,255,${A.toFixed(3)})`);
  sx.fillStyle=cg; sx.fillRect(-HW,-HW,SW,SW);

  if(specAmt>0.01){
    const stops=[];
    for(const anchor of [0.0,0.5,1.0])
      for(const side of [-1,1])
        for(const [off,rgb,a] of SPECTRUM){
          const pos=anchor+side*off;
          if(pos>=0&&pos<=1) stops.push([pos,`rgba(${rgb},${(a*specAmt).toFixed(3)})`]);
        }
    stops.sort((q,r)=>q[0]-r[0]);
    const dg=sx.createConicGradient(lightAng,0,0);
    let prev=-1;
    for(const [pos,col] of stops){
      const q=pos<=prev?prev+1e-5:pos;
      if(q>1) break;
      dg.addColorStop(q,col); prev=q;
    }
    sx.globalCompositeOperation="screen";
    sx.fillStyle=dg; sx.fillRect(-HW,-HW,SW,SW);
    sx.globalCompositeOperation="source-over";
  }

  sx.globalCompositeOperation="destination-in";
  const rad=sx.createRadialGradient(0,0,R*0.30,0,0,R*0.99);
  rad.addColorStop(0,"rgba(0,0,0,0.20)");
  rad.addColorStop(0.55,"rgba(0,0,0,0.62)");
  rad.addColorStop(0.88,"rgba(0,0,0,1)");
  rad.addColorStop(1,"rgba(0,0,0,0.55)");
  sx.fillStyle=rad; sx.fillRect(-HW,-HW,SW,SW);
  sx.globalCompositeOperation="source-over";
  sx.restore();
  return cvs;
}

const LABELS=["#ff00ff","#00ffff","#ffff00"];
let recs=[];
function layout(){
  const u=Math.min(W,H);
  const defs = O.trio ? [
    {x:0.74,y:0.27,R:0.155,blur:5.0,dim:0.58,rev:1.0,ph:0.0,lab:1},
    {x:0.25,y:0.73,R:0.20,blur:2.6,dim:0.76,rev:0.83,ph:1.7,lab:2},
    {x:0.50,y:0.50,R:0.34,blur:0,dim:1.0,rev:1.0,ph:0.6,lab:0}
  ] : [
    {x:0.50,y:0.50,R:0.46,blur:0,dim:1.0,rev:1.0,ph:0.0,lab:0}
  ];
  recs=defs.map((d,i)=>{
    const R=Math.max(8,Math.round(u*d.R));
    const sheen=document.createElement("canvas");
    sheen.width=sheen.height=Math.ceil(R*2)+4;
    return {...d, R, sheen, ang:Math.random()*6.283,
      body:buildBody(R), marks:buildMarks(R,i+1), label:buildLabel(R,LABELS[d.lab])};
  });
}

function resize(){
  DPR=Math.min(2,window.devicePixelRatio||1);
  const r=cv.getBoundingClientRect();
  W=r.width; H=r.height;
  if(W<2||H<2) return;
  cv.width=Math.round(W*DPR); cv.height=Math.round(H*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  bloomC.width=Math.max(1,Math.round(W/4)); bloomC.height=Math.max(1,Math.round(H/4));
  layout();
  if(!running) render(0);
}

const grainC=document.createElement("canvas"); grainC.width=grainC.height=140;
(()=>{const g=grainC.getContext("2d"), d=g.createImageData(140,140);
 for(let i=0;i<d.data.length;i+=4){ const v=200+Math.random()*55;
   d.data[i]=d.data[i+1]=d.data[i+2]=v; d.data[i+3]=255; }
 g.putImageData(d,0,0);})();

const mouse={x:0.5,y:0.35,in:false};
cv.addEventListener("pointermove",e=>{const r=cv.getBoundingClientRect();
  mouse.x=(e.clientX-r.left)/r.width; mouse.y=(e.clientY-r.top)/r.height; mouse.in=true;});
cv.addEventListener("pointerleave",()=>mouse.in=false);

const supportsFilter=(()=>{ const c=document.createElement("canvas").getContext("2d");
  c.filter="blur(2px)"; return c.filter==="blur(2px)"; })();

let t=0;
function render(dt){
  const REV = O.rpm33 ? 1.8 : 60/45;

  ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle="#05000f"; ctx.fillRect(0,0,W,H);

  const heroX=W*0.50, heroY=H*0.50;
  const wash=ctx.createRadialGradient(heroX,heroY,0,heroX,heroY,Math.max(W,H)*0.62);
  wash.addColorStop(0,`rgba(120,0,140,${(0.22*O.glow).toFixed(3)})`);
  wash.addColorStop(0.45,`rgba(20,0,60,${(0.16*O.glow).toFixed(3)})`);
  wash.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=wash; ctx.fillRect(0,0,W,H);

  for(const rc of recs){
    const cx=W*rc.x, cy=H*rc.y + Math.sin(t*0.42+rc.ph)*H*0.012;
    rc.ang += (dt/REV)*6.283*rc.rev;

    let lightAng=-Math.PI/2;
    if(O.light&&mouse.in) lightAng=Math.atan2(mouse.y*H-cy,mouse.x*W-cx);

    ctx.save();
    if(rc.blur>0&&supportsFilter) ctx.filter=`blur(${rc.blur}px)`;
    ctx.globalAlpha=rc.dim;
    ctx.translate(cx,cy);
    ctx.scale(1,O.tilt);

    ctx.save(); ctx.translate(0,rc.R*0.055);
    ctx.beginPath(); ctx.arc(0,0,rc.R*0.995,0,7);
    ctx.fillStyle="rgba(0,0,0,.85)"; ctx.fill(); ctx.restore();

    ctx.drawImage(rc.body,-rc.body.width/2,-rc.body.height/2);

    ctx.save(); ctx.rotate(rc.ang);
    ctx.drawImage(rc.marks,-rc.marks.width/2,-rc.marks.height/2);
    ctx.drawImage(rc.label,-rc.label.width/2,-rc.label.height/2);
    ctx.restore();

    const beat=0.82+0.18*Math.sin(t*1.25+rc.ph);
    const sh=sheenLayer(rc,rc.R,lightAng,0.55*beat*(0.6+O.glow*0.6),O.spec);
    ctx.globalCompositeOperation="screen";
    ctx.drawImage(sh,-sh.width/2,-sh.height/2);
    ctx.globalCompositeOperation="source-over";

    ctx.beginPath(); ctx.arc(0,0,rc.R*0.995,0,7);
    ctx.strokeStyle=`rgba(255,255,255,${(0.13*rc.dim).toFixed(3)})`;
    ctx.lineWidth=1; ctx.stroke();

    ctx.restore();
  }

  if(O.glow>0.02&&supportsFilter&&bloomC.width>1){
    bx.setTransform(1,0,0,1,0,0);
    bx.clearRect(0,0,bloomC.width,bloomC.height);
    bx.filter="blur(5px)";
    bx.drawImage(cv,0,0,bloomC.width,bloomC.height);
    bx.filter="none";
    ctx.save();
    ctx.globalCompositeOperation="screen";
    ctx.globalAlpha=0.34*O.glow;
    ctx.drawImage(bloomC,0,0,W,H);
    ctx.restore();
  }

  const vg=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.30,W/2,H/2,Math.max(W,H)*0.72);
  vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,.72)");
  ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);

  if(O.grain){
    ctx.save(); ctx.globalCompositeOperation="overlay"; ctx.globalAlpha=0.045;
    const ox=(t*37)%140, oy=(t*23)%140;
    for(let y=-140;y<H+140;y+=140) for(let x=-140;x<W+140;x+=140)
      ctx.drawImage(grainC,x-ox,y-oy);
    ctx.restore();
  }
}

let running=false, rafId=null, last=0;
function frame(now){
  if(!running) return;
  const dt=Math.min(0.05,(now-last)/1000); last=now; t+=dt;
  render(dt);
  rafId=requestAnimationFrame(frame);
}
function start(){ if(running) return; running=true; last=performance.now(); rafId=requestAnimationFrame(frame); }
function stop(){ running=false; if(rafId) cancelAnimationFrame(rafId); rafId=null; }

window.addEventListener("resize",resize);
resize();
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ layout(); if(!running) render(0); });

const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if(reduce){
  render(0);
}else if("IntersectionObserver" in window){
  new IntersectionObserver(es=>{ es[0].isIntersecting ? start() : stop(); },{threshold:0.01})
    .observe(cv);
}else{
  start();
}
document.addEventListener("visibilitychange",()=>{ document.hidden ? stop() : start(); });

return { stop, start };
}
window.initFWRecord = initFWRecord;
