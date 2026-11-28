// A big, friendly cartoon whale that glides past under the water: the "awe" moment of the first dive (and a rare ambient event after that).
const THREE = window.THREE;

export function createWhale(scene) {
  const W = { active: false, t: 0, vel: new THREE.Vector3(), phase: 0 };
  const sph = new THREE.SphereGeometry(1, 16, 12), cone = new THREE.ConeGeometry(1, 1, 10), box = new THREE.BoxGeometry(1, 1, 1);
  const dark = new THREE.MeshLambertMaterial({ color: 0x3b5875, emissive: 0x0c1d2c }), belly = new THREE.MeshLambertMaterial({ color: 0xb7cfdc, emissive: 0x1c2c36 });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), black = new THREE.MeshBasicMaterial({ color: 0x101820 });
  const P = (g, m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); return o; };
  const g = new THREE.Group();
  g.add(P(sph, dark, 2.6, 2.4, 7.5, 0, 0, 0));                 // body (head towards +z)
  g.add(P(sph, belly, 2.35, 1.7, 6.8, 0, -0.75, 0.3));         // pale belly
  g.add(P(sph, dark, 2.1, 1.9, 2.6, 0, 0.1, 6.2));             // forehead
  [-1, 1].forEach(s => { g.add(P(sph, white, 0.42, 0.42, 0.2, s * 2.15, 0.35, 6.4)); g.add(P(sph, black, 0.22, 0.22, 0.12, s * 2.3, 0.35, 6.55)); });
  const tail = new THREE.Group(); tail.position.set(0, 0, -6.6);
  const tcone = P(cone, dark, 1.5, 6, 1.1, 0, 0, -2.5); tcone.rotation.x = -Math.PI / 2; tail.add(tcone);
  const flukes = new THREE.Group(); flukes.position.set(0, 0, -5.6); flukes.add(P(box, dark, 7, 0.22, 1.7, 0, 0, 0)); flukes.add(P(sph, dark, 1.0, 0.3, 1.1, 0, 0, 0.4)); tail.add(flukes);
  g.add(tail);
  const fin = P(cone, dark, 0.7, 1.7, 1.2, 0, 2.5, -1.5); fin.rotation.x = -0.4; g.add(fin);
  [-1, 1].forEach(s => { const f = P(sph, dark, 0.35, 0.9, 2.2, s * 2.6, -1.1, 2.2); f.rotation.z = s * 0.6; f.rotation.x = 0.3; g.add(f); });
  const root = new THREE.Group(); root.add(g); root.scale.setScalar(1.45); root.visible = false; scene.add(root);
  W.root = root; W.tail = tail; W.flukes = flukes;

  // start a pass: crosses 9 m in front of `from` (facing yaw), `depth` metres below the player (or at y=-16 from the surface)
  W.spawn = (px, py, pz, yaw, underwater) => {
    const side = Math.random() < 0.5 ? -1 : 1, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const y = underwater ? Math.max(-60, py - 7) : -15;
    root.position.set(px + fx * 10 + rx * side * 55, y, pz + fz * 10 + rz * side * 55);
    W.vel.set(-rx * side * 6.5, 0, -rz * side * 6.5); root.rotation.y = Math.atan2(W.vel.x, W.vel.z);
    W.active = true; W.t = 0; root.visible = true;
  };
  W.spawnAt = (x, y, z, vx, vz, sinkZ) => { W.sinkZ = sinkZ === undefined ? null : sinkZ; root.rotation.x = 0; root.position.set(x, y, z); W.vel.set(vx, 0, vz); root.rotation.y = Math.atan2(vx, vz); W.active = true; W.t = 0; root.visible = true; };
  W.update = (dt, px, pz) => {
    if (!W.active) return;
    W.t += dt; W.phase += dt * 1.1;
    root.position.x += W.vel.x * dt; root.position.z += W.vel.z * dt; root.position.y += Math.sin(W.phase * 0.7) * 0.4 * dt;
    W.tail.rotation.x = Math.sin(W.phase * 2.0) * 0.12; W.flukes.rotation.x = Math.sin(W.phase * 2.0 - 0.8) * 0.28;
    root.rotation.z = Math.sin(W.phase) * 0.04;
    if (W.sinkZ !== null && root.position.z > W.sinkZ) { root.position.y -= 4.5 * dt; root.rotation.x = Math.min(0.32, root.rotation.x + dt * 0.3); if (root.position.y < -68) { W.active = false; root.visible = false; } }
    if (W.t > 8 && Math.hypot(root.position.x - px, root.position.z - pz) > 80) { W.active = false; root.visible = false; }
    if (W.t > 40) { W.active = false; root.visible = false; }
  };
  W.dist = (px, py, pz) => root.position.distanceTo(new THREE.Vector3(px, py, pz));
  return W;
}
