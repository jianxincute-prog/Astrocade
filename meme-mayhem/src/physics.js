/**
 * Cannon.js 3D Rampage physics world for Meme Mayhem.
 */

import { PROP_TYPES, ARENA_HALF_SIZE } from './constants.js';
import { canCrushProp } from './scoring.js';

const CANNON = window.CANNON;

export class PhysicsWorld {
  constructor() {
    this.world = new CANNON.World();
    this.world.gravity.set(0, -28, 0);
    this.world.broadphase = new CANNON.NaiveBroadphase();
    this.world.allowSleep = false;
    this.world.solver.iterations = 6;

    this.defaultMat = new CANNON.Material('default');
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.defaultMat, this.defaultMat, {
        friction: 0.25,
        restitution: 0.35,
      })
    );

    // Arena floor
    const floorBody = new CANNON.Body({
      mass: 0,
      material: this.defaultMat,
      shape: new CANNON.Box(new CANNON.Vec3(ARENA_HALF_SIZE + 2, 1, ARENA_HALF_SIZE + 2)),
      position: new CANNON.Vec3(0, -1, 0),
    });
    this.world.addBody(floorBody);

    // 4 perimeter walls
    const wallH = 6;
    const wallConfigs = [
      [0, wallH / 2, -ARENA_HALF_SIZE - 1, ARENA_HALF_SIZE + 2, wallH, 1],
      [0, wallH / 2, ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE + 2, wallH, 1],
      [-ARENA_HALF_SIZE - 1, wallH / 2, 0, 1, wallH, ARENA_HALF_SIZE + 2],
      [ARENA_HALF_SIZE + 1, wallH / 2, 0, 1, wallH, ARENA_HALF_SIZE + 2],
    ];
    for (const [x, y, z, sx, sy, sz] of wallConfigs) {
      const w = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(sx, sy, sz)),
        position: new CANNON.Vec3(x, y, z),
      });
      this.world.addBody(w);
    }

    this.playerBody = null;
    this.playerSize = 1.0;
    this.isFever = false;
    this.props = [];
    this.nextId = 1;
    this.pendingDetonations = [];

    this.onPropSmashed = null;
    this.onBlockedHit = null;
    this.onExplosion = null;
  }

  clearAll() {
    if (this.playerBody) {
      this.world.removeBody(this.playerBody);
      this.playerBody = null;
    }
    for (const p of this.props) {
      this.world.removeBody(p.body);
    }
    this.props = [];
    this.pendingDetonations = [];
  }

  spawnPlayer(startPos, startSize = 1.0) {
    if (this.playerBody) {
      this.world.removeBody(this.playerBody);
    }
    this.playerSize = startSize;
    this.playerBody = new CANNON.Body({
      mass: 6,
      material: this.defaultMat,
      shape: new CANNON.Sphere(startSize),
      position: new CANNON.Vec3(startPos.x, startSize + 0.2, startPos.z),
      linearDamping: 0.15,
      angularDamping: 0.2,
    });
    this.world.addBody(this.playerBody);
  }

  setPlayerSize(newSize) {
    this.playerSize = newSize;
    if (!this.playerBody) return;
    this.playerBody.shapes[0].radius = newSize;
    this.playerBody.updateBoundingRadius();
    if (this.playerBody.position.y < newSize) {
      this.playerBody.position.y = newSize;
    }
  }

  spawnProps(propDescriptors) {
    for (const desc of propDescriptors) {
      const spec = PROP_TYPES[desc.type] || PROP_TYPES.crate;
      const body = new CANNON.Body({
        mass: spec.tier >= 3 ? spec.mass * 4 : spec.mass,
        material: this.defaultMat,
        shape: new CANNON.Box(new CANNON.Vec3(spec.sx * 0.5, spec.sy * 0.5, spec.sz * 0.5)),
        position: new CANNON.Vec3(desc.x, spec.sy * 0.5 + 0.05, desc.z),
        linearDamping: 0.3,
        angularDamping: 0.35,
      });

      this.world.addBody(body);
      this.props.push({
        id: this.nextId++,
        type: desc.type,
        spec,
        body,
        smashed: false,
        flyTimer: 0,
        bonkCooldown: 0,
        isTnt: Boolean(spec.explosive),
        wanderAngle: Math.random() * Math.PI * 2,
        wanderTimer: Math.random() * 2,
      });
    }
  }

  drivePlayer(dirX, dirZ, speed) {
    if (!this.playerBody) return;
    const vx = dirX * speed;
    const vz = dirZ * speed;
    this.playerBody.velocity.x += (vx - this.playerBody.velocity.x) * 0.28;
    this.playerBody.velocity.z += (vz - this.playerBody.velocity.z) * 0.28;
    this.playerBody.angularVelocity.set(0, 0, 0);
  }

  detonateTnt(propRecord) {
    if (propRecord.smashed) return;
    this._smashProp(propRecord, new CANNON.Vec3(0, 18, 0));
    const center = propRecord.body.position;
    if (this.onExplosion) {
      this.onExplosion({ x: center.x, y: center.y, z: center.z });
    }
    const radius = 9.5;
    for (const p of this.props) {
      if (p.smashed) continue;
      const dx = p.body.position.x - center.x;
      const dz = p.body.position.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius) {
        if (p.isTnt) {
          this.pendingDetonations.push(p);
        } else if (p.spec.tier <= 3 || this.isFever) {
          this._smashProp(
            p,
            new CANNON.Vec3(
              (dx / Math.max(0.2, dist)) * 22,
              18 + Math.random() * 8,
              (dz / Math.max(0.2, dist)) * 22
            )
          );
        }
      }
    }
  }

  _smashProp(propRecord, impulseVec) {
    if (propRecord.smashed) return;
    propRecord.smashed = true;
    propRecord.flyTimer = 0.55;
    propRecord.body.collisionFilterMask = 0; // Don't block player once smashed!
    propRecord.body.velocity.set(impulseVec.x, impulseVec.y, impulseVec.z);
    propRecord.body.angularVelocity.set(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18
    );
    if (this.onPropSmashed) {
      this.onPropSmashed(propRecord);
    }
  }

  step(dt) {
    // Update wandering meme NPCs
    for (const p of this.props) {
      if (p.smashed) continue;
      if (p.bonkCooldown > 0) p.bonkCooldown -= dt;
      if (p.spec.isNpc) {
        p.isPanicking = false;
        let moveSpeed = 3.2;
        if (this.playerBody && this.playerSize >= 1.55) {
          const dx = p.body.position.x - this.playerBody.position.x;
          const dz = p.body.position.z - this.playerBody.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 14 && dist > 0.1) {
            p.isPanicking = true;
            p.wanderAngle = Math.atan2(dz, dx);
            moveSpeed = 7.2;
          }
        }
        if (!p.isPanicking) {
          p.wanderTimer -= dt;
          if (p.wanderTimer <= 0) {
            p.wanderTimer = 1.2 + Math.random() * 1.5;
            p.wanderAngle += (Math.random() - 0.5) * 2.4;
          }
        }
        p.body.velocity.x = Math.cos(p.wanderAngle) * moveSpeed;
        p.body.velocity.z = Math.sin(p.wanderAngle) * moveSpeed;
        p.body.angularVelocity.set(0, 0, 0);
      }
    }

    this.world.step(1 / 60, dt, 3);

    // Check player proximity/collision against props for crisp arcade smash
    if (this.playerBody) {
      const pp = this.playerBody.position;
      for (const p of this.props) {
        if (p.smashed) continue;
        const bp = p.body.position;
        const dx = bp.x - pp.x;
        const dy = bp.y - pp.y;
        const dz = bp.z - pp.z;
        const hitDist = this.playerSize + Math.max(p.spec.sx, p.spec.sz) * 0.52;
        if (dx * dx + dz * dz < hitDist * hitDist && Math.abs(dy) < this.playerSize + p.spec.sy * 0.6) {
          if (canCrushProp(this.playerSize, p.spec.minSize, this.isFever)) {
            if (p.isTnt) {
              this.pendingDetonations.push(p);
            } else {
              const dist = Math.max(0.2, Math.hypot(dx, dz));
              this._smashProp(
                p,
                new CANNON.Vec3(
                  (dx / dist) * 20 + this.playerBody.velocity.x * 0.4,
                  14 + Math.random() * 8,
                  (dz / dist) * 20 + this.playerBody.velocity.z * 0.4
                )
              );
            }
          } else if (p.bonkCooldown <= 0) {
            p.bonkCooldown = 0.45;
            const dist = Math.max(0.2, Math.hypot(dx, dz));
            this.playerBody.velocity.x = -(dx / dist) * 10;
            this.playerBody.velocity.z = -(dz / dist) * 10;
            if (this.onBlockedHit) this.onBlockedHit(p);
          }
        }
      }
    }

    // Process TNT chain detonations safely outside step
    if (this.pendingDetonations.length > 0) {
      const batch = this.pendingDetonations.splice(0);
      for (const p of batch) {
        if (!p.smashed) this.detonateTnt(p);
      }
    }

    // Clean up smashed props after flying away
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      if (p.smashed) {
        p.flyTimer -= dt;
        if (p.flyTimer <= 0) {
          this.world.removeBody(p.body);
          this.props.splice(i, 1);
        }
      }
    }
  }

  getActivePropCount() {
    let count = 0;
    for (const p of this.props) {
      if (!p.smashed) count++;
    }
    return count;
  }
}
