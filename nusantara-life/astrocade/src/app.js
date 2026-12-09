/* Nusantara Life engine: life simulation, UI screens/sheets, modal queue, mini games, saves.
   Flow: loading -> themed menu -> game (tap +1 Year; events/exams/greasy pole queue as modals) -> death -> again. */
import { $, rint, pick, clamp, shuffle, esc } from "./util.js";
import { LANGS, LNAME, lang, setLang, setStrings, detectLang, t, tx, rp } from "./i18n.js";
import { NM, NF, LN, CITIES, BIG, JOBS, MAJORS, ASSETS, ACTS, ALBUM, EV } from "./data.js";
import { sfx, startMusic, stopMusic, haptic, tone, setAudioSettings, unlockAudio } from "./audio.js";
import { initScene, applyTier, setAutoTier, probeFps, buildStatic, burst, setBgOn, addHook, removeHook } from "./scene.js";

/* ---------- save: one platform slot via lib.getUserGameState / saveUserGameState ---------- */
const SAVE={lang:null,quality:"auto",sound:true,vib:true,best:0,album:{},lives:[],daily:{last:"",streak:0},bonus:0,life:null,tut:0};
async function loadSave(){
  if(MODE!=="play"||!window.lib) return;
  try{ const r=await lib.getUserGameState(); const d=r&&r.state; if(d&&typeof d==="object") Object.assign(SAVE,d); }
  catch(e){ try{ lib.log("load failed: "+(e&&e.message)); }catch(_){} }
}
let saveT=null;
/** Debounced full-state save (life log is capped at 120 years, past lives at 8). */
function persist(){
  if(MODE!=="play") return;
  clearTimeout(saveT);
  saveT=setTimeout(()=>{ if(!window.lib) return; Promise.resolve().then(()=>lib.saveUserGameState(SAVE)).catch(e=>{ try{ lib.log("save failed: "+(e&&e.message)); }catch(_){} }); },300);
}
function resolveLang(){ setLang((SAVE.lang&&LANGS.includes(SAVE.lang))?SAVE.lang:detectLang()); }

/* ================= UI helpers ================= */
function showScreen(id){ for(const s of document.querySelectorAll(".screen")) s.classList.toggle("on",s.id===id); setBgOn(id!=="game"); }
function applyI18n(){
  document.documentElement.lang=lang; document.documentElement.dir=lang==="ar"?"rtl":"ltr";
  for(const el of document.querySelectorAll("[data-t]")) el.textContent=t(el.dataset.t);
}
let toastT=null;
function toast(msg){ const el=$("#toast"); el.textContent=msg; el.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove("show"),2200); }
function floatText(txt,color,x,y){ const d=document.createElement("div"); d.className="fl"; d.textContent=txt; d.style.color=color; d.style.left=x+"px"; d.style.top=y+"px"; $("#floats").appendChild(d); setTimeout(()=>d.remove(),1400); }
const ICON={hap:"😊",hea:"❤️",smt:"🧠",rep:"⭐",gossip:"🗣️",money:"💰"};
function showDeltas(d){ let i=0;
  for(const k in d){ const v=d[k]; if(!v) continue; const good=k==="gossip"?v<0:v>0;
    const txt=(v>0?"+":"")+(k==="money"?rp(v):v)+" "+ICON[k];
    floatText(txt,good?"#1a8a4a":"#d62839",150+(i%3)*170,800-Math.floor(i/3)*50); i++; } }
let sheet=null,sheetC=null,modal=null,modalC=null;
function openSheet(html,bind){ sheetC.innerHTML=html; sheet.classList.remove("hidden"); if(bind) bind(sheetC); sfx.tap(); }
function closeSheet(){ sheet.classList.add("hidden"); sheetC.innerHTML=""; if(curScreen==="game") renderGame(); else renderMenu(); }
/* modal queue (events, exams, mini games, death) */
const Q=[];let modalBusy=false;
function enqueue(fn){ Q.push(fn); if(!modalBusy) nextModal(); }
function nextModal(){ const fn=Q.shift(); if(fn){ modalBusy=true; modal.classList.remove("hidden"); fn(); } else { modalBusy=false; modal.classList.add("hidden"); modalC.innerHTML=""; } }
function doneModal(){ modalC.innerHTML=""; if(curScreen==="game") renderGame(); nextModal(); }

