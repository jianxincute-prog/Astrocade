/**
 * Creates the articulated 3D wheelchair + young man rig, plus ragdoll wipeout support.
 */
export function createWheelchairRig(scene, options = {}) {
  const THREE = window.THREE;
  const CANNON = window.CANNON;
  const frameColor = options.wheelchairColor || '#ff4757';
  const shirtColor = options.shirtColor || '#2ed573';

  const root = new THREE.Group();
  scene.add(root);

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(frameColor),
    metalness: 0.45,
    roughness: 0.35,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x222831,
    roughness: 0.6,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a,
    roughness: 0.8,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf5f6fa,
    metalness: 0.6,
    roughness: 0.25,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffcba4,
    roughness: 0.65,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(shirtColor),
    roughness: 0.7,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x2f3542,
    roughness: 0.75,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x2c1b18,
    roughness: 0.85,
  });

  // Wheelchair chassis group
  const chairGroup = new THREE.Group();
  root.add(chairGroup);

  // Seat & Backrest
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.76), darkMat);
  seat.position.set(0, 0.56, 0.02);
  seat.castShadow = true;
  chairGroup.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.72, 0.12), frameMat);
  backrest.position.set(0, 0.96, 0.38);
  backrest.castShadow = true;
  chairGroup.add(backrest);

  // Armrests & Footrest
  [-0.44, 0.44].forEach((x) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.65), darkMat);
    arm.position.set(x, 0.82, 0.08);
    arm.castShadow = true;
    chairGroup.add(arm);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), frameMat);
    post.position.set(x, 0.68, -0.15);
    chairGroup.add(post);
  });

  const footrest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.28), darkMat);
  footrest.position.set(0, 0.24, -0.46);
  chairGroup.add(footrest);

  // Rear Big Wheels
  function makeBigWheel() {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 10, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12), rimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);

    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.8, 0.03), rimMat);
      spoke.rotation.x = (i * Math.PI) / 4;
      wg.add(spoke);
    }
    return wg;
  }

  const leftWheel = makeBigWheel();
  leftWheel.position.set(-0.52, 0.44, 0.14);
  chairGroup.add(leftWheel);

  const rightWheel = makeBigWheel();
  rightWheel.position.set(0.52, 0.44, 0.14);
  chairGroup.add(rightWheel);

  // Front Caster Wheels
  function makeCaster() {
    const cg = new THREE.Group();
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.castShadow = true;
    cg.add(wheel);
    return cg;
  }

  const frontLeft = makeCaster();
  frontLeft.position.set(-0.38, 0.14, -0.38);
  chairGroup.add(frontLeft);

  const frontRight = makeCaster();
  frontRight.position.set(0.38, 0.14, -0.38);
  chairGroup.add(frontRight);

  // Rider (Young Man)
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 0.64, 0.06);
  root.add(riderGroup);

  const torsoPivot = new THREE.Group();
  riderGroup.add(torsoPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 0.34), shirtMat);
  torso.position.set(0, 0.36, 0.08);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Legs + Sneakers
  [-0.16, 0.16].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.45), pantsMat);
    thigh.position.set(lx, 0.08, -0.18);
    thigh.castShadow = true;
    riderGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.16), pantsMat);
    shin.position.set(lx, -0.14, -0.36);
    shin.castShadow = true;
    riderGroup.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.26), rimMat);
    shoe.position.set(lx, -0.32, -0.42);
    riderGroup.add(shoe);
  });

  // Head + Sunglasses + Wild Hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.85, 0.06);
  torsoPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.38), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Sunglasses
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.11, 0.12), darkMat);
  shades.position.set(0, 0.04, -0.17);
  headGroup.add(shades);

  // Wild spiky hair
  for (let i = 0; i < 5; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 5), hairMat);
    spike.position.set((i - 2) * 0.07, 0.26, 0.02 + (i % 2) * 0.05);
    spike.rotation.z = (i - 2) * -0.18;
    headGroup.add(spike);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 0.56, 0.08);
  torsoPivot.add(leftArm);
  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.14), shirtMat);
  leftArmMesh.position.set(0, -0.18, -0.06);
  leftArmMesh.rotation.x = -0.45;
  leftArm.add(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 0.56, 0.08);
  torsoPivot.add(rightArm);
  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.14), shirtMat);
  rightArmMesh.position.set(0, -0.18, -0.06);
  rightArmMesh.rotation.x = -0.45;
  rightArm.add(rightArmMesh);

  // Ragdoll physics state
  let ragdollActive = false;
  let ragdollWorld = null;
  let ragdollParts = [];

  function setColors(newChairColor, newShirtColor) {
    if (newChairColor) frameMat.color.set(newChairColor);
    if (newShirtColor) shirtMat.color.set(newShirtColor);
  }

  function updateAnimation(dt, speed, steerTilt, airborne, timeSec) {
    const THREE = window.THREE;
    if (ragdollActive) return;
    const wheelSpin = speed * dt * 2.3;
    leftWheel.rotation.x -= wheelSpin;
    rightWheel.rotation.x -= wheelSpin;
    frontLeft.rotation.x -= wheelSpin * 2.5;
    frontRight.rotation.x -= wheelSpin * 2.5;

    root.rotation.z = steerTilt;
    torsoPivot.rotation.z = steerTilt * 0.85;
    headGroup.rotation.z = Math.sin(timeSec * 8) * 0.06;

    if (airborne) {
      // Flail arms hilariously in the air!
      leftArm.rotation.z = -1.2 + Math.sin(timeSec * 18) * 0.45;
      rightArm.rotation.z = 1.2 - Math.sin(timeSec * 18) * 0.45;
      torsoPivot.rotation.x = -0.25;
    } else {
      leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0, Math.min(1, dt * 12));
      rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0, Math.min(1, dt * 12));
      torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, 0.12, Math.min(1, dt * 10));
    }
  }

  function triggerRagdoll(velX, velY, velZ, gravity = 26) {
    if (ragdollActive) return;
    ragdollActive = true;

    ragdollWorld = new CANNON.World();
    ragdollWorld.gravity.set(0, -gravity, 0);

    const worldPos = root.position.clone();

    // Wheelchair body
    const chairBody = new CANNON.Body({
      mass: 20,
      position: new CANNON.Vec3(worldPos.x, worldPos.y + 0.5, worldPos.z),
      velocity: new CANNON.Vec3(velX * 0.7, velY + 5, velZ * 0.7),
      angularVelocity: new CANNON.Vec3(3.5, 4.2, -5.0),
    });
    chairBody.addShape(new CANNON.Box(new CANNON.Vec3(0.55, 0.45, 0.55)));
    ragdollWorld.addBody(chairBody);

    // Rider body flies out!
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
  }

  return {
    root,
    setColors,
    updateAnimation,
    triggerRagdoll,
    stepRagdoll,
    reset,
    isRagdoll: () => ragdollActive,
  };
}
