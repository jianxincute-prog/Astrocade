// Floating job markers: an icon of the needed tool hovers over everything that is still dirty or broken.
// One THREE.Points batch per tool keeps it to a handful of draw calls.
import { TOOLS, neededTool } from '../logic/tasks.js';

export const TOOL_COLORS = {
  hand: '#ffd25a', mower: '#7be07b', sponge: '#5ad1ff', scraper: '#ff9f43',
  roller: '#3fd0c0', crowbar: '#ff5a4f', hammer: '#b388ff',
};

const MAX = 160;
const SHOW_DIST = 24; // metres: farther jobs are left to the HUD counts

function markerTexture(tool) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  // a map pin pointing down at the job; the tool icon sits upright inside the head
  const draw = (img) => {
    g.clearRect(0, 0, 128, 128);
    g.beginPath();
    g.moveTo(44, 84);
    g.lineTo(64, 124);
    g.lineTo(84, 84);
    g.closePath();
    g.fillStyle = TOOL_COLORS[tool];
    g.fill();
    g.beginPath();
    g.arc(64, 52, 46, 0, Math.PI * 2);
    g.fillStyle = TOOL_COLORS[tool];
    g.fill();
    g.beginPath();
    g.arc(64, 52, 38, 0, Math.PI * 2);
    g.fillStyle = '#fbf7ef';
    g.fill();
    if (img) {
      g.save();
      g.translate(64, 52);
      // diagonal tools (crowbar, scraper) are stood upright so they never read as a "no entry" slash
      if (tool === 'crowbar' || tool === 'scraper') g.rotate(-Math.PI / 4);
      g.drawImage(img, -32, -32, 64, 64);
      g.restore();
    }
    tex.needsUpdate = true;
  };
  draw(null);
  const a = lib.getAsset(`icon_${tool}`);
  if (a) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => draw(img);
    img.src = a.url;
  }
  return tex;
}

export class Markers {
  constructor(scene) {
    this.enabled = true;
    this.groups = {};
    this.anchors = new Map();
    for (const tool of TOOLS) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(MAX * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setDrawRange(0, 0);
      const mat = new THREE.PointsMaterial({ map: markerTexture(tool), size: 0.7, sizeAttenuation: true, transparent: true, alphaTest: 0.15, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 5;
      scene.add(pts);
      this.groups[tool] = { pts, pos, geo, mat };
    }
  }

  /** Re-place markers: every unfinished task within reach gets the icon of the tool it needs next. */
  update(tasks, world, camPos, skipId = null) {
    const counts = {};
    for (const tool of TOOLS) counts[tool] = 0;
    if (this.enabled) {
      for (const t of tasks) {
        if (t.id === skipId) continue;
        const need = neededTool(t);
        if (!need) continue;
        let a = this.anchors.get(`${t.id}:${t.stage}`);
        if (!a) {
          a = world.markerAnchor(t);
          this.anchors.set(`${t.id}:${t.stage}`, a);
        }
        const d = Math.hypot(a.x - camPos.x, a.z - camPos.z);
        // too far: the HUD strip covers it; too close: the target chip already explains it
        if (d > SHOW_DIST || Math.hypot(d, a.y - 1.62) < 2.2) continue;
        const gr = this.groups[need];
        const i = counts[need]++;
        if (i >= MAX) continue;
        gr.pos[i * 3] = a.x;
        gr.pos[i * 3 + 1] = a.y;
        gr.pos[i * 3 + 2] = a.z;
      }
    }
    for (const tool of TOOLS) {
      const gr = this.groups[tool];
      gr.geo.setDrawRange(0, Math.min(MAX, counts[tool]));
      gr.geo.attributes.position.needsUpdate = true;
    }
  }

  /** Gentle bob so markers read as UI, not scenery. */
  animate(time) {
    const s = 0.7 * (1 + Math.sin(time * 3) * 0.06);
    for (const tool of TOOLS) this.groups[tool].mat.size = s;
  }
}
