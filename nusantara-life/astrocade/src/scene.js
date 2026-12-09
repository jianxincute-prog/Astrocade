/* Menu backdrop (sunset kampung scene), confetti pool, quality tiers and the single animation loop.
   Static layers are prerendered once per tier; only kites, bunting and traffic animate. Delta time capped at 0.11 s. */
import { $, rint, pick } from "./util.js";
const TIERS={low:{dpr:1,parts:24,deco:false},med:{dpr:1.5,parts:60,deco:true},high:{dpr:2,parts:120,deco:true}};
let autoTier="high",TIER=TIERS.high;
export function setAutoTier(avgMs){ autoTier=avgMs>28?"low":avgMs>19?"med":"high"; }
export function applyTier(quality){ const q=quality==="auto"?autoTier:quality; TIER=TIERS[q]||TIERS.med; if(bg) sizeCanvases(); }
export function probeFps(){
  return new Promise(res=>{ let n=0,last=performance.now(),sum=0;
    function f(now){ const d=now-last; last=now; if(n>3) sum+=Math.min(d,100); n++; if(n<44) requestAnimationFrame(f); else res(sum/40); }
    requestAnimationFrame(f); setTimeout(()=>res(16),1500); });
}

/* ================= layout scale ================= */
let stage=null;
export function fit(){ if(!stage) return; const s=Math.min(innerWidth/720,innerHeight/1280); stage.style.setProperty("--s",s); }