/* ================= life ================= */
let L=null,curScreen="loading";
function newLife(){
  const g=Math.random()<.5?"m":"f", b=SAVE.bonus||0;
  L={name:pick(g==="m"?NM:NF)+" "+pick(LN),g,city:pick(CITIES),age:0,hap:clamp(rint(60,80)+b),hea:rint(72,95),smt:clamp(rint(30,65)+b),rep:50,money:0,gossip:10,
     edu:0,school:null,major:null,uniEnd:0,job:null,salary:0,jobYears:0,careers:{},assets:{},married:false,kids:0,energy:CFG.energyPerYear,used:[],log:[],
     wins17:0,viral:0,merantau:false,seen:[],retired:false,pension:0,hapSum:0};
  SAVE.life=L; addLog({k:"born",v:{city:L.city,name:L.name}}); persist();
}
function addLog(tok){ let y=L.log[L.log.length-1]; if(!y||y.age!==L.age){ y={age:L.age,items:[]}; L.log.push(y); if(L.log.length>120) L.log.shift(); } y.items.push(tok); }
function renderTok(tok){
  if(tok.ev){ const ev=EVI[tok.ev]; if(!ev) return ""; return esc(tx(ev.q))+'<div class="ch">➜ '+esc(tx(ev.c[tok.c].l))+"</div>"; }
  const v=Object.assign({},tok.v||{});
  if(v.job) v.job=t("j_"+v.job); if(v.m) v.m=t("m_"+v.m); if(v.x) v.x=t(v.x);
  if(v.rp!=null) v.rp=rp(v.rp); if(tok.k==="yearMoney"){ v.a=rp(tok.v.a); v.b=rp(tok.v.b); }
  return esc(t(tok.k,v));
}
const EVI={};for(const e of EV) EVI[e.id]=e;
function avatar(){ const a=L.age,f=L.g==="f"; if(a<3) return "👶"; if(a<13) return f?"👧":"👦"; if(a<20) return "🧑"; if(a<60) return f?"👩":"👨"; return f?"👵":"👴"; }
function statusLine(){
  if(L.school==="uni") return "🎓 "+t("sch_uni",{m:t("m_"+L.major)});
  if(L.school) return "🎒 "+t("sch_"+L.school);
  if(L.job) return JOBS[L.job].e+" "+t("j_"+L.job)+" · "+rp(L.salary)+t("perYear");
  if(L.retired) return "🌅 "+t("retired");
  if(L.age<6) return "🧸 "+t("child");
  return "🙂 "+t("jobless");
}
function renderGame(){
  if(!L) return;
  $("#gAge").textContent="🎂 "+t("age",{n:L.age});
  $("#gMoney").textContent="💰 "+rp(L.money);
  $("#gAva").textContent=avatar();
  $("#gName").textContent=L.name;
  $("#gSub").textContent="📍 "+L.city+" · "+statusLine();
  $("#gFam").textContent=(L.married?t("married"):t("single"))+(L.kids?" · "+t("kidsN",{n:L.kids}):"")+(Object.keys(L.assets).length?" · "+Object.keys(L.assets).map(k=>ASSETS[k].e).join(""):"");
  $("#gGossip").style.width=L.gossip+"%";
  const cols={hap:"#f2b632",hea:"#e63946",smt:"#3a86ff",rep:"#2a9d8f"};
  $("#gStats").innerHTML=["hap","hea","smt","rep"].map(k=>`<div class="st"><div class="lb"><span>${ICON[k]} ${esc(t(k))}</span><span>${Math.round(L[k])}</span></div><div class="bar"><i style="width:${L[k]}%;background:${cols[k]}"></i></div></div>`).join("");
  $("#gEnergy").textContent="⚡".repeat(L.energy)+"▫️".repeat(Math.max(0,CFG.energyPerYear-L.energy));
  const lg=$("#gLog"); const ys=L.log.slice(-40);
  lg.innerHTML=ys.map(y=>`<div class="yr"><b>${esc(t("age",{n:y.age}))}</b>${y.items.map(it=>"<div>"+renderTok(it)+"</div>").join("")}</div>`).join("");
  lg.scrollTop=lg.scrollHeight;
  // FTUE hints
  const hand=$("#hand");
  if(SAVE.tut===0&&L.age<3){ hand.classList.remove("hidden"); hand.style.left="318px"; hand.style.top="1185px"; }
  else hand.classList.add("hidden");
  $("#tAct").classList.toggle("pulse",SAVE.tut<2&&L.age>=4&&L.energy===CFG.energyPerYear);
  $("#tCar").classList.toggle("pulse",L.age>=18&&L.age<60&&!L.job&&!L.school&&L.energy>0);
}
function stat(k,v){ L[k]=clamp(L[k]+v); }
function applyFx(fx){
  if(!fx) return; const d={}, map={h:"hap",H:"hea",s:"smt",r:"rep",g:"gossip",m:"money"};
  for(const k in map){ if(fx[k]==null) continue; const key=map[k], v=fx[k];
    if(key==="money"){ if(L.age<16&&v<0) continue; L.money+=v; d.money=v; }
    else { const b=L[key]; L[key]=clamp(L[key]+v); if(key==="hea"&&L.age<16) L.hea=Math.max(L.hea,12); d[key]=L[key]-b; } }
  if(fx.flag==="married"&&!L.married){ L.married=true; addLog({k:"marriedL"}); burst(80); }
  if(fx.flag==="kid"){ L.kids++; addLog({k:"kidL"}); burst(60); }
  if(fx.log) addLog({k:fx.log,v:{city:L.city}});
  showDeltas(d);
  const score=(d.hap||0)+(d.hea||0)+(d.rep||0)+(d.smt||0)-(d.gossip||0)/2+((d.money||0)>0?3:0);
  if(score>0){ sfx.good(); haptic("light"); } else if(score<0){ sfx.bad(); haptic("medium"); }
}
function setJob(id){ L.job=id; L.salary=Math.round(JOBS[id].sal*(.9+Math.random()*.2)); L.jobYears=0; L.retired=false; addLog({k:"hired",v:{job:id}}); burst(50); sfx.coin(); }
function quitJob(){ if(!L.job) return; L.job=null; L.salary=0; L.jobYears=0; }
function netWorth(){ let w=L.money; for(const k in L.assets) w+=ASSETS[k].p*.7; return w; }

