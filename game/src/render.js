// Drawing: the forest, the wanderer, the wolves, firelight after dark, and
// the HUD in the same wood-and-ember art. Everything is drawn from the game
// state — no image, font or sound is loaded from anywhere.

import { DAY_LENGTH, FIRE, FONT, PALETTE, PHASE, VIEW, WALL, WORLD } from './config.js';
import { clamp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Day, dusk, night or dawn for a cycle position in [0, 1). */
export function phaseName(cycleT) {
  if (cycleT < PHASE.DAY_END) return 'Day';
  if (cycleT < PHASE.DUSK_END) return 'Dusk';
  if (cycleT < PHASE.NIGHT_END) return 'Night';
  return 'Dawn';
}

/** How dark the world is at this point in the cycle, 0 by day, 0.55 at deep night. */
export function darknessFor(cycleT) {
  if (cycleT < PHASE.DAY_END) return 0;
  if (cycleT < PHASE.DUSK_END) return 0.28 * ((cycleT - PHASE.DAY_END) / (PHASE.DUSK_END - PHASE.DAY_END));
  if (cycleT < PHASE.NIGHT_END) return 0.28 + 0.27 * ((cycleT - PHASE.DUSK_END) / (PHASE.NIGHT_END - PHASE.DUSK_END));
  return 0.55 - 0.55 * ((cycleT - PHASE.NIGHT_END) / (1 - PHASE.NIGHT_END));
}

/** A deterministic speckle: the same (i, salt) always lands in the same place. */
function speckle(i, salt, span) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return (v - Math.floor(v)) * span;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, camX, camY, time) {
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const left = Math.max(0, Math.floor(camX / 90));
  const right = Math.min(Math.ceil((camX + VIEW.width) / 90), Math.ceil(WORLD.width / 90));
  const top = Math.max(0, Math.floor(camY / 90));
  const bottom = Math.min(Math.ceil((camY + VIEW.height) / 90), Math.ceil(WORLD.height / 90));
  for (let gx = left; gx <= right; gx += 1) {
    for (let gy = top; gy <= bottom; gy += 1) {
      const px = gx * 90 + speckle(gx * 31 + gy, 1, 80) - camX;
      const py = gy * 90 + speckle(gx * 17 + gy, 2, 80) - camY;
      ctx.fillStyle = (gx + gy) % 2 === 0 ? PALETTE.grassB : PALETTE.grassA;
      ctx.fillRect(gx * 90 - camX, gy * 90 - camY, 90, 90);
      ctx.fillStyle = PALETTE.grassTuft;
      ctx.fillRect(px, py, 3, 9);
      ctx.fillRect(px + 6, py + 2, 3, 8);
    }
  }
  void time;
}

function drawPond(ctx, pond, camX, camY, time) {
  const x = pond.x - camX;
  const y = pond.y - camY;
  ctx.fillStyle = PALETTE.pondEdge;
  ellipse(ctx, x, y, pond.rx + 6, pond.ry + 6);
  ctx.fillStyle = PALETTE.pond;
  ellipse(ctx, x, y, pond.rx, pond.ry);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + Math.sin(time * 0.7 + pond.x) * 4, pond.rx * 0.55, pond.ry * 0.4, 0, 0.3, Math.PI - 0.3);
  ctx.stroke();
}

function drawBush(ctx, bush, camX, camY) {
  const x = bush.x - camX;
  const y = bush.y - camY;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, x, y + 8, 24, 8);
  ctx.fillStyle = '#2c5e28';
  circle(ctx, x - 12, y, 13);
  circle(ctx, x + 12, y, 13);
  circle(ctx, x, y - 8, 15);
  if (bush.berries > 0) {
    ctx.fillStyle = PALETTE.berry;
    circle(ctx, x - 10, y - 4, 3.5);
    circle(ctx, x + 8, y - 10, 3.5);
    if (bush.berries > 1) circle(ctx, x + 2, y + 2, 3.5);
  }
}

function drawRock(ctx, rock, camX, camY) {
  const x = rock.x - camX;
  const y = rock.y - camY;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, x, y + rock.radius * 0.5, rock.radius, rock.radius * 0.35);
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(x - rock.radius, y + 4);
  ctx.lineTo(x - rock.radius * 0.6, y - rock.radius * 0.8);
  ctx.lineTo(x + rock.radius * 0.5, y - rock.radius);
  ctx.lineTo(x + rock.radius, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(x + rock.radius * 0.5, y - rock.radius);
  ctx.lineTo(x + rock.radius, y + 2);
  ctx.lineTo(x + rock.radius * 0.4, y + 6);
  ctx.closePath();
  ctx.fill();
  const cracks = rock.maxHp - rock.hp;
  if (cracks > 0) {
    ctx.strokeStyle = '#4a4d54';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 8);
    ctx.lineTo(x + 2, y + 2);
    if (cracks > 1) ctx.lineTo(x + 8, y - 6);
    ctx.stroke();
  }
}