/* ================= canvases ================= */
let bg=null,bctx=null,fxc=null,fctx=null,DPR=1,staticBg=null,started=false;
/** Grab canvases once; safe to call again on every run(). */
export function initScene(){
  if(started) return; started=true;
  stage=$("#stage"); bg=$("#bg"); bctx=bg.getContext("2d"); fxc=$("#fx"); fctx=fxc.getContext("2d");
  addEventListener("resize",()=>{fit();sizeCanvases()});
  fit(); sizeCanvases(); requestAnimationFrame(loop);
}
export function sizeCanvases(){
  const s=parseFloat(getComputedStyle(stage).getPropertyValue("--s"))||1;
  DPR=Math.max(.5,Math.min(TIER.dpr,(window.devicePixelRatio||1)*s));
  for(const c of [bg,fxc]){ c.width=Math.round(720*DPR); c.height=Math.round(1280*DPR); }
  buildStatic();
}
export function buildStatic(){
  staticBg=document.createElement("canvas"); staticBg.width=bg.width; staticBg.height=bg.height;
  const c=staticBg.getContext("2d"); c.setTransform(DPR,0,0,DPR,0,0);
  const g=c.createLinearGradient(0,0,0,1280); g.addColorStop(0,"#ff9f5a"); g.addColorStop(.45,"#ffd28a"); g.addColorStop(1,"#ffe9bf");
  c.fillStyle=g; c.fillRect(0,0,720,1280);
  c.fillStyle="#fff4c2"; c.beginPath(); c.arc(560,560,90,0,7); c.fill();
  c.fillStyle="#ffffff55"; c.beginPath(); c.arc(560,560,130,0,7); c.fill();
  // volcano + hills
  c.fillStyle="#8a6aa8"; c.beginPath(); c.moveTo(-40,900); c.lineTo(250,560); c.lineTo(300,560); c.lineTo(620,900); c.fill();
  c.fillStyle="#7fb069"; c.beginPath(); c.moveTo(0,930); for(let x=0;x<=720;x+=40) c.lineTo(x,880+Math.sin(x/90)*30); c.lineTo(720,1280); c.lineTo(0,1280); c.fill();
  // rice terraces
  c.strokeStyle="#ffffff40"; c.lineWidth=3; for(let i=0;i<4;i++){ c.beginPath(); for(let x=0;x<=720;x+=40) c.lineTo(x,925+i*22+Math.sin(x/90+i)*12); c.stroke(); }
  // houses
  const roofs=["#b5482d","#8c2f1f","#c45f2a"];
  for(let i=0;i<6;i++){ const x=20+i*120,y=1000+((i%2)*18);
    c.fillStyle=i%2?"#f6e1b5":"#e9c995"; c.fillRect(x,y,100,80);
    c.fillStyle=roofs[i%3]; c.beginPath(); c.moveTo(x-14,y+4); c.lineTo(x+50,y-50); c.lineTo(x+114,y+4); c.fill();
    c.fillStyle="#5a3a22"; c.fillRect(x+40,y+36,22,44); c.fillStyle="#7fc8f8"; c.fillRect(x+10,y+22,22,20); c.fillRect(x+70,y+22,22,20); }
  // palms
  if(TIER.deco) for(const px of [90,640]){ c.strokeStyle="#7a5230"; c.lineWidth=12; c.beginPath(); c.moveTo(px,1090); c.quadraticCurveTo(px+20,950,px-6,870); c.stroke();
    c.fillStyle="#2f8f4e"; for(let k=0;k<6;k++){ c.save(); c.translate(px-6,870); c.rotate(k*1.05); c.beginPath(); c.ellipse(40,0,48,12,0,0,7); c.fill(); c.restore(); } }
  // road
  c.fillStyle="#555"; c.fillRect(0,1150,720,130); c.fillStyle="#fff"; for(let x=10;x<720;x+=90) c.fillRect(x,1210,50,8);
}
const kites=[{x:140,y:520,c:"#e63946",p:0},{x:380,y:430,c:"#2a9d8f",p:2},{x:610,y:700,c:"#f4a261",p:4}];
let angX=-200,ojX=900,sceneT=0,bgOn=true;
export function setBgOn(on){ bgOn=on; if(bg) bg.style.display=on?"block":"none"; }
function drawScene(dt){
  sceneT+=dt; const c=bctx; c.setTransform(DPR,0,0,DPR,0,0);
  c.drawImage(staticBg,0,0,720,1280);
  // bunting
  c.strokeStyle="#5a3a22"; c.lineWidth=3; c.beginPath(); c.moveTo(0,150); c.quadraticCurveTo(360,230,720,150); c.stroke();
  for(let i=0;i<18;i++){ const x=i*42+12, tt=x/720, y=150*(1-tt)*(1-tt)+2*230*(1-tt)*tt+150*tt*tt; const sw=Math.sin(sceneT*3+i)*5;
    c.fillStyle=i%2?"#ffffff":"#e63946"; c.beginPath(); c.moveTo(x,y); c.lineTo(x+30,y); c.lineTo(x+15+sw,y+40); c.fill(); }
  // kites
  for(const k of kites){ const kx=k.x+Math.sin(sceneT*.8+k.p)*30, ky=k.y+Math.cos(sceneT*1.1+k.p)*20;
    c.strokeStyle="#0005"; c.lineWidth=1.5; c.beginPath(); c.moveTo(kx,ky+40); c.lineTo(kx+60,1100); c.stroke();
    c.fillStyle=k.c; c.beginPath(); c.moveTo(kx,ky-40); c.lineTo(kx+30,ky); c.lineTo(kx,ky+40); c.lineTo(kx-30,ky); c.fill();
    c.strokeStyle="#fff8"; c.lineWidth=2; c.beginPath(); c.moveTo(kx,ky-40); c.lineTo(kx,ky+40); c.moveTo(kx-30,ky); c.lineTo(kx+30,ky); c.stroke();
    if(TIER.deco){ c.strokeStyle=k.c; c.lineWidth=3; c.beginPath(); c.moveTo(kx,ky+40); for(let j=1;j<6;j++) c.lineTo(kx+Math.sin(sceneT*4+j)*8,ky+40+j*12); c.stroke(); } }
  // angkot
  angX+=70*dt; if(angX>800) angX=-220; ojX-=110*dt; if(ojX<-120) ojX=860;
  c.fillStyle="#1fa37a"; roundRect(c,angX,1150,170,70,16); c.fill(); c.fillStyle="#bfe9ff"; for(let w=0;w<3;w++) c.fillRect(angX+14+w*48,1162,40,26);
  c.fillStyle="#222"; c.beginPath(); c.arc(angX+36,1222,16,0,7); c.arc(angX+134,1222,16,0,7); c.fill();
  c.fillStyle="#2a2a2a"; c.beginPath(); c.arc(ojX,1250,14,0,7); c.arc(ojX+60,1250,14,0,7); c.fill(); c.fillStyle="#3cb371"; roundRect(c,ojX-4,1218,70,22,8); c.fill();
  c.beginPath(); c.arc(ojX+28,1196,14,0,7); c.fill();
}
function roundRect(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
/* confetti pool */
const P=[];for(let i=0;i<160;i++)P.push({on:false,x:0,y:0,vx:0,vy:0,r:0,c:""});
let pAlive=0;
export function burst(n){ n=Math.min(n,TIER.parts); const cols=["#e63946","#f2b632","#2a9d8f","#ffffff","#7a1f2b"]; let k=0;
  for(const p of P){ if(k>=n) break; if(p.on) continue; p.on=true; p.x=rint(0,720); p.y=rint(-200,-10); p.vx=rint(-80,80); p.vy=rint(150,450); p.r=rint(5,10); p.c=pick(cols); k++; pAlive++; } }
function drawFx(dt){
  if(!pAlive) return; const c=fctx; c.setTransform(DPR,0,0,DPR,0,0); c.clearRect(0,0,720,1280);
  for(const p of P){ if(!p.on) continue; p.vy+=500*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; if(p.y>1300){p.on=false;pAlive--;continue}
    c.fillStyle=p.c; c.fillRect(p.x,p.y,p.r,p.r*1.6); }
  if(!pAlive) c.clearRect(0,0,720,1280);
}
let lastT=performance.now();const loopHooks=new Set();
export function addHook(h){ loopHooks.add(h); }
export function removeHook(h){ loopHooks.delete(h); }
function loop(now){ const dt=Math.min(.11,(now-lastT)/1000); lastT=now;
  if(bgOn&&!document.hidden&&staticBg) drawScene(dt); drawFx(dt); for(const h of loopHooks) h(dt); requestAnimationFrame(loop); }