function ageUp(){
  if(MODE!=="play"||!L||modalBusy||!sheet.classList.contains("hidden")) return;
  L.age++; L.energy=CFG.energyPerYear; L.used=[];
  $("#gAva").classList.remove("bump"); void $("#gAva").offsetWidth; $("#gAva").classList.add("bump");
  sfx.age(); haptic("light");
  if(SAVE.tut===0&&L.age>=3){ SAVE.tut=1; }
  const milestone=yearly();
  const dead=checkDeath();
  if(dead){ enqueue(()=>deathModal(dead)); }
  else if(!milestone){
    const ev=pickEvent();
    if(ev) enqueue(()=>eventModal(ev));
    else addLog({k:pick(["quiet1","quiet2","quiet3","quiet4"])});
  }
  persist(); renderGame();
}
function yearly(){
  const a=L.age; let milestone=false, inc=0, exp=0;
  L.hapSum+=L.hap;
  // school path
  if(a===6){ L.school="sd"; addLog({k:"startSD"}); }
  if(a===12&&L.school==="sd"){ milestone=true; queueExam("sd",n=>{L.edu=1;L.school="smp";addLog({k:"gradSD",v:{n}});}); }
  if(a===15&&L.school==="smp"){ milestone=true; queueExam("smp",n=>{L.edu=2;L.school="sma";addLog({k:"gradSMP",v:{n}});}); }
  if(a===18&&L.school==="sma"){ milestone=true; queueExam("sma",n=>{L.edu=3;L.school=null;addLog({k:"gradSMA",v:{n}});
      const pocket=5e6+(SAVE.bonus||0)*1e6; L.money+=pocket; addLog({k:"pocket",v:{rp:pocket}}); enqueue(eduChoiceModal);}); }
  if(L.school==="uni"&&a>=L.uniEnd){ L.school=null; L.edu=4; addLog({k:"gradUni",v:{m:L.major}}); burst(80); sfx.win(); }
  // money
  const adult=a>=18&&L.school!=="uni"&&L.school!=="sma";
  if(L.job){ if(L.job==="creator") L.salary=Math.round(rint(8,45)*1e6*(1+L.viral*.3)); else L.salary=Math.round(L.salary*(1+CFG.salaryRaise));
    inc+=L.salary; L.jobYears++; L.careers[L.job]=(L.careers[L.job]||0)+1; if(L.job==="trader") stat("rep",1); }
  if(L.pension) inc+=L.pension;
  for(const k in L.assets){ const A=ASSETS[k]; if(A.inc) inc+=A.inc; if(A.up) exp+=A.up; }
  if(adult){ exp+=L.assets.house?CFG.livingCost*.4:CFG.livingCost; if(a<60) exp+=L.kids*8e6; }
  if(inc||exp){ L.money+=inc-exp; addLog({k:"yearMoney",v:{a:inc,b:exp}}); }
  if(adult&&L.money<0){ stat("hap",-5); stat("gossip",5); addLog({k:"debt"}); }
  // retirement
  if(a===60&&L.job){ if(L.job==="pns") L.pension=30e6; quitJob(); L.retired=true; addLog({k:"retiredL"}); }
  // aging & drift
  if(a>40) stat("hea",-rint(0,2)); if(a>60) stat("hea",-rint(1,3)); if(a>75) stat("hea",-rint(1,3));
  if(L.hap>65) stat("hap",-1); else if(L.hap<55) stat("hap",1);
  if(L.age<16) L.hea=Math.max(L.hea,12);
  // gossip pressure (the Indonesian neighborhood hook)
  if(adult&&a>=23&&a<60&&!L.job&&L.school!=="uni") { stat("gossip",6); stat("hap",-2); }
  if(a>=27&&!L.married) stat("gossip",4);
  if(L.married) stat("gossip",-2);
  if(L.gossip>=100){ stat("hap",-15); stat("rep",-5); L.gossip=45; addLog({k:"gossipBoom"}); sfx.bad(); haptic("heavy");
    const gg=$("#gGos"); gg.classList.remove("hot"); void gg.offsetWidth; gg.classList.add("hot"); }
  return milestone;
}
function checkDeath(){
  if(L.hea<=0) return "sick";
  if(L.age>=60){ const p=(L.age-60)*.011+(L.hea<30?.06:0)+(L.age>=95?.3:0); if(Math.random()<p||L.age>=110) return "old"; }
  return null;
}
function pickEvent(){
  if(L.age===1) return EVI.first_word;
  if(Math.random()>CFG.eventChance) return null;
  const pool=EV.filter(e=>L.age>=e.a[0]&&L.age<=e.a[1]&&(e.rep||!L.seen.includes(e.id))&&(!e.need||e.need(L)));
  if(!pool.length) return null;
  let tot=0; for(const e of pool) tot+=(e.w||1); let r=Math.random()*tot;
  for(const e of pool){ r-=(e.w||1); if(r<=0) return e; } return pool[0];
}
function eventModal(ev){
  if(!ev.rep) L.seen.push(ev.id);
  modalC.innerHTML=`<div class="em">${ev.e||"✨"}</div><p>${esc(tx(ev.q))}</p>`+ev.c.map((c,i)=>`<button class="choice" data-i="${i}">${esc(tx(c.l))}</button>`).join("");
  modalC.querySelectorAll(".choice").forEach(b=>b.onclick=()=>{
    const c=ev.c[+b.dataset.i]; addLog({ev:ev.id,c:+b.dataset.i});
    const fx=c.f?c.f(L,API):c.fx; applyFx(fx); persist(); doneModal();
  });
}
function eduChoiceModal(){
  let h=`<div class="em">🎓</div><p>${esc(t("eduTitle"))}</p>`;
  for(const m in MAJORS){ const ok=L.smt>=MAJORS[m].smt; h+=`<button class="choice" data-m="${m}" ${ok?"":"disabled"}>${MAJORS[m].e} ${esc(t("goUni",{m:t("m_"+m)}))}<small>${esc(t("needSmt",{n:MAJORS[m].smt}))}</small></button>`; }
  h+=`<button class="choice" data-m="work">💼 ${esc(t("workNow"))}</button><button class="choice" data-m="rantau">🧳 ${esc(t("merantau"))}</button>`;
  modalC.innerHTML=h;
  modalC.querySelectorAll(".choice").forEach(b=>b.onclick=()=>{
    const m=b.dataset.m;
    if(MAJORS[m]){ L.school="uni"; L.major=m; L.uniEnd=L.age+4; addLog({k:"startUni",v:{m}}); applyFx({h:5,s:3}); }
    else if(m==="rantau"){ L.merantau=true; L.city=pick(BIG.filter(c=>c!==L.city)); addLog({k:"merantauL",v:{city:L.city}}); applyFx({m:5e6,h:-3,r:3,s:2}); }
    else applyFx({h:2});
    persist(); doneModal();
  });
}
function cpnsResult(n){ if(n>=2&&Math.random()<.8){ setJob("pns"); addLog({k:"cpnsPass"}); } else { addLog({k:"cpnsFail"}); stat("hap",-3); } }

