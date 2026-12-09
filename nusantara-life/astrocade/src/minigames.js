/* Mini games rendered inside the modal card. All motion uses transforms driven by the shared
   rAF loop (addHook) or the Web Animations API, so nothing triggers layout per frame.
   - examGame: 3 quick math questions with a draining timer, flip-in cards and star results.
   - pinangGame: greasy pole climb; tap fast against the slip.
   - kerupukGame: kerupuk-eating race; time a jump so the swinging cracker meets your mouth.
   Each game reports back through a callback and never touches the life state itself. */
import { esc, rint, pick } from "./util.js";
import { t } from "./i18n.js";
import { sfx, tone, haptic } from "./audio.js";
import { burst, addHook, removeHook } from "./scene.js";
import { figure, metrics, setFace, randomLook, cloud, PRIZE, PRIZE_KEYS, trophy, paper, kerupuk, star } from "./art.js";

/* ---------- tiny DOM particle pool (reused elements, transform only) ---------- */
function makePool(parent, n, html, cls = "pt") {
  const P = [];
  for (let i = 0; i < n; i++) {
    const el = document.createElement("div"); el.className = cls; el.innerHTML = html; el.style.opacity = "0";
    parent.appendChild(el); P.push({ el, life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0 });
  }
  return P;
}
function spawn(P, x, y, vx, vy, life, html) {
  const p = P.find(q => q.life <= 0); if (!p) return;
  Object.assign(p, { x, y, vx, vy, life, max: life, r: rint(-40, 40), vr: rint(-360, 360) });
  if (html) p.el.innerHTML = html;
}
function stepPool(P, dt, g) {
  for (const p of P) {
    if (p.life <= 0) continue;
    p.life -= dt; p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    const a = Math.max(0, p.life / p.max);
    p.el.style.opacity = String(a);
    p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0) rotate(${p.r}deg) scale(${.5 + .5 * a})`;
  }
}
function pop(el, kf, ms) { if (el && el.animate) el.animate(kf, { duration: ms, easing: "cubic-bezier(.2,.9,.3,1.3)" }); }
function floatWord(root, txt, x, y, color) {
  const d = document.createElement("div"); d.className = "mgf"; d.textContent = txt; d.style.color = color || "#1a8a4a";
  d.style.left = x + "px"; d.style.top = y + "px"; root.appendChild(d); setTimeout(() => d.remove(), 900);
}
function setTimer(root, f) {
  const bar = root.querySelector(".timer i"); if (!bar) return;
  bar.style.transform = `scaleX(${Math.max(0, f)})`; bar.parentNode.classList.toggle("hurry", f < .3);
}
function resultCard(root, { art, title, sub, stars, onNext }) {
  root.innerHTML = `<div class="res"><div class="res-em">${art}</div><h2>${esc(title)}</h2>` +
    (stars != null ? `<div class="stars">${[0, 1, 2].map(i => `<span class="star ${i < stars ? "on" : ""}" style="animation-delay:${.2 + i * .2}s">${star(i < stars, 72)}</span>`).join("")}</div>` : "") +
    (sub ? `<p>${esc(sub)}</p>` : "") + `<button class="choice ok" id="mgNext">${esc(t("next"))}</button></div>`;
  root.querySelector("#mgNext").onclick = onNext;
  if (stars) for (let i = 0; i < stars; i++) setTimeout(() => tone(660 + i * 180, .25, "sine", .09, 0, true), 220 + i * 200);
}

/* ---------- exam ---------- */
export function genQ(type) {
  let a, b, ans, txt;
  if (type === "sd") { a = rint(3, 19); b = rint(2, 15); if (Math.random() < .5) { ans = a + b; txt = a + " + " + b; } else { if (a < b) [a, b] = [b, a]; ans = a - b; txt = a + " − " + b; } }
  else if (type === "smp") { a = rint(3, 12); b = rint(3, 12); ans = a * b; txt = a + " × " + b; }
  else { a = rint(3, 12); b = rint(2, 9); const c = rint(2, 20); ans = a * b + c; txt = a + " × " + b + " + " + c; }
  const o = new Set([ans]);
  while (o.size < 3) { const d = rint(1, Math.max(3, Math.round(ans * .15))); o.add(Math.max(0, ans + (Math.random() < .5 ? -d : d))); }
  return { txt, ans, opts: [...o].sort(() => Math.random() - .5) };
}
export function examGame(root, { title, type, seconds, who, onDone }) {
  let qi = 0, score = 0, tl = seconds, locked = false, cur = null; const res = [];
  const hook = dt => { if (locked || qi >= 3) return; tl -= dt; setTimer(root, tl / seconds); if (tl <= 0) answer(null); };
  addHook(hook);
  const dots = () => `<div class="dots">${[0, 1, 2].map(i => `<i class="${res[i] === true ? "ok" : res[i] === false ? "no" : i === qi ? "cur" : ""}"></i>`).join("")}</div>`;
  function show() {
    if (qi >= 3) return finish();
    cur = genQ(type); tl = seconds; locked = false;
    root.innerHTML = `<h2>${esc(title)}</h2>${dots()}<div class="timer"><i></i></div>
      <div class="qcard"><bdi dir="ltr">${cur.txt} = ?</bdi></div>
      <div class="ans">${cur.opts.map((o, i) => `<button class="choice pop" style="animation-delay:${.08 + i * .07}s" data-v="${o}"><bdi dir="ltr">${o}</bdi></button>`).join("")}</div>`;
    root.querySelectorAll("[data-v]").forEach(b => b.onclick = () => answer(b));
  }
  function answer(btn) {
    if (locked) return; locked = true;
    const ok = !!btn && +btn.dataset.v === cur.ans; res[qi] = ok;
    root.querySelectorAll("[data-v]").forEach(b => b.classList.add(+b.dataset.v === cur.ans ? "right" : b === btn ? "wrong" : "dim"));
    const card = root.querySelector(".qcard"); card.classList.add(ok ? "good" : "bad");
    const d = root.querySelectorAll(".dots i")[qi]; if (d) { d.className = ok ? "ok" : "no"; pop(d, [{ transform: "scale(1.8)" }, { transform: "scale(1)" }], 300); }
    if (ok) { score++; sfx.good(); haptic("light"); floatWord(root, "+1", 440, 210); }
    else { sfx.bad(); haptic("medium"); }
    setTimeout(() => { qi++; show(); }, ok ? 600 : 1000);
  }
  function finish() {
    removeHook(hook);
    if (score >= 2) { burst(50); sfx.win(); haptic("win"); }
    const art = (who ? figure(who, score >= 2 ? "cheer" : score ? "stand" : "slump", { w: 104, cls: score ? "" : "dizzy" }) : "") + (score === 3 ? trophy(110) : paper(96, score >= 2));
    resultCard(root, { art, title: t("examScore", { n: score }), stars: score, onNext: () => onDone(score) });
  }
  show();
  return () => removeHook(hook);
}

/* ---------- greasy pole ---------- */
const POLE_TRAVEL = 360; // px from the bottom of the pole to the prize ring
export function pinangGame(root, { seconds, slipRate, who, onDone }) {
  let h = 0, time = seconds, done = false, lastTap = -1, clock = 0, dripT = 0, side = 1;
  root.innerHTML = `<h2>${esc(t("pinangT"))}</h2><div class="timer"><i></i></div>
   <div class="pole" id="pole">
     <div class="cloud c1">${cloud(130)}</div><div class="cloud c2">${cloud(90)}</div>
     <div class="flags">${"<i></i>".repeat(9)}</div>
     <div class="wheel" id="pnWheel">${PRIZE_KEYS.map(k => `<span>${PRIZE[k](50)}</span>`).join("")}</div>
     <div class="stick"><div class="shine"></div></div>
     <div class="meter"><i id="pnMeter"></i></div>
     <div class="who" id="pnW"><span class="body" id="pnBody">${figure(who, ["climbA", "climbB"], { w: 84 })}</span></div>
     <div class="crowd">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span style="animation-delay:${i * .11}s">${figure(randomLook(i), i % 2 ? "clap" : "cheer", { w: 40 })}</span>`).join("")}</div>
     <div class="banner" id="pnGo">GO!</div>
   </div>
   <button class="choice prim bigtap" id="pnTap">${esc(t("tapFast"))}</button>`;
  const pole = root.querySelector("#pole"), climber = root.querySelector("#pnW"), body = root.querySelector("#pnBody"),
    meter = root.querySelector("#pnMeter"), wheel = root.querySelector("#pnWheel");
  const drops = makePool(pole, 8, "", "pt drop");
  const fig = body.querySelector("svg");
  pop(root.querySelector("#pnGo"), [{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1.2)", opacity: 1, offset: .4 }, { transform: "scale(1)", opacity: 1, offset: .7 }, { transform: "scale(1.4)", opacity: 0 }], 900);
  const tap = e => {
    if (e) e.preventDefault(); if (done) return;
    h = Math.min(100, h + 5.2); lastTap = clock; side = -side; fig.classList.toggle("alt", side < 0); setFace(body, null);
    pop(body, [{ transform: `rotate(${side * 10}deg) scale(1.15,.85)` }, { transform: `rotate(${side * 4}deg) scale(1)` }], 160);
    tone(380 + h * 6, .05, "triangle", .05); haptic("light");
    if (h >= 100) { climber.style.transform = `translate3d(-50%,${-POLE_TRAVEL}px,0)`; meter.style.transform = "scaleY(1)"; finish(true); }
  };
  root.querySelector("#pnTap").addEventListener("pointerdown", tap);
  pole.addEventListener("pointerdown", tap);
  root._key = tap;
  const hook = dt => {
    if (done) return;
    clock += dt; time -= dt; h = Math.max(0, h - slipRate * dt);
    climber.style.transform = `translate3d(-50%,${-h / 100 * POLE_TRAVEL}px,0)`;
    meter.style.transform = `scaleY(${h / 100})`;
    setTimer(root, time / seconds);
    // slipping: no tap for a moment while above the ground -> grease drips
    dripT -= dt;
    if (clock - lastTap > .3 && h > 4 && dripT <= 0) { dripT = .1; setFace(body, "open"); spawn(drops, 274 + rint(-22, 22), 440 - h / 100 * POLE_TRAVEL, rint(-60, 60), 40, .7); }
    stepPool(drops, dt, 900);
    if (h >= 100) finish(true); else if (time <= 0) finish(false);
  };
  addHook(hook);
  function finish(win) {
    done = true; root._key = null; removeHook(hook);
    if (win) {
      pop(wheel, [{ transform: "translateX(-50%) rotate(0)" }, { transform: "translateX(-50%) rotate(25deg) scale(1.15)" }, { transform: "translateX(-50%) rotate(-15deg)" }, { transform: "translateX(-50%) rotate(0)" }], 700);
      pop(body, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-30px) scale(1.25)" }, { transform: "translateY(0) scale(1)" }], 500);
      burst(100); sfx.win(); haptic("win"); setFace(body, "chew");
    } else {
      setFace(body, "dizzy");
      climber.style.transition = "transform .7s cubic-bezier(.5,0,.8,.4)";
      climber.style.transform = "translate3d(-50%,0,0)"; sfx.bad(); haptic("medium");
    }
    const prize = PRIZE[pick(PRIZE_KEYS)];
    setTimeout(() => resultCard(root, { art: win ? figure(who, "cheer", { w: 104 }) + prize(120) : figure(who, "slump", { w: 104, cls: "dizzy" }), title: t(win ? "win" : "lose"), onNext: () => onDone(win) }), 850);
  }
  return () => removeHook(hook);
}

/* ---------- kerupuk-eating race ---------- */
const ARM = 330;          // px from the hanging point to the cracker center
const BITE_WINDOW = 46;   // px of horizontal tolerance at the jump peak
const KR_FLOOR = 586;     // y of the floor line inside the 600px stage
const MOUTH_PEAK = 372;   // y the mouth reaches at the top of a jump (lower part of the cracker)
export function kerupukGame(root, { seconds, bites: need, who, onDone }) {
  let time = seconds, done = false, bites = 0, phase = rint(0, 6), jumping = false, cool = 0;
  const FIG_W = 116, sc = FIG_W / 100, restMouth = KR_FLOOR - (200 - metrics(who).mouthY) * sc, JUMP = Math.max(60, restMouth - MOUTH_PEAK);
  root.innerHTML = `<h2>${esc(t("kerupukT"))}</h2><div class="timer"><i></i></div>
   <div class="kr" id="kr">
     <div class="bamboo"></div>
     <div class="pend" id="krPend"><div class="str"></div><div class="kp" id="krKp"></div></div>
     <div class="bites" id="krBites">${"<i></i>".repeat(need)}</div>
     <div class="floor"></div>
     <div class="head" id="krHead">${figure(who, ["back", "jump"], { w: FIG_W })}</div>
   </div>
   <button class="choice prim bigtap" id="krTap">${esc(t("tapBite"))}</button>`;
  const kr = root.querySelector("#kr"), pend = root.querySelector("#krPend"), kp = root.querySelector("#krKp"),
    head = root.querySelector("#krHead"), fig = head.querySelector("svg"), pips = root.querySelectorAll("#krBites i");
  const crumbs = makePool(kr, 14, "", "pt crumb");
  let theta = 0;
  const amp = () => .5 + bites * .07, omega = () => 2.3 + bites * .32;
  const kpX = () => Math.sin(theta) * ARM; // horizontal offset from the head's center line
  function jump(e) {
    if (e) e.preventDefault(); if (done || jumping || cool > 0) return;
    jumping = true; cool = .45; setFace(head, "open"); fig.classList.add("alt");
    pop(head, [{ transform: "translate3d(-50%,0,0)" }, { transform: `translate3d(-50%,${-JUMP}px,0)`, offset: .5 }, { transform: "translate3d(-50%,0,0)" }], 320);
    tone(520, .08, "triangle", .06);
    setTimeout(() => {
      jumping = false; fig.classList.remove("alt"); if (done) return;
      const x = kpX();
      if (Math.abs(x) < BITE_WINDOW) {
        bites++; setFace(head, "chew"); sfx.good(); haptic("tap");
        const mark = document.createElement("i"); mark.className = "bm";
        mark.style.transform = `translate(${rint(-26, 26)}px,${-(bites - 1) * 16 + rint(-4, 6)}px)`; kp.appendChild(mark);
        kp.style.setProperty("--s", String(1 - bites * .1));
        for (let k = 0; k < 7; k++) spawn(crumbs, 290 + x, 400, rint(-160, 160), rint(-320, -120), .8);
        if (pips[bites - 1]) { pips[bites - 1].classList.add("on"); pop(pips[bites - 1], [{ transform: "scale(1.9)" }, { transform: "scale(1)" }], 300); }
        floatWord(kr, "+1", 262 + x, 300);
        if (bites >= need) finish(true);
      } else {
        setFace(head, "dizzy"); sfx.bad();
        floatWord(kr, "✕", 275, 330, "#d62839");
        pop(kp, [{ transform: "translate(-50%,0) scale(var(--s,1)) rotate(0)" }, { transform: "translate(-50%,0) scale(var(--s,1)) rotate(18deg)" }, { transform: "translate(-50%,0) scale(var(--s,1)) rotate(0)" }], 300);
      }
      setTimeout(() => { if (!done) setFace(head, null); }, 420);
    }, 160);
  }
  root.querySelector("#krTap").addEventListener("pointerdown", jump);
  kr.addEventListener("pointerdown", jump);
  root._key = jump;
  const hook = dt => {
    if (done) { stepPool(crumbs, dt, 900); return; }
    time -= dt; cool -= dt; phase += dt * omega();
    theta = amp() * Math.sin(phase);
    pend.style.transform = `rotate(${-theta}rad)`;
    setTimer(root, time / seconds);
    stepPool(crumbs, dt, 900);
    if (time <= 0) finish(false);
  };
  addHook(hook);
  function finish(win) {
    done = true; root._key = null;
    if (win) { burst(90); sfx.win(); haptic("win"); setFace(head, "chew"); pop(head, [{ transform: "translate3d(-50%,0,0) scale(1)" }, { transform: "translate3d(-50%,-40px,0)" }, { transform: "translate3d(-50%,0,0) scale(1)" }], 600); }
    else { sfx.bad(); haptic("medium"); setFace(head, "dizzy"); }
    setTimeout(() => { removeHook(hook); resultCard(root, { art: win ? figure(who, "cheer", { w: 104 }) + trophy(96) : figure(who, "slump", { w: 104, cls: "dizzy" }) + kerupuk(96), title: t(win ? "kerupukWin" : "kerupukLose"), onNext: () => onDone(win, bites) }); }, 800);
  }
  return () => removeHook(hook);
}
