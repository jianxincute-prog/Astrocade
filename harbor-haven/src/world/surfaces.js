// Brushable surfaces: a greyscale mask canvas (used as an alphaMap) that the player scrapes, scrubs
// or paints where they aim, paired with a coverage grid that measures how much has really been worked.
// The mask is low-res; the sharp look comes from the material's own texture.
import { createGrid, stamp, coverage } from '../logic/coverage.js';

const PX = 36; // mask pixels per metre

export class Surface {
  /** w,h in metres; holes in surface metres; full: mask starts opaque (dirt to remove) or empty (paint to add) */
  constructor(w, h, holes = [], full = true) {
    this.w = w;
    this.h = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.max(16, Math.ceil(w * PX));
    this.canvas.height = Math.max(16, Math.ceil(h * PX));
    this.g = this.canvas.getContext('2d');
    this.g.fillStyle = full ? '#fff' : '#000';
    this.g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.grid = createGrid(w, h, 0.2, holes);
    this.dirty = false;
  }

  px(u, v) {
    return [u * PX, (this.h - v) * PX];
  }

  /** Remove material around (u,v): scraping / scrubbing. amount ≈ wear added at the centre. */
  erase(u, v, r, amount) {
    const g = this.g;
    const [x, y] = this.px(u, v);
    const R = r * PX;
    g.save();
    const a = Math.min(1, amount * 1.15);
    const gr = g.createRadialGradient(x, y, R * 0.2, x, y, R);
    gr.addColorStop(0, `rgba(0,0,0,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - R, y - R, R * 2, R * 2);
    // ragged flakes come away around the blade
    g.fillStyle = `rgba(0,0,0,${Math.min(1, a * 1.6)})`;
    for (let i = 0; i < 3; i++) {
      const fx = x + (Math.random() - 0.5) * R * 1.3;
      const fy = y + (Math.random() - 0.5) * R * 1.3;
      g.beginPath();
      g.ellipse(fx, fy, R * (0.12 + Math.random() * 0.2), R * (0.08 + Math.random() * 0.15), Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    this.dirty = true;
    return stamp(this.grid, u, v, r, amount);
  }

  /** Lay paint around (u,v) in roller-shaped dabs that build up to a solid coat. */
  paint(u, v, r, amount) {
    const g = this.g;
    const [x, y] = this.px(u, v);
    const R = r * PX;
    g.save();
    g.fillStyle = '#fff';
    g.globalAlpha = Math.min(1, amount * 1.1);
    g.beginPath();
    g.ellipse(x, y, R * 0.95, R * 0.8, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = Math.min(1, amount * 0.6);
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.ellipse(x + (Math.random() - 0.5) * R * 0.6, y + (Math.random() - 0.5) * R * 0.6, R * 0.7, R * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    this.dirty = true;
    return stamp(this.grid, u, v, r, amount);
  }

  coverage() {
    return coverage(this.grid);
  }

  /** Upload changed pixels at most once per frame. */
  flush() {
    if (this.dirty) {
      this.tex.needsUpdate = true;
      this.dirty = false;
    }
  }

  dispose() {
    this.tex.dispose();
  }
}

/**
 * Let `mat` read its alphaMap through its own UV scale (geometry uv × scale), independent of the
 * colour map's tiling. Three r149 otherwise samples every map with the colour map's transform.
 */
export function useMask(mat, surface, scaleU, scaleV) {
  mat.alphaMap = surface.tex;
  mat.transparent = true;
  mat.alphaTest = 0.03;
  mat.depthWrite = false;
  mat.userData.maskScale = { value: new THREE.Vector2(scaleU, scaleV) };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.maskScale = mat.userData.maskScale;
    sh.vertexShader = 'uniform vec2 maskScale;\nvarying vec2 vMaskUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMaskUv = uv * maskScale;');
    sh.fragmentShader = 'varying vec2 vMaskUv;\n' + sh.fragmentShader.replace('#include <alphamap_fragment>', 'diffuseColor.a *= texture2D( alphaMap, vMaskUv ).g;');
  };
  mat.customProgramCacheKey = () => 'uv-mask';
  mat.needsUpdate = true;
}