/* ---------- exam mini game ---------- */
function queueExam(type,cb){ enqueue(()=>examModal(type,cb)); }
function genQ(type){
  let a,b,ans,txt;
  if(type==="sd"){ a=rint(3,19); b=rint(2,15); if(Math.random()<.5){ans=a+b;txt=a+" + "+b}else{ if(a<b)[a,b]=[b,a]; ans=a-b; txt=a+" − "+b } }
  else if(type==="smp"){ a=rint(3,12); b=rint(3,12); ans=a*b; txt=a+" × "+b; }
  else { a=rint(3,12); b=rint(2,9); const c=rint(2,20); ans=a*b+c; txt=a+" × "+b+" + "+c; }
  const o=new Set([ans]); while(o.size<3){ const d=rint(1,Math.max(3,Math.round(ans*.15))); o.add(Math.max(0,ans+(Math.random()<.5?-d:d))); }
  return {txt,ans,opts:shuffle([...o])};
}
function examModal(type,cb){
  let qi=0,score=0,tLeft=CFG.examSeconds,hook=null,locked=false;
  const show=()=>{
    if(qi>=3){ removeHook(hook);
      modalC.innerHTML=`<div class="em">${score>=2?"🎉":"📝"}</div><h2>${esc(t("exam_"+type))}</h2><p>${esc(t("examScore",{n:score}))}</p><button class="choice ok" id="exOk">${esc(t("next"))}</button>`;
      if(type!=="cpns") applyFx({s:score*3,h:score>=2?3:-2});
      if(score>=2){ burst(40); sfx.win(); }
      $("#exOk").onclick=()=>{ cb(score); persist(); doneModal(); }; return; }
    const q=genQ(type==="cpns"?"sma":type); tLeft=CFG.examSeconds; locked=false;
    modalC.innerHTML=`<h2>${esc(t("exam_"+type))} · ${qi+1}/3</h2><div class="timer"><i id="exT"></i></div><div class="q"><bdi dir="ltr">${q.txt} = ?</bdi></div>`+
      q.opts.map(o=>`<button class="choice" data-v="${o}"><bdi dir="ltr">${o}</bdi></button>`).join("");
    modalC.querySelectorAll(".choice").forEach(b=>b.onclick=()=>answer(+b.dataset.v===q.ans,b));
  };
  const answer=(ok,btn)=>{ if(locked) return; locked=true; if(ok){score++;sfx.good();haptic("light");if(btn)btn.classList.add("ok");}else{sfx.bad();if(btn)btn.style.background="#ffd0d0"}
    setTimeout(()=>{qi++;show();},450); };
  hook=dt=>{ if(locked||qi>=3) return; tLeft-=dt; const el=$("#exT"); if(el) el.style.width=Math.max(0,tLeft/CFG.examSeconds*100)+"%"; if(tLeft<=0) answer(false,null); };
  addHook(hook); show();
}
/* ---------- greasy pole mini game ---------- */
function pinangModal(){
  let h=0,time=CFG.pinangSeconds,done=false,hook=null;
  const slipRate=CFG.pinangSlip+Math.max(0,L.age-35)*.35;
  modalC.innerHTML=`<h2>${esc(t("pinangT"))}</h2><div class="timer"><i id="pnT"></i></div>
   <div class="pole" id="pole"><div class="prize">🎁🚲📺</div><div class="stick"></div><div class="who" id="pnW">${avatar()}</div><div class="slip">💦</div></div>
   <button class="choice prim" id="pnTap" style="min-height:130px;font-size:40px">👆 ${esc(t("tapFast"))}</button>`;
  const who=$("#pnW"),bar=$("#pnT");
  const tap=e=>{ if(e) e.preventDefault(); if(done) return; h=Math.min(100,h+5.2); tone(400+h*6,.05,"triangle",.05); haptic("light"); };
  $("#pnTap").addEventListener("pointerdown",tap); $("#pole").addEventListener("pointerdown",tap);
  modalC._key=tap;
  const finish=win=>{ done=true; removeHook(hook); modalC._key=null;
    if(win){ L.wins17++; addLog({k:"pinangWin"}); applyFx(pick([{h:8,m:5e5},{h:10},{h:6,r:4}])); burst(100); sfx.win(); }
    else { addLog({k:"pinangLose"}); applyFx({h:2,H:-1}); }
    setTimeout(()=>{ modalC.innerHTML=`<div class="em">${win?"🏆":"😅"}</div><p>${esc(t(win?"win":"lose"))}</p><button class="choice ok" id="pnOk">${esc(t("next"))}</button>`;
      $("#pnOk").onclick=()=>{ persist(); doneModal(); }; },500); };
  hook=dt=>{ if(done) return; time-=dt; h=Math.max(0,h-slipRate*dt); who.style.bottom=(h/100*470)+"px"; bar.style.width=Math.max(0,time/CFG.pinangSeconds*100)+"%";
    if(h>=100) finish(true); else if(time<=0) finish(false); };
  addHook(hook);
}
/* ---------- death ---------- */
function deathModal(cause){
  const w=netWorth(), titles=[];
  for(const [id,e,fn] of ALBUM){ if(fn(L,w)) titles.push(id); }
  const avg=L.hapSum/Math.max(1,L.age);
  const score=Math.round(L.age*10+avg*3+L.smt+L.rep+Math.max(0,w)/1e7+L.kids*30+titles.length*100);
  const fresh=titles.filter(x=>!SAVE.album[x]); for(const x of titles) SAVE.album[x]=1;
  const best=score>SAVE.best; if(best) SAVE.best=score;
  SAVE.lives.unshift({n:L.name,a:L.age,s:score,e:avatar()}); SAVE.lives=SAVE.lives.slice(0,8);
  const fin={name:L.name,age:L.age}; SAVE.life=null; persist();
  if(MODE==="play"&&window.lib) Promise.resolve().then(()=>lib.addPlayerScoreToLeaderboard(score)).catch(e=>{ try{ lib.log("leaderboard: "+(e&&e.message)); }catch(_){} });
  sfx.win(); burst(120);
  modalC.innerHTML=`<div class="em">🕊️</div><h2>${esc(t("ripTitle"))}</h2><p>${esc(t("ripText",fin))}<br><small>${esc(t("cause_"+cause))}</small></p>
   <div class="row"><div class="e">🏅</div><div class="tx">${esc(t("lifeScore"))}<small>${esc(t("netWorth"))}: ${esc(rp(w))}</small></div><div style="font-size:44px;font-weight:900;color:var(--maroon)">${score}</div></div>
   ${best?`<p style="color:var(--teal);margin:10px 0">${esc(t("newBest"))}</p>`:""}
   <div class="sec">${esc(t("titlesEarned"))}</div>
   <div class="grid">${titles.length?titles.map(id=>{const A=ALBUM.find(x=>x[0]===id);return `<div class="it got"><span class="e">${A[1]}</span>${esc(t("t_"+id))}${fresh.includes(id)?`<small style="color:var(--red)">★ ${esc(t("newTag"))}</small>`:""}</div>`}).join(""):`<div class="hint">${esc(t("none"))}</div>`}</div>
   <button class="choice prim" id="dAgain">🔁 ${esc(t("again"))}</button>
   <button class="choice" id="dShare">📣 ${esc(t("share"))}</button>
   <button class="choice" id="dMenu">🏠 ${esc(t("toMenu"))}</button>`;
  $("#dAgain").onclick=()=>{ doneModal(); newLife(); renderGame(); };
  $("#dMenu").onclick=()=>{ doneModal(); goMenu(); };
  $("#dShare").onclick=()=>shareScore(fin.age,score);
}
function shareScore(age,n){
  const text=t("shareText",{age,n});
  if(window.lib&&lib.share){ Promise.resolve(lib.share({title:t("lifeScore")+": "+n,description:text.slice(0,120),text:text.slice(0,140)})).catch(()=>toast(text)); return; }
  toast(text);
}