function drawTree(ctx, tree, camX, camY, time) {
  const x = tree.x - camX;
  const sway = Math.sin(time * 0.8 + tree.sway) * 2;
  const y = tree.y - camY;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, x, y + 6, 26, 8);
  if (tree.stump) {
    ctx.fillStyle = PALETTE.trunk;
    ellipse(ctx, x, y, 12, 7);
    ctx.fillStyle = '#8a6a42';
    ellipse(ctx, x, y - 1, 9, 5);
    return;
  }
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(x - 4, y - 14, 8, 20);
  if (tree.kind === 'pine') {
    ctx.fillStyle = PALETTE.pine;
    for (let i = 0; i < 3; i += 1) {
      const w = 46 - i * 11;
      const ty = y - 12 - i * 22;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * (i + 1) * 0.3, ty);
      ctx.lineTo(x + sway * (i + 1) * 0.3, ty - 30);
      ctx.lineTo(x + w / 2 + sway * (i + 1) * 0.3, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.pineLight;
    ctx.beginPath();
    ctx.moveTo(x - 12 + sway, y - 34);
    ctx.lineTo(x + sway, y - 58);
    ctx.lineTo(x + 12 + sway, y - 34);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.berryCanopy;
    circle(ctx, x - 16 + sway, y - 26, 18);
    circle(ctx, x + 16 + sway, y - 26, 18);
    circle(ctx, x + sway, y - 42, 22);
    ctx.fillStyle = PALETTE.berry;
    circle(ctx, x - 12 + sway, y - 30, 4);
    circle(ctx, x + 10 + sway, y - 38, 4);
    circle(ctx, x + sway, y - 22, 4);
  }
  const hits = tree.maxHp - tree.hp;
  if (hits > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 12);
    ctx.lineTo(x + 4, y - 4);
    ctx.stroke();
  }
}

function drawWall(ctx, wall, camX, camY) {
  const x = wall.x - camX;
  const y = wall.y - camY;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, x, y + 10, 24, 7);
  for (let i = -1; i <= 1; i += 1) {
    ctx.fillStyle = i === 0 ? PALETTE.wallLog : PALETTE.wallLogDark;
    ctx.beginPath();
    ctx.moveTo(x + i * 13 - 6, y + 12);
    ctx.lineTo(x + i * 13 - 6, y - 18);
    ctx.lineTo(x + i * 13, y - 24);
    ctx.lineTo(x + i * 13 + 6, y - 18);
    ctx.lineTo(x + i * 13 + 6, y + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#3d2c17';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 4);
  ctx.lineTo(x + 20, y - 4);
  ctx.stroke();
  const broken = 1 - wall.hp / WALL.hp;
  if (broken > 0.3) {
    ctx.strokeStyle = '#2c1e10';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 20);
    ctx.lineTo(x + 6, y + 8);
    ctx.stroke();
  }
}

