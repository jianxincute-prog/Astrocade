// Pure 2D collision helpers on the XZ plane (circle player vs axis-aligned boxes).

/** Push point {x,z} with radius r out of every box {x0,x1,z0,z1}. Mutates and returns p. */
export function resolveCircle(p, r, boxes) {
  for (let iter = 0; iter < 2; iter++) {
    for (const b of boxes) {
      const cx = Math.max(b.x0, Math.min(p.x, b.x1));
      const cz = Math.max(b.z0, Math.min(p.z, b.z1));
      const dx = p.x - cx;
      const dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        p.x = cx + (dx / d) * r;
        p.z = cz + (dz / d) * r;
      } else {
        // centre inside the box: exit along the shallowest axis
        const opts = [
          [b.x0 - r - p.x, 0], [b.x1 + r - p.x, 0], [0, b.z0 - r - p.z], [0, b.z1 + r - p.z],
        ];
        opts.sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]));
        p.x += opts[0][0];
        p.z += opts[0][1];
      }
    }
  }
  return p;
}

export function clampToRect(p, rect, r) {
  p.x = Math.max(rect.x0 + r, Math.min(rect.x1 - r, p.x));
  p.z = Math.max(rect.z0 + r, Math.min(rect.z1 - r, p.z));
  return p;
}
