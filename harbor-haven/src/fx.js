// Particle bursts and floating reward text.

const MAX = 600;

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  gr.addColorStop(0, '#fff');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.9)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Particles {
  /** size: point size in metres (bubbles use a bigger one than chips and dust). */
  constructor(scene, { size = 0.06, opacity = 1 } = {}) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.floor = new Float32Array(MAX);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = g;
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity, depthWrite: false, map: dotTexture(), alphaTest: 0.3 }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -999;
  }

  burst(p, color, n = 10, { speed = 1.5, up = 1.5, gravity = 6, life = 0.8, spread = 0.15, floor = 0.02, colors = null } = {}) {
    this.idle = 0;
    const c = new THREE.Color(color);
    const alt = colors && colors.map((x) => new THREE.Color(x));
    for (let k = 0; k < n; k++) {
      const i = this.next;
      if (alt) c.copy(alt[k % alt.length]);
      this.next = (this.next + 1) % MAX;
      this.pos[i * 3] = p.x + (Math.random() - 0.5) * spread;
      this.pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * spread;
      this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * spread;
      this.vel[i * 3] = (Math.random() - 0.5) * speed * 2;
      this.vel[i * 3 + 1] = Math.random() * up;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * speed * 2;
      const j = 0.85 + Math.random() * 0.3;
      this.col[i * 3] = c.r * j;
      this.col[i * 3 + 1] = c.g * j;
      this.col[i * 3 + 2] = c.b * j;
      this.life[i] = life * (0.6 + Math.random() * 0.6);
      this.grav[i] = gravity;
      this.floor[i] = floor;
    }
  }

  update(dt) {
    // nothing alive for a while: skip the per-particle loop and the GPU upload
    this.idle = (this.idle || 0) + dt;
    if (this.idle > 2.5) return;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] = Math.max(this.floor[i], this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt);
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

export function floatText(layer, text, cls = '') {
  const el = document.createElement('div');
  el.className = `float-text ${cls}`;
  el.textContent = text;
  el.style.left = `${300 + Math.random() * 120}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}
