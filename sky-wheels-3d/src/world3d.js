import { QUALITY_PRESETS } from './quality.js';

const THEMES = {
  sunny: {
    sky: 0x4cc9f0,
    fog: 0x90e0ef,
    sunColor: 0xfff5d6,
    ambient: 0xffffff,
  },
  sunset: {
    sky: 0xff758f,
    fog: 0xffb3c1,
    sunColor: 0xffd166,
    ambient: 0xffe5ec,
  },
  neon: {
    sky: 0x1b1464,
    fog: 0x2c227a,
    sunColor: 0x00f5d4,
    ambient: 0xa0c4ff,
  },
};

export function createWorld3D(container, tier = 'high') {
  const THREE = window.THREE;
  // Antialiasing can only be chosen at context creation, so it follows the starting tier.
  const renderer = new THREE.WebGLRenderer({
    antialias: (QUALITY_PRESETS[tier] || QUALITY_PRESETS.high).antialias,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(THEMES.sunny.sky);
  scene.fog = new THREE.FogExp2(THEMES.sunny.fog, 0.011);

  const camera = new THREE.PerspectiveCamera(62, 720 / 1280, 0.1, 260);
  camera.position.set(0, 5.2, 7.5);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.78);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xfff5d6, 1.15);
  dirLight.position.set(12, 24, 14);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 80;
  const d = 22;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);
  scene.add(dirLight.target);

  // Load wood texture from asset_map via lib.getAsset
  let woodTexture = null;
  const woodAsset = typeof lib !== 'undefined' && lib.getAsset ? lib.getAsset('wood_plank_tex') : null;
  if (woodAsset && woodAsset.url) {
    const loader = new THREE.TextureLoader();
    woodTexture = loader.load(woodAsset.url);
    woodTexture.wrapS = THREE.RepeatWrapping;
    woodTexture.wrapT = THREE.RepeatWrapping;
    woodTexture.colorSpace = THREE.SRGBColorSpace;
  }

  const plankMat = new THREE.MeshStandardMaterial({
    color: woodTexture ? 0xffffff : 0xd49b54,
    map: woodTexture || null,
    roughness: 0.75,
    metalness: 0.05,
  });

  // Fragile planks look cracked/reddish so players can tell them apart from afar.
  const fragileMat = new THREE.MeshStandardMaterial({
    color: 0xff9b7a,
    map: woodTexture || null,
    roughness: 0.9,
    metalness: 0.0,
  });
  const windZoneMat = new THREE.MeshBasicMaterial({
    color: 0xbde0fe,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const windStreakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  const gatePostMat = new THREE.MeshStandardMaterial({ color: 0x00bbf9, emissive: 0x0077b6, emissiveIntensity: 0.6 });
  const gateBeamMat = new THREE.MeshStandardMaterial({ color: 0xffd32a, emissive: 0xff9f1a, emissiveIntensity: 0.5 });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    roughness: 0.85,
  });

  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xff9f1a,
    emissiveIntensity: 0.35,
    metalness: 0.75,
    roughness: 0.2,
  });

  const speedPadMat = new THREE.MeshStandardMaterial({
    color: 0x00f5d4,
    emissive: 0x00bbf9,
    emissiveIntensity: 0.8,
    roughness: 0.3,
  });

  // Fluffy 3D clouds drifting below
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
  });
  for (let i = 0; i < 28; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 3);
    for (let p = 0; p < puffs; p++) {
      const r = 2.2 + Math.random() * 2.8;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((p - 1) * 2.4, Math.random() * 1.1, (Math.random() - 0.5) * 2);
      puff.scale.y = 0.62;
      cg.add(puff);
    }
    cg.position.set(
      (Math.random() - 0.5) * 85,
      -8 - Math.random() * 14,
      20 - Math.random() * 180
    );
    scene.add(cg);
    clouds.push(cg);
  }

  // Quality tiers: pixel ratio, shadows, cloud count and particle volume.
  let particleScale = 1;
  function setQuality(nextTier) {
    const q = QUALITY_PRESETS[nextTier] || QUALITY_PRESETS.high;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    renderer.setSize(720, 1280, false);
    dirLight.castShadow = q.shadows;
    if (q.shadows && dirLight.shadow.mapSize.x !== q.shadowMapSize) {
      dirLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
      if (dirLight.shadow.map) {
        dirLight.shadow.map.dispose();
        dirLight.shadow.map = null;
      }
    }
    clouds.forEach((c, i) => {
      c.visible = i < q.clouds;
    });
    particleScale = q.particleScale;
  }
  setQuality(tier);

  // Particles
  const particles = [];
  const particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);

  const particleMats = new Map();
  function particleMat(colorHex) {
    let m = particleMats.get(colorHex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: colorHex });
      particleMats.set(colorHex, m);
    }
    return m;
  }

  // Short-lived puff behind the wheels; no gravity, drifts back a little.
  function spawnTrail(x, y, z, colorHex) {
    const m = new THREE.Mesh(particleGeo, particleMat(colorHex));
    m.position.set(x + (Math.random() - 0.5) * 0.3, y + 0.15, z);
    scene.add(m);
    particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 0.6,
      vy: 0.4 + Math.random() * 0.6,
      vz: 2 + Math.random() * 2,
      life: 0.35,
      gravity: 0,
    });
  }

  function spawnBurst(x, y, z, colorHex, count = 10) {
    const mat = particleMat(colorHex);
    const n = Math.max(1, Math.round(count * particleScale));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(particleGeo, mat);
      m.position.set(x, y, z);
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 8,
        vy: 2 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 8,
        life: 0.55 + Math.random() * 0.3,
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.vy -= (p.gravity === undefined ? 18 : p.gravity) * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.5));
    }
  }

  function buildObstacleMesh(obs) {
    const g = new THREE.Group();
    if (obs.kind === 'cone') {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.15, 12),
        new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: 0.5 })
      );
      cone.position.y = 0.58;
      cone.castShadow = true;
      g.add(cone);
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.14, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x2f3542 })
      );
      base.position.y = 0.07;
      g.add(base);
    } else if (obs.kind === 'duck') {
      // Giant absurd yellow rubber duck!
      const yellow = new THREE.MeshStandardMaterial({ color: 0xffdd00, roughness: 0.4 });
      const orange = new THREE.MeshStandardMaterial({ color: 0xff7b00, roughness: 0.5 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), yellow);
      body.scale.set(1, 0.85, 1.2);
      body.position.y = 0.52;
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), yellow);
      head.position.set(0, 1.1, 0.35);
      head.castShadow = true;
      g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 8), orange);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 1.05, 0.72);
      g.add(beak);
    } else if (obs.kind === 'barrel') {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 1.15, 14),
        new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.6 })
      );
      barrel.position.y = 0.58;
      barrel.castShadow = true;
      g.add(barrel);
    } else if (obs.kind === 'spinner') {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.28, 1.0, 10),
        new THREE.MeshStandardMaterial({ color: 0x2f3542 })
      );
      post.position.y = 0.5;
      g.add(post);

      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(obs.armLength * 2, 0.28, 0.28),
        new THREE.MeshStandardMaterial({ color: 0xff4757, roughness: 0.4 })
      );
      bar.position.y = obs.height;
      bar.castShadow = true;
      bar.name = 'spinnerArm';
      g.add(bar);
    }
    g.position.set(obs.x, 0, obs.z);
    return g;
  }

  function buildSegmentMesh(seg) {
    const group = new THREE.Group();

    const plankGeo = new THREE.BoxGeometry(seg.width, seg.thickness, seg.length);
    const plank = new THREE.Mesh(plankGeo, seg.fragile ? fragileMat : plankMat);
    plank.receiveShadow = true;
    plank.castShadow = true;
    plank.position.y = -seg.thickness * 0.5;

    if (seg.rampAngle > 0) {
      plank.rotation.x = seg.rampAngle;
      plank.position.y += Math.sin(seg.rampAngle) * seg.length * 0.22;
    }
    group.add(plank);

    // Side trims for visual crispness
    [-seg.width * 0.5 + 0.1, seg.width * 0.5 - 0.1].forEach((tx) => {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, seg.thickness + 0.12, seg.length),
        trimMat
      );
      trim.position.set(tx, plank.position.y, 0);
      trim.rotation.x = plank.rotation.x;
      group.add(trim);
    });

    if (seg.hasSpeedPad) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(seg.width * 0.55, 0.08, 4.5), speedPadMat);
      pad.position.set(0, 0.04, 0);
      group.add(pad);
    }

    // Wind gust: translucent zone on the plank plus streaks blowing in the wind direction.
    const windStreaks = [];
    if (seg.wind) {
      const zoneLen = Math.abs(seg.wind.zFrom - seg.wind.zTo);
      const zoneZ = (seg.wind.zFrom + seg.wind.zTo) / 2 - seg.z;
      const zone = new THREE.Mesh(new THREE.PlaneGeometry(seg.width * 0.94, zoneLen), windZoneMat);
      zone.rotation.x = -Math.PI / 2;
      zone.position.set(0, 0.03, zoneZ);
      group.add(zone);
      for (let i = 0; i < 10; i++) {
        const streak = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.05), windStreakMat);
        const baseY = 0.5 + (i % 4) * 0.45;
        const baseZ = zoneZ + ((i * 0.37) % 1 - 0.5) * zoneLen * 0.9;
        streak.position.set(0, baseY, baseZ);
        group.add(streak);
        windStreaks.push({ mesh: streak, phase: i / 10 });
      }
    }

    // Checkpoint gate across the plank at seg.checkpointZ.
    if (seg.checkpointZ !== null && seg.checkpointZ !== undefined) {
      const gz = seg.checkpointZ - seg.z;
      const half = seg.width * 0.5 + 0.25;
      [-half, half].forEach((gx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 0.35), gatePostMat);
        post.position.set(gx, 2.3, gz);
        group.add(post);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.35, 0.6, 0.35), gateBeamMat);
      beam.position.set(0, 4.6, gz);
      group.add(beam);
    }

    group.position.set(seg.x, seg.y, seg.z);
    scene.add(group);

    // Obstacles
    const obsMeshes = [];
    for (const obs of seg.obstacles) {
      const om = buildObstacleMesh(obs);
      scene.add(om);
      obsMeshes.push({ data: obs, mesh: om });
    }

    // Coins
    const coinMeshes = [];
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
    for (const c of seg.coins) {
      const cm = new THREE.Mesh(coinGeo, coinMat);
      cm.rotation.z = Math.PI / 2;
      cm.position.set(c.x, c.y, c.z);
      cm.castShadow = true;
      scene.add(cm);
      coinMeshes.push({ data: c, mesh: cm, collected: false });
    }

    return { seg, group, obsMeshes, coinMeshes, windStreaks, fragileState: 'idle', fragileTime: 0, fallVy: 0, gatePassed: false };
  }

  function removeSegmentBundle(bundle) {
    scene.remove(bundle.group);
    for (const o of bundle.obsMeshes) scene.remove(o.mesh);
    for (const c of bundle.coinMeshes) scene.remove(c.mesh);
  }

  function setTheme(themeName) {
    const t = THEMES[themeName] || THEMES.sunny;
    currentTheme = themeName in THEMES ? themeName : 'sunny';
    themeT = 1;
    scene.background.setHex(t.sky);
    scene.fog.color.setHex(t.fog);
    dirLight.color.setHex(t.sunColor);
    ambientLight.color.setHex(t.ambient);
  }

  // Smooth theme change (used when the biome changes every 500 m).
  let themeFrom = null;
  let themeTo = null;
  let themeT = 1;
  let themeDur = 2;
  let currentTheme = 'sunny';
  function blendTheme(themeName, duration = 2) {
    if (themeName === currentTheme && themeT >= 1) return;
    const t = THEMES[themeName] || THEMES.sunny;
    currentTheme = themeName;
    themeFrom = {
      sky: scene.background.clone(),
      fog: scene.fog.color.clone(),
      sun: dirLight.color.clone(),
      ambient: ambientLight.color.clone(),
    };
    themeTo = {
      sky: new THREE.Color(t.sky),
      fog: new THREE.Color(t.fog),
      sun: new THREE.Color(t.sunColor),
      ambient: new THREE.Color(t.ambient),
    };
    themeT = 0;
    themeDur = Math.max(0.01, duration);
  }
  function updateTheme(dt) {
    if (themeT >= 1) return;
    themeT = Math.min(1, themeT + dt / themeDur);
    scene.background.copy(themeFrom.sky).lerp(themeTo.sky, themeT);
    scene.fog.color.copy(themeFrom.fog).lerp(themeTo.fog, themeT);
    dirLight.color.copy(themeFrom.sun).lerp(themeTo.sun, themeT);
    ambientLight.color.copy(themeFrom.ambient).lerp(themeTo.ambient, themeT);
  }

  // Slides wind streaks across the plank in the gust direction.
  function updateWind(bundle, timeSec) {
    if (!bundle.windStreaks.length) return;
    const { dir } = bundle.seg.wind;
    const w = bundle.seg.width;
    for (const st of bundle.windStreaks) {
      const u = (((timeSec * 0.9 * dir + st.phase) % 1) + 1) % 1;
      st.mesh.position.x = (u - 0.5) * w;
    }
  }

  function updateClouds(playerZ) {
    for (const c of clouds) {
      if (c.position.z > playerZ + 25) {
        c.position.z = playerZ - 130 - Math.random() * 50;
        c.position.x = (Math.random() - 0.5) * 85;
      }
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    renderer,
    scene,
    camera,
    dirLight,
    buildSegmentMesh,
    removeSegmentBundle,
    spawnBurst,
    updateParticles,
    setTheme,
    blendTheme,
    updateTheme,
    updateWind,
    spawnTrail,
    setQuality,
    updateClouds,
    render,
  };
}