function drawFire(ctx, fire, camX, camY, time) {
  const x = fire.x - camX;
  const y = fire.y - camY;
  const flick = Math.sin(time * 9 + fire.x) * 0.5 + Math.sin(time * 13.7) * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, y + 8, 30, 9);
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * 24, y + Math.sin(a) * 12, 5);
  }
  ctx.strokeStyle = PALETTE.trunk;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 4);
  ctx.lineTo(x + 14, y - 2);
  ctx.moveTo(x + 14, y + 4);
  ctx.lineTo(x - 14, y - 2);
  ctx.stroke();
  const h = 34 + flick * 5;
  ctx.fillStyle = PALETTE.flameC;
  ctx.beginPath();
  ctx.moveTo(x - 13, y);
  ctx.quadraticCurveTo(x - 6, y - h, x + flick * 2, y - h - 8);
  ctx.quadraticCurveTo(x + 8, y - h * 0.6, x + 13, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.flameB;
  ctx.beginPath();
  ctx.moveTo(x - 9, y);
  ctx.quadraticCurveTo(x - 4, y - h * 0.7, x, y - h * 0.85);
  ctx.quadraticCurveTo(x + 5, y - h * 0.45, x + 9, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.flameA;
  circle(ctx, x, y - 6, 5 + flick);
}

function drawPlayer(ctx, player, camX, camY, time) {
  const x = player.x - camX;
  const y = player.y - camY;
  const bob = player.moving ? Math.sin(time * 12) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, y + 14, 16, 6);
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 12 + bob * 0.3);
  ctx.quadraticCurveTo(x - 15, y - 8, x, y - 12 + bob);
  ctx.quadraticCurveTo(x + 15, y - 8, x + 13, y + 12 + bob * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cloakDark;
  ctx.fillRect(x - 13, y + 6, 26, 4);
  ctx.fillStyle = PALETTE.hood;
  circle(ctx, x, y - 14 + bob, 11);
  ctx.fillStyle = PALETTE.skin;
  circle(ctx, x + player.faceX * 4, y - 13 + bob + player.faceY * 2, 6);
  if (player.swingT > 0) {
    const swing = 1 - player.swingT / 0.35;
    const angle = -1.6 + swing * 2.6;
    ctx.save();
    ctx.translate(x + player.faceX * 10, y + bob);
    ctx.rotate(angle * (player.faceX >= 0 ? 1 : -1));
    ctx.strokeStyle = '#5a4128';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(16, -8);
    ctx.stroke();
    ctx.fillStyle = '#b9bec7';
    ctx.beginPath();
    ctx.moveTo(16, -14);
    ctx.lineTo(26, -8);
    ctx.lineTo(16, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawWolf(ctx, wolf, camX, camY, time) {
  const x = wolf.x - camX;
  const y = wolf.y - camY;
  const run = Math.sin(time * 14 + wolf.flicker) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, y + 10, 18, 6);
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 2);
  ctx.lineTo(x - 28, y - 8 + run);
  ctx.lineTo(x - 20, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wolf;
  ellipse(ctx, x, y, 20, 11);
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 8);
  ctx.lineTo(x + 16, y - 20);
  ctx.lineTo(x + 20, y - 8);
  ctx.closePath();
  ctx.fill();
  circle(ctx, x + 18, y - 6, 9);
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.moveTo(x + 22, y - 2);
  ctx.lineTo(x + 30, y - 1);
  ctx.lineTo(x + 22, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  circle(ctx, x + 20, y - 8, 2);
  if (wolf.hp < WOLF_HP_MAX) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 14, y - 26, 28, 4);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(x - 14, y - 26, 28 * (wolf.hp / WOLF_HP_MAX), 4);
  }
}
const WOLF_HP_MAX = 3;

function drawParticles(ctx, game, camX, camY) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, p.x - camX, p.y - camY, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, game, camX, camY) {
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'center';
  for (const f of game.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - camX, f.y - camY);
  }
  ctx.globalAlpha = 1;
}

