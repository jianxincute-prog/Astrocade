// Touch (virtual joystick + drag look + action button), mouse (pointer lock / drag) and keyboard input.

export class Input {
  constructor(surface, joyBase, joyKnob) {
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.actionButton = false;
    this.actionKey = false;
    this.actionMouse = false;
    this.keys = new Set();
    this.joy = null;
    this.lookId = null;
    this.locked = false;
    this.enabled = true;
    this.joyBase = joyBase;
    this.joyKnob = joyKnob;
    this.surface = surface;
    this.onKeyTool = null;

    surface.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.moveEv(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (['Space', 'KeyE', 'KeyF'].includes(e.code)) this.actionKey = true;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 7 && this.onKeyTool) this.onKeyTool(n - 1);
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (['Space', 'KeyE', 'KeyF'].includes(e.code)) this.actionKey = false;
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.actionKey = false; this.actionMouse = false; });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === surface;
      if (!this.locked) this.actionMouse = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (Math.abs(e.movementX) > 150 || Math.abs(e.movementY) > 150) return; // browsers report a jump right after locking
      if (this.locked && this.enabled) { this.look.x += e.movementX * 0.8; this.look.y += e.movementY * 0.8; }
    });
    window.addEventListener('mousedown', (e) => { if (this.locked && e.button === 0) this.actionMouse = true; });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.actionMouse = false; });
  }

  get action() {
    return this.enabled && (this.actionButton || this.actionKey || this.actionMouse || this.tapLatch);
  }

  /** A press shorter than a frame still counts once: call after each frame has read `action`. */
  endFrame() {
    this.tapLatch = false;
  }

  down(e) {
    if (!this.enabled) return;
    if (e.pointerType === 'mouse') {
      if (!this.locked && this.surface.requestPointerLock) {
        try {
          const r = this.surface.requestPointerLock();
          if (r && r.catch) r.catch(() => {});
        } catch (err) { /* iframe may forbid pointer lock: fall back to drag */ }
      }
      this.lookId = e.pointerId;
      this.lx = e.clientX; this.ly = e.clientY;
      return;
    }
    const rect = this.surface.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x < 0.5 && !this.joy) {
      // the stick always sits bottom-left; a thumb that lands away from it pulls the whole stick under the thumb
      this.joyBase.style.transform = '';
      const b = this.joyBase.getBoundingClientRect();
      const hx = b.left + b.width / 2, hy = b.top + b.height / 2;
      const near = Math.hypot(e.clientX - hx, e.clientY - hy) <= b.width * 0.6;
      const ox = near ? hx : e.clientX, oy = near ? hy : e.clientY;
      if (!near) this.joyBase.style.transform = `translate(${ox - hx}px, ${oy - hy}px)`;
      this.joy = { id: e.pointerId, x: ox, y: oy, r: b.width * 0.36 };
      this.joyBase.classList.add('active');
      this.moveEv(e);
    } else if (this.lookId === null) {
      this.lookId = e.pointerId;
      this.lx = e.clientX; this.ly = e.clientY;
    }
  }

  moveEv(e) {
    if (this.joy && e.pointerId === this.joy.id) {
      let dx = e.clientX - this.joy.x;
      let dy = e.clientY - this.joy.y;
      const d = Math.hypot(dx, dy);
      const R = this.joy.r;
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      this.move.x = dx / R;
      this.move.y = -dy / R;
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (e.pointerId === this.lookId && !this.locked) {
      this.look.x += e.clientX - this.lx;
      this.look.y += e.clientY - this.ly;
      this.lx = e.clientX; this.ly = e.clientY;
    }
  }

  up(e) {
    if (this.joy && e.pointerId === this.joy.id) {
      this.joy = null;
      this.move.x = this.move.y = 0;
      this.homeStick();
    }
    if (e.pointerId === this.lookId) this.lookId = null;
  }

  /** Send the stick back to its resting place, knob centred. */
  homeStick() {
    this.joyBase.classList.remove('active');
    this.joyBase.style.transform = '';
    this.joyKnob.style.transform = '';
  }

  /** Combined movement vector (joystick + keys). */
  moveVector() {
    let x = this.move.x;
    let y = this.move.y;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    return this.enabled ? { x, y } : { x: 0, y: 0 };
  }

  consumeLook() {
    const l = { ...this.look };
    this.look.x = this.look.y = 0;
    return this.enabled ? l : { x: 0, y: 0 };
  }

  reset() {
    this.joy = null;
    this.lookId = null;
    this.move.x = this.move.y = 0;
    this.actionButton = false;
    this.homeStick();
    if (document.exitPointerLock && this.locked) document.exitPointerLock();
  }
}
