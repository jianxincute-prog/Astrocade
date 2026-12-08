// Edit mode: orbiting overview of the lot; supply crates can be dragged and are saved to gameConfig.crates.
import { CRATES, LOT } from './logic/layout.js';
import { t } from './i18n.js';

export function runEditor({ camera, renderer, world, root, config, onFrame }) {
  const badge = document.createElement('div');
  badge.className = 'edit-badge';
  badge.textContent = t('edit.drag');
  root.appendChild(badge);

  let yaw = 0.6;
  let pitch = 0.75;
  let dist = 40;
  const target = new THREE.Vector3(0, 0, 0);
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2();
  let drag = null;
  let orbit = null;

  const setNdc = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  };
  const crateMeshes = () => Object.values(world.crates).flatMap((g) => g.children.filter((c) => c.isMesh));

  const el = renderer.domElement;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => {
    setNdc(e);
    const hit = ray.intersectObjects(crateMeshes(), false)[0];
    if (hit) drag = { key: hit.object.userData.crate, id: e.pointerId };
    else orbit = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) {
      setNdc(e);
      const p = new THREE.Vector3();
      if (ray.ray.intersectPlane(plane, p)) {
        const x = Math.max(LOT.x0 + 0.6, Math.min(LOT.x1 - 0.6, p.x));
        const z = Math.max(LOT.z0 + 0.6, Math.min(LOT.z1 - 0.6, p.z));
        world.crates[drag.key].position.set(x, 0, z);
        world.shadowDirty = true;
      }
    } else if (orbit && e.pointerId === orbit.id) {
      yaw -= (e.clientX - orbit.x) * 0.006;
      pitch = Math.max(0.25, Math.min(1.4, pitch + (e.clientY - orbit.y) * 0.004));
      orbit.x = e.clientX;
      orbit.y = e.clientY;
    }
  });
  window.addEventListener('pointerup', () => {
    if (drag) {
      const p = world.crates[drag.key].position;
      config.crates = { ...(config.crates || {}), [drag.key]: [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10] };
    }
    drag = null;
    orbit = null;
  });
  el.addEventListener('wheel', (e) => { dist = Math.max(12, Math.min(70, dist + e.deltaY * 0.03)); }, { passive: true });

  onFrame(() => {
    camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    camera.lookAt(target);
  });
  return { keys: Object.keys(CRATES) };
}
