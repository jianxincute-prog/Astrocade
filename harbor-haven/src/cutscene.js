// Before / after cutscene played when a house is finished: the camera glides past the front yard, the
// living room and the backyard while a wipe slides from the run-down "before" scene to the restored one.

// Each shot: camera glides from `from` to `to`, looking from `look` to `lookTo`.
const SHOTS = [
  { dur: 4.4, from: [-9, 3.4, 20.5], to: [8, 3.0, 18.5], look: [0, 2.0, 4], lookTo: [0, 1.8, 3] },
  { dur: 4.0, from: [-5.4, 1.75, 4.9], to: [-3.4, 1.75, 5.0], look: [1.5, 1.0, 1.2], lookTo: [2.8, 1.0, 0.8] },
  { dur: 4.0, from: [11, 3.2, -15.5], to: [-7, 3.2, -16.5], look: [0, 1.6, -5], lookTo: [0, 1.6, -5] },
];

const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Share of the screen (from the left) still showing the "before" scene at time k (0..1) of a shot. */
export const beforeShare = (k) => 1 - smooth(0.18, 0.82, k);

export class Cutscene {
  constructor(camera, before, after) {
    this.camera = camera;
    this.before = before;
    this.after = after;
    this.shot = 0;
    this.t = 0;
    this.split = 1;
    this.size = new THREE.Vector2();
    this.look = new THREE.Vector3();
  }

  /** Advance; returns false once every shot has played. */
  update(dt) {
    this.t += dt;
    let s = SHOTS[this.shot];
    if (this.t >= s.dur) {
      this.t = 0;
      this.shot++;
      if (this.shot >= SHOTS.length) return false;
      s = SHOTS[this.shot];
    }
    const k = this.t / s.dur;
    const e = smooth(0, 1, k);
    const lerp = (a, b) => a.map((v, i) => v + (b[i] - v) * e);
    this.camera.position.set(...lerp(s.from, s.to));
    this.look.set(...lerp(s.look, s.lookTo));
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
    this.split = beforeShare(k);
    return true;
  }

  skip() {
    this.shot = SHOTS.length - 1;
    this.t = SHOTS[this.shot].dur;
  }

  /** Left of the wipe shows the old house, right of it the restored one. */
  render(renderer) {
    renderer.getSize(this.size);
    const w = this.size.x;
    const h = this.size.y;
    const sx = Math.round(w * this.split);
    renderer.setScissorTest(true);
    if (sx > 0) {
      renderer.setScissor(0, 0, sx, h);
      renderer.render(this.before, this.camera);
    }
    if (sx < w) {
      renderer.setScissor(sx, 0, w - sx, h);
      renderer.render(this.after, this.camera);
    }
    renderer.setScissorTest(false);
  }
}
