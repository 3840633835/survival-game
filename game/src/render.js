// Embervale render: every pixel of the vale is drawn in code — the grass
// and pond, the emberwood trees and flint rocks, Wren and the gloomhounds,
// the campfire's glow, the night's dark, and the HUD in the same art.
// One canvas, one light pass, one HUD pass; the simulation never draws.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, AXE_SWING_TIME, DAY_LENGTH } from './config.js';
import { darkness, timeOfDay, isNight, daylightName } from './world.js';
import { RECIPES, ITEMS } from './craft.js';
import { clamp, lerp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';
export const SCREEN_PAUSE = 'pause';

let lightCanvas = null;
let lightCtx = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return lightCtx;
}

export function cameraFor(player) {
  return {
    x: clamp(player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
    y: clamp(player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
  };
}

export function worldToScreen(cam, x, y) {
  return { x: x - cam.x, y: y - cam.y };
}

export function screenToWorld(cam, x, y) {
  return { x: x + cam.x, y: y + cam.y };
}

// ---- small drawing helpers -------------------------------------------------

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = back;
  ctx.fill();
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

// ---- world -----------------------------------------------------------------

function drawGround(ctx, world, cam, t) {
  const dark = darkness(world);
  // Meadow: deep green by day, cold blue-green by night.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, lerpColor('#7da05c', '#2c3d33', dark));
  g.addColorStop(1, lerpColor('#5d8148', '#1f2f28', dark));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Mown patches and dirt, placed by the seeded grass blades.
  for (const b of world.grassBlades) {
    const sx = b.x - cam.x;
    const sy = b.y - cam.y;
    if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
    ctx.strokeStyle = b.shade > 0.5 ? 'rgba(46,90,44,0.55)' : 'rgba(140,175,95,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + b.lean * 6, sy - b.h * 0.6, sx + b.lean * 9, sy - b.h);
    ctx.stroke();
  }

  // The pond: still water with a slow shimmer.
  const p = world.pond;
  const px = p.x - cam.x;
  const py = p.y - cam.y;
  if (px > -p.rx - 40 && px < VIEW_W + p.rx + 40 && py > -p.ry - 40 && py < VIEW_H + p.ry + 40) {
    ellipse(ctx, px, py, p.rx, p.ry, lerpColor('#5f9db8', '#16283e', dark));
    ellipse(ctx, px, py - 6, p.rx * 0.86, p.ry * 0.8, lerpColor('#79b6cc', '#1d3a52', dark));
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      const yy = py - p.ry * 0.4 + i * p.ry * 0.4 + Math.sin(t * 0.7 + i * 2) * 3;
      ctx.beginPath();
      ctx.ellipse(px, yy, p.rx * (0.5 + i * 0.14), 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

function drawResource(ctx, world, cam, r, t) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
  const dark = darkness(world);
  const sway = Math.sin(t * 0.9 + r.sway) * 2;
  if (r.kind === 'tree') {
    // Emberwood: a warm-barked trunk under a copper canopy.
    ctx.fillStyle = lerpColor('#6e4a26', '#2e2118', dark);
    ctx.fillRect(sx - 5, sy - 6, 10, 26);
    circle(ctx, sx + sway, sy - 26, r.r + 8, lerpColor('#c97b2e', '#4a2c12', dark));
    circle(ctx, sx - 9 + sway, sy - 14, r.r * 0.62, lerpColor('#d98f3a', '#5a3a16', dark));
    circle(ctx, sx + 10 + sway, sy - 16, r.r * 0.55, lerpColor('#b96f24', '#452a10', dark));
    if (r.hits < r.maxHits) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`${r.hits}/${r.maxHits}`, sx - 8, sy - 44);
    }
  } else if (r.kind === 'rock') {
    ctx.fillStyle = lerpColor('#8d97a3', '#3a4149', dark);
    ctx.beginPath();
    ctx.moveTo(sx - r.r, sy + r.r * 0.6);
    ctx.lineTo(sx - r.r * 0.5, sy - r.r * 0.8);
    ctx.lineTo(sx + r.r * 0.6, sy - r.r * 0.9);
    ctx.lineTo(sx + r.r, sy + r.r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lerpColor('#aab4bf', '#4a525c', dark);
    ctx.beginPath();
    ctx.moveTo(sx - r.r * 0.5, sy - r.r * 0.8);
    ctx.lineTo(sx + r.r * 0.1, sy - r.r * 0.9);
    ctx.lineTo(sx + r.r * 0.2, sy - r.r * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (r.kind === 'bush') {
    circle(ctx, sx, sy - 6, r.r + 4, lerpColor('#3f7a3a', '#1d3a20', dark));
    circle(ctx, sx - 8, sy - 2, r.r * 0.6, lerpColor('#4c8f45', '#234722', dark));
    circle(ctx, sx + 8, sy - 3, r.r * 0.6, lerpColor('#35702f', '#1a3018', dark));
    if (r.hits > 0) {
      for (let i = 0; i < 4; i += 1) {
        const bx = sx + Math.cos(i * 1.7 + 0.6) * r.r * 0.7;
        const by = sy - 6 + Math.sin(i * 1.7 + 0.6) * r.r * 0.55;
        circle(ctx, bx, by, 3.4, '#e06ba0');
        circle(ctx, bx - 1, by - 1, 1.2, '#ffb3d4');
      }
    }
  } else {
    // Vale fiber grass: tall golden tufts.
    ctx.strokeStyle = lerpColor('#c9b458', '#6b6136', dark);
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 4, sy + 6);
      ctx.quadraticCurveTo(sx + i * 5 + sway, sy - 8, sx + i * 7 + sway, sy - 14);
      ctx.stroke();
    }
  }
}

function drawBuilding(ctx, world, cam, b, t) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  if (sx < -90 || sx > VIEW_W + 90 || sy < -90 || sy > VIEW_H + 90) return;
  const dark = darkness(world);
  if (b.kind === 'campfire') {
    // Stone ring, crossed logs, a flame that never sits still.
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(ctx, sx + Math.cos(a) * 20, sy + Math.sin(a) * 13, 5.5, lerpColor('#8d97a3', '#3a4149', dark));
    }
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - 13, sy - 4);
    ctx.lineTo(sx + 13, sy + 4);
    ctx.moveTo(sx + 13, sy - 4);
    ctx.lineTo(sx - 13, sy + 4);
    ctx.stroke();
    const fl = 1 + Math.sin(t * 9 + b.born) * 0.14 + Math.sin(t * 23) * 0.06;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 34 * fl);
    ctx.quadraticCurveTo(sx + 12, sy - 12, sx + 6, sy + 2);
    ctx.quadraticCurveTo(sx, sy + 8, sx - 6, sy + 2);
    ctx.quadraticCurveTo(sx - 12, sy - 12, sx, sy - 34 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 20 * fl);
    ctx.quadraticCurveTo(sx + 7, sy - 6, sx, sy + 2);
    ctx.quadraticCurveTo(sx - 7, sy - 6, sx, sy - 20 * fl);
    ctx.fill();
  } else if (b.kind === 'leanto') {
    ctx.fillStyle = lerpColor('#7a5a30', '#3a2c18', dark);
    ctx.beginPath();
    ctx.moveTo(sx - 34, sy + 16);
    ctx.lineTo(sx + 34, sy + 16);
    ctx.lineTo(sx + 8, sy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lerpColor('#c97b2e', '#54341a', dark);
    ctx.beginPath();
    ctx.moveTo(sx - 30, sy + 16);
    ctx.lineTo(sx + 30, sy + 16);
    ctx.lineTo(sx + 6, sy - 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = lerpColor('#5a3a1e', '#2a1c0e', dark);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx - 26, sy + 8);
    ctx.lineTo(sx + 4, sy - 16);
    ctx.moveTo(sx - 12, sy + 12);
    ctx.lineTo(sx + 14, sy - 8);
    ctx.stroke();
  } else if (b.kind === 'fence') {
    ctx.strokeStyle = lerpColor('#8a5a2b', '#3c2812', dark);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i += 1) {
      const fx = sx + i * 14;
      ctx.beginPath();
      ctx.moveTo(fx, sy + 12);
      ctx.lineTo(fx, sy - 16 - (i % 2 === 0 ? 5 : 0));
      ctx.stroke();
      ctx.fillStyle = lerpColor('#a06a35', '#4a3014', dark);
      ctx.beginPath();
      ctx.moveTo(fx - 4, sy - 16 - (i % 2 === 0 ? 5 : 0));
      ctx.lineTo(fx + 4, sy - 16 - (i % 2 === 0 ? 5 : 0));
      ctx.lineTo(fx, sy - 24 - (i % 2 === 0 ? 5 : 0));
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, world, cam, p, t) {
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(t * 2) * 1;
  const dark = darkness(world);
  // Shadow.
  ellipse(ctx, sx, sy + 14, 15, 5, 'rgba(0,0,0,0.3)');
  // Cloak: deep green, hood up, a forager's satchel at the hip.
  ctx.fillStyle = lerpColor('#2e6b34', '#162e18', dark);
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 14);
  ctx.quadraticCurveTo(sx - 14, sy - 6, sx - 6, sy - 12);
  ctx.lineTo(sx + 6, sy - 12);
  ctx.quadraticCurveTo(sx + 14, sy - 6, sx + 12, sy + 14);
  ctx.quadraticCurveTo(sx, sy + 18, sx - 12, sy + 14);
  ctx.fill();
  // Hood and face in shadow, a warm glint of cheek.
  circle(ctx, sx, sy - 16 + bob * 0.3, 10, lerpColor('#27602c', '#142a16', dark));
  circle(ctx, sx + p.facing * 3, sy - 15 + bob * 0.3, 6.5, '#e8b98a');
  ctx.fillStyle = '#1c2a1a';
  ctx.beginPath();
  ctx.arc(sx + p.facing * 3, sy - 16 + bob * 0.3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, sx + p.facing * 5, sy - 16 + bob * 0.3, 4.5, '#e8b98a');
  // The axe, raised while swinging.
  const swing = p.swingTimer > 0 ? 1 - p.swingTimer / AXE_SWING_TIME : 0;
  const armA = -0.6 - swing * 1.9;
  const hx = sx + p.facing * 14;
  const hy = sy - 2 + bob * 0.3;
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(armA) * 20 * p.facing, hy + Math.sin(armA) * 20);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(armA) * 22 * p.facing, hy + Math.sin(armA) * 22, 6, 0, Math.PI * 2);
  ctx.fill();
  // Lit torch in the off hand.
  if (p.torchLit && p.inv.torch > 0) {
    const tx = sx - p.facing * 15;
    const ty = sy - 4 + bob * 0.3;
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 8);
    ctx.lineTo(tx, ty - 6);
    ctx.stroke();
    const fl = 1 + Math.sin(t * 11) * 0.15;
    circle(ctx, tx, ty - 10 * fl, 5, '#ff9a2e');
    circle(ctx, tx, ty - 9 * fl, 2.6, '#ffd76a');
  }
  // Gathering progress ring.
  if (p.gatherTarget) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy - 30, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(sx, sy - 30, 13, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
  if (p.hurtTimer > 0 && Math.floor(t * 12) % 2 === 0) {
    ctx.fillStyle = 'rgba(255,60,60,0.25)';
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, world, cam, w, t) {
  const sx = w.x - cam.x;
  const sy = w.y - cam.y;
  if (sx < -70 || sx > VIEW_W + 70 || sy < -70 || sy > VIEW_H + 70) return;
  const dark = darkness(world);
  const run = w.state === 'chase' || w.state === 'flee' ? Math.sin(w.phase * 1.4) * 3 : Math.sin(t * 2 + w.phase) * 1;
  const dir = w.x > (world.playerX || 0) ? -1 : 1;
  ellipse(ctx, sx, sy + 12, 17, 5, 'rgba(0,0,0,0.35)');
  // Body: low, dark, bristled — a gloomhound, not a dog. Kept a shade
  // lighter than the night so its shape still reads outside the firelight.
  ctx.fillStyle = w.hurtFlash > 0 ? '#8a4a4a' : lerpColor('#4a4152', '#2a2430', dark * 0.5);
  ctx.beginPath();
  ctx.ellipse(sx, sy + run * 0.4, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout.
  circle(ctx, sx + dir * 18, sy - 6 + run * 0.4, 9, w.hurtFlash > 0 ? '#8a4a4a' : lerpColor('#453e4d', '#221d28', dark * 0.5));
  ctx.beginPath();
  ctx.moveTo(sx + dir * 14, sy - 13);
  ctx.lineTo(sx + dir * 11, sy - 22);
  ctx.lineTo(sx + dir * 19, sy - 14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + dir * 20, sy - 12);
  ctx.lineTo(sx + dir * 17, sy - 21);
  ctx.lineTo(sx + dir * 24, sy - 13);
  ctx.closePath();
  ctx.fill();
  // The eyes are the threat: two ember slits you see before the hound.
  circle(ctx, sx + dir * 21, sy - 8 + run * 0.4, 2.2, '#ffcf3d');
  circle(ctx, sx + dir * 15, sy - 8 + run * 0.4, 2.2, '#ffcf3d');
  // Tail, raised when it charges.
  ctx.strokeStyle = w.hurtFlash > 0 ? '#8a4a4a' : lerpColor('#3a3340', '#1c1820', dark * 0.5);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - dir * 19, sy - 2);
  ctx.quadraticCurveTo(sx - dir * 30, sy - 8 - (w.state === 'chase' ? 8 : 0), sx - dir * 28, sy - 14);
  ctx.stroke();
  // Legs.
  ctx.lineWidth = 3.5;
  for (let i = -1; i <= 1; i += 2) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 11, sy + 6);
    ctx.lineTo(sx + i * 11 + Math.sin(w.phase + i) * 5, sy + 13);
    ctx.stroke();
  }
  if (w.hp < 3) {
    bar(ctx, sx - 14, sy - 32, 28, 5, w.hp / 3, '#e05a5a', 'rgba(0,0,0,0.5)');
  }
}