/** The world, in camera space, before the night and the HUD. */
export function drawWorld(ctx, game, time) {
  const camX = clamp(game.player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  const camY = clamp(game.player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  drawGround(ctx, camX, camY, time);
  for (const pond of game.world.ponds) drawPond(ctx, pond, camX, camY, time);
  for (const bush of game.world.bushes) drawBush(ctx, bush, camX, camY);
  const drawables = [];
  for (const rock of game.world.rocks) drawables.push({ y: rock.y, fn: () => drawRock(ctx, rock, camX, camY) });
  for (const wall of game.world.walls) drawables.push({ y: wall.y, fn: () => drawWall(ctx, wall, camX, camY) });
  for (const fire of game.world.fires) drawables.push({ y: fire.y, fn: () => drawFire(ctx, fire, camX, camY, time) });
  for (const tree of game.world.trees) drawables.push({ y: tree.y, fn: () => drawTree(ctx, tree, camX, camY, time) });
  for (const wolf of game.world.wolves) drawables.push({ y: wolf.y, fn: () => drawWolf(ctx, wolf, camX, camY, time) });
  drawables.push({ y: game.player.y, fn: () => drawPlayer(ctx, game.player, camX, camY, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx, game, camX, camY);
  drawFloats(ctx, game, camX, camY);
  return { camX, camY };
}

/** Night darkness, then warm pools of light around fires and the wanderer. */
export function drawNight(ctx, game, cam) {
  const dark = darknessFor(game.cycleT);
  if (dark <= 0.01) return;
  ctx.fillStyle = `rgba(10, 18, 48, ${dark})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.globalCompositeOperation = 'lighter';
  const light = (x, y, radius, color, alpha) => {
    const g = ctx.createRadialGradient(x, y, 10, x, y, radius);
    g.addColorStop(0, color.replace('A', String(alpha)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    circle(ctx, x, y, radius);
  };
  for (const fire of game.world.fires) {
    light(fire.x - cam.camX, fire.y - cam.camY, FIRE.lightRadius, 'rgba(255, 154, 60, A)', 0.5);
  }
  light(game.player.x - cam.camX, game.player.y - cam.camY, 110, 'rgba(255, 220, 150, A)', 0.22);
  ctx.globalCompositeOperation = 'source-over';
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a2118';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 6, y + h - 4);
  ctx.textAlign = 'left';
}

/** The HUD: health, hunger, day dial, score, inventory and the hint line. */
export function drawHud(ctx, game) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.fillRect(12, 12, 250, 64);
  ctx.strokeRect(12, 12, 250, 64);
  bar(ctx, 22, 20, 230, 16, game.player.hp / 100, '#c94a3c', '♥ HEALTH', String(Math.ceil(game.player.hp)));
  bar(ctx, 22, 44, 230, 16, game.player.hunger / 100, '#e8a13c', '◆ HUNGER', String(Math.ceil(game.player.hunger)));

  const cx = VIEW.width / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(cx - 110, 12, 220, 64);
  ctx.strokeRect(cx - 110, 12, 220, 64);
  ctx.fillStyle = '#1a2440';
  circle(ctx, cx - 78, 44, 22);
  const angle = game.cycleT * Math.PI * 2 - Math.PI / 2;
  const sunX = cx - 78 + Math.cos(angle) * 14;
  const sunY = 44 + Math.sin(angle) * 14;
  ctx.fillStyle = game.cycleT < PHASE.NIGHT_END && game.cycleT >= PHASE.DUSK_END ? '#e8e4d0' : '#ffd23c';
  circle(ctx, sunX, sunY, 7);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('DAY ' + game.day, cx - 46, 40);
  ctx.font = '13px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(phaseName(game.cycleT) + '  ·  ' + Math.floor(game.cycleT * DAY_LENGTH) + 's / ' + DAY_LENGTH + 's', cx - 46, 62);

  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(VIEW.width - 212, 12, 200, 64);
  ctx.strokeRect(VIEW.width - 212, 12, 200, 64);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('SCORE ' + game.score, VIEW.width - 200, 40);
  ctx.font = '13px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('BEST ' + game.best + '   ·   WOLVES ' + game.world.wolves.length, VIEW.width - 200, 62);

  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(12, VIEW.height - 56, 300, 44);
  ctx.strokeRect(12, VIEW.height - 56, 300, 44);
  const items = [
    ['WOOD', game.inv.wood, '#8a6a42'],
    ['STONE', game.inv.stone, '#9a9da5'],
    ['BERRY', game.inv.berry, '#d8443c'],
  ];
  ctx.font = 'bold 15px ' + FONT;
  let ix = 24;
  for (const [label, count, color] of items) {
    ctx.fillStyle = color;
    circle(ctx, ix + 6, VIEW.height - 34, 6);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label + ' ' + count, ix + 16, VIEW.height - 29);
    ix += 96;
  }

  if (game.hint) {
    ctx.font = 'bold 15px ' + FONT;
    const w = ctx.measureText(game.hint).width + 24;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect((VIEW.width - w) / 2, VIEW.height - 52, w, 34);
    ctx.strokeRect((VIEW.width - w) / 2, VIEW.height - 52, w, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(game.hint, VIEW.width / 2, VIEW.height - 30);
    ctx.textAlign = 'left';
  }

  if (game.messages.length > 0) {
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    game.messages.forEach((m, i) => {
      ctx.globalAlpha = Math.max(0, m.life / 3);
      ctx.fillStyle = m.color;
      ctx.fillText(m.text, VIEW.width / 2, 104 + i * 24);
    });
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

function overlay(ctx, title, lines, prompt, blink) {
  ctx.fillStyle = 'rgba(8, 10, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.fireGlow;
  ctx.font = 'bold 84px ' + FONT;
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px ' + FONT;
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 34));
  if (blink) {
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText(prompt, VIEW.width / 2, 300 + lines.length * 34 + 40);
  }
  ctx.textAlign = 'left';
}

/** Title screen, drawn over the forest. */
export function drawTitle(ctx, game, time) {
  overlay(ctx, 'EMBERWILD', [
    'Survive the Long Night',
    '',
    'WASD / arrows to walk  ·  click to walk there  ·  E gather & fight',
    'Q eat a berry  ·  F campfire (4 wood, 2 stone)  ·  R log wall (3 wood)',
    'Chop by day. Build before dusk. The wolves come at night.',
    '',
    game.best > 0 ? 'Best score: ' + game.best : 'No one has survived a night yet.',
  ], 'PRESS ENTER TO BEGIN', Math.floor(time * 1.6) % 2 === 0);
}

/** Game-over screen with the run's tally. */
export function drawOver(ctx, game, time) {
  overlay(ctx, 'THE LONG NIGHT', [
    'claims another wanderer.',
    '',
    'You survived ' + (game.day - 1) + ' night' + (game.day - 1 === 1 ? '' : 's') + '  ·  Score ' + game.score + '  ·  Best ' + game.best,
    'Wood gathered ' + game.stats.wood + '  ·  Wolves slain ' + game.stats.wolves,
  ], 'PRESS R TO TRY AGAIN', Math.floor(time * 1.6) % 2 === 0);
}
