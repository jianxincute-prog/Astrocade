// Pure coverage grid: tracks how much of a rectangular surface (with holes) has been worked over.

/**
 * w, h: surface size in metres; cell: cell size; holes: [{u0,u1,v0,v1}] rectangles to ignore.
 */
export function createGrid(w, h, cell = 0.2, holes = []) {
  const cols = Math.max(1, Math.ceil(w / cell));
  const rows = Math.max(1, Math.ceil(h / cell));
  const wear = new Float32Array(cols * rows);
  const valid = new Uint8Array(cols * rows);
  let total = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5) * cell;
      const v = (r + 0.5) * cell;
      if (u > w || v > h) continue;
      if (holes.some((o) => u > o.u0 && u < o.u1 && v > o.v0 && v < o.v1)) continue;
      valid[r * cols + c] = 1;
      total++;
    }
  }
  return { w, h, cell, cols, rows, wear, valid, total: Math.max(1, total), done: 0 };
}

/**
 * Work the surface at (u,v) with a round brush of radius r. `amount` is how much wear the brush
 * centre adds (1 = fully worked); it falls off towards the rim. Returns the coverage 0..1.
 */
export function stamp(g, u, v, r, amount) {
  const c0 = Math.max(0, Math.floor((u - r) / g.cell));
  const c1 = Math.min(g.cols - 1, Math.floor((u + r) / g.cell));
  const r0 = Math.max(0, Math.floor((v - r) / g.cell));
  const r1 = Math.min(g.rows - 1, Math.floor((v + r) / g.cell));
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const i = row * g.cols + col;
      if (!g.valid[i] || g.wear[i] >= 1) continue;
      const du = (col + 0.5) * g.cell - u;
      const dv = (row + 0.5) * g.cell - v;
      const d = Math.sqrt(du * du + dv * dv) / r;
      if (d >= 1) continue;
      g.wear[i] += amount * (1 - d * d * 0.6);
      if (g.wear[i] >= 1) g.done++;
    }
  }
  return coverage(g);
}

export const coverage = (g) => g.done / g.total;
