/**
 * Three.js 3D renderer for 3D Meme Rampage.
 */

import { ARENA_HALF_SIZE, MEMES } from './constants.js';
import {
  buildHumanoidCharacter,
  animateCharacterRig,
  buildMoaiStatueHead,
  setCharacterCamera,
} from './characters.js';

const THREE = window.THREE;

export class GameRenderer {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x56cfe1);
    this.scene.fog = new THREE.Fog(0x56cfe1, 38, 105);

    this.camera = new THREE.PerspectiveCamera(
      54,
      window.innerWidth / window.innerHeight,
      0.1,
      180
    );
    this.camPos = new THREE.Vector3(0, 14, 24);
    this.camLook = new THREE.Vector3(0, 1, 0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    setCharacterCamera(this.camera);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.id = 'game-canvas';
    document.body.prepend(this.renderer.domElement);

    this.textures = {};
    this.propMeshes = new Map();
    this.playerMesh = null;
    this.feverRing = null;
    this.particles = [];
    this.shakeIntensity = 0;
    this.orbitAngle = 0;
    this.animTime = 0;
    this.playerYaw = Math.PI;

    this._setupLights();
    this._setupCityArena();
    this._setupEditGizmo();

    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  preloadTextures() {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const ids = [
      'crate_meme',
      'tnt_meme',
      'meme_doge',
      'meme_frog',
      'meme_cat',
      'meme_banana',
      'meme_moai',
    ];
    for (const id of ids) {
      const asset = window.lib.getAsset(id);
      if (asset && asset.url) {
        const tex = loader.load(asset.url);
        tex.encoding = THREE.sRGBEncoding;
        this.textures[id] = tex;
      }
    }
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0x3a2d6d, 0.95);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfff5d6, 1.3);
    dir.position.set(18, 34, 20);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 4;
    dir.shadow.camera.far = 95;
    dir.shadow.camera.left = -38;
    dir.shadow.camera.right = 38;
    dir.shadow.camera.top = 38;
    dir.shadow.camera.bottom = -38;
    this.scene.add(dir);
  }

  _setupCityArena() {
    const size = ARENA_HALF_SIZE * 2 + 4;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(size, 2, size),
      new THREE.MeshStandardMaterial({ color: 0x3a3f58, roughness: 0.85 })
    );
    floor.position.set(0, -1, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Central neon plaza circle
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(10, 40),
      new THREE.MeshStandardMaterial({ color: 0x7209b7, roughness: 0.7 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Road stripes (cross)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.8 });
    const roadX = new THREE.Mesh(new THREE.PlaneGeometry(size - 4, 7), roadMat);
    roadX.rotation.x = -Math.PI / 2;
    roadX.position.y = 0.015;
    roadX.receiveShadow = true;
    const roadZ = new THREE.Mesh(new THREE.PlaneGeometry(7, size - 4), roadMat);
    roadZ.rotation.x = -Math.PI / 2;
    roadZ.position.y = 0.016;
    roadZ.receiveShadow = true;
    this.scene.add(roadX, roadZ);

    // Perimeter colorful curb
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xf72585, roughness: 0.5 });
    const curbDist = ARENA_HALF_SIZE + 0.6;
    const curbs = [
      [0, 0.4, -curbDist, size, 0.8, 1.2],
      [0, 0.4, curbDist, size, 0.8, 1.2],
      [-curbDist, 0.4, 0, 1.2, 0.8, size],
      [curbDist, 0.4, 0, 1.2, 0.8, size],
    ];
    for (const [x, y, z, w, h, d] of curbs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), curbMat);
      m.position.set(x, y, z);
      this.scene.add(m);
    }
  }

  _setupEditGizmo() {
    const ringGeo = new THREE.RingGeometry(1.5, 2.0, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.editRing = new THREE.Mesh(ringGeo, ringMat);
    this.editRing.rotation.x = -Math.PI / 2;
    this.editRing.visible = false;
    this.scene.add(this.editRing);
  }

  setEditModeVisuals(enabled, startPos) {
    this.editRing.visible = enabled;
    if (enabled && startPos) {
      this.editRing.position.set(startPos.x, 0.12, startPos.z);
    }
  }

  setPlayerMeme(memeSpec = MEMES[0]) {
    if (this.playerMesh) {
      this.scene.remove(this.playerMesh);
    }
    const group = buildHumanoidCharacter(memeSpec.id);

    // Fever aura ring at feet level
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.5, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffbe0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ring.visible = false;
    group.add(ring);
    this.feverRing = ring;

    this.playerMesh = group;
    this.scene.add(this.playerMesh);
  }

  _createPropMesh(propRecord) {
    const { type, spec } = propRecord;
    const group = new THREE.Group();

    if (type === 'cone') {
      const mesh = new THREE.Mesh(
        new THREE.ConeGeometry(spec.sx * 0.5, spec.sy, 12),
        new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.5 })
      );
      mesh.castShadow = true;
      group.add(mesh);
    } else if (type === 'car') {
      const colors = [0x3a86ff, 0xff006e, 0xffbe0b, 0x06d6a0];
      const carColor = colors[propRecord.id % colors.length];
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(spec.sx, spec.sy * 0.55, spec.sz),
        new THREE.MeshStandardMaterial({ color: carColor, roughness: 0.35 })
      );
      body.position.y = -0.2;
      body.castShadow = true;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(spec.sx * 0.82, spec.sy * 0.45, spec.sz * 0.52),
        new THREE.MeshStandardMaterial({ color: 0x90e0ef, roughness: 0.2 })
      );
      cabin.position.y = 0.35;
      cabin.castShadow = true;
      group.add(body, cabin);
    } else if (type === 'building') {
      const bColors = [0x9b5de5, 0x4cc9f0, 0xf15bb5, 0x00bbf9];
      const col = bColors[propRecord.id % bColors.length];
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(spec.sx, spec.sy, spec.sz),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
      );
      bldg.castShadow = true;
      bldg.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(spec.sx * 0.85, 0.45, spec.sz * 0.85),
        new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.4 })
      );
      roof.position.y = spec.sy * 0.5 + 0.2;
      group.add(bldg, roof);
    } else if (spec.isNpc) {
      const charId = type === 'npc_cat' ? 'cat' : 'frog';
      const npc = buildHumanoidCharacter(charId, { npc: true });
      const scale = type === 'npc_cat' ? 0.92 : 0.72;
      npc.scale.setScalar(scale);
      group.add(npc);
      group.userData.rig = npc.userData.rig;
      group.userData.isNpcMesh = true;
      group.userData.halfH = spec.sy * 0.5;
    } else if (type === 'statue') {
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(spec.sx, spec.sy * 0.65, spec.sz),
        new THREE.MeshStandardMaterial({ color: 0x6c757d, roughness: 0.75 })
      );
      ped.position.y = -spec.sy * 0.15;
      ped.castShadow = true;
      group.add(ped);
      const moaiHead = buildMoaiStatueHead();
      moaiHead.scale.setScalar(1.65);
      moaiHead.position.y = spec.sy * 0.15;
      group.add(moaiHead);
    } else {
      const tex = spec.textured ? this.textures[spec.textured] : null;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(spec.sx, spec.sy, spec.sz),
        new THREE.MeshStandardMaterial({
          color: tex ? 0xffffff : spec.color,
          map: tex || null,
          roughness: 0.5,
        })
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    return group;
  }

  syncPhysics(physicsWorld, isDashing = false) {
    // Sync player humanoid
    if (this.playerMesh && physicsWorld.playerBody) {
      const pb = physicsWorld.playerBody;
      this.playerMesh.position.set(
        pb.position.x,
        pb.position.y - physicsWorld.playerSize,
        pb.position.z
      );
      const speed = Math.hypot(pb.velocity.x, pb.velocity.z);
      if (speed > 0.6) {
        const targetYaw = Math.atan2(pb.velocity.x, pb.velocity.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * 0.25;
      }
      this.playerMesh.rotation.set(0, this.playerYaw, 0);
      this.playerMesh.scale.setScalar(physicsWorld.playerSize * 0.95);
      animateCharacterRig(this.playerMesh, this.animTime, speed / 12, false, isDashing);
      if (this.feverRing) {
        this.feverRing.visible = physicsWorld.isFever;
      }
    }

    // Sync props & NPCs
    const activeIds = new Set();
    for (const p of physicsWorld.props) {
      activeIds.add(p.id);
      let mesh = this.propMeshes.get(p.id);
      if (!mesh) {
        mesh = this._createPropMesh(p);
        this.scene.add(mesh);
        this.propMeshes.set(p.id, mesh);
      }
      if (mesh.userData.isNpcMesh && !p.smashed) {
        mesh.position.set(
          p.body.position.x,
          p.body.position.y - mesh.userData.halfH,
          p.body.position.z
        );
        const npcSpeed = Math.hypot(p.body.velocity.x, p.body.velocity.z);
        mesh.rotation.set(0, Math.atan2(p.body.velocity.x, p.body.velocity.z), 0);
        animateCharacterRig(mesh, this.animTime + p.id * 0.5, npcSpeed / 4, p.isPanicking, false);
      } else {
        mesh.position.copy(p.body.position);
        mesh.quaternion.copy(p.body.quaternion);
      }
      if (p.smashed) {
        mesh.scale.setScalar(Math.max(0.15, p.flyTimer / 0.55));
      }
    }

    for (const [id, mesh] of this.propMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.propMeshes.delete(id);
      }
    }
  }

  spawnParticles(pos, color = 0xffbe0b, count = 10, speed = 10) {
    const geo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos.x, pos.y + 0.5, pos.z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * speed * 1.5,
        vy: Math.random() * speed + 3,
        vz: (Math.random() - 0.5) * speed * 1.5,
        life: 0.55 + Math.random() * 0.3,
      });
    }
  }

  triggerShake(amount = 0.5) {
    this.shakeIntensity = Math.min(1.4, Math.max(this.shakeIntensity, amount));
  }

  update(dt, playerBody, playerSize, isTitleOrbit = false) {
    this.animTime += dt;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 26 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 7 * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life));
    }

    if (isTitleOrbit) {
      this.orbitAngle += dt * 0.3;
      this.camera.position.set(
        Math.sin(this.orbitAngle) * 26,
        16,
        Math.cos(this.orbitAngle) * 26
      );
      this.camera.lookAt(0, 1.5, 0);
    } else if (playerBody) {
      const targetPos = new THREE.Vector3(
        playerBody.position.x,
        10.5 + playerSize * 3.4,
        playerBody.position.z + 12.5 + playerSize * 3.8
      );
      this.camPos.lerp(targetPos, Math.min(1, dt * 7));
      const targetLook = new THREE.Vector3(
        playerBody.position.x,
        playerSize * 0.5,
        playerBody.position.z - 2
      );
      this.camLook.lerp(targetLook, Math.min(1, dt * 9));

      this.camera.position.copy(this.camPos);
      if (this.shakeIntensity > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
        this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
        this.shakeIntensity *= Math.pow(0.02, dt);
      } else {
        this.shakeIntensity = 0;
      }
      this.camera.lookAt(this.camLook);
    }

    this.renderer.render(this.scene, this.camera);
  }

  screenToArenaPlane(clientX, clientY) {
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const target = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, target);
    return target;
  }
}