/* ================= sheets ================= */
function sheetHead(title){ return `<h2>${esc(title)}</h2>`; }
function closeBtn(){ return `<button class="choice" id="shClose">${esc(t("close"))}</button>`; }
function bindClose(r){ const b=r.querySelector("#shClose"); if(b) b.onclick=closeSheet; }
function openActs(){
  if(SAVE.tut<2){ SAVE.tut=2; persist(); }
  let h=sheetHead("🎯 "+t("acts")+"  "+"⚡".repeat(L.energy))+'<div class="grid">';
  for(const A of ACTS){
    let why=""; const inAge=L.age>=A.a[0]&&L.age<=A.a[1];
    if(!inAge||(A.need&&!A.need(L))) continue;
    const cost=(A.cost&&L.age>=18)?A.cost:0;
    if(L.used.includes(A.id)) why=t("used"); else if(L.energy<=0) why="⚡ 0"; else if(cost&&L.money<cost) why=t("noMoney");
    h+=`<button class="it" data-a="${A.id}" ${why?"disabled":""}><span class="e">${A.e}</span>${esc(t("a_"+A.id))}<small>${why?esc(why):A.hint+(cost?" · "+esc(rp(cost)):"")}</small></button>`;
  }
  h+="</div>"+(L.energy<=0?`<div class="hint">${esc(t("noEnergy"))}</div>`:"")+closeBtn();
  openSheet(h,r=>{ bindClose(r); r.querySelectorAll(".it").forEach(b=>b.onclick=()=>doAct(b.dataset.a)); });
}
function doAct(id){
  const A=ACTS.find(a=>a.id===id); if(!A||L.energy<=0||L.used.includes(id)) return;
  const cost=(A.cost&&L.age>=18)?A.cost:0; if(cost&&L.money<cost) return;
  L.energy--; L.used.push(id); L.money-=cost;
  if(A.mini){ closeSheet(); enqueue(pinangModal); return; }
  addLog({k:"a_"+id}); const fx=A.fx(L); applyFx(fx); persist(); closeSheet();
}
function openCareer(){
  let h=sheetHead("💼 "+t("career"));
  if(L.age<18&&L.school!=="uni"){ h+=`<p class="hint">🧸 ${esc(t("tooYoung"))}</p>`+closeBtn(); openSheet(h,bindClose); return; }
  if(L.school==="uni"){ h+=`<p class="hint">🎓 ${esc(t("inUni"))}</p>`+closeBtn(); openSheet(h,bindClose); return; }
  if(L.job) h+=`<div class="sec">${esc(t("current"))}</div><div class="row"><div class="e">${JOBS[L.job].e}</div><div class="tx">${esc(t("j_"+L.job))}<small>${esc(rp(L.salary)+t("perYear"))}</small></div><button class="act" id="cQuit" style="background:#d62839">${esc(t("quit"))}</button></div>`;
  h+=`<div class="sec">⚡ ${"⚡".repeat(L.energy)}</div>`;
  for(const id in JOBS){ if(id===L.job) continue; const J=JOBS[id]; const reqs=[]; let ok=true;
    if(J.edu>=3&&L.edu<3){ ok=false; reqs.push(t("needHS")); }
    if(J.edu>=4&&(L.edu<4||L.major!==J.major)){ ok=false; reqs.push(t("needDeg",{m:t("m_"+J.major)})); }
    if(J.motor&&!L.assets.motor){ ok=false; reqs.push(t("needMotor")); }
    if(L.age>=60) ok=false;
    const sal=id==="creator"?"?":rp(J.sal);
    h+=`<div class="row"><div class="e">${J.e}</div><div class="tx">${esc(t("j_"+id))}<small>${esc(sal+t("perYear"))}${J.exam?" · "+esc(t("viaExam")):""}${reqs.length?"<br>"+esc(t("req",{x:reqs.join(", ")})):""}</small></div>
      <button class="act" data-j="${id}" ${ok&&L.energy>0?"":"disabled"}>${esc(t("apply"))}</button></div>`;
  }
  h+=closeBtn();
  openSheet(h,r=>{ bindClose(r);
    const q=r.querySelector("#cQuit"); if(q) q.onclick=()=>{ addLog({k:"quitL",v:{job:L.job}}); quitJob(); applyFx({h:2}); persist(); closeSheet(); };
    r.querySelectorAll("[data-j]").forEach(b=>b.onclick=()=>applyJob(b.dataset.j)); });
}
function applyJob(id){
  if(L.energy<=0) return; L.energy--;
  if(JOBS[id].exam){ closeSheet(); queueExam("cpns",cpnsResult); return; }
  const ch=Math.min(.95,.35+L.rep/200+L.smt/300+(JOBS[id].edu===0?.25:0));
  if(Math.random()<ch){ quitJob(); setJob(id); applyFx({h:6}); } else { addLog({k:"applyFail",v:{job:id}}); applyFx({h:-3}); }
  persist(); closeSheet();
}
function openAssets(){
  let h=sheetHead("🏠 "+t("assets")+" · "+rp(L.money));
  for(const id in ASSETS){ const A=ASSETS[id], own=!!L.assets[id];
    let dis=own||L.age<18||L.money<A.p;
    const sub=rp(A.p)+(A.inc?" · "+t("income",{rp:rp(A.inc)})+t("perYear"):"")+(L.age<18?" · "+t("adultOnly"):"");
    h+=`<div class="row"><div class="e">${A.e}</div><div class="tx">${esc(t("s_"+id))}<small>${esc(sub)}</small></div><button class="act" data-s="${id}" ${dis?"disabled":""}>${esc(own?t("owned"):t("buy"))}</button></div>`; }
  h+=closeBtn();
  openSheet(h,r=>{ bindClose(r); r.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{ const id=b.dataset.s,A=ASSETS[id]; if(L.assets[id]||L.money<A.p) return;
      L.money-=A.p; L.assets[id]=1; addLog({k:"bought",v:{x:"s_"+id}}); applyFx(A.fx); sfx.coin(); burst(50); persist(); closeSheet(); }); });
}
function openAlbum(){
  const n=ALBUM.filter(a=>SAVE.album[a[0]]).length;
  let h=sheetHead("🏆 "+t("album")+" · "+t("albumCount",{n,t:ALBUM.length}))+'<div class="grid">';
  for(const [id,e] of ALBUM){ const got=!!SAVE.album[id];
    h+=`<div class="it ${got?"got":""}"><span class="e">${got?e:"🔒"}</span>${esc(got?t("t_"+id):t("locked"))}<small>${esc(t("h_"+id))}</small></div>`; }
  h+=`</div><div class="sec">${esc(t("pastLives"))}</div>`;
  h+=SAVE.lives.length?SAVE.lives.map(l=>`<div class="row"><div class="e">${l.e}</div><div class="tx">${esc(l.n)}<small>${esc(t("age",{n:l.a}))}</small></div><b style="font-size:32px;color:var(--maroon)">${l.s}</b></div>`).join(""):`<div class="hint">${esc(t("none"))}</div>`;
  h+=closeBtn(); openSheet(h,bindClose);
}
function openHelp(){
  const h=sheetHead("❓ "+t("help"))+["help1","help2","help3","help4"].map((k,i)=>`<div class="row"><div class="e">${["🎂","⚡","🗣️","🏆"][i]}</div><div class="tx">${esc(t(k))}</div></div>`).join("")+`<p class="hint">⌨️ ${esc(t("keys"))}</p>`+closeBtn();
  openSheet(h,bindClose);
}
function openSettings(){
  const q=SAVE.quality;
  let h=sheetHead("⚙️ "+t("settings"));
  h+=`<div class="row"><div class="e">🔊</div><div class="tx">${esc(t("sound"))}</div><div class="seg"><button data-snd="1" class="${SAVE.sound?"sel":""}">${esc(t("on"))}</button><button data-snd="0" class="${SAVE.sound?"":"sel"}">${esc(t("off"))}</button></div></div>`;
  h+=`<div class="row"><div class="e">📳</div><div class="tx">${esc(t("vib"))}</div><div class="seg"><button data-vib="1" class="${SAVE.vib?"sel":""}">${esc(t("on"))}</button><button data-vib="0" class="${SAVE.vib?"":"sel"}">${esc(t("off"))}</button></div></div>`;
  h+=`<div class="row"><div class="e">✨</div><div class="tx">${esc(t("quality"))}</div></div><div class="seg" style="justify-content:center;margin-top:10px">${["auto","low","med","high"].map(x=>`<button data-q="${x}" class="${q===x?"sel":""}">${esc(t("q"+x))}</button>`).join("")}</div>`;
  h+=`<div class="row"><div class="e">🌐</div><div class="tx">${esc(t("language"))}<small>${esc(LNAME[lang])}</small></div><button class="act" id="setLang" aria-label="language" style="font-size:44px;min-width:110px">🌐</button></div><div id="langList"></div>`;
  if(curScreen==="game") h+=`<button class="choice" id="setMenu">🏠 ${esc(t("toMenu"))}</button>`;
  h+=closeBtn();
  openSheet(h,r=>{ bindClose(r);
    r.querySelectorAll("[data-snd]").forEach(b=>b.onclick=()=>{ SAVE.sound=b.dataset.snd==="1"; persist(); if(SAVE.sound){if(curScreen==="menu")startMusic();} else stopMusic(); updSnd(); openSettings(); });
    r.querySelectorAll("[data-vib]").forEach(b=>b.onclick=()=>{ SAVE.vib=b.dataset.vib==="1"; persist(); openSettings(); });
    r.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{ SAVE.quality=b.dataset.q; persist(); applyTier(SAVE.quality); openSettings(); });
    r.querySelector("#setLang").onclick=()=>{ const ll=r.querySelector("#langList");
      ll.innerHTML=LANGS.map(x=>`<button class="choice" data-l="${x}" lang="${x}">${LNAME[x]} ${x===lang?"✔":""}</button>`).join("");
      ll.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{ SAVE.lang=b.dataset.l; setLang(SAVE.lang); persist(); applyI18n(); openSettings(); if(curScreen==="game") renderGame(); else renderMenu(); }); };
    const m=r.querySelector("#setMenu"); if(m) m.onclick=()=>{ sheet.classList.add("hidden"); goMenu(); };
  });
}

