/* Hand-drawn vector art for the mini games (inline SVG strings, no emoji, no image files).
   figure() draws a full-body character in a 100x200 viewBox with the feet at y≈196:
   - look(L) derives a stable look (skin, clothes, hair) from the life's name, gender and age;
   - poses are limb angles (degrees, 90 = straight down); passing two poses renders both and
     the CSS class "alt" on the <svg> swaps them (climbing / jumping frames);
   - the face is switched with data-m on the <svg>: unset = smile, "open", "chew", "dizzy". */

const SKIN = ["#f3cfa6", "#e4b184", "#cd9466", "#a96f43"];
const SHIRT = ["#e63946", "#2a9d8f", "#f4a261", "#457b9d", "#8e5bd6", "#e76f9a"];
const PANTS = ["#264653", "#3d405b", "#5a3e2b", "#2b4a7a"];
const SHOE = "#3a2a22", INK = "#3b2418";
const f1 = n => Math.round(n * 10) / 10;
function hash(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function look(L) {
  const h = hash((L.name || "x") + (L.city || ""));
  return { g: L.g === "f" ? "f" : "m", age: L.age, skin: SKIN[h % 4], shirt: SHIRT[(h >>> 3) % 6], pants: PANTS[(h >>> 6) % 4], hair: L.age >= 60 ? "#d8d4cf" : "#2b1d14" };
}
/* a random bystander for crowds */
export function randomLook(i) {
  const h = hash("crowd" + i * 7919);
  const ages = [8, 16, 30, 45, 66, 10, 38];
  const age = ages[i % ages.length];
  return { g: (h >>> 2) % 2 ? "f" : "m", age, skin: SKIN[h % 4], shirt: SHIRT[(h >>> 4) % 6], pants: PANTS[(h >>> 7) % 4], hair: age >= 60 ? "#d8d4cf" : "#2b1d14" };
}

function dims(age) {
  if (age < 3) return { hr: 24, tl: 34, ll: 30, ts: 15, ua: 12, fa: 12, th: 15, sh: 15, aw: 9, lw: 10 };
  return age < 13
    ? { hr: 21, tl: 40, ll: 46, ts: 14, ua: 16, fa: 15, th: 23, sh: 23, aw: 9.5, lw: 11 }
    : { hr: 19, tl: 54, ll: 70, ts: 16, ua: 22, fa: 21, th: 34, sh: 34, aw: 10.5, lw: 13 };
}
export const POSE = {
  stand: { al: [102, 96], ar: [78, 84], ll: [96, 90], lr: [84, 90] },
  cheer: { al: [-150, -118], ar: [-30, -62], ll: [100, 90], lr: [80, 90] },
  clap: { al: [115, 20], ar: [65, 160], ll: [96, 90], lr: [84, 90] },
  climbA: { al: [-84, -86], ar: [-10, -125], ll: [150, 62], lr: [35, 112] },
  climbB: { al: [-170, -55], ar: [-96, -94], ll: [145, 68], lr: [30, 118] },
  back: { al: [62, 165], ar: [118, 15], ll: [96, 90], lr: [84, 90], behind: true },
  jump: { al: [55, 160], ar: [125, 20], ll: [128, 62], lr: [52, 118], behind: true },
  slump: { al: [110, 120], ar: [70, 60], ll: [160, 95], lr: [20, 85] },
};
const pt = (x, y, a, l) => [x + l * Math.cos(a * Math.PI / 180), y + l * Math.sin(a * Math.PI / 180)];
const seg = (x1, y1, x2, y2, c, w) => `<path d="M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;

function arm(x, y, [a1, a2], d, o) {
  const [ex, ey] = pt(x, y, a1, d.ua), [hx, hy] = pt(ex, ey, a2, d.fa);
  return seg(x, y, ex, ey, o.shirt, d.aw + 1.5) + seg(ex, ey, hx, hy, o.skin, d.aw) + `<circle cx="${f1(hx)}" cy="${f1(hy)}" r="${f1(d.aw * .62)}" fill="${o.skin}"/>`;
}
function leg(x, y, [a1, a2], d, o, bareShin, bareThigh) {
  const [kx, ky] = pt(x, y, a1, d.th), [fx, fy] = pt(kx, ky, a2, d.sh);
  const side = fx < 50 ? -1 : 1;
  return seg(x, y, kx, ky, bareThigh ? o.skin : o.pants, d.lw) + seg(kx, ky, fx, fy, bareShin ? o.skin : o.pants, d.lw - .5) +
    `<ellipse cx="${f1(fx + side * 3)}" cy="${f1(fy + 2)}" rx="${f1(d.lw * .8)}" ry="${f1(d.lw * .48)}" fill="${SHOE}"/>`;
}
function head(cx, cy, r, o) {
  const kid = o.age < 13, f = o.g === "f", old = o.age >= 60, H = o.hair;
  let back = "", top = "";
  if (f) {
    back = `<circle cx="${cx}" cy="${cy}" r="${f1(r * 1.1)}" fill="${H}"/>` + (kid ? "" : `<rect x="${f1(cx - r * 1.1)}" y="${cy}" width="${f1(r * 2.2)}" height="${f1(r * 1.35)}" rx="${f1(r * .5)}" fill="${H}"/>`);
    if (kid) back += `<circle cx="${f1(cx - r * 1.15)}" cy="${f1(cy + 2)}" r="${f1(r * .42)}" fill="${H}"/><circle cx="${f1(cx + r * 1.15)}" cy="${f1(cy + 2)}" r="${f1(r * .42)}" fill="${H}"/>`;
    if (old) top = `<circle cx="${cx}" cy="${f1(cy - r * 1.05)}" r="${f1(r * .45)}" fill="${H}"/>`;
  }
  top += `<path d="M${f1(cx - r - 1)} ${f1(cy + 1)}C${f1(cx - r - 2)} ${f1(cy - r * 1.55)} ${f1(cx + r + 2)} ${f1(cy - r * 1.55)} ${f1(cx + r + 1)} ${f1(cy + 1)}C${f1(cx + r * .3)} ${f1(cy - r * .5)} ${f1(cx - r * .55)} ${f1(cy - r * .55)} ${f1(cx - r - 1)} ${f1(cy + 1)}Z" fill="${H}"/>`;
  if (!f && o.age >= 40) // peci, the black cap many Indonesian men wear
    top = `<path d="M${f1(cx - r * .95)} ${f1(cy - r * .45)}L${f1(cx - r * .8)} ${f1(cy - r * 1.15)}Q${cx} ${f1(cy - r * 1.35)} ${f1(cx + r * .8)} ${f1(cy - r * 1.15)}L${f1(cx + r * .95)} ${f1(cy - r * .45)}Z" fill="#1d1d1f"/>` +
      `<path d="M${f1(cx - r - 1)} ${f1(cy)}Q${f1(cx - r)} ${f1(cy - r * .45)} ${f1(cx - r * .9)} ${f1(cy - r * .45)}L${f1(cx - r * .9)} ${f1(cy)}Z" fill="${H}"/><path d="M${f1(cx + r + 1)} ${f1(cy)}Q${f1(cx + r)} ${f1(cy - r * .45)} ${f1(cx + r * .9)} ${f1(cy - r * .45)}L${f1(cx + r * .9)} ${f1(cy)}Z" fill="${H}"/>`;
  const ex = r * .38, ey = cy + r * .05, my = cy + r * .48;
  const eyes = `<g class="ey" fill="${INK}"><circle cx="${f1(cx - ex)}" cy="${f1(ey)}" r="${f1(r * .13)}"/><circle cx="${f1(cx + ex)}" cy="${f1(ey)}" r="${f1(r * .13)}"/></g>` +
    `<g class="ex" stroke="${INK}" stroke-width="1.6" stroke-linecap="round">${[-1, 1].map(s => { const x = cx + s * ex, k = r * .15; return seg(x - k, ey - k, x + k, ey + k, INK, 1.6) + seg(x - k, ey + k, x + k, ey - k, INK, 1.6); }).join("")}</g>`;
  const mouths =
    `<path class="mo smile" d="M${f1(cx - r * .3)} ${f1(my - 1)}Q${cx} ${f1(my + r * .3)} ${f1(cx + r * .3)} ${f1(my - 1)}" stroke="${INK}" stroke-width="1.7" fill="none" stroke-linecap="round"/>` +
    `<ellipse class="mo open" cx="${cx}" cy="${f1(my + 1)}" rx="${f1(r * .22)}" ry="${f1(r * .26)}" fill="#7a2a2a"/>` +
    `<g class="mo chew"><ellipse cx="${cx}" cy="${f1(my + 1)}" rx="${f1(r * .3)}" ry="${f1(r * .16)}" fill="#7a2a2a"/><circle cx="${f1(cx + r * .62)}" cy="${f1(my - 2)}" r="${f1(r * .18)}" fill="${o.skin}" stroke="#0002"/></g>` +
    `<path class="mo wavy" d="M${f1(cx - r * .3)} ${f1(my + 1)}q${f1(r * .15)} ${f1(-r * .15)} ${f1(r * .3)} 0t${f1(r * .3)} 0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  return [back, `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${o.skin}"/>` +
    `<circle cx="${f1(cx - r * .62)}" cy="${f1(cy + r * .38)}" r="${f1(r * .18)}" fill="#ff7b7b" opacity=".35"/><circle cx="${f1(cx + r * .62)}" cy="${f1(cy + r * .38)}" r="${f1(r * .18)}" fill="#ff7b7b" opacity=".35"/>` +
    top + eyes + mouths];
}

/* Full-body character. pose: a POSE key or [keyA, keyB]. Returns the <svg> string; metrics()
   gives the mouth height for placing things relative to the face. */
export function metrics(o) {
  const d = dims(o.age), hip = 196 - d.ll, sh = hip - d.tl, hcy = sh - 5 - d.hr;
  return { mouthY: hcy + d.hr * .5, headY: hcy, hip, sh };
}
export function figure(o, pose = "stand", { w = 80, cls = "" } = {}) {
  const d = dims(o.age), { hip, sh, headY } = metrics(o), f = o.g === "f", kid = o.age < 13;
  const poses = Array.isArray(pose) ? pose : [pose];
  const xs = 50 - d.ts + 3, xe = 50 + d.ts - 3;
  const body = P => {
    const p = POSE[P];
    const arms = arm(xs, sh + 4, p.al, d, o) + arm(xe, sh + 4, p.ar, d, o);
    const legs = leg(44, hip, p.ll, d, o, kid || f, f && !kid) + leg(56, hip, p.lr, d, o, kid || f, f && !kid);
    return { arms, legs, behind: !!p.behind };
  };
  const torso = (f && !kid
    ? `<path d="M${50 - d.ts} ${hip - 10}L${50 + d.ts} ${hip - 10}L${50 + d.ts + 8} ${hip + 22}L${50 - d.ts - 8} ${hip + 22}Z" fill="${o.pants}"/>`
    : `<rect x="${50 - d.ts}" y="${hip - 10}" width="${d.ts * 2}" height="${kid ? 18 : 14}" rx="5" fill="${o.pants}"/>`) +
    `<rect x="${50 - d.ts}" y="${sh - 2}" width="${d.ts * 2}" height="${d.tl + 2}" rx="${f1(d.ts * .75)}" fill="${o.shirt}"/>` +
    `<path d="M${50 - d.ts + 3} ${hip - 3}H${50 + d.ts - 3}" stroke="#0003" stroke-width="2.5"/>` +
    `<rect x="46" y="${f1(headY + d.hr - 4)}" width="8" height="${f1(sh - headY - d.hr + 6)}" fill="${o.skin}"/>` +
    `<path d="M45 ${sh - 2}L50 ${sh + 6}L55 ${sh - 2}Z" fill="${o.skin}"/>`;
  const groups = poses.map((P, i) => {
    const b = body(P), cl = poses.length > 1 ? ` class="p${"AB"[i]}"` : "";
    return `<g${cl}>${b.behind ? b.arms : ""}${b.legs}</g>`;
  });
  const fronts = poses.map((P, i) => {
    const b = body(P), cl = poses.length > 1 ? ` class="p${"AB"[i]}"` : "";
    return b.behind ? "" : `<g${cl}>${b.arms}</g>`;
  });
  const [hb, hf] = head(50, headY, d.hr, o);
  return `<svg class="fig ${cls}" viewBox="0 0 100 200" width="${w}" height="${w * 2}" aria-hidden="true">` +
    `<ellipse cx="50" cy="197" rx="26" ry="3.5" fill="#0002"/>` + hb + groups.join("") + torso + hf + fronts.join("") + `</svg>`;
}
export function setFace(svgRoot, m) { const s = svgRoot && svgRoot.querySelector("svg.fig"); if (s) { if (m) s.dataset.m = m; else delete s.dataset.m; } }

/* ---------- props ---------- */
export const cloud = w => `<svg viewBox="0 0 120 60" width="${w}" aria-hidden="true"><g fill="#fff"><circle cx="35" cy="36" r="20"/><circle cx="62" cy="26" r="25"/><circle cx="88" cy="38" r="18"/><rect x="18" y="36" width="86" height="22" rx="11"/></g><path d="M22 54H102" stroke="#dbeefc" stroke-width="4" stroke-linecap="round"/></svg>`;
export const PRIZE = {
  gift: w => `<svg viewBox="0 0 48 48" width="${w}" aria-hidden="true"><rect x="7" y="18" width="34" height="26" rx="3" fill="#e63946"/><rect x="4" y="12" width="40" height="9" rx="2" fill="#ff5a67"/><rect x="21" y="12" width="6" height="32" fill="#f2b632"/><path d="M24 12C16 2 8 8 14 12M24 12C32 2 40 8 34 12" stroke="#f2b632" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`,
  bike: w => `<svg viewBox="0 0 48 48" width="${w}" aria-hidden="true"><g fill="none" stroke="#264653" stroke-width="3"><circle cx="11" cy="32" r="8"/><circle cx="37" cy="32" r="8"/></g><path d="M11 32L19 18H33L37 32M19 18L25 32H11M25 32L33 18M17 14H23M31 12H36" stroke="#2a9d8f" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  tv: w => `<svg viewBox="0 0 48 48" width="${w}" aria-hidden="true"><path d="M17 4L24 13L31 4" stroke="#555" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="4" y="13" width="40" height="28" rx="5" fill="#8a5a3c"/><rect x="8" y="17" width="25" height="20" rx="3" fill="#7fd1ff"/><path d="M10 21L18 21" stroke="#fff" stroke-width="2" opacity=".7"/><circle cx="38" cy="22" r="2.2" fill="#f2b632"/><circle cx="38" cy="30" r="2.2" fill="#f2b632"/><path d="M11 41L9 46M37 41L39 46" stroke="#5a3a26" stroke-width="3" stroke-linecap="round"/></svg>`,
  ball: w => `<svg viewBox="0 0 48 48" width="${w}" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="#fff" stroke="#264653" stroke-width="2.5"/><path d="M24 16L31.6 21.5L28.7 30.5H19.3L16.4 21.5Z" fill="#264653"/><path d="M24 16V6M31.6 21.5L41 18M28.7 30.5L34 39M19.3 30.5L14 39M16.4 21.5L7 18" stroke="#264653" stroke-width="2.2"/></svg>`,
};
export const PRIZE_KEYS = Object.keys(PRIZE);
export const trophy = w => `<svg viewBox="0 0 64 72" width="${w}" aria-hidden="true"><path d="M14 8H50V26C50 38 42 46 32 46C22 46 14 38 14 26Z" fill="#f2b632"/><path d="M14 13H5C5 25 10 30 16 31M50 13H59C59 25 54 30 48 31" stroke="#e0a21e" stroke-width="5" fill="none"/><path d="M22 12V26C22 32 25 36 29 38" stroke="#fff6" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="28" y="45" width="8" height="11" fill="#e0a21e"/><rect x="17" y="55" width="30" height="10" rx="3" fill="#8a5a3c"/><rect x="24" y="58" width="16" height="4" rx="1" fill="#f2b632"/></svg>`;
export const paper = (w, ok) => `<svg viewBox="0 0 56 68" width="${w}" aria-hidden="true"><rect x="6" y="4" width="44" height="58" rx="4" fill="#fff" stroke="#c9b79a" stroke-width="2.5"/><path d="M14 18H40M14 28H40M14 38H32" stroke="#c9d6e3" stroke-width="3" stroke-linecap="round"/>` +
  (ok ? `<path d="M30 46L36 52L46 38" stroke="#1a8a4a" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="M32 40L44 52M44 40L32 52" stroke="#d62839" stroke-width="5" stroke-linecap="round"/>`) + `</svg>`;
export const kerupuk = w => `<svg viewBox="0 0 60 60" width="${w}" aria-hidden="true"><circle cx="30" cy="30" r="26" fill="#f6e2a8" stroke="#e8c477" stroke-width="4"/><g fill="#e2b158" opacity=".7"><circle cx="20" cy="20" r="2.5"/><circle cx="36" cy="16" r="2.5"/><circle cx="42" cy="32" r="2.5"/><circle cx="26" cy="38" r="2.5"/><circle cx="16" cy="32" r="2"/><circle cx="34" cy="46" r="2"/></g><circle cx="52" cy="48" r="11" fill="#fff7e0"/></svg>`;
export const star = (on, w = 64) => `<svg viewBox="0 0 24 24" width="${w}" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2l-6.1 3.4 1.4-6.8L2.2 9.1l6.9-.8z" fill="${on ? "#f2b632" : "#e3d6bf"}" stroke="${on ? "#d9981a" : "#cdbb9c"}" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
