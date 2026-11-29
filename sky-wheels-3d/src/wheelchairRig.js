/**
 * Creates the articulated 3D rider + sport wheelchair rig, plus ragdoll wipeout support.
 *
 * Look: a sky-parkour pilot (goggles, windswept hair, fluttering scarf, jacket with accent
 * stripes) on a sport chair with glowing rims, rear thrusters and boost flames. Players watch
 * from behind, so the back (backrest, jacket, wings, scarf, flames) gets the most detail.
 * setSkin() swaps colours and shows one accessory set per shop skin.
 */
export function createWheelchairRig(scene, options = {}) {
  const THREE = window.THREE;
  const CANNON = window.CANNON;

  const root = new THREE.Group();
  scene.add(root);

  // ---------- Materials ----------
  const std = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...extra });
  const accentColor = new THREE.Color(options.accent || '#ffd32a');

  const frameMat = std(options.wheelchairColor || '#ff4757', { metalness: 0.25, roughness: 0.35 });
  const shirtMat = std(options.shirtColor || '#2ed573', { roughness: 0.65 });
  const darkMat = std(0x222831, { roughness: 0.55, metalness: 0.2 });
  const cushionMat = std(0x30363f, { roughness: 0.9 });
  const tireMat = std(0x16181d, { roughness: 0.85 });
  // No environment map in the scene, so metals stay low-metalness or they render nearly black.
  const chromeMat = std(0xdfe6ee, { metalness: 0.3, roughness: 0.3 });
  const skinMat = std(0xffcba4, { roughness: 0.6 });
  const pantsMat = std(0x2f3542, { roughness: 0.75 });
  const hairMat = std(0x2c1b18, { roughness: 0.8 });
  const leatherMat = std(0x5a3b25, { roughness: 0.7 });
  const shoeMat = std(0xf5f6fa, { roughness: 0.5 });
  const accentMat = std(accentColor, { emissive: accentColor, emissiveIntensity: 0.85, roughness: 0.4 });
  const lensMat = std(accentColor, {
    emissive: accentColor,
    emissiveIntensity: 0.55,
    roughness: 0.15,
    metalness: 0.3,
    transparent: true,
    opacity: 0.9,
  });
  const scarfMat = std(accentColor, { roughness: 0.85, side: THREE.DoubleSide });
  // Normal (not additive) blending so flames stay visible on bright skies and wooden planks.
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.85, depthWrite: false });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2, transparent: true, opacity: 0.95, depthWrite: false });
  const goldMat = std(0xffc82c, { metalness: 0.4, roughness: 0.25, emissive: 0xb37a00, emissiveIntensity: 0.55 });
  const glassMat = std(0x9be7ff, {
    transparent: true,
    opacity: 0.35,
    roughness: 0.05,
    metalness: 0.2,
    emissive: 0x2fe0ff,
    emissiveIntensity: 0.25,
  });
  const finMat = std(0x48cae4, { transparent: true, opacity: 0.85, roughness: 0.3, side: THREE.DoubleSide });

  function put(parent, mesh, x = 0, y = 0, z = 0, shadow = false) {
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  }
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const capsule = (r, len, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m);
  const sphere = (r, m, ws = 14, hs = 10) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m);
  const torus = (r, t, m, arc = Math.PI * 2, rs = 8, ts = 24) =>
    new THREE.Mesh(new THREE.TorusGeometry(r, t, rs, ts, arc), m);
  const cyl = (rt, rb, h, m, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);

  // ======================= Wheelchair =======================
  const chairGroup = new THREE.Group();
  root.add(chairGroup);

  // Seat, cushion and front piping
  put(chairGroup, box(0.82, 0.12, 0.76, darkMat), 0, 0.56, 0.02, true);
  put(chairGroup, box(0.74, 0.07, 0.68, cushionMat), 0, 0.63, 0.02, true);
  put(chairGroup, box(0.8, 0.025, 0.025, accentMat), 0, 0.6, -0.37);

  // Backrest (tilted back a little) with glowing top rail and centre stripe
  const backrest = put(chairGroup, box(0.8, 0.66, 0.09, frameMat), 0, 0.99, 0.4, true);
  backrest.rotation.x = -0.08;
  const topRail = put(chairGroup, capsule(0.04, 0.72, accentMat), 0, 1.33, 0.4);
  topRail.rotation.z = Math.PI / 2;
  put(chairGroup, box(0.09, 0.56, 0.02, accentMat), 0, 0.99, 0.455).rotation.x = -0.08;

  // Tube frame, armrests, footplate
  [-1, 1].forEach((s) => {
    put(chairGroup, cyl(0.03, 0.03, 0.74, chromeMat, 8), s * 0.41, 0.95, 0.39);
    const arm = put(chairGroup, capsule(0.05, 0.5, darkMat), s * 0.44, 0.83, 0.06, true);
    arm.rotation.x = Math.PI / 2;
    put(chairGroup, cyl(0.03, 0.03, 0.26, chromeMat, 8), s * 0.44, 0.69, -0.14);
    const side = put(chairGroup, cyl(0.03, 0.03, 0.78, chromeMat, 8), s * 0.42, 0.34, -0.1);
    side.rotation.x = Math.PI / 2;
    // rear anti-tip stub
    const stub = put(chairGroup, cyl(0.025, 0.025, 0.3, chromeMat, 8), s * 0.34, 0.2, 0.52);
    stub.rotation.x = Math.PI / 2;
    put(chairGroup, sphere(0.04, darkMat, 8, 6), s * 0.34, 0.2, 0.68);
  });
  put(chairGroup, box(0.62, 0.05, 0.26, darkMat), 0, 0.24, -0.5, true);
  put(chairGroup, box(0.62, 0.025, 0.025, accentMat), 0, 0.24, -0.64);

  // Neon-style underglow (shown only for some skins)
  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.95),
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.set(0, 0.2, 0.05);
  underglow.visible = false;
  chairGroup.add(underglow);

  // Rear big wheels: tyre, glowing rim ring, chrome push-rim, spokes and hub
  function makeBigWheel(side) {
    const wg = new THREE.Group();
    const tire = torus(0.42, 0.075, tireMat, Math.PI * 2, 10, 28);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const glow = torus(0.34, 0.017, accentMat, Math.PI * 2, 6, 28);
    glow.rotation.y = Math.PI / 2;
    wg.add(glow);
    const push = torus(0.375, 0.012, chromeMat, Math.PI * 2, 6, 24);
    push.rotation.y = Math.PI / 2;
    push.position.x = side * 0.085;
    wg.add(push);
    for (let i = 0; i < 6; i++) {
      const spoke = box(0.018, 0.68, 0.018, chromeMat);
      spoke.rotation.x = (i * Math.PI) / 6;
      wg.add(spoke);
    }
    const hub = cyl(0.075, 0.075, 0.13, frameMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    const cap = cyl(0.04, 0.04, 0.16, accentMat, 8);
    cap.rotation.z = Math.PI / 2;
    wg.add(cap);
    return wg;
  }
  const leftWheel = put(chairGroup, makeBigWheel(-1), -0.52, 0.44, 0.14);
  const rightWheel = put(chairGroup, makeBigWheel(1), 0.52, 0.44, 0.14);

  // Front casters with forks
  function makeCaster() {
    const cg = new THREE.Group();
    const wheel = cyl(0.14, 0.14, 0.08, tireMat, 14);
    wheel.rotation.z = Math.PI / 2;
    wheel.castShadow = true;
    cg.add(wheel);
    const hubC = cyl(0.06, 0.06, 0.1, accentMat, 10);
    hubC.rotation.z = Math.PI / 2;
    cg.add(hubC);
    return cg;
  }
  const frontLeft = put(chairGroup, makeCaster(), -0.38, 0.14, -0.38);
  const frontRight = put(chairGroup, makeCaster(), 0.38, 0.14, -0.38);
  [-0.38, 0.38].forEach((x) => {
    put(chairGroup, box(0.05, 0.2, 0.06, chromeMat), x, 0.27, -0.38);
  });

  // Rear thrusters with boost flames
  const flames = [];
  [-1, 1].forEach((s) => {
    const nozzle = put(chairGroup, cyl(0.075, 0.1, 0.22, darkMat, 10), s * 0.3, 0.5, 0.7, true);
    nozzle.rotation.x = Math.PI / 2;
    const ring = put(chairGroup, torus(0.095, 0.014, accentMat, Math.PI * 2, 6, 14), s * 0.3, 0.5, 0.81);
    void ring;
    const outerGeo = new THREE.ConeGeometry(0.06, 0.45, 10);
    outerGeo.translate(0, 0.225, 0);
    const outer = new THREE.Mesh(outerGeo, flameOuterMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.set(s * 0.3, 0.5, 0.8);
    chairGroup.add(outer);
    const coreGeo = new THREE.ConeGeometry(0.032, 0.3, 8);
    coreGeo.translate(0, 0.15, 0);
    const core = new THREE.Mesh(coreGeo, flameCoreMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(s * 0.3, 0.5, 0.8);
    chairGroup.add(core);
    flames.push({ outer, core });
  });

  // ======================= Rider =======================
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 0.64, 0.06);
  root.add(riderGroup);

  const torsoPivot = new THREE.Group();
  riderGroup.add(torsoPivot);

  // Jacket torso with shoulders, belt and accent stripes on the back
  const torso = put(torsoPivot, capsule(0.22, 0.3, shirtMat), 0, 0.36, 0.08, true);
  torso.scale.set(1.22, 1, 0.9);
  [-1, 1].forEach((s) => put(torsoPivot, sphere(0.12, shirtMat, 10, 8), s * 0.32, 0.6, 0.08, true));
  put(torsoPivot, box(0.58, 0.05, 0.36, darkMat), 0, 0.08, 0.08);
  put(torsoPivot, box(0.5, 0.045, 0.012, accentMat), 0, 0.5, 0.288);
  put(torsoPivot, box(0.5, 0.045, 0.012, accentMat), 0, 0.2, 0.288);
  put(torsoPivot, box(0.025, 0.5, 0.01, darkMat), 0, 0.36, -0.113); // front zipper

  // Neck + scarf ring
  put(torsoPivot, cyl(0.075, 0.085, 0.14, skinMat, 10), 0, 0.72, 0.07);
  const scarfRing = put(torsoPivot, torus(0.14, 0.05, scarfMat, Math.PI * 2, 8, 18), 0, 0.7, 0.07);
  scarfRing.rotation.x = Math.PI / 2;

  // Fluttering scarf: a chain of segments that wave with speed
  const scarfSegments = [];
  {
    let parent = new THREE.Group();
    parent.position.set(0, 0.7, 0.16);
    torsoPivot.add(parent);
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Group();
      seg.position.z = i === 0 ? 0 : 0.14;
      const w = 0.16 - i * 0.01;
      put(seg, box(w, 0.07, 0.14, scarfMat), 0, 0, 0.07);
      parent.add(seg);
      scarfSegments.push(seg);
      parent = seg;
    }
  }

  // Head: goggles, windswept hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.9, 0.06);
  torsoPivot.add(headGroup);
  const head = put(headGroup, sphere(0.21, skinMat, 18, 14), 0, 0, 0, true);
  head.scale.set(1, 1.08, 1);
  [-1, 1].forEach((s) => put(headGroup, sphere(0.05, skinMat, 8, 6), s * 0.21, -0.01, 0.01));
  put(headGroup, sphere(0.035, skinMat, 8, 6), 0, -0.03, -0.2); // nose
  put(headGroup, box(0.08, 0.015, 0.015, darkMat), 0, -0.1, -0.19); // mouth

  const goggleStrap = put(headGroup, torus(0.215, 0.022, leatherMat, Math.PI * 2, 6, 20), 0, 0.05, 0);
  goggleStrap.rotation.x = Math.PI / 2;
  [-1, 1].forEach((s) => {
    const lens = put(headGroup, cyl(0.08, 0.08, 0.05, lensMat, 14), s * 0.1, 0.05, -0.2);
    lens.rotation.x = Math.PI / 2;
    const rim = put(headGroup, torus(0.085, 0.015, chromeMat, Math.PI * 2, 6, 16), s * 0.1, 0.05, -0.225);
    void rim;
  });
  put(headGroup, box(0.06, 0.03, 0.03, chromeMat), 0, 0.05, -0.215);

  const hairCap = put(
    headGroup,
    new THREE.Mesh(new THREE.SphereGeometry(0.228, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat),
    0,
    0.02,
    0.02
  );
  hairCap.rotation.x = 0.18;
  const hairTufts = [];
  for (let i = 0; i < 6; i++) {
    const len = 0.17 + (i % 3) * 0.03;
    const g = new THREE.ConeGeometry(0.045, len, 6);
    g.translate(0, len / 2, 0);
    const tuft = new THREE.Mesh(g, hairMat);
    tuft.position.set((i - 2.5) * 0.065, 0.1, 0.16);
    tuft.rotation.x = Math.PI / 2 + 0.55;
    tuft.rotation.z = (i - 2.5) * -0.06;
    headGroup.add(tuft);
    hairTufts.push(tuft);
  }

  // Arms with gloves reaching toward the push-rims
  function makeArm(side) {
    const g = new THREE.Group();
    g.position.set(side * 0.34, 0.56, 0.08);
    const upper = put(g, capsule(0.062, 0.34, shirtMat), 0, -0.19, -0.08, true);
    upper.rotation.x = -0.5;
    const cuff = put(g, torus(0.068, 0.016, accentMat, Math.PI * 2, 6, 12), 0, -0.34, -0.15);
    cuff.rotation.x = -0.5 + Math.PI / 2;
    put(g, sphere(0.08, darkMat, 10, 8), 0, -0.4, -0.18, true);
    torsoPivot.add(g);
    return g;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs and glowing-sole sneakers
  [-0.16, 0.16].forEach((lx) => {
    const thigh = put(riderGroup, capsule(0.085, 0.3, pantsMat), lx, 0.08, -0.18, true);
    thigh.rotation.x = Math.PI / 2;
    put(riderGroup, capsule(0.075, 0.26, pantsMat), lx, -0.14, -0.36, true);
    const shoe = put(riderGroup, sphere(0.12, shoeMat, 12, 8), lx, -0.33, -0.42);
    shoe.scale.set(0.95, 0.65, 1.4);
    put(riderGroup, box(0.2, 0.03, 0.3, accentMat), lx, -0.4, -0.42);
  });

  // ======================= Skin accessory sets =======================
  const extras = {};
  const newExtra = (id) => {
    const g = new THREE.Group();
    g.visible = false;
    extras[id] = g;
    return g;
  };

  // classic: wing insignia on the jacket back + goggles pushed look
  {
    const g = newExtra('classic');
    [-1, 1].forEach((s) => {
      const w = box(0.2, 0.04, 0.015, accentMat);
      w.position.set(s * 0.12, 0.4, 0.292);
      w.rotation.z = s * -0.35;
      g.add(w);
    });
    torsoPivot.add(g);
  }

  // sunny: visor cap + sun emblem on the backrest
  {
    const g = newExtra('sunny');
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      frameMat
    );
    cap.position.set(0, 0.1, 0.0);
    g.add(cap);
    const brim = box(0.34, 0.02, 0.17, frameMat);
    brim.position.set(0, 0.1, -0.26);
    brim.rotation.x = 0.18;
    g.add(brim);
    headGroup.add(g);

    const sun = new THREE.Group();
    const disc = cyl(0.13, 0.13, 0.025, accentMat, 20);
    disc.rotation.x = Math.PI / 2;
    sun.add(disc);
    for (let i = 0; i < 10; i++) {
      const ray = box(0.04, 0.1, 0.02, accentMat);
      const a = (i / 10) * Math.PI * 2;
      ray.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
      ray.rotation.z = a - Math.PI / 2;
      sun.add(ray);
    }
    sun.position.set(0, 1.0, 0.47);
    extras.sunny.userData.sun = sun;
    chairGroup.add(sun);
    sun.visible = false;
    extras.sunny.userData.chairParts = [sun];
  }

  // ocean: dorsal + side fins, bandana
  {
    const g = newExtra('ocean');
    const band = torus(0.225, 0.03, accentMat, Math.PI * 2, 6, 20);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.12;
    g.add(band);
    const tail = box(0.1, 0.012, 0.26, accentMat);
    tail.position.set(0.04, 0.1, 0.3);
    tail.rotation.x = 0.2;
    g.add(tail);
    headGroup.add(g);

    const finGeo = new THREE.ConeGeometry(0.22, 0.6, 4);
    finGeo.translate(0, 0.3, 0);
    const dorsal = new THREE.Mesh(finGeo, finMat);
    dorsal.scale.set(0.18, 1, 1);
    dorsal.position.set(0, 1.28, 0.48);
    dorsal.rotation.x = -0.35;
    chairGroup.add(dorsal);
    const sideFins = [-1, 1].map((s) => {
      const f = new THREE.Mesh(finGeo, finMat);
      f.scale.set(0.16, 0.7, 1);
      f.position.set(s * 0.46, 0.8, 0.42);
      f.rotation.z = s * -0.9;
      f.rotation.x = -0.25;
      chairGroup.add(f);
      return f;
    });
    dorsal.visible = false;
    sideFins.forEach((f) => (f.visible = false));
    extras.ocean.userData.chairParts = [dorsal, ...sideFins];
  }

  // candy: headphones + star on the backrest
  {
    const g = newExtra('candy');
    const bandH = torus(0.26, 0.026, frameMat, Math.PI, 8, 24);
    bandH.position.set(0, 0.0, 0.0);
    g.add(bandH);
    [-1, 1].forEach((s) => {
      const cup = cyl(0.1, 0.1, 0.09, frameMat, 16);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * 0.26, 0, 0.0);
      g.add(cup);
      const pad = cyl(0.07, 0.07, 0.1, accentMat, 14);
      pad.rotation.z = Math.PI / 2;
      pad.position.set(s * 0.26, 0, 0.0);
      g.add(pad);
    });
    headGroup.add(g);

    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.16 : 0.07;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) star.moveTo(x, y);
      else star.lineTo(x, y);
    }
    star.closePath();
    const starMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false }),
      accentMat
    );
    starMesh.position.set(0, 1.0, 0.46);
    starMesh.visible = false;
    chairGroup.add(starMesh);
    extras.candy.userData.chairParts = [starMesh];
  }

  // neon: glass helmet, LED strips, underglow
  {
    const g = newExtra('neon');
    const shell = sphere(0.285, glassMat, 18, 14);
    shell.scale.set(1, 1.05, 1.05);
    shell.position.y = 0.02;
    g.add(shell);
    const led = box(0.32, 0.03, 0.02, accentMat);
    led.position.set(0, 0.0, 0.305);
    g.add(led);
    const led2 = box(0.2, 0.03, 0.02, accentMat);
    led2.position.set(0, 0.08, 0.29);
    g.add(led2);
    headGroup.add(g);

    const strips = [0.8, 0.95, 1.1, 1.25].map((y) => {
      const s = box(0.6, 0.02, 0.02, accentMat);
      s.position.set(0, y, 0.475);
      s.rotation.x = -0.08;
      s.visible = false;
      chairGroup.add(s);
      return s;
    });
    extras.neon.userData.chairParts = strips;
    extras.neon.userData.underglow = true;
  }

  // golden: feather wings, halo, gem
  {
    const g = newExtra('golden');
    const halo = torus(0.21, 0.022, goldMat, Math.PI * 2, 8, 28);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.42, 0.02);
    g.add(halo);
    headGroup.add(g);

    const wingParts = [];
    [-1, 1].forEach((s) => {
      const wing = new THREE.Group();
      wing.position.set(s * 0.36, 1.05, 0.5);
      for (let i = 0; i < 6; i++) {
        const len = 0.42 + i * 0.1;
        const fg = new THREE.BoxGeometry(0.09, len, 0.018);
        fg.translate(0, len / 2, 0);
        const f = new THREE.Mesh(fg, goldMat);
        f.rotation.z = s * -(0.25 + i * 0.28);
        f.position.z = i * 0.004;
        wing.add(f);
      }
      wing.visible = false;
      chairGroup.add(wing);
      wingParts.push({ wing, side: s });
    });
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085),
      std(0xff3b6b, { emissive: 0xff3b6b, emissiveIntensity: 0.8, roughness: 0.2 })
    );
    gem.position.set(0, 1.2, 0.47);
    gem.visible = false;
    chairGroup.add(gem);
    extras.golden.userData.chairParts = [...wingParts.map((w) => w.wing), gem];
    extras.golden.userData.wings = wingParts;
  }

  // ======================= Skin application =======================
  let currentStyle = 'classic';

  function setColors(newChairColor, newShirtColor) {
    if (newChairColor) frameMat.color.set(newChairColor);
    if (newShirtColor) shirtMat.color.set(newShirtColor);
  }

  function setSkin(skin = {}) {
    setColors(skin.chair, skin.shirt);
    if (skin.accent) {
      accentColor.set(skin.accent);
      [accentMat, lensMat].forEach((m) => {
        m.color.copy(accentColor);
        m.emissive.copy(accentColor);
      });
      scarfMat.color.copy(accentColor);
      flameOuterMat.color.copy(accentColor);
      underglow.material.color.copy(accentColor);
    }
    currentStyle = extras[skin.style] ? skin.style : 'classic';
    for (const [id, grp] of Object.entries(extras)) {
      const on = id === currentStyle;
      grp.visible = on;
      (grp.userData.chairParts || []).forEach((p) => (p.visible = on));
    }
    underglow.visible = !!extras[currentStyle].userData.underglow;
    // Golden skin: polished gold chair frame
    const gold = currentStyle === 'golden';
    frameMat.metalness = gold ? 0.45 : 0.25;
    frameMat.roughness = gold ? 0.25 : 0.35;
    frameMat.emissive.set(gold ? 0xb37a00 : 0x000000);
    frameMat.emissiveIntensity = gold ? 0.45 : 0;
  }
  setSkin({ style: 'classic' });

  // ======================= Animation =======================
  let flameLevel = 0;

  function updateAnimation(dt, speed, steerTilt, airborne, timeSec, boosting = false) {
    if (ragdollActive) return;
    const speedF = THREE.MathUtils.clamp((speed - 12) / 22, 0, 1);
    const wheelSpin = speed * dt * 2.3;
    leftWheel.rotation.x -= wheelSpin;
    rightWheel.rotation.x -= wheelSpin;
    frontLeft.rotation.x -= wheelSpin * 2.5;
    frontRight.rotation.x -= wheelSpin * 2.5;

    root.rotation.z = steerTilt;
    torsoPivot.rotation.z = steerTilt * 0.85;
    headGroup.rotation.z = Math.sin(timeSec * 8) * 0.05 - steerTilt * 0.4;

    if (airborne) {
      // Arms spread like a glider; scarf and hair stream back harder
      leftArm.rotation.z = -1.2 + Math.sin(timeSec * 18) * 0.45;
      rightArm.rotation.z = 1.2 - Math.sin(timeSec * 18) * 0.45;
      torsoPivot.rotation.x = -0.25;
    } else {
      leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0, Math.min(1, dt * 12));
      rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0, Math.min(1, dt * 12));
      torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, 0.12, Math.min(1, dt * 10));
    }

    // Scarf ripple: bigger and lifted with speed, swings against the steering
    const amp = 0.05 + speedF * 0.13 + (airborne ? 0.06 : 0);
    const lift = -0.05 - speedF * 0.05;
    scarfSegments.forEach((seg, i) => {
      seg.rotation.x = lift + Math.sin(timeSec * 11 - i * 0.8) * amp;
      seg.rotation.y = Math.sin(timeSec * 8 - i * 0.65) * amp * 1.2 - steerTilt * 0.5;
    });
    hairTufts.forEach((t, i) => {
      t.rotation.x = Math.PI / 2 + 0.55 - speedF * 0.35 + Math.sin(timeSec * 14 + i) * 0.05;
    });

    // Boost flames: idle flicker, longer with speed, long and bright while boosting
    const target = 0.35 + speedF * 0.5 + (boosting ? 1.0 : 0);
    flameLevel += (target - flameLevel) * Math.min(1, dt * 10);
    flames.forEach((f, i) => {
      const flick = 1 + Math.sin(timeSec * 45 + i * 2) * 0.12 + Math.random() * 0.06;
      f.outer.scale.set(1 + (boosting ? 0.25 : 0), flameLevel * flick, 1 + (boosting ? 0.25 : 0));
      f.core.scale.set(1, flameLevel * flick * 0.9, 1);
    });
    flameOuterMat.opacity = 0.7 + Math.min(0.25, flameLevel * 0.15);

    // Golden wings flap a little; neon underglow pulses
    const wings = extras.golden.userData.wings;
    if (currentStyle === 'golden' && wings) {
      wings.forEach(({ wing, side }) => {
        wing.rotation.y = side * (0.25 + Math.sin(timeSec * 6) * 0.08 + (airborne ? 0.3 : 0));
      });
    }
    if (underglow.visible) underglow.material.opacity = 0.25 + Math.sin(timeSec * 5) * 0.08;
  }

  // ======================= Ragdoll =======================
  let ragdollActive = false;
  let ragdollWorld = null;
  let ragdollParts = [];

  function triggerRagdoll(velX, velY, velZ, gravity = 26) {
    if (ragdollActive) return;
    ragdollActive = true;

    ragdollWorld = new CANNON.World();
    ragdollWorld.gravity.set(0, -gravity, 0);

    const worldPos = root.position.clone();

    const chairBody = new CANNON.Body({
      mass: 20,
      position: new CANNON.Vec3(worldPos.x, worldPos.y + 0.5, worldPos.z),
      velocity: new CANNON.Vec3(velX * 0.7, velY + 5, velZ * 0.7),
      angularVelocity: new CANNON.Vec3(3.5, 4.2, -5.0),
    });
    chairBody.addShape(new CANNON.Box(new CANNON.Vec3(0.55, 0.45, 0.55)));
    ragdollWorld.addBody(chairBody);

    const riderBody = new CANNON.Body({
      mass: 10,
      position: new CANNON.Vec3(worldPos.x, worldPos.y + 1.25, worldPos.z),
      velocity: new CANNON.Vec3(velX * 1.1 + (Math.random() - 0.5) * 4, velY + 9.5, velZ * 0.85),
      angularVelocity: new CANNON.Vec3(-6, 5, 7),
    });
    riderBody.addShape(new CANNON.Box(new CANNON.Vec3(0.35, 0.55, 0.25)));
    ragdollWorld.addBody(riderBody);

    // Detach into world space for independent tumbling
    scene.attach(chairGroup);
    scene.attach(riderGroup);

    ragdollParts = [
      { mesh: chairGroup, body: chairBody },
      { mesh: riderGroup, body: riderBody },
    ];
  }

  function stepRagdoll(dt) {
    if (!ragdollActive || !ragdollWorld) return;
    ragdollWorld.step(1 / 60, dt, 3);
    for (const part of ragdollParts) {
      part.mesh.position.copy(part.body.position);
      part.mesh.quaternion.copy(part.body.quaternion);
    }
  }

  function reset() {
    ragdollActive = false;
    ragdollWorld = null;
    ragdollParts = [];

    root.add(chairGroup);
    chairGroup.position.set(0, 0, 0);
    chairGroup.rotation.set(0, 0, 0);

    root.add(riderGroup);
    riderGroup.position.set(0, 0.64, 0.06);
    riderGroup.rotation.set(0, 0, 0);

    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    torsoPivot.rotation.set(0, 0, 0);
    leftArm.rotation.set(0, 0, 0);
    rightArm.rotation.set(0, 0, 0);
    flameLevel = 0.35;
  }

  return {
    root,
    setColors,
    setSkin,
    updateAnimation,
    triggerRagdoll,
    stepRagdoll,
    reset,
    isRagdoll: () => ragdollActive,
  };
}