/* ================= menu ================= */
function updSnd(){ $("#mSnd").textContent=SAVE.sound?"🔊":"🔇"; }
function renderMenu(){
  applyI18n(); updSnd();
  $("#mBest").textContent=SAVE.best?t("best",{n:SAVE.best}):"";
  const c=$("#mCont"), p=$("#mPlay");
  if(SAVE.life&&SAVE.life.age!=null){ c.classList.remove("hidden"); $("#mContSub").textContent=t("contSub",{name:SAVE.life.name,age:SAVE.life.age}); }
  else c.classList.add("hidden");
}
function goMenu(){ curScreen="menu"; showScreen("menu"); renderMenu(); if(SAVE.sound) startMusic(); }
function startGame(cont){
  if(MODE!=="play") return; stopMusic(); sfx.tap();
  if(cont&&SAVE.life) L=SAVE.life; else newLife();
  curScreen="game"; showScreen("game"); applyI18n(); renderGame();
}
function dailyCheck(){
  const d=new Date(), key=d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();
  if(SAVE.daily.last===key) return;
  const y=new Date(d.getTime()-864e5), yk=y.getFullYear()+"-"+(y.getMonth()+1)+"-"+y.getDate();
  SAVE.daily.streak=SAVE.daily.last===yk?SAVE.daily.streak+1:1; SAVE.daily.last=key;
  SAVE.bonus=Math.min(SAVE.daily.streak,7)*CFG.dailyBonusPerDay; persist();
  const el=$("#mDaily"); el.textContent=t("daily",{n:SAVE.daily.streak,b:SAVE.bonus}); el.classList.remove("hidden");
  setTimeout(()=>el.classList.add("hidden"),5000);
}


