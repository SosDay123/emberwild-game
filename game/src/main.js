// EMBERWILD — Survive the Long Night. The rules: walk the forest, gather
// wood, stone and berries by day, build a campfire and log walls before dusk,
// and hold out when the wolves come at night. One day lasts 150 seconds;
// each dawn survived is worth 100 points, each wolf slain 30.

import { BEST_KEY, COST, DAY_LENGTH, FIRE, PALETTE, PHASE, PLAYER, SCORE, STEP, VIEW, WALL, WOLF, WORLD } from './config.js';
import { clamp, distance } from './random.js';
import { addFire, addWall, createWorld, inPond, nearestTarget, nearestWolf, regrowAtDawn, resetWorld, resolveCollision, spawnWolves } from './world.js';
import { bindInput, createInput, endFrame, moveVector, wasPressed } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, drawHud, drawNight, drawOver, drawTitle, drawWorld, phaseName } from './render.js';
import { stageShot } from './shots.js';

/** A fresh run: a new forest, a rested wanderer, morning of day one. */
export function createGame(seed = 7) {
  const game = {
    state: 'title',
    screen: SCREEN_TITLE,
    seed,
    world: createWorld(seed),
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      faceX: 0, faceY: 1, moving: false, swingT: 0,
    },
    inv: { wood: 0, stone: 0, berry: 2 },
    cycleT: 0.08,
    day: 1,
    score: 0,
    best: 0,
    particles: [],
    floats: [],
    messages: [],
    hint: '',
    stats: { wood: 0, wolves: 0 },
    time: 0,
    attackT: 0,
    nightSpawned: false,
    clickTarget: null,
  };
  try {
    game.best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    game.best = 0;
  }
  return game;
}

/** Start a run over in the same session: a new forest, the same best score. */
export function resetGame(game, seed = game.seed) {
  const best = game.best;
  const fresh = createGame(seed);
  Object.assign(game, fresh, { best });
  game.state = 'play';
  game.screen = SCREEN_PLAY;
  resetWorld(game.world, seed);
}

function pushMessage(game, text, color = PALETTE.text) {
  game.messages.push({ text, color, life: 3 });
  if (game.messages.length > 3) game.messages.shift();
}

function addFloat(game, x, y, text, color = PALETTE.text) {
  game.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  if (game.floats.length > 12) game.floats.shift();
}

function burst(game, x, y, color, count, speed = 90) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9, size: 2 + Math.random() * 3, color,
    });
  }
  if (game.particles.length > 160) game.particles.splice(0, game.particles.length - 160);
}

function nearestFire(game, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const fire of game.world.fires) {
    const d = distance(x, y, fire.x, fire.y);
    if (d < bestDist) {
      bestDist = d;
      best = fire;
    }
  }
  return best === null ? null : { fire: best, dist: bestDist };
}

function updateHint(game) {
  const p = game.player;
  const target = nearestTarget(game.world, p.x, p.y, 90);
  if (target) {
    if (target.type === 'wolf') { game.hint = 'E — Strike the wolf!'; return; }
    if (target.type === 'pine') { game.hint = 'E — Chop the pine  (+3 wood)'; return; }
    if (target.type === 'berryTree') { game.hint = 'E — Shake the berry tree  (+2 berries)'; return; }
    if (target.type === 'rock') { game.hint = 'E — Mine the rock  (+2 stone)'; return; }
    if (target.type === 'bush') { game.hint = 'E — Pick the berry bush  (+2 berries)'; return; }
  }
  const fire = nearestFire(game, p.x, p.y);
  const phase = phaseName(game.cycleT);
  if (game.world.fires.length === 0 && game.inv.wood >= COST.fire.wood && game.inv.stone >= COST.fire.stone) {
    game.hint = 'F — Build a campfire (4 wood, 2 stone)';
    return;
  }
  if (phase === 'Night' && (!fire || fire.dist > FIRE.wardRadius)) {
    game.hint = 'Night! Get to firelight — wolves fear it';
    return;
  }
  if (phase === 'Dusk' && game.world.fires.length === 0) {
    game.hint = 'Dusk falls — build a fire before dark (F)';
    return;
  }
  game.hint = '';
}