function drawParticles(ctx, world, cam) {
  for (const pt of world.particles) {
    const sx = pt.x - cam.x;
    const sy = pt.y - cam.y;
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    circle(ctx, sx, sy, pt.size, pt.color);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world, cam) {
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// ---- light -----------------------------------------------------------------

function drawLighting(ctx, world, cam, player, t) {
  const lctx = getLightCanvas();
  const dark = darkness(world);
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (dark <= 0.02 && !isNight(world)) return;
  lctx.fillStyle = `rgba(8,12,34,${(dark * 0.92).toFixed(3)})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.75})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  };
  const px = player.x - cam.x;
  const py = player.y - cam.y;
  hole(px, py, player.torchLit ? 170 : 90, 0.85);
  for (const b of world.buildings) {
    if (b.kind === 'campfire') {
      const flick = 240 + Math.sin(t * 7 + b.born) * 14;
      hole(b.x - cam.x, b.y - cam.y, flick, 0.95);
    }
  }
  // The moon lends a little: a soft pool high in the sky's direction.
  if (isNight(world)) hole(VIEW_W * 0.82, 90, 260, 0.22);
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawWeather(ctx, world, cam, t) {
  // Drifting clouds soften the sun.
  for (const c of world.clouds) {
    const sx = c.x - cam.x * 0.4;
    const sy = c.y - cam.y * 0.4;
    if (sx < -c.s || sx > VIEW_W + c.s) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ellipse(ctx, sx, sy, c.s * 0.6, c.s * 0.22, 'rgba(255,255,255,0.16)');
    ellipse(ctx, sx + c.s * 0.3, sy + 8, c.s * 0.45, c.s * 0.18, 'rgba(255,255,255,0.13)');
  }
  if (world.rain > 0) {
    ctx.strokeStyle = 'rgba(180,205,235,0.4)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 60; i += 1) {
      const rx = ((i * 197 + t * 900) % (VIEW_W + 40)) - 20;
      const ry = ((i * 131 + t * 1400) % (VIEW_H + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 16);
      ctx.stroke();
    }
  }
  // Fireflies after dark, drifting over the grass. (Drawn after the light
  // pass in drawGame, so they glow instead of being swallowed by the dark.)
}

function drawFireflies(ctx, world, t) {
  if (!isNight(world)) return;
  for (let i = 0; i < 26; i += 1) {
    const fx = (Math.sin(t * 0.24 + i * 2.7) * 0.5 + 0.5) * VIEW_W;
    const fy = (Math.cos(t * 0.19 + i * 1.9) * 0.5 + 0.5) * VIEW_H;
    const glow = 0.35 + 0.3 * Math.sin(t * 3 + i * 2.4);
    ctx.globalAlpha = Math.max(0, glow);
    circle(ctx, fx, fy, 2.2, '#ffe98a');
  }
  ctx.globalAlpha = 1;
}

// The gloomhounds' eyes, drawn after the light pass: two ember slits and
// their halo, so the threat reads in the dark before the hound does.
function drawWolfEyes(ctx, world, cam) {
  if (!isNight(world)) return;
  for (const w of world.wolves) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
    const dir = w.x > (world.playerX || 0) ? -1 : 1;
    const g = ctx.createRadialGradient(sx + dir * 18, sy - 8, 0, sx + dir * 18, sy - 8, 16);
    g.addColorStop(0, 'rgba(255,207,61,0.5)');
    g.addColorStop(1, 'rgba(255,207,61,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx + dir * 18, sy - 8, 16, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, sx + dir * 21, sy - 8, 2.6, '#ffcf3d');
    circle(ctx, sx + dir * 15, sy - 8, 2.6, '#ffcf3d');
  }
}

// ---- HUD -------------------------------------------------------------------

function drawIcon(ctx, icon, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (icon === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-size * 0.32, -size * 0.1, size * 0.64, size * 0.2);
    ctx.fillStyle = '#b07a3e';
    ctx.beginPath();
    ctx.arc(size * 0.32, 0, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'stone') {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-size * 0.4, size * 0.3);
    ctx.lineTo(-size * 0.2, -size * 0.35);
    ctx.lineTo(size * 0.35, -size * 0.3);
    ctx.lineTo(size * 0.4, size * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'berry') {
    ctx.fillStyle = '#c65b8e';
    circle(ctx, -size * 0.16, size * 0.08, size * 0.22, '#c65b8e');
    circle(ctx, size * 0.18, size * 0.05, size * 0.22, '#d97aa8');
    circle(ctx, 0, -size * 0.18, size * 0.2, '#e06ba0');
  } else if (icon === 'fiber') {
    ctx.strokeStyle = '#c9b458';
    ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * size * 0.22, size * 0.35);
      ctx.quadraticCurveTo(i * size * 0.3, 0, i * size * 0.38, -size * 0.32);
      ctx.stroke();
    }
  } else if (icon === 'pelt') {
    ctx.fillStyle = '#5a4a63';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.42, size * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a6a83';
    ctx.beginPath();
    ctx.ellipse(size * 0.1, -size * 0.08, size * 0.2, size * 0.14, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'torch') {
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(-size * 0.07, -size * 0.05, size * 0.14, size * 0.45);
    circle(ctx, 0, -size * 0.18, size * 0.2, '#ff9a2e');
    circle(ctx, 0, -size * 0.18, size * 0.1, '#ffd76a');
  }
  ctx.restore();
}

function drawHud(ctx, world, player, t) {
  // Top-left: health and hunger, with a heart and a berry.
  ctx.fillStyle = 'rgba(12,18,14,0.55)';
  roundRect(ctx, 14, 12, 264, 66, 12);
  ctx.fill();
  ctx.fillStyle = '#ff7d7d';
  ctx.font = '16px sans-serif';
  ctx.fillText('♥', 26, 36);
  bar(ctx, 48, 22, 210, 15, player.hp / 100, '#e05a5a', 'rgba(255,255,255,0.18)');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`${Math.ceil(player.hp)}`, 262, 35);
  ctx.fillStyle = '#ff9ec6';
  ctx.fillText('●', 26, 62);
  bar(ctx, 48, 50, 210, 15, player.hunger / 100, '#e08ab0', 'rgba(255,255,255,0.18)');
  ctx.fillText(`${Math.ceil(player.hunger)}`, 262, 63);

  // Top-center: day, time of day, and the sun/moon dial.
  const tod = timeOfDay(world);
  const dialX = VIEW_W / 2;
  ctx.fillStyle = 'rgba(12,18,14,0.55)';
  roundRect(ctx, dialX - 150, 12, 300, 66, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day} — ${daylightName(world)}`, dialX, 36);
  ctx.textAlign = 'left';
  // The dial: a sun that sets and a moon that rises across the same arc.
  const frac = tod / DAY_LENGTH;
  const ang = Math.PI * (1 - frac);
  const cx = dialX;
  const cy = 58;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, Math.PI, 0);
  ctx.stroke();
  const sx = cx + Math.cos(ang) * 22;
  const sy = cy - Math.sin(ang) * 22;
  if (!isNight(world)) {
    circle(ctx, sx, sy, 8, '#ffd76a');
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 10, sy + Math.sin(a) * 10);
      ctx.lineTo(sx + Math.cos(a) * 14, sy + Math.sin(a) * 14);
      ctx.stroke();
    }
  } else {
    circle(ctx, sx, sy, 7, '#e8ecf5');
    circle(ctx, sx + 3, sy - 2, 5.5, 'rgba(12,18,14,0.55)');
  }
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'center';
  ctx.fillText(`Night ${world.nightsSurvived}/${3} survived   •   Score ${Math.floor(world.score)}`, dialX, 76);
  ctx.textAlign = 'left';

  // Minimap, top-right: the vale, the pond, fires, hounds, Wren.
  const mmX = VIEW_W - 168;
  const mmY = 14;
  const mmW = 152;
  const mmH = 104;
  ctx.fillStyle = 'rgba(12,18,14,0.6)';
  roundRect(ctx, mmX - 4, mmY - 4, mmW + 8, mmH + 8, 10);
  ctx.fill();
  const kx = mmW / WORLD_W;
  const ky = mmH / WORLD_H;
  ctx.fillStyle = '#4c6b3a';
  ctx.fillRect(mmX, mmY, mmW, mmH);
  ellipse(ctx, mmX + world.pond.x * kx, mmY + world.pond.y * ky, world.pond.rx * kx, world.pond.ry * ky, '#5f9db8');
  for (const b of world.buildings) {
    circle(ctx, mmX + b.x * kx, mmY + b.y * ky, b.kind === 'campfire' ? 4 : 3, b.kind === 'campfire' ? '#ff9a2e' : '#c9b458');
  }
  for (const w of world.wolves) circle(ctx, mmX + w.x * kx, mmY + w.y * ky, 3, '#ff5a5a');
  circle(ctx, mmX + player.x * kx, mmY + player.y * ky, 4, '#fff');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mmX + player.x * kx, mmY + player.y * ky, 6, 0, Math.PI * 2);
  ctx.stroke();

  // Inventory bar, bottom-center: six slots, counts, hotkeys.
  const slots = ['wood', 'stone', 'berry', 'fiber', 'pelt', 'torch'];
  const slotW = 62;
  const barW = slots.length * slotW + 10;
  const bx = (VIEW_W - barW) / 2;
  const by = VIEW_H - 66;
  ctx.fillStyle = 'rgba(12,18,14,0.6)';
  roundRect(ctx, bx, by, barW, 54, 12);
  ctx.fill();
  slots.forEach((key, i) => {
    const sx = bx + 5 + i * slotW + slotW / 2;
    drawIcon(ctx, ITEMS[key].icon, sx - 12, by + 27, 26);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${player.inv[key]}`, sx + 4, by + 32);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '10px sans-serif';
    ctx.fillText(ITEMS[key].name, sx - 24, by + 48);
  });

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(12,18,14,0.5)';
  roundRect(ctx, 14, VIEW_H - 66, 300, 54, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move  •  E gather  •  Space / click axe', 26, VIEW_H - 44);
  ctx.fillText('B build  •  1 eat berry  •  2 torch  •  P pause  •  M mute', 26, VIEW_H - 24);

  // Build palette, left side, while the build menu is open.
  if (player.buildOpen) {
    ctx.fillStyle = 'rgba(12,18,14,0.72)';
    roundRect(ctx, 14, 100, 300, RECIPES.length * 62 + 34, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Build  —  click a card, then click the ground', 28, 124);
    RECIPES.forEach((r, i) => {
      const y = 136 + i * 62;
      const afford = player.buildRecipe.id === r.id;
      const can = r.cost && Object.entries(r.cost).every(([k, n]) => (player.inv[k] || 0) >= n);
      ctx.fillStyle = afford ? 'rgba(255,215,106,0.25)' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, 22, y, 284, 54, 9);
      ctx.fill();
      ctx.fillStyle = can ? '#fff' : '#ff9a9a';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`[${r.key}] ${r.name}`, 34, y + 19);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '12px sans-serif';
      ctx.fillText(Object.entries(r.cost).map(([k, n]) => `${ITEMS[k].name} ${n}`).join('  •  '), 34, y + 36);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '11px sans-serif';
      ctx.fillText(r.blurb, 34, y + 50);
    });
    // Ghost preview note under the palette.
    ctx.fillStyle = player.ghostOk ? '#a8e6a1' : '#ff9a9a';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(
      player.buildRecipe.id === 'torch'
        ? 'Torch: click to craft it now.'
        : player.ghostOk ? 'Click the ground to raise it.' : 'Move closer — clear, open ground.',
      28, 136 + RECIPES.length * 62 + 20,
    );
  }

  // Threat arrows: a red chevron at the screen edge for each hound off-screen.
  for (const w of world.wolves) {
    const sx = w.x - (player.x - VIEW_W / 2);
    const sy = w.y - (player.y - VIEW_H / 2);
    if (sx > -10 && sx < VIEW_W + 10 && sy > -10 && sy < VIEW_H + 10) continue;
    const cx = clamp(sx, 30, VIEW_W - 30);
    const cy = clamp(sy, 90, VIEW_H - 90);
    const a = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff5a5a';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOUND', cx, cy + 22);
    ctx.textAlign = 'left';
  }

  // Hurt vignette.
  if (player.hurtTimer > 0) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(255,0,0,${(player.hurtTimer * 0.45).toFixed(2)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// ---- screens -----------------------------------------------------------------

function drawTitle(ctx, world, t) {
  ctx.fillStyle = 'rgba(8,14,10,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERVALE', VIEW_W / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '22px Georgia, serif';
  ctx.fillText('Survive the long night — gather, build, and keep the fire lit.', VIEW_W / 2, 296);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Gather emberwood, flint and moonberries by day. Raise a campfire before dusk.', VIEW_W / 2, 350);
  ctx.fillText('When the gloomhounds come, the firelight is the only safe ground.', VIEW_W / 2, 376);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('Click or press any key to begin', VIEW_W / 2, 450);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD move  •  E gather  •  Space / click axe  •  B build  •  1 eat  •  2 torch  •  P pause', VIEW_W / 2, 510);
  ctx.fillText('Survive 3 nights to see the dawn. An original game — art, sound and story made for this vale.', VIEW_W / 2, 540);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, world, player, won, t) {
  ctx.fillStyle = won ? 'rgba(20,30,16,0.72)' : 'rgba(20,8,8,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ff8a8a';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(won ? 'THE DAWN HOLDS' : 'THE VALE CLAIMS YOU', VIEW_W / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(
    won
      ? 'Three nights survived. Wren walks out of Embervale at first light.'
      : 'Wren falls as the dark closes in — but the vale keeps what it is owed.',
    VIEW_W / 2, 300,
  );
  ctx.font = '17px sans-serif';
  const lines = [
    `Days survived: ${world.day}   •   Nights: ${world.nightsSurvived}`,
    `Gathered: ${world.gathered}   •   Built: ${world.built}   •   Hounds slain: ${world.wolvesSlain}`,
    `Final score: ${Math.floor(world.score)}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 360 + i * 30));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('Press R to play again', VIEW_W / 2, 490);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,12,10,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, 380);
  ctx.font = '16px sans-serif';
  ctx.fillText('Press P to return to the vale', VIEW_W / 2, 420);
  ctx.textAlign = 'left';
}

