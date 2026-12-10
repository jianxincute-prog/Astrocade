/* Nusantara Life engine: life simulation, UI screens/sheets, modal queue, mini games, saves.
   Flow: loading -> themed menu -> game (tap +1 Year; events/exams/greasy pole queue as modals) -> death -> again. */
import { $, rint, pick, clamp, shuffle, esc } from "./util.js";
import { LANGS, LNAME, lang, setLang, setStrings, detectLang, t, tx, rp } from "./i18n.js";
import { NM, NF, LN, CITIES, BIG, JOBS, MAJORS, ASSETS, ACTS, ALBUM, EV } from "./data.js";
import { sfx, startMusic, stopMusic, haptic, tone, setAudioSettings, unlockAudio } from "./audio.js";
import { examGame, pinangGame, kerupukGame } from "./minigames.js";
import { look, figure } from "./art.js";
import { ic } from "./icons.js";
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
function fillIcons(){ for(const el of document.querySelectorAll("[data-ic]")) if(!el.firstChild) el.innerHTML=ic(el.dataset.ic); }
function applyI18n(){
  fillIcons();
  document.documentElement.lang=lang; document.documentElement.dir=lang==="ar"?"rtl":"ltr";
  for(const el of document.querySelectorAll("[data-t]")) el.textContent=t(el.dataset.t);
}
let toastT=null;
function toast(msg){ const el=$("#toast"); el.textContent=msg; el.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove("show"),2200); }
function floatText(txt,color,x,y,icon){ const d=document.createElement("div"); d.className="fl"; d.innerHTML=esc(txt)+(icon?" "+ic(icon):""); d.style.color=color; d.style.left=x+"px"; d.style.top=y+"px"; $("#floats").appendChild(d); setTimeout(()=>d.remove(),1400); }
const ICON={hap:"sun",hea:"heart",smt:"brain",rep:"star",gossip:"chat",money:"coin"};
/* "{name}" tokens in data hints become icons; everything else is escaped text */
const hintHtml=s=>esc(s).replace(/\{(\w+)\}/g,(_,n)=>ic(n));
function showDeltas(d){ let i=0;
  for(const k in d){ const v=d[k]; if(!v) continue; const good=k==="gossip"?v<0:v>0;
    const txt=(v>0?"+":"")+(k==="money"?rp(v):v);
    floatText(txt,good?"#1a8a4a":"#d62839",150+(i%3)*170,800-Math.floor(i/3)*50,ICON[k]); i++; } }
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
/* full-body portrait of the current life (drawn, see art.js) */
function avatar(w=64){ return figure(look(L),"stand",{w}); }
function statusLine(){
  if(L.school==="uni") return ic("cap")+esc(t("sch_uni",{m:t("m_"+L.major)}));
  if(L.school) return ic("backpack")+esc(t("sch_"+L.school));
  if(L.job) return ic(JOBS[L.job].e)+esc(t("j_"+L.job)+" · "+rp(L.salary)+t("perYear"));
  if(L.retired) return ic("sunset")+esc(t("retired"));
  if(L.age<6) return ic("teddy")+esc(t("child"));
  return ic("search")+esc(t("jobless"));
}
function renderGame(){
  if(!L) return;
  $("#gAge").innerHTML=ic("cake")+" "+esc(t("age",{n:L.age}));
  $("#gMoney").innerHTML=ic("coin")+" "+esc(rp(L.money));
  const stage=L.age<3?0:L.age<13?1:L.age<40?2:L.age<60?3:4, ava=$("#gAva");
  if(ava.dataset.k!==L.name+stage){ ava.dataset.k=L.name+stage; ava.innerHTML=avatar(); }
  $("#gName").textContent=L.name;
  $("#gSub").innerHTML=ic("pin")+esc(L.city)+" · "+statusLine();
  $("#gFam").innerHTML=(L.married?ic("ring")+esc(t("married")):esc(t("single")))+(L.kids?" · "+ic("baby")+esc(t("kidsN",{n:L.kids})):"")+(Object.keys(L.assets).length?" · "+Object.keys(L.assets).map(k=>ic(ASSETS[k].e)).join(""):"");
  $("#gGossip").style.width=L.gossip+"%";
  const cols={hap:"#f2b632",hea:"#e63946",smt:"#3a86ff",rep:"#2a9d8f"};
  $("#gStats").innerHTML=["hap","hea","smt","rep"].map(k=>`<div class="st"><div class="lb"><span>${ic(ICON[k])} ${esc(t(k))}</span><span>${Math.round(L[k])}</span></div><div class="bar"><i style="width:${L[k]}%;background:${cols[k]}"></i></div></div>`).join("");
  $("#gEnergy").innerHTML=ic("bolt").repeat(L.energy)+ic("boltOff").repeat(Math.max(0,CFG.energyPerYear-L.energy));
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
  // retirement (athletes retire early)
  if(L.job==="athlete"&&a>=36){ addLog({k:"athleteRetire"}); quitJob(); }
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
  modalC.innerHTML=`<div class="em scene">${figure(look(L),"stand",{w:92})}${ic(ev.e||"sparkle")}</div><p>${esc(tx(ev.q))}</p>`+ev.c.map((c,i)=>`<button class="choice" data-i="${i}">${esc(tx(c.l))}</button>`).join("");
  modalC.querySelectorAll(".choice").forEach(b=>b.onclick=()=>{
    const c=ev.c[+b.dataset.i]; addLog({ev:ev.id,c:+b.dataset.i});
    const fx=c.f?c.f(L,API):c.fx; applyFx(fx); persist(); doneModal();
  });
}
function eduChoiceModal(){
  let h=`<div class="em scene">${figure(look(L),"cheer",{w:92})}${ic("cap")}</div><p>${esc(t("eduTitle"))}</p>`;
  for(const m in MAJORS){ const ok=L.smt>=MAJORS[m].smt; h+=`<button class="choice" data-m="${m}" ${ok?"":"disabled"}>${ic(MAJORS[m].e)} ${esc(t("goUni",{m:t("m_"+m)}))}<small>${esc(t("needSmt",{n:MAJORS[m].smt}))}</small></button>`; }
  h+=`<button class="choice" data-m="work">${ic("briefcase")} ${esc(t("workNow"))}</button><button class="choice" data-m="rantau">${ic("suitcase")} ${esc(t("merantau"))}</button>`;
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

/* ---------- mini games (see minigames.js) ---------- */
function queueExam(type,cb){ enqueue(()=>examGame(modalC,{title:t("exam_"+type),type:type==="cpns"?"sma":type,seconds:CFG.examSeconds,who:look(L),
  onDone:score=>{ if(type!=="cpns") applyFx({s:score*3,h:score>=2?3:-2}); cb(score); persist(); doneModal(); }})); }
function pinangModal(){
  pinangGame(modalC,{seconds:CFG.pinangSeconds,slipRate:CFG.pinangSlip+Math.max(0,L.age-35)*.35,who:look(L),onDone:win=>{
    if(win){ L.wins17++; addLog({k:"pinangWin"}); applyFx(pick([{h:8,m:5e5},{h:10},{h:6,r:4}])); }
    else { addLog({k:"pinangLose"}); applyFx({h:2,H:-1}); }
    persist(); doneModal(); }});
}
function kerupukModal(){
  kerupukGame(modalC,{seconds:CFG.kerupukSeconds,bites:CFG.kerupukBites,who:look(L),onDone:win=>{
    if(win){ L.kerupukWins=(L.kerupukWins||0)+1; addLog({k:"kerupukWinL"}); applyFx({h:7,r:2}); }
    else { addLog({k:"kerupukLoseL"}); applyFx({h:2}); }
    persist(); doneModal(); }});
}

/* ---------- death ---------- */
function deathModal(cause){
  const w=netWorth(), titles=[];
  for(const [id,e,fn] of ALBUM){ if(fn(L,w)) titles.push(id); }
  const avg=L.hapSum/Math.max(1,L.age);
  const score=Math.round(L.age*10+avg*3+L.smt+L.rep+Math.max(0,w)/1e7+L.kids*30+titles.length*100);
  const fresh=titles.filter(x=>!SAVE.album[x]); for(const x of titles) SAVE.album[x]=1;
  const best=score>SAVE.best; if(best) SAVE.best=score;
  SAVE.lives.unshift({n:L.name,a:L.age,s:score,lk:look(L)}); SAVE.lives=SAVE.lives.slice(0,8);
  const fin={name:L.name,age:L.age}; SAVE.life=null; persist();
  if(MODE==="play"&&window.lib) Promise.resolve().then(()=>lib.addPlayerScoreToLeaderboard(score)).catch(e=>{ try{ lib.log("leaderboard: "+(e&&e.message)); }catch(_){} });
  sfx.win(); burst(120);
  modalC.innerHTML=`<div class="em">${ic("flower")}</div><h2>${esc(t("ripTitle"))}</h2><p>${esc(t("ripText",fin))}<br><small>${esc(t("cause_"+cause))}</small></p>
   <div class="row"><div class="e">${ic("medal")}</div><div class="tx">${esc(t("lifeScore"))}<small>${esc(t("netWorth"))}: ${esc(rp(w))}</small></div><div style="font-size:44px;font-weight:900;color:var(--maroon)">${score}</div></div>
   ${best?`<p style="color:var(--teal);margin:10px 0">${esc(t("newBest"))}</p>`:""}
   <div class="sec">${esc(t("titlesEarned"))}</div>
   <div class="grid">${titles.length?titles.map(id=>{const A=ALBUM.find(x=>x[0]===id);return `<div class="it got"><span class="e">${ic(A[1])}</span>${esc(t("t_"+id))}${fresh.includes(id)?`<small style="color:var(--red)">${esc(t("newTag"))}</small>`:""}</div>`}).join(""):`<div class="hint">${esc(t("none"))}</div>`}</div>
   <button class="choice prim" id="dAgain">${ic("refresh")} ${esc(t("again"))}</button>
   <button class="choice" id="dShare">${ic("megaphone")} ${esc(t("share"))}</button>
   <button class="choice" id="dMenu">${ic("house")} ${esc(t("toMenu"))}</button>`;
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
function sheetHead(icon,title,extra=""){ return `<h2>${ic(icon)} ${esc(title)}${extra}</h2>`; }
function closeBtn(){ return `<button class="choice" id="shClose">${esc(t("close"))}</button>`; }
function bindClose(r){ const b=r.querySelector("#shClose"); if(b) b.onclick=closeSheet; }
function openActs(){
  if(SAVE.tut<2){ SAVE.tut=2; persist(); }
  let h=sheetHead("target",t("acts"),` <span class="nrg">${ic("bolt").repeat(L.energy)}</span>`)+'<div class="grid">';
  for(const A of ACTS){
    let why=""; const inAge=L.age>=A.a[0]&&L.age<=A.a[1];
    if(!inAge||(A.need&&!A.need(L))) continue;
    const cost=(A.cost&&L.age>=18)?A.cost:0;
    if(L.used.includes(A.id)) why=t("used"); else if(L.energy<=0) why=t("noEnergyS"); else if(cost&&L.money<cost) why=t("noMoney");
    h+=`<button class="it" data-a="${A.id}" ${why?"disabled":""}><span class="e">${ic(A.e)}</span>${esc(t("a_"+A.id))}<small>${why?esc(why):hintHtml(A.hint)+(cost?" · "+esc(rp(cost)):"")}</small></button>`;
  }
  h+="</div>"+(L.energy<=0?`<div class="hint">${esc(t("noEnergy"))}</div>`:"")+closeBtn();
  openSheet(h,r=>{ bindClose(r); r.querySelectorAll(".it").forEach(b=>b.onclick=()=>doAct(b.dataset.a)); });
}
function doAct(id){
  const A=ACTS.find(a=>a.id===id); if(!A||L.energy<=0||L.used.includes(id)) return;
  const cost=(A.cost&&L.age>=18)?A.cost:0; if(cost&&L.money<cost) return;
  L.energy--; L.used.push(id); L.money-=cost;
  if(A.mini){ closeSheet(); enqueue(A.mini==="kerupuk"?kerupukModal:pinangModal); return; }
  addLog({k:"a_"+id}); const fx=A.fx(L); applyFx(fx); persist(); closeSheet();
}
function openCareer(){
  let h=sheetHead("briefcase",t("career"));
  if(L.age<18&&L.school!=="uni"){ h+=`<p class="hint">${ic("teddy")} ${esc(t("tooYoung"))}</p>`+closeBtn(); openSheet(h,bindClose); return; }
  if(L.school==="uni"){ h+=`<p class="hint">${ic("cap")} ${esc(t("inUni"))}</p>`+closeBtn(); openSheet(h,bindClose); return; }
  if(L.job) h+=`<div class="sec">${esc(t("current"))}</div><div class="row"><div class="e">${ic(JOBS[L.job].e)}</div><div class="tx">${esc(t("j_"+L.job))}<small>${esc(rp(L.salary)+t("perYear"))}</small></div><button class="act" id="cQuit" style="background:#d62839">${esc(t("quit"))}</button></div>`;
  h+=`<div class="sec nrg">${ic("bolt").repeat(L.energy)||ic("boltOff")}</div>`;
  for(const id in JOBS){ if(id===L.job) continue; const J=JOBS[id]; const reqs=[]; let ok=true;
    if(J.edu>=3&&L.edu<3){ ok=false; reqs.push(t("needHS")); }
    if(J.edu>=4&&(L.edu<4||L.major!==J.major)){ ok=false; reqs.push(t("needDeg",{m:t("m_"+J.major)})); }
    if(J.motor&&!L.assets.motor){ ok=false; reqs.push(t("needMotor")); }
    if(J.hea&&L.hea<J.hea){ ok=false; reqs.push(t("needHea",{n:J.hea})); }
    if(J.maxAge&&L.age>J.maxAge){ ok=false; reqs.push(t("needYoung",{n:J.maxAge})); }
    if(L.age>=60) ok=false;
    const sal=id==="creator"?"?":rp(J.sal);
    h+=`<div class="row"><div class="e">${ic(J.e)}</div><div class="tx">${esc(t("j_"+id))}<small>${esc(sal+t("perYear"))}${J.exam?" · "+esc(t("viaExam")):""}${reqs.length?"<br>"+esc(t("req",{x:reqs.join(", ")})):""}</small></div>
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
  let h=sheetHead("house",t("assets")+" · "+rp(L.money));
  for(const id in ASSETS){ const A=ASSETS[id], own=!!L.assets[id];
    let dis=own||L.age<18||L.money<A.p;
    const sub=rp(A.p)+(A.inc?" · "+t("income",{rp:rp(A.inc)})+t("perYear"):"")+(L.age<18?" · "+t("adultOnly"):"");
    h+=`<div class="row"><div class="e">${ic(A.e)}</div><div class="tx">${esc(t("s_"+id))}<small>${esc(sub)}</small></div><button class="act" data-s="${id}" ${dis?"disabled":""}>${esc(own?t("owned"):t("buy"))}</button></div>`; }
  h+=closeBtn();
  openSheet(h,r=>{ bindClose(r); r.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{ const id=b.dataset.s,A=ASSETS[id]; if(L.assets[id]||L.money<A.p) return;
      L.money-=A.p; L.assets[id]=1; addLog({k:"bought",v:{x:"s_"+id}}); applyFx(A.fx); sfx.coin(); burst(50); persist(); closeSheet(); }); });
}
function openAlbum(){
  const n=ALBUM.filter(a=>SAVE.album[a[0]]).length;
  let h=sheetHead("trophy",t("album")+" · "+t("albumCount",{n,t:ALBUM.length}))+'<div class="grid">';
  for(const [id,e] of ALBUM){ const got=!!SAVE.album[id];
    h+=`<div class="it ${got?"got":""}"><span class="e">${ic(got?e:"lock")}</span>${esc(got?t("t_"+id):t("locked"))}<small>${esc(t("h_"+id))}</small></div>`; }
  h+=`</div><div class="sec">${esc(t("pastLives"))}</div>`;
  h+=SAVE.lives.length?SAVE.lives.map(l=>`<div class="row"><div class="e fige">${figure(l.lk||look({name:l.n,g:"m",age:l.a}),"stand",{w:34})}</div><div class="tx">${esc(l.n)}<small>${esc(t("age",{n:l.a}))}</small></div><b style="font-size:32px;color:var(--maroon)">${l.s}</b></div>`).join(""):`<div class="hint">${esc(t("none"))}</div>`;
  h+=closeBtn(); openSheet(h,bindClose);
}
function openHelp(){
  const h=sheetHead("help",t("help"))+["help1","help2","help3","help4"].map((k,i)=>`<div class="row"><div class="e">${ic(["cake","bolt","chat","trophy"][i])}</div><div class="tx">${esc(t(k))}</div></div>`).join("")+`<p class="hint">${ic("keyboard")} ${esc(t("keys"))}</p>`+closeBtn();
  openSheet(h,bindClose);
}
function openSettings(){
  const q=SAVE.quality;
  let h=sheetHead("gear",t("settings"));
  h+=`<div class="row"><div class="e">${ic("sound")}</div><div class="tx">${esc(t("sound"))}</div><div class="seg"><button data-snd="1" class="${SAVE.sound?"sel":""}">${esc(t("on"))}</button><button data-snd="0" class="${SAVE.sound?"":"sel"}">${esc(t("off"))}</button></div></div>`;
  h+=`<div class="row"><div class="e">${ic("vibrate")}</div><div class="tx">${esc(t("vib"))}</div><div class="seg"><button data-vib="1" class="${SAVE.vib?"sel":""}">${esc(t("on"))}</button><button data-vib="0" class="${SAVE.vib?"":"sel"}">${esc(t("off"))}</button></div></div>`;
  h+=`<div class="row"><div class="e">${ic("sparkle")}</div><div class="tx">${esc(t("quality"))}</div></div><div class="seg" style="justify-content:center;margin-top:10px">${["auto","low","med","high"].map(x=>`<button data-q="${x}" class="${q===x?"sel":""}">${esc(t("q"+x))}</button>`).join("")}</div>`;
  h+=`<div class="row"><div class="e">${ic("globe")}</div><div class="tx">${esc(t("language"))}<small>${esc(LNAME[lang])}</small></div><button class="act" id="setLang" aria-label="language" style="font-size:44px;min-width:110px">${ic("globe")}</button></div><div id="langList"></div>`;
  if(curScreen==="game") h+=`<button class="choice" id="setMenu">${ic("house")} ${esc(t("toMenu"))}</button>`;
  h+=closeBtn();
  openSheet(h,r=>{ bindClose(r);
    r.querySelectorAll("[data-snd]").forEach(b=>b.onclick=()=>{ SAVE.sound=b.dataset.snd==="1"; persist(); if(SAVE.sound){if(curScreen==="menu")startMusic();} else stopMusic(); updSnd(); openSettings(); });
    r.querySelectorAll("[data-vib]").forEach(b=>b.onclick=()=>{ SAVE.vib=b.dataset.vib==="1"; persist(); openSettings(); });
    r.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{ SAVE.quality=b.dataset.q; persist(); applyTier(SAVE.quality); openSettings(); });
    r.querySelector("#setLang").onclick=()=>{ const ll=r.querySelector("#langList");
      ll.innerHTML=LANGS.map(x=>`<button class="choice" data-l="${x}" lang="${x}">${LNAME[x]} ${x===lang?ic("check"):""}</button>`).join("");
      ll.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{ SAVE.lang=b.dataset.l; setLang(SAVE.lang); persist(); applyI18n(); openSettings(); if(curScreen==="game") renderGame(); else renderMenu(); }); };
    const m=r.querySelector("#setMenu"); if(m) m.onclick=()=>{ sheet.classList.add("hidden"); goMenu(); };
  });
}

/* ================= menu ================= */
function updSnd(){ $("#mSnd").innerHTML=ic(SAVE.sound?"sound":"mute"); }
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
const DEFAULTS={eventChance:.78,energyPerYear:3,livingCost:15e6,salaryRaise:.03,pinangSeconds:8,pinangSlip:13,examSeconds:6,kerupukSeconds:12,kerupukBites:5,dailyBonusPerDay:2};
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
    "Kerupuk race time (s)":p("kerupukSeconds",6,20,1),
    "Kerupuk bites to win":p("kerupukBites",3,8,1),
    "Daily bonus per streak day":p("dailyBonusPerDay",0,5,1)
  }});
}

/* ================= boot with real loading steps ================= */
let MODE="play",booted=false;
export async function boot(mode){
  fillIcons();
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
