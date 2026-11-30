// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the
// real rules forward from a fresh world — an autopilot walks, gathers and
// builds during the day, stands by its fire at night — so every frame is what
// a short game really looks like, and the same seed always gives the same frame.

import { COST, PHASE, STEP } from './config.js';
import { distance } from './random.js';
import { nearestTarget, spawnWolves } from './world.js';
import { resetGame, stepGame } from './main.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** A fake keyboard the autopilot writes into, shaped like the real input. */
function fakeInput() {
  return { held: new Set(), pressed: new Set(), clickTarget: null };
}

/** Steer toward (tx, ty): fill the fake input's held keys. */
function steerToward(input, game, tx, ty) {
  const p = game.player;
  input.held.clear();
  if (tx > p.x + 12) input.held.add('d');
  if (tx < p.x - 12) input.held.add('a');
  if (ty > p.y + 12) input.held.add('s');
  if (ty < p.y - 12) input.held.add('w');
}

/**
 * One autopilot step: fight a close wolf, else walk to the nearest thing to
 * gather and strike it, and build a campfire the moment it can be afforded.
 */
function autopilotStep(game, input) {
  const p = game.player;
  const wolf = game.world.wolves.find((w) => distance(p.x, p.y, w.x, w.y) < 70);
  if (wolf) {
    steerToward(input, game, wolf.x, wolf.y);
    if (distance(p.x, p.y, wolf.x, wolf.y) < 52) input.pressed.add('e');
    return;
  }
  if (game.world.fires.length === 0 && game.inv.wood >= COST.fire.wood && game.inv.stone >= COST.fire.stone) {
    input.pressed.add('f');
    return;
  }
  const target = nearestTarget(game.world, p.x, p.y, 4000);
  if (!target) return;
  steerToward(input, game, target.obj.x, target.obj.y);
  if (target.dist < 50) input.pressed.add('e');
}

/** Run the game forward `seconds` with the autopilot at the wheel. */
function playForward(game, seconds) {
  const input = fakeInput();
  for (let t = 0; t < seconds; t += SAMPLE) {
    autopilotStep(game, input);
    stepGame(game, input, SAMPLE);
    input.pressed.clear();
    if (game.state === 'over') break;
  }
}

/** Stand by the nearest fire and fight off anything that comes close. */
function holdTheFire(game, seconds) {
  const input = fakeInput();
  for (let t = 0; t < seconds; t += SAMPLE) {
    const fire = game.world.fires[0];
    const p = game.player;
    if (fire && distance(p.x, p.y, fire.x, fire.y) > 70) {
      steerToward(input, game, fire.x, fire.y);
    } else {
      input.held.clear();
      const wolf = game.world.wolves.find((w) => distance(p.x, p.y, w.x, w.y) < 70);
      if (wolf) {
        steerToward(input, game, wolf.x, wolf.y);
        if (distance(p.x, p.y, wolf.x, wolf.y) < 52) input.pressed.add('e');
      }
    }
    stepGame(game, input, SAMPLE);
    input.pressed.clear();
    if (game.state === 'over') break;
  }
}

/** Idle forward without touching the keys: the wanderer stands still. */
function idleForward(game, seconds) {
  const input = fakeInput();
  for (let t = 0; t < seconds; t += SAMPLE) {
    stepGame(game, input, SAMPLE);
    if (game.state === 'over') break;
  }
}

/** Make sure a campfire and a log wall stand: the autopilot usually builds
 * them, but a shot must show them, so top the stores up and use the real keys. */
function ensureCamp(game) {
  const input = fakeInput();
  game.inv.wood = Math.max(game.inv.wood, 10);
  game.inv.stone = Math.max(game.inv.stone, 4);
  if (game.world.fires.length === 0) {
    input.pressed.add('f');
    stepGame(game, input, SAMPLE);
    input.pressed.clear();
  }
  if (game.world.walls.length === 0) {
    game.inv.wood = Math.max(game.inv.wood, 3);
    input.pressed.add('r');
    stepGame(game, input, SAMPLE);
    input.pressed.clear();
  }
}

/** Stand beside the first fire, so the built things are in the frame. */
function standByFire(game) {
  const fire = game.world.fires[0];
  if (!fire) return;
  game.player.x = fire.x + 70;
  game.player.y = fire.y + 40;
  game.player.faceX = -1;
  game.player.faceY = 0;
  const wall = game.world.walls[0];
  if (wall) {
    wall.x = fire.x - 95;
    wall.y = fire.y + 30;
  }
}

/**
 * Set `game` to the named scene (start, play, night or end; any other name is
 * start) and return the screen to draw and the state to run it in.
 */
export function stageShot(name, game) {
  resetGame(game, 7);
  if (name === 'play') {
    playForward(game, 34);
    ensureCamp(game);
    standByFire(game);
    idleForward(game, 1);
    return { screen: SCREEN_PLAY, state: 'play' };
  }
  if (name === 'night') {
    playForward(game, 26);
    ensureCamp(game);
    standByFire(game);
    game.cycleT = PHASE.DUSK_END + 0.1;
    game.nightSpawned = true;
    spawnWolves(game.world, game.day, game.player.x, game.player.y);
    holdTheFire(game, 7);
    // Pull the pack into view around the firelight: they hunt in from the
    // dark and hold at the edge of the ward, eyes on the wanderer.
    const p = game.player;
    game.world.wolves.forEach((wolf, i) => {
      const a = (i / Math.max(1, game.world.wolves.length)) * Math.PI * 2 + 0.5;
      wolf.x = p.x + Math.cos(a) * 230;
      wolf.y = p.y + Math.sin(a) * 180;
    });
    holdTheFire(game, 1.5);
    return { screen: SCREEN_PLAY, state: 'play' };
  }
  if (name === 'end') {
    playForward(game, 16);
    game.player.hp = 14;
    game.player.hunger = 4;
    game.cycleT = PHASE.DUSK_END + 0.12;
    game.nightSpawned = true;
    spawnWolves(game.world, game.day, game.player.x, game.player.y);
    for (const wolf of game.world.wolves) {
      const d = distance(wolf.x, wolf.y, game.player.x, game.player.y);
      if (d > 220) {
        wolf.x = game.player.x + ((wolf.x - game.player.x) / d) * 200;
        wolf.y = game.player.y + ((wolf.y - game.player.y) / d) * 200;
      }
    }
    idleForward(game, 120);
    if (game.state !== 'over') {
      game.player.hp = 0;
      const input = fakeInput();
      stepGame(game, input, SAMPLE);
    }
    return { screen: SCREEN_OVER, state: 'over' };
  }
  playForward(game, 6);
  game.floats = [];
  game.messages = [];
  game.state = 'title';
  game.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE, state: 'title' };
}
