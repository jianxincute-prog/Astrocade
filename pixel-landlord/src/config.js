// Tunable numbers with their defaults and limits. game_config.json overrides them (key "cfg").

export const PARAMS = {
  arrivalEvery: { def: 15, min: 5, max: 60, step: 1, label: "Tenant arrives every (s)" },
  maxWaiting: { def: 3, min: 1, max: 3, step: 1, label: "Max tenants waiting" },
  coinEvery: { def: 8, min: 4, max: 40, step: 1, label: "Rent coin every (s)" },
  firstCoinAfter: { def: 3, min: 0, max: 40, step: 1, label: "First coin after move-in (s)" },
  autoCollectAfter: { def: 8, min: 3, max: 30, step: 1, label: "Coin auto-collects after (s)" },
  autoCollectRatio: { def: 0.5, min: 0, max: 1, step: 0.05, label: "Auto-collect share" },
  coinShare: { def: 0.17, min: 0.1, max: 1, step: 0.05, label: "Coin = share of rent" },
  welcomeCoins: { def: 5, min: 0, max: 50, step: 1, label: "Move-in coins" },
  rentBase: { def: 8, min: 1, max: 40, step: 1, label: "Base rent" },
  rentPerAppeal: { def: 2, min: 0, max: 10, step: 1, label: "Rent per appeal" },
  unlockCost: { def: 30, min: 0, max: 200, step: 5, label: "Unlock room cost" },
  sellRatio: { def: 0.5, min: 0, max: 1, step: 0.05, label: "Furniture sell-back share" },
  budgetPerAppeal: { def: 2, min: 0, max: 6, step: 1, label: "Tenant budget per avg appeal" },
  complaintEvery: { def: 30, min: 8, max: 120, step: 1, label: "Complaint every (s)" },
  complaintTimeout: { def: 15, min: 5, max: 60, step: 1, label: "Complaint costs a heart after (s)" },
  fixCost: { def: 2, min: 0, max: 20, step: 1, label: "Repair cost" },
  moodUpEvery: { def: 40, min: 10, max: 120, step: 5, label: "Content tenant gains a heart every (s)" },
  wishPremium: { def: 0.5, min: 0, max: 1, step: 0.05, label: "Extra rent accepted when wish met" },
  rentDayEvery: { def: 120, min: 30, max: 600, step: 10, label: "Rent Day every (s)" },
  firstRentDay: { def: 50, min: 10, max: 600, step: 5, label: "First Rent Day after the tutorial (s)" },
  rushTime: { def: 8, min: 4, max: 20, step: 1, label: "Rent Day rush length (s)" },
  rentDayShare: { def: 1, min: 0.2, max: 3, step: 0.1, label: "Rent Day pays x rent" },
  tipShare: { def: 0.3, min: 0, max: 1, step: 0.05, label: "5-heart tip (x rent)" },
  rushAutoRatio: { def: 0.5, min: 0, max: 1, step: 0.05, label: "Uncollected Rent Day coins kept" },
  perfectShare: { def: 0.2, min: 0, max: 1, step: 0.05, label: "All-collected bonus (x total)" },
  comboWindow: { def: 0.7, min: 0.2, max: 2, step: 0.1, label: "Combo window (s)" },
  floorCost: { def: 60, min: 0, max: 500, step: 5, label: "Second floor cost (x1.5 per floor)" },
  star2: { def: 15, min: 1, max: 100, step: 1, label: "Score for 2 stars" },
  star3: { def: 35, min: 2, max: 200, step: 1, label: "Score for 3 stars" },
  star4: { def: 65, min: 3, max: 300, step: 1, label: "Score for 4 stars" },
  star5: { def: 110, min: 4, max: 500, step: 1, label: "Score for 5 stars" },
  eventEvery: { def: 40, min: 10, max: 300, step: 5, label: "Random event every (s)" },
  roachTime: { def: 7, min: 3, max: 20, step: 1, label: "Cockroach escapes after (s)" },
  roachCoins: { def: 4, min: 0, max: 50, step: 1, label: "Coins for a squashed cockroach" },
  parcelTime: { def: 10, min: 3, max: 30, step: 1, label: "Parcel waits (s)" },
  parcelCoins: { def: 15, min: 0, max: 200, step: 5, label: "Parcel coins (+50% per extra floor)" },
  birthdayTime: { def: 12, min: 3, max: 30, step: 1, label: "Birthday cake stays (s)" },
  outageTime: { def: 15, min: 5, max: 40, step: 1, label: "Power cut lasts (s) before hearts drop" },
  boomTime: { def: 30, min: 5, max: 120, step: 5, label: "Trending boom lasts (s)" },
  boomBudget: { def: 0.4, min: 0, max: 2, step: 0.1, label: "Extra budget share during a boom" },
  awayCap: { def: 2, min: 0, max: 7, step: 0.5, label: "Away rent cap (Rent Days)" },
  awayMin: { def: 60, min: 0, max: 3600, step: 30, label: "Away rent after (s)" },
  guestDelay: { def: 20, min: 0, max: 300, step: 5, label: "Special guest arrives after (s)" },
  noiseMult: { def: 2, min: 1, max: 5, step: 0.5, label: "Complaints faster next to a disliked neighbour" },
  moodGreen: { def: 4, min: 1, max: 5, step: 1, label: "Mood on perfect match" },
  moodYellow: { def: 3, min: 1, max: 5, step: 1, label: "Mood on plain match" }
};

export function readConfig(gameConfig) {
  const source = (gameConfig && gameConfig.cfg) || {};
  const cfg = {};
  for (const [key, spec] of Object.entries(PARAMS)) {
    const value = Number(source[key]);
    cfg[key] = Number.isFinite(value) ? Math.min(spec.max, Math.max(spec.min, value)) : spec.def;
  }
  cfg.maxWaiting = Math.round(cfg.maxWaiting);
  return cfg;
}