// ---- main entry --------------------------------------------------------------

export function drawGame(ctx, world, player, screen, t) {
  const cam = cameraFor(player);
  ctx.save();
  drawGround(ctx, world, cam, t);
  // Draw order: pond-side resources and buildings sorted by y, then Wren and
  // the hounds interleaved, so nearer things overlap farther ones.
  const drawables = [];
  for (const r of world.resources) if (r.hits > 0) drawables.push({ y: r.y, fn: () => drawResource(ctx, world, cam, r, t) });
  for (const b of world.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(ctx, world, cam, b, t) });
  drawables.push({ y: player.y, fn: () => drawPlayer(ctx, world, cam, player, t) });
  for (const w of world.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, world, cam, w, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx, world, cam);
  drawWeather(ctx, world, cam, t);
  drawLighting(ctx, world, cam, player, t);
  drawFireflies(ctx, world, t);
  drawWolfEyes(ctx, world, cam);
  drawFloaters(ctx, world, cam);
  ctx.restore();

  // Build ghost: a translucent preview of the building under the mouse.
  if (screen === SCREEN_PLAY && player.buildOpen && player.buildRecipe.id !== 'torch') {
    const gx = player.ghostX - cam.x;
    const gy = player.ghostY - cam.y;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = player.ghostOk ? '#a8e6a1' : '#ff8a8a';
    ctx.beginPath();
    ctx.arc(gx, gy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(player.buildRecipe.name, gx, gy - 34);
    ctx.textAlign = 'left';
  }

  drawHud(ctx, world, player, t);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world, t);
  else if (screen === SCREEN_OVER) drawEndScreen(ctx, world, player, false, t);
  else if (screen === SCREEN_WIN) drawEndScreen(ctx, world, player, true, t);
  else if (screen === SCREEN_PAUSE) drawPause(ctx);
}
