/**
 * Pure constants for 3D Meme Rampage: playable meme heroes, crushable city props/NPCs, and city generator.
 */

export const MEMES = [
  {
    id: 'doge',
    name: 'Doge',
    assetId: 'meme_doge',
    color: 0xffc857,
    speedMult: 1.05,
    growthMult: 1.0,
    startSize: 1.0,
    unlockScore: 0,
    tag: 'ALL-ROUNDER',
  },
  {
    id: 'frog',
    name: 'Bouncy Frog',
    assetId: 'meme_frog',
    color: 0x52e06b,
    speedMult: 1.2,
    growthMult: 0.95,
    startSize: 1.0,
    unlockScore: 0,
    tag: 'SPEED++',
  },
  {
    id: 'cat',
    name: 'Chonky Cat',
    assetId: 'meme_cat',
    color: 0xff8c42,
    speedMult: 0.92,
    growthMult: 1.15,
    startSize: 1.25,
    unlockScore: 1500,
    tag: 'BIG START',
  },
  {
    id: 'banana',
    name: 'Hyper Banana',
    assetId: 'meme_banana',
    color: 0xffe600,
    speedMult: 1.28,
    growthMult: 1.1,
    startSize: 1.05,
    unlockScore: 3500,
    tag: 'TURBO',
  },
  {
    id: 'moai',
    name: 'Sigma Moai',
    assetId: 'meme_moai',
    color: 0x8d99ae,
    speedMult: 0.95,
    growthMult: 1.25,
    startSize: 1.45,
    unlockScore: 6500,
    tag: 'TITAN',
  },
];

export const PROP_TYPES = {
  cone: {
    tier: 1,
    minSize: 0.8,
    sx: 0.9,
    sy: 1.2,
    sz: 0.9,
    mass: 0.6,
    points: 40,
    growth: 0.045,
    color: 0xff6b00,
  },
  crate: {
    tier: 1,
    minSize: 0.8,
    sx: 1.4,
    sy: 1.4,
    sz: 1.4,
    mass: 1.0,
    points: 60,
    growth: 0.055,
    color: 0xd4a373,
    textured: 'crate_meme',
  },
  npc_frog: {
    tier: 1,
    minSize: 0.8,
    sx: 1.2,
    sy: 1.3,
    sz: 1.2,
    mass: 0.8,
    points: 90,
    growth: 0.065,
    color: 0x52e06b,
    isNpc: true,
    spriteId: 'meme_frog',
  },
  tnt: {
    tier: 2,
    minSize: 1.2,
    sx: 1.5,
    sy: 1.6,
    sz: 1.5,
    mass: 1.3,
    points: 180,
    growth: 0.09,
    color: 0xef233c,
    textured: 'tnt_meme',
    explosive: true,
  },
  npc_cat: {
    tier: 2,
    minSize: 1.35,
    sx: 1.6,
    sy: 1.6,
    sz: 1.6,
    mass: 1.6,
    points: 160,
    growth: 0.1,
    color: 0xff8c42,
    isNpc: true,
    spriteId: 'meme_cat',
  },
  car: {
    tier: 3,
    minSize: 1.9,
    sx: 2.3,
    sy: 1.5,
    sz: 4.0,
    mass: 3.5,
    points: 280,
    growth: 0.15,
    color: 0x3a86ff,
  },
  statue: {
    tier: 3,
    minSize: 2.1,
    sx: 2.2,
    sy: 3.4,
    sz: 2.2,
    mass: 4.0,
    points: 350,
    growth: 0.18,
    color: 0x8d99ae,
    spriteId: 'meme_moai',
  },
  building: {
    tier: 4,
    minSize: 2.75,
    sx: 4.2,
    sy: 6.5,
    sz: 4.2,
    mass: 8.0,
    points: 650,
    growth: 0.25,
    color: 0x9b5de5,
  },
};

export const COMIC_WORDS = [
  'BONK!',
  'YEET!',
  'BRUH!',
  'SMASH!',
  'CHONK!',
  'GG!',
  'POW!',
  'MEGA!',
];

export const ARENA_HALF_SIZE = 34;

/**
 * Generates a lively, deterministic 3D Meme City Plaza layout.
 */
export function generateCityProps(seed = 1) {
  const props = [];
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Ring 1: Small crates, cones & dancing frogs near center-inner plaza
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dist = 5.5 + (i % 3) * 3.5;
    const type = i % 3 === 0 ? 'npc_frog' : i % 2 === 0 ? 'crate' : 'cone';
    props.push({
      type,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist - 2,
    });
  }

  // Ring 2: TNT barrels & Chonky Cat NPCs
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.2;
    const dist = 13 + (i % 2) * 4.5;
    const type = i % 3 === 0 ? 'tnt' : i % 2 === 0 ? 'npc_cat' : 'crate';
    props.push({
      type,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist - 2,
    });
  }

  // Ring 3: Cars & Meme Statues along outer avenues
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const dist = 21 + (i % 2) * 2.5;
    const type = i % 3 === 0 ? 'statue' : 'car';
    props.push({
      type,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist - 2,
    });
  }

  // Ring 4: Outer perimeter City Buildings + extra TNT
  const buildingSpots = [
    [-26, -26], [0, -28], [26, -26],
    [-28, 0], [28, 0],
    [-26, 24], [0, 26], [26, 24],
  ];
  for (const [bx, bz] of buildingSpots) {
    props.push({ type: 'building', x: bx, z: bz });
    props.push({ type: 'tnt', x: bx * 0.72, z: bz * 0.72 });
  }

  // Scatter a few extra NPCs
  for (let i = 0; i < 10; i++) {
    const x = (rand() - 0.5) * 40;
    const z = (rand() - 0.5) * 40;
    if (Math.hypot(x, z - 12) < 4.5) continue; // Keep spawn clear
    props.push({ type: i % 2 === 0 ? 'npc_frog' : 'npc_cat', x, z });
  }

  return props;
}
