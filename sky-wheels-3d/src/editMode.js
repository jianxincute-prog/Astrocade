import { clamp } from './physicsMath.js';

/**
 * Interactive Edit Mode controller.
 * Disables gameplay and lets the creator drag the wheelchair start position
 * and customize colors, writing changes directly to window.gameConfig.
 */
export function startEditMode({ world, rig, ui }) {
  ui.showEditOverlay(true);

  const cfg = window.gameConfig || {};
  cfg.editor = cfg.editor || {
    startOffsetX: 0,
    wheelchairColor: '#ff4757',
    shirtColor: '#2ed573',
  };
  window.gameConfig = cfg;

  rig.reset();
  rig.root.position.set(cfg.editor.startOffsetX || 0, 0, -2);
  rig.setColors(cfg.editor.wheelchairColor, cfg.editor.shirtColor);

  // Build 2 showcase planks
  const sampleSeg = {
    index: 0,
    type: 'straight',
    x: 0,
    y: 0,
    z: -10,
    width: (cfg.settings && cfg.settings.plankWidth) || 5.2,
    length: 24,
    thickness: 0.6,
    rampAngle: 0,
    movingAmp: 0,
    movingSpeed: 0,
    phase: 0,
    hasSpeedPad: false,
    obstacles: [
      { kind: 'duck', x: -1.5, z: -10, radius: 0.75, height: 1.35 },
      { kind: 'cone', x: 1.6, z: -14, radius: 0.6, height: 1.2 },
    ],
    coins: [{ x: 0, y: 1.1, z: -8 }],
  };
  const bundle = world.buildSegmentMesh(sampleSeg);

  let dragging = false;
  let lastX = 0;

  const canvas = world.renderer.domElement;
  function onDown(e) {
    dragging = true;
    lastX = e.clientX;
  }
  function onMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    const halfW = sampleSeg.width * 0.5 - 0.8;
    const nextX = clamp((cfg.editor.startOffsetX || 0) + dx * 0.015, -halfW, halfW);
    cfg.editor.startOffsetX = Number(nextX.toFixed(2));
    rig.root.position.x = cfg.editor.startOffsetX;
  }
  function onUp() {
    dragging = false;
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const chairColors = ['#ff4757', '#1e90ff', '#ffa502', '#a55eea'];
  const shirtColors = ['#2ed573', '#ff6b81', '#70a1ff', '#ffd32a'];

  ui.bindEditButtons({
    onCycleChair: () => {
      const idx = chairColors.indexOf(cfg.editor.wheelchairColor);
      cfg.editor.wheelchairColor = chairColors[(idx + 1) % chairColors.length];
      rig.setColors(cfg.editor.wheelchairColor, cfg.editor.shirtColor);
    },
    onCycleShirt: () => {
      const idx = shirtColors.indexOf(cfg.editor.shirtColor);
      cfg.editor.shirtColor = shirtColors[(idx + 1) % shirtColors.length];
      rig.setColors(cfg.editor.wheelchairColor, cfg.editor.shirtColor);
    },
  });

  let animId = 0;
  let t = 0;
  function loop() {
    t += 0.016;
    world.camera.position.set(Math.sin(t * 0.4) * 2.2, 4.2, 4.5);
    world.camera.lookAt(rig.root.position.x, 1.0, rig.root.position.z - 2);
    world.render();
    animId = requestAnimationFrame(loop);
  }
  loop();

  return () => {
    cancelAnimationFrame(animId);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    world.removeSegmentBundle(bundle);
  };
}