/* engine API handed to event effects in data.js */
const API={pick,rint,CITIES,setJob:id=>setJob(id),quitJob:()=>quitJob(),queueExam:(t,cb)=>queueExam(t,cb),cpnsResult:n=>cpnsResult(n)};

/* ================= input ================= */
function bindInput(){
  sheet.addEventListener("pointerdown",e=>{ if(e.target===sheet) closeSheet(); });
  $("#mPlay").onclick=()=>startGame(false);
  $("#mCont").onclick=()=>startGame(true);
  $("#mSet").onclick=()=>openSettings();
  $("#mSnd").onclick=()=>{ SAVE.sound=!SAVE.sound; persist(); updSnd(); if(SAVE.sound){startMusic();sfx.tap();} else stopMusic(); };
  $("#mHelp").onclick=()=>openHelp();
  $("#mAlb").onclick=()=>openAlbum();
  $("#gSet").onclick=openSettings;
  $("#bAge").onclick=ageUp;
  $("#tAct").onclick=openActs; $("#tCar").onclick=openCareer; $("#tAst").onclick=openAssets; $("#tAlb").onclick=openAlbum;
  addEventListener("keydown",e=>{
    const k=e.key;
    if(!modal.classList.contains("hidden")){
      if(modalC._key&&(k===" "||k==="Enter")){ modalC._key(e); return; }
      if(/^[1-9]$/.test(k)){ const bs=[...modalC.querySelectorAll("button.choice:not([disabled])")]; const b=bs[+k-1]; if(b){ e.preventDefault(); b.click(); } }
      else if(k==="Enter"){ const b=modalC.querySelector("button.choice.ok,button.choice.prim"); if(b){e.preventDefault(); b.click();} }
      return;
    }
    if(!sheet.classList.contains("hidden")){ if(k==="Escape") closeSheet(); return; }
    if(curScreen==="menu"){ if(k===" "||k==="Enter"){ e.preventDefault(); startGame(!!SAVE.life); } return; }
    if(curScreen!=="game") return;
    if(k===" "||k==="Enter"){ e.preventDefault(); ageUp(); }
    else if(k==="a"||k==="A") openActs(); else if(k==="c"||k==="C") openCareer(); else if(k==="s"||k==="S") openAssets(); else if(k==="b"||k==="B") openAlbum();
    else if(k==="Escape") openSettings();
  });
  let unlocked=false;
  const unlock=()=>{ if(unlocked) return; unlocked=true; unlockAudio(); if(curScreen==="menu"&&SAVE.sound) startMusic(); };
  addEventListener("pointerdown",unlock,true); addEventListener("keydown",unlock,true);
  document.addEventListener("visibilitychange",()=>{ if(document.hidden){ stopMusic(); persist(); } else if(curScreen==="menu"&&SAVE.sound) startMusic(); });
}

