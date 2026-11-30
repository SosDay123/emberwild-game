// The forest: seeded generation of trees, rocks, berry bushes and ponds, and
// the things built and fought in it — campfires, log walls and wolves. The
// world holds plain data only; the rules that move it live in main.js.

import { PLAYER, WALL, WOLF, WORLD } from './config.js';
import { clamp, createRandom, distance, range, rangeInt } from './random.js';

const SPAWN_CLEAR = 150;

/** Scatter `count` points in the world, at least `clear` from the centre spawn. */
function scatter(rng, count, clear) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, 70, WORLD.width - 70);
    const y = range(rng, 70, WORLD.height - 70);
    if (distance(x, y, WORLD.width / 2, WORLD.height / 2) < clear) continue;
    if (points.some((p) => distance(x, y, p.x, p.y) < 46)) continue;
    points.push({ x, y });
  }
  return points;
}

/** A fresh world from a seed: forest, stone, berries and water, nothing built yet. */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    ponds: [],
    fires: [],
    walls: [],
    wolves: [],
  };
  for (const p of scatter(rng, 64, SPAWN_CLEAR)) {
    world.trees.push({ x: p.x, y: p.y, kind: 'pine', hp: 3, maxHp: 3, stump: false, sway: rng() * 6.28 });
  }
  for (const p of scatter(rng, 14, SPAWN_CLEAR)) {
    world.trees.push({ x: p.x, y: p.y, kind: 'berryTree', hp: 2, maxHp: 2, stump: false, sway: rng() * 6.28 });
  }
  for (const p of scatter(rng, 26, SPAWN_CLEAR)) {
    world.rocks.push({ x: p.x, y: p.y, hp: 3, maxHp: 3, radius: range(rng, 16, 26) });
  }
  for (const p of scatter(rng, 22, SPAWN_CLEAR)) {
    world.bushes.push({ x: p.x, y: p.y, berries: 2, maxBerries: 2 });
  }
  for (const p of scatter(rng, 4, SPAWN_CLEAR)) {
    world.ponds.push({ x: p.x, y: p.y, rx: range(rng, 70, 120), ry: range(rng, 45, 75) });
  }
  return world;
}

/** Regenerate the world in place from a new seed. */
export function resetWorld(world, seed) {
  const fresh = createWorld(seed);
  world.seed = fresh.seed;
  world.trees = fresh.trees;
  world.rocks = fresh.rocks;
  world.bushes = fresh.bushes;
  world.ponds = fresh.ponds;
  world.fires = [];
  world.walls = [];
  world.wolves = [];
}

/** Is the point inside any pond (wading slows the wanderer)? */
export function inPond(world, x, y) {
  for (const pond of world.ponds) {
    const dx = (x - pond.x) / pond.rx;
    const dy = (y - pond.y) / pond.ry;
    if (dx * dx + dy * dy < 1) return true;
  }
  return false;
}

/** The closest thing the wanderer can gather or strike, within `reach`. */
export function nearestTarget(world, x, y, reach) {
  let best = null;
  const consider = (type, obj, ox, oy) => {
    const d = distance(x, y, ox, oy);
    if (d <= reach && (best === null || d < best.dist)) best = { type, obj, dist: d };
  };
  for (const tree of world.trees) {
    if (!tree.stump) consider(tree.kind, tree, tree.x, tree.y);
  }
  for (const rock of world.rocks) consider('rock', rock, rock.x, rock.y);
  for (const bush of world.bushes) {
    if (bush.berries > 0) consider('bush', bush, bush.x, bush.y);
  }
  for (const wolf of world.wolves) consider('wolf', wolf, wolf.x, wolf.y);
  return best;
}

/** The closest living wolf, or null. */
export function nearestWolf(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const wolf of world.wolves) {
    const d = distance(x, y, wolf.x, wolf.y);
    if (d < bestDist) {
      bestDist = d;
      best = wolf;
    }
  }
  return best === null ? null : { wolf: best, dist: bestDist };
}

/** Push a circle out of trees, rocks and walls; returns the corrected position. */
export function resolveCollision(world, x, y, radius) {
  const push = (ox, oy, oradius) => {
    const d = distance(x, y, ox, oy);
    const min = radius + oradius;
    if (d > 0.01 && d < min) {
      const k = (min - d) / d;
      x += (x - ox) * k;
      y += (y - oy) * k;
    }
  };
  for (const tree of world.trees) {
    if (!tree.stump) push(tree.x, tree.y, 14);
  }
  for (const rock of world.rocks) push(rock.x, rock.y, rock.radius * 0.8);
  for (const wall of world.walls) push(wall.x, wall.y, WALL.radius);
  x = clamp(x, 24, WORLD.width - 24);
  y = clamp(y, 24, WORLD.height - 24);
  return [x, y];
}

/** Add a campfire at (x, y); returns it. */
export function addFire(world, x, y) {
  const fire = { x, y, born: 0 };
  world.fires.push(fire);
  return fire;
}

/** Add a log wall at (x, y); returns it. */
export function addWall(world, x, y) {
  const wall = { x, y, hp: WALL.hp };
  world.walls.push(wall);
  return wall;
}

/** Release tonight's wolves at the world's edge, away from the wanderer. */
export function spawnWolves(world, day, playerX, playerY) {
  const rng = createRandom(world.seed * 1000 + day * 77 + 13);
  const count = WOLF.countForDay(day);
  for (let i = 0; i < count; i += 1) {
    const side = rangeInt(rng, 0, 3);
    let x = 0;
    let y = 0;
    if (side === 0) { x = range(rng, 80, WORLD.width - 80); y = 70; }
    if (side === 1) { x = range(rng, 80, WORLD.width - 80); y = WORLD.height - 70; }
    if (side === 2) { x = 70; y = range(rng, 80, WORLD.height - 80); }
    if (side === 3) { x = WORLD.width - 70; y = range(rng, 80, WORLD.height - 80); }
    if (distance(x, y, playerX, playerY) < 500) {
      x = WORLD.width - x;
      y = WORLD.height - y;
    }
    world.wolves.push({ x, y, hp: WOLF.hp, state: 'hunt', biteT: 0, chewT: 0, targetWall: null, flicker: rng() * 6.28 });
  }
}

/** Berries grow back at dawn; stumps stay stumps. */
export function regrowAtDawn(world) {
  for (const bush of world.bushes) bush.berries = bush.maxBerries;
}

/** How many of each thing the forest holds (for the HUD's quiet corners). */
export function worldCounts(world) {
  return {
    trees: world.trees.filter((t) => !t.stump).length,
    fires: world.fires.length,
    walls: world.walls.length,
    wolves: world.wolves.length,
  };
}