function strike(game) {
  const p = game.player;
  if (game.attackT > 0) return;
  game.attackT = PLAYER.attackCooldown;
  p.swingT = PLAYER.attackCooldown;
  const target = nearestTarget(game.world, p.x, p.y, PLAYER.attackRange);
  if (!target) return;
  const dx = target.obj.x - p.x;
  const dy = target.obj.y - p.y;
  const facing = (dx * p.faceX + dy * p.faceY) / (Math.max(1, Math.sqrt(dx * dx + dy * dy)));
  if (facing < Math.cos(PLAYER.attackArc)) return;
  if (target.type === 'wolf') {
    const wolf = target.obj;
    wolf.hp -= 1;
    const d = Math.max(1, target.dist);
    wolf.x += (dx / d) * 26;
    wolf.y += (dy / d) * 26;
    burst(game, wolf.x, wolf.y, '#ff5a4a', 8);
    if (wolf.hp <= 0) {
      game.world.wolves = game.world.wolves.filter((w) => w !== wolf);
      game.score += SCORE.wolf;
      game.stats.wolves += 1;
      addFloat(game, wolf.x, wolf.y - 20, '+30  WOLF SLAIN', '#ffd23c');
      pushMessage(game, 'Wolf slain! +30', '#ffd23c');
    }
    return;
  }
  const obj = target.obj;
  obj.hp -= 1;
  burst(game, obj.x, obj.y, target.type === 'rock' ? '#9a9da5' : '#7fae56', 7);
  if (obj.hp > 0) return;
  if (target.type === 'pine') {
    obj.stump = true;
    game.inv.wood += PLAYER.gatherYield.pine;
    game.stats.wood += PLAYER.gatherYield.pine;
    game.score += SCORE.gather;
    addFloat(game, obj.x, obj.y - 30, '+3 WOOD', '#e8c98a');
  } else if (target.type === 'berryTree') {
    obj.stump = true;
    game.inv.berry += PLAYER.gatherYield.berryTree;
    game.score += SCORE.gather;
    addFloat(game, obj.x, obj.y - 30, '+2 BERRY', '#ff8a7a');
  } else if (target.type === 'rock') {
    game.world.rocks = game.world.rocks.filter((r) => r !== obj);
    game.inv.stone += PLAYER.gatherYield.rock;
    game.score += SCORE.gather;
    addFloat(game, obj.x, obj.y - 20, '+2 STONE', '#cfd2d8');
  } else if (target.type === 'bush') {
    obj.berries = 0;
    game.inv.berry += PLAYER.gatherYield.bush;
    game.score += SCORE.gather;
    addFloat(game, obj.x, obj.y - 20, '+2 BERRY', '#ff8a7a');
  }
}

function eatBerry(game) {
  const p = game.player;
  if (game.inv.berry <= 0) {
    pushMessage(game, 'No berries — shake a berry tree or pick a bush', PALETTE.muted);
    return;
  }
  if (p.hunger >= PLAYER.maxHunger && p.hp >= PLAYER.maxHp) return;
  game.inv.berry -= 1;
  p.hunger = clamp(p.hunger + 25, 0, PLAYER.maxHunger);
  p.hp = clamp(p.hp + 5, 0, PLAYER.maxHp);
  addFloat(game, p.x, p.y - 30, '+25 HUNGER', '#ff8a7a');
  burst(game, p.x, p.y - 10, '#d8443c', 6, 50);
}

function buildFire(game) {
  const p = game.player;
  if (game.inv.wood < COST.fire.wood || game.inv.stone < COST.fire.stone) {
    pushMessage(game, 'Campfire needs 4 wood and 2 stone', PALETTE.muted);
    return;
  }
  const fx = p.x + p.faceX * 46;
  const fy = p.y + p.faceY * 46;
  const near = nearestFire(game, fx, fy);
  if (near && near.dist < 90) {
    pushMessage(game, 'Too close to another fire', PALETTE.muted);
    return;
  }
  game.inv.wood -= COST.fire.wood;
  game.inv.stone -= COST.fire.stone;
  addFire(game.world, fx, fy);
  game.score += SCORE.fire;
  addFloat(game, fx, fy - 30, 'CAMPFIRE  +25', '#ffd23c');
  pushMessage(game, 'Campfire built — its light holds the wolves back', '#ffd23c');
  burst(game, fx, fy, '#ff9a3c', 14, 120);
}