/* ================= config & parameters panel ================= */
const DEFAULTS={eventChance:.78,energyPerYear:3,livingCost:15e6,salaryRaise:.03,pinangSeconds:8,pinangSlip:13,examSeconds:6,dailyBonusPerDay:2};
let CFG=Object.assign({},DEFAULTS);
function readConfig(){
  const gc=window.gameConfig||{};
  CFG=Object.assign({},DEFAULTS,gc.tuning||{});
  setStrings(gc.strings);
}
function showParams(){
  if(!window.lib||!lib.showGameParameters) return;
  const p=(key,min,max,step)=>({key:"tuning."+key,type:"slider",min,max,step,onChange:v=>{ const gc=window.gameConfig; gc.tuning=gc.tuning||{}; gc.tuning[key]=v; CFG[key]=v; }});
  lib.showGameParameters({name:"Nusantara Life",params:{
    "Life event chance per year":p("eventChance",.3,1,.01),
    "Energy per year":p("energyPerYear",1,5,1),
    "Living cost per year (Rp)":p("livingCost",5e6,40e6,1e6),
    "Yearly salary raise":p("salaryRaise",0,.1,.005),
    "Greasy pole time (s)":p("pinangSeconds",5,15,1),
    "Greasy pole slip speed":p("pinangSlip",6,25,1),
    "Exam seconds per question":p("examSeconds",3,12,1),
    "Daily bonus per streak day":p("dailyBonusPerDay",0,5,1)
  }});
}

/* ================= boot with real loading steps ================= */
let MODE="play",booted=false;
export async function boot(mode){
  MODE=mode==="edit"?"edit":"play";
  readConfig(); showParams();
  if(booted){ // host re-ran run(): refresh config-driven UI only
    applyI18n(); if(curScreen==="game") renderGame(); else if(curScreen==="menu") renderMenu(); applyEditLock(); return;
  }
  booted=true;
  sheet=$("#sheet"); sheetC=$("#sheetC"); modal=$("#modal"); modalC=$("#modalC");
  setAudioSettings(SAVE);
  setLang(detectLang()); applyI18n(); initScene(); bindInput();
  const bar=$("#ldBar i"), txt=$("#ldTxt");
  const steps=[
    async()=>{ try{ if(document.fonts&&document.fonts.ready) await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,800))]); }catch(e){} },
    async()=>{ await loadSave(); resolveLang(); applyI18n(); },
    async()=>{ setAutoTier(await probeFps()); applyTier(SAVE.quality); },
    async()=>{ buildStatic(); }
  ];
  for(let i=0;i<steps.length;i++){ txt.textContent=(i%2?t("tip"):t("loading")); await steps[i](); bar.style.width=((i+1)/steps.length*100)+"%"; }
  await new Promise(r=>setTimeout(r,180));
  goMenu(); applyEditLock(); if(MODE==="play") dailyCheck();
}
/** Edit mode: show the themed menu as a static preview; gameplay buttons are disabled. */
function applyEditLock(){
  for(const id of ["#mPlay","#mCont"]){ const b=$(id); if(b) b.disabled=MODE!=="play"; }
  if(MODE!=="play"&&curScreen==="game"){ goMenu(); }
}
