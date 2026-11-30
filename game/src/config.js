// EMBERWILD — every tuning number and colour in one place.
// The camera shows a 1280x720 window onto a 2400x1600 forest; no rule
// below depends on the screen size, only on the world and the clock.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 150 seconds. Day 0-0.45, dusk 0.45-0.55, night 0.55-0.85, dawn 0.85-1. */
export const DAY_LENGTH = 150;
export const PHASE = { DAY_END: 0.45, DUSK_END: 0.55, NIGHT_END: 0.85 };

export const PLAYER = {
  radius: 16,
  speed: 195,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger drains from full to empty in about four minutes of play. */
  hungerDrain: 100 / 240,
  /** Starving costs health, slowly enough to give a warning first. */
  starveDps: 2,
  attackRange: 58,
  attackArc: 1.1,
  attackCooldown: 0.35,
  gatherHits: { pine: 3, berryTree: 2, rock: 3, bush: 1 },
  gatherYield: { pine: 3, berryTree: 2, rock: 2, bush: 2 },
};

export const COST = {
  fire: { wood: 4, stone: 2 },
  wall: { wood: 3 },
};

export const FIRE = {
  /** Wolves keep at least this far from a burning fire. */
  wardRadius: 150,
  /** Standing close to a fire mends the wanderer, faster after dark. */
  healRadius: 120,
  healPerSecond: 3,
  lightRadius: 260,
};

export const WALL = { hp: 40, radius: 18 };

export const WOLF = {
  radius: 15,
  hp: 3,
  speed: 168,
  bite: 8,
  biteCooldown: 1.1,
  senseRadius: 620,
  /** How many hunt on a night: 2 plus the day number, at most 6. */
  countForDay: (day) => Math.min(2 + day, 6),
};

export const SCORE = { gather: 10, fire: 25, wall: 15, wolf: 30, day: 100 };

export const PALETTE = {
  grassA: '#4a7c3a',
  grassB: '#487a38',
  grassTuft: '#5d9048',
  dirt: '#6b543a',
  pine: '#1f4d2e',
  pineLight: '#2f6b3f',
  trunk: '#5a4128',
  berryCanopy: '#3a7a34',
  berry: '#d8443c',
  rock: '#8a8d94',
  rockDark: '#6e7178',
  pond: '#3f7fa8',
  pondEdge: '#2f5f80',
  wallLog: '#7a5a34',
  wallLogDark: '#5d4426',
  fireGlow: '#ff9a3c',
  flameA: '#ffd23c',
  flameB: '#ff7a2c',
  flameC: '#e83c1e',
  wolf: '#7d838e',
  wolfDark: '#5b606b',
  wolfEye: '#ffd23c',
  cloak: '#c96f2e',
  cloakDark: '#9a4f1e',
  hood: '#7a3d16',
  skin: '#e8b98a',
  panel: 'rgba(24, 18, 10, 0.78)',
  panelEdge: '#8a6a3c',
  text: '#f5eeda',
  muted: '#c9b98f',
  danger: '#ff5a4a',
  night: '#0a1230',
  dusk: '#3a1e4a',
  dawn: '#7a4a3a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best';