function buildWall(game) {
  const p = game.player;
  if (game.inv.wood < COST.wall.wood) {
    pushMessage(game, 'A log wall needs 3 wood', PALETTE.muted);
    return;
  }
  const wx = p.x + p.faceX * 48;
  const wy = p.y + p.faceY * 48;
  if (game.world.walls.some((w) => distance(wx, wy, w.x, w.y) < 34)) {
    pushMessage(game, 'A wall already stands there', PALETTE.muted);
    return;
  }
  game.inv.wood -= COST.wall.wood;
  addWall(game.world, wx, wy);
  game.score += SCORE.wall;
  addFloat(game, wx, wy - 26, 'LOG WALL  +15', '#e8c98a');
}

function updateWolves(game, dt) {
  const p = game.player;
  for (const wolf of [...game.world.wolves]) {
    wolf.biteT = Math.max(0, wolf.biteT - dt);
    wolf.chewT = Math.max(0, wolf.chewT - dt);
    const fire = nearestFire(game, wolf.x, wolf.y);
    if (fire && fire.dist < FIRE.wardRadius) {
      wolf.state = 'flee';
      const d = Math.max(1, fire.dist);
      const ax = (wolf.x - fire.fire.x) / d;
      const ay = (wolf.y - fire.fire.y) / d;
      wolf.x += ax * WOLF.speed * 0.9 * dt;
      wolf.y += ay * WOLF.speed * 0.9 * dt;
      [wolf.x, wolf.y] = resolveCollision(game.world, wolf.x, wolf.y, WOLF.radius);
      continue;
    }
    wolf.state = 'hunt';
    const wall = game.world.walls.find((w) => distance(wolf.x, wolf.y, w.x, w.y) < 52);
    const distPlayer = distance(wolf.x, wolf.y, p.x, p.y);
    if (wall && distPlayer > 90) {
      if (wolf.chewT <= 0) {
        wolf.chewT = 0.5;
        wall.hp -= 6;
        burst(game, wall.x, wall.y, '#8a6a42', 4, 60);
        if (wall.hp <= 0) {
          game.world.walls = game.world.walls.filter((w) => w !== wall);
          pushMessage(game, 'A wolf tore down a log wall!', PALETTE.danger);
        }
      }
      continue;
    }
    if (distPlayer < WOLF.senseRadius) {
      const d = Math.max(1, distPlayer);
      wolf.x += ((p.x - wolf.x) / d) * WOLF.speed * dt;
      wolf.y += ((p.y - wolf.y) / d) * WOLF.speed * dt;
      [wolf.x, wolf.y] = resolveCollision(game.world, wolf.x, wolf.y, WOLF.radius);
      if (distPlayer < 30 && wolf.biteT <= 0) {
        wolf.biteT = WOLF.biteCooldown;
        p.hp -= WOLF.bite;
        pushMessage(game, 'Bitten! -' + WOLF.bite + ' health', PALETTE.danger);
        burst(game, p.x, p.y, '#ff5a4a', 10);
        p.x += ((p.x - wolf.x) / d) * 18;
        p.y += ((p.y - wolf.y) / d) * 18;
      }
    }
  }
}

