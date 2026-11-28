// "Pip" the seagull buddy: a cute round low-poly companion that follows the player, flies ahead to point at the objective,
// reacts to events with emoji bubbles (no text, so non-readers can follow) and perches / waits above the water.
const THREE = window.THREE;

function mat(c, e) { return new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 }); }
function part(geo, m, sx, sy, sz, x, y, z) { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); return o; }

export function createBuddy(scene) {
  const B = { pos: new THREE.Vector3(0, 30, 0), vel: new THREE.Vector3(), t: 0, enter: 0, icon: null, iconT: 0, spin: 0, hop: 0, face: 0, mode: 'follow', ready: false };
  const sph = new THREE.SphereGeometry(0.5, 12, 10), box = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(0.5, 1, 8);
  const white = mat(0xffffff, 0x303030), gray = mat(0x9db8cc, 0x10202a), orange = mat(0xffa63d, 0x402000), black = mat(0x151515), pink = mat(0xff9aa8, 0x401020);
  const g = new THREE.Group();
  g.add(part(sph, white, 0.62, 0.52, 0.74, 0, 0, 0));                        // body
  g.add(part(sph, white, 0.46, 0.44, 0.46, 0, 0.33, 0.34));                  // head
  const beak = part(cone, orange, 0.16, 0.3, 0.16, 0, 0.28, 0.66); beak.rotation.x = Math.PI / 2; g.add(beak);
  [-1, 1].forEach(s => {
    g.add(part(sph, white, 0.17, 0.2, 0.12, s * 0.15, 0.4, 0.55)); g.add(part(sph, black, 0.09, 0.11, 0.07, s * 0.16, 0.4, 0.62));
    g.add(part(sph, pink, 0.1, 0.07, 0.05, s * 0.2, 0.27, 0.58));
  });
  g.add(part(box, gray, 0.34, 0.07, 0.3, 0, 0.12, -0.7));                     // tail
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.3, 0.1, 0); w.add(part(box, gray, 0.8, 0.06, 0.46, s * 0.42, 0, 0)); w.add(part(box, white, 0.5, 0.07, 0.3, s * 0.3, 0.01, 0.02)); g.add(w); return w; });
  const root = new THREE.Group(); root.add(g); root.scale.setScalar(0.95); root.visible = false; scene.add(root); B.root = root; B.body = g;

  B.setVisible = (v) => { root.visible = !!v; };
  B.emote = (icon, secs, anim) => { B.icon = icon; B.iconT = secs || 2; if (anim === 'spin') B.spin = 0.9; else if (anim === 'hop') B.hop = 0.6; B.chirp = true; };
  B.takeChirp = () => { const c = B.chirp; B.chirp = false; return c; };
  B.snap = (x, y, z) => { B.pos.set(x, y, z); B.vel.set(0, 0, 0); };
  B.startEntrance = (x, y, z) => { B.pos.set(x + 2, y + 28, z - 8); B.enter = 1.8; B.ready = true; B.chirp = true; };

  // s: { target:Vector3 (desired position), look:{x,z} (point to face), fast:boolean, flap:number }
  B.update = (dt, s) => {
    B.t += dt; if (B.iconT > 0) { B.iconT -= dt; if (B.iconT <= 0) B.icon = null; }
    const k = B.enter > 0 ? 3.2 : (s.guide ? 2.4 : 4.5); if (B.enter > 0) B.enter -= dt;
    const bob = Math.sin(B.t * 4.2) * 0.14, tx = s.target.x, ty = s.target.y + bob, tz = s.target.z;
    const dx = tx - B.pos.x, dy = ty - B.pos.y, dz = tz - B.pos.z;
    if (dx * dx + dy * dy + dz * dz > 2500) B.pos.set(tx, ty + 3, tz);      // too far (respawn / teleport): snap next to the target
    const a = 1 - Math.exp(-k * dt); B.vel.set(dx * a / Math.max(dt, 0.001), dy * a / Math.max(dt, 0.001), dz * a / Math.max(dt, 0.001));
    B.pos.x += dx * a; B.pos.y += dy * a; B.pos.z += dz * a;
    // facing: toward the point of interest (or the travel direction while flying)
    const sp = Math.hypot(B.vel.x, B.vel.z); let fy = B.face;
    if (s.guide && sp > 1.2) fy = Math.atan2(B.vel.x, B.vel.z); else if (s.look) fy = Math.atan2(s.look.x - B.pos.x, s.look.z - B.pos.z);
    let d = fy - B.face; d = Math.atan2(Math.sin(d), Math.cos(d)); B.face += d * (1 - Math.exp(-6 * dt));
    if (B.spin > 0) { B.spin -= dt; B.face += dt * 14; }
    let hy = 0; if (B.hop > 0) { B.hop -= dt; hy = Math.sin((1 - B.hop / 0.6) * Math.PI) * 0.7; }
    root.position.set(B.pos.x, B.pos.y + hy, B.pos.z); root.rotation.y = B.face;
    root.rotation.z = Math.max(-0.35, Math.min(0.35, -d * 0.4)); root.rotation.x = Math.max(-0.4, Math.min(0.4, -B.vel.y * 0.04));
    const flap = Math.sin(B.t * (12 + Math.min(10, sp * 1.2) + (B.enter > 0 ? 10 : 0))) * 0.75;
    wings[0].rotation.z = flap; wings[1].rotation.z = -flap;
  };
  return B;
}