function updatePlay(game, input, dt) {
  const p = game.player;
  game.time += dt;
  game.attackT = Math.max(0, game.attackT - dt);
  p.swingT = Math.max(0, p.swingT - dt);

  const [mx, my] = moveVector(input);
  let vx = mx;
  let vy = my;
  if (vx === 0 && vy === 0 && input.clickTarget) {
    const dx = input.clickTarget.x - p.x;
    const dy = input.clickTarget.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 10) input.clickTarget = null;
    else {
      vx = dx / d;
      vy = dy / d;
    }
  }
  const slow = inPond(game.world, p.x, p.y) ? 0.6 : 1;
  p.moving = vx !== 0 || vy !== 0;
  if (p.moving) {
    p.faceX = vx;
    p.faceY = vy;
    p.x += vx * PLAYER.speed * slow * dt;
    p.y += vy * PLAYER.speed * slow * dt;
    [p.x, p.y] = resolveCollision(game.world, p.x, p.y, PLAYER.radius);
  }

  if (wasPressed(input, 'e')) strike(game);
  if (wasPressed(input, 'q')) eatBerry(game);
  if (wasPressed(input, 'f')) buildFire(game);
  if (wasPressed(input, 'r')) buildWall(game);

  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  if (p.hunger <= 0) p.hp -= PLAYER.starveDps * dt;
  const fire = nearestFire(game, p.x, p.y);
  if (fire && fire.dist < FIRE.healRadius) {
    p.hp = clamp(p.hp + FIRE.healPerSecond * dt, 0, PLAYER.maxHp);
  }

  game.cycleT += dt / DAY_LENGTH;
  if (game.cycleT >= 1) {
    game.cycleT -= 1;
    game.day += 1;
    game.score += SCORE.day;
    game.nightSpawned = false;
    regrowAtDawn(game.world);
    pushMessage(game, 'Dawn of day ' + game.day + ' — you survived the night! +100', '#ffd23c');
  }
  // One pack per night, whenever the night begins — including a jump straight
  // into it, so a test (or a long pause) cannot skip the hunt.
  if (!game.nightSpawned && game.cycleT >= PHASE.DUSK_END && game.cycleT < PHASE.NIGHT_END) {
    game.nightSpawned = true;
    spawnWolves(game.world, game.day, p.x, p.y);
    pushMessage(game, 'Night falls — ' + game.world.wolves.length + ' wolves are hunting!', PALETTE.danger);
  }
  updateWolves(game, dt);

  for (const part of game.particles) {
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 60 * dt;
    part.life -= dt;
  }
  game.particles = game.particles.filter((part) => part.life > 0);
  for (const f of game.floats) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  game.floats = game.floats.filter((f) => f.life > 0);
  for (const m of game.messages) m.life -= dt;
  game.messages = game.messages.filter((m) => m.life > 0);
  updateHint(game);

  if (p.hp <= 0) {
    p.hp = 0;
    game.state = 'over';
    game.screen = SCREEN_OVER;
    if (game.score > game.best) {
      game.best = game.score;
      try {
        window.localStorage.setItem(BEST_KEY, String(game.best));
      } catch {
        /* best score is a nicety, not a rule */
      }
    }
  }
}

/** Advance the game one fixed step. `input` is the live keyboard/mouse state. */
export function stepGame(game, input, dt = STEP) {
  if (game.state === 'title') {
    game.time += dt;
    if (wasPressed(input, 'Enter') || wasPressed(input, 'enter')) {
      game.state = 'play';
      game.screen = SCREEN_PLAY;
      pushMessage(game, 'Gather wood and stone — build a fire before dusk', PALETTE.muted);
    }
    return;
  }
  if (game.state === 'over') {
    game.time += dt;
    if (wasPressed(input, 'r')) resetGame(game, game.seed + game.day);
    return;
  }
  updatePlay(game, input, dt);
}

/** Boot the browser game: canvas, input, the fixed-step loop, ?shot= scenes. */
export function bootGame() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') ?? 7) || 7;
  const game = createGame(seed);
  window.EMBERWILD = { game };
  const input = createInput();
  const scale = () => {
    const rect = canvas.getBoundingClientRect();
    return { x: VIEW.width / rect.width, y: VIEW.height / rect.height };
  };
  const camera = () => ({
    x: clamp(game.player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(game.player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  });
  bindInput(input, canvas, (mx, my) => {
    const s = scale();
    const cam = camera();
    return { x: cam.x + mx * s.x, y: cam.y + my * s.y };
  });

  const shot = params.get('shot');
  if (shot) {
    const staged = stageShot(shot, game);
    game.screen = staged.screen;
    game.state = staged.state;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= STEP) {
      stepGame(game, input, STEP);
      acc -= STEP;
    }
    endFrame(input);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    const cam = drawWorld(ctx, game, game.time);
    if (game.state !== 'title') drawNight(ctx, game, cam);
    if (game.state === 'play') drawHud(ctx, game);
    if (game.state === 'title') drawTitle(ctx, game, game.time);
    if (game.state === 'over') drawOver(ctx, game, game.time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}

if (typeof document !== 'undefined' && document.getElementById('game')) {
  bootGame();
}
