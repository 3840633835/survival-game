// Embervale world: the vale itself — seeded generation, the day/night
// clock, weather, resources, buildings, wolves, particles and floating
// text. Pure simulation: no DOM, no canvas, no Math.random, so a fixed
// seed replays identically.
import {
  DAY_LENGTH, DAY_FRACTION, NIGHTS_TO_WIN, WORLD_W, WORLD_H,
  GATHER_TIME, GATHER_YIELD, RESOURCE_HITS, HUNGER_DRAIN,
  HUNGER_STARVE_DAMAGE, FIRE_HEAL, CAMPFIRE_LIGHT,
} from './config.js';
import { mulberry32, range, clamp, dist } from './random.js';
import { createWolf, updateWolves } from './creatures.js';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const EVENT_DAWN = 4;
export const EVENT_DUSK = 8;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    time: 0, // seconds since the morning of day 1
    day: 1,
    wasNight: false,
    over: false,
    won: false,
    score: 0,
    gathered: 0,
    built: 0,
    wolvesDrivenOff: 0,
    wolvesSlain: 0,
    nightsSurvived: 0,
    rain: 0, // seconds of rain left
    rainTimer: range(rng, 35, 70),
    resources: [],
    buildings: [],
    wolves: [],
    particles: [],
    floaters: [],
    clouds: [],
    grassBlades: [],
    pond: { x: 0, y: 0, rx: 0, ry: 0 },
    spawn: { x: WORLD_W / 2, y: WORLD_H / 2 },
    rng,
  };

  // The pond: one still pool the vale gathers around.
  world.pond = {
    x: range(rng, WORLD_W * 0.22, WORLD_W * 0.4),
    y: range(rng, WORLD_H * 0.55, WORLD_H * 0.75),
    rx: range(rng, 150, 210),
    ry: range(rng, 95, 130),
  };

  const clearOfPond = (x, y, pad) => {
    const dx = (x - world.pond.x) / (world.pond.rx + pad);
    const dy = (y - world.pond.y) / (world.pond.ry + pad);
    return dx * dx + dy * dy > 1;
  };
  const place = (kind, n, minR, maxR) => {
    for (let i = 0; i < n; i += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries += 1) {
        x = range(rng, 90, WORLD_W - 90);
        y = range(rng, 90, WORLD_H - 90);
        if (clearOfPond(x, y, 60)) break;
      }
      // Keep the spawn clearing open so the first minute is a fair start.
      if (dist(x, y, world.spawn.x, world.spawn.y) < 190) continue;
      world.resources.push({
        kind, x, y,
        r: range(rng, minR, maxR),
        hits: RESOURCE_HITS[kind],
        maxHits: RESOURCE_HITS[kind],
        sway: range(rng, 0, Math.PI * 2),
      });
    }
  };
  place('tree', 52, 15, 21);
  place('rock', 26, 13, 19);
  place('bush', 20, 12, 16);
  place('grass', 46, 8, 11);

  for (let i = 0; i < 900; i += 1) {
    world.grassBlades.push({
      x: range(rng, 40, WORLD_W - 40),
      y: range(rng, 40, WORLD_H - 40),
      h: range(rng, 5, 11),
      lean: range(rng, -0.4, 0.4),
      shade: rng(),
    });
  }
  for (let i = 0; i < 7; i += 1) {
    world.clouds.push({
      x: range(rng, 0, WORLD_W),
      y: range(rng, 0, WORLD_H * 0.5),
      s: range(rng, 90, 220),
      v: range(rng, 6, 14),
    });
  }
  return world;
}

export function timeOfDay(world) {
  return world.time % DAY_LENGTH;
}

export function isNight(world) {
  return timeOfDay(world) > DAY_LENGTH * DAY_FRACTION;
}

// 0 at noon, 1 at deep night: drives the lighting overlay and the sky.
export function darkness(world) {
  const t = timeOfDay(world);
  const dayEnd = DAY_LENGTH * DAY_FRACTION;
  if (t < dayEnd * 0.75) return 0;
  if (t < dayEnd) return ((t - dayEnd * 0.75) / (dayEnd * 0.25)) * 0.45;
  if (t < dayEnd + 12) return 0.45 + ((t - dayEnd) / 12) * 0.4;
  if (t < DAY_LENGTH - 12) return 0.85;
  return 0.85 - ((t - (DAY_LENGTH - 12)) / 12) * 0.85;
}

export function daylightName(world) {
  const t = timeOfDay(world);
  const dayEnd = DAY_LENGTH * DAY_FRACTION;
  if (t < dayEnd * 0.55) return 'Morning';
  if (t < dayEnd * 0.8) return 'Afternoon';
  if (t < dayEnd) return 'Dusk';
  if (t < dayEnd + 20) return 'Nightfall';
  return 'Deep night';
}

export function nearestFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    if (b.kind !== 'campfire') continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best ? { building: best, dist: bestD } : null;
}

export function inFirelight(world, x, y) {
  const f = nearestFire(world, x, y);
  return f !== null && f.dist < CAMPFIRE_LIGHT;
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#fff', life: 1.4, max: 1.4 });
}

export function addParticles(world, x, y, n, color, spread, up) {
  for (let i = 0; i < n; i += 1) {
    world.particles.push({
      x, y,
      vx: (world.rng() - 0.5) * spread,
      vy: -up * (0.4 + world.rng() * 0.8),
      life: 0.5 + world.rng() * 0.5,
      max: 1,
      color,
      size: 2 + world.rng() * 3,
    });
  }
}

function spawnNightWolves(world) {
  const count = 2 + Math.min(3, world.day - 1);
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const px = world.playerX;
    const py = world.playerY;
    // Inside the 520 px chase range, so the pack comes to Wren at once.
    const x = clamp(px + Math.cos(angle) * 470, 60, WORLD_W - 60);
    const y = clamp(py + Math.sin(angle) * 470, 60, WORLD_H - 60);
    world.wolves.push(createWolf(x, y, world.rng));
  }
}

function updateWeather(world, dt) {
  world.rainTimer -= dt;
  if (world.rain > 0) {
    world.rain -= dt;
    if (world.rain <= 0) world.rainTimer = range(world.rng, 45, 95);
  } else if (world.rainTimer <= 0) {
    world.rain = range(world.rng, 9, 18);
  }
  for (const c of world.clouds) {
    c.x += c.v * dt;
    if (c.x - c.s > WORLD_W) c.x = -c.s;
  }
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

// One fixed step of the whole vale. `player` is the object player.js owns;
// its x/y are read here so wolves and firelight know where Wren stands.
export function stepWorld(world, player, dt) {
  let events = EVENT_NONE;
  const prevNight = world.wasNight;
  world.time += dt;
  world.playerX = player.x;
  world.playerY = player.y;
  const night = isNight(world);
  world.wasNight = night;

  // Dawn: a new day begins, the night just survived counts.
  if (prevNight && !night) {
    world.day += 1;
    world.nightsSurvived += 1;
    events |= EVENT_DAWN;
    world.score += 100;
    // The pack melts back into the trees at first light.
    world.wolvesDrivenOff += world.wolves.length;
    world.wolves.length = 0;
    addFloater(world, player.x, player.y - 30, `Dawn of day ${world.day}  +100`, '#ffd76a');
    if (world.nightsSurvived >= NIGHTS_TO_WIN) {
      world.won = true;
      events |= EVENT_WIN;
    }
  }
  if (!prevNight && night) {
    events |= EVENT_DUSK;
    spawnNightWolves(world);
  }

  // Hunger always falls; an empty belly eats health instead.
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) {
    player.hp -= HUNGER_STARVE_DAMAGE * dt;
  }
  // A lit campfire mends Wren, and a lean-to mends her faster through the night.
  const fire = nearestFire(world, player.x, player.y);
  if (fire && fire.dist < CAMPFIRE_LIGHT * 0.8) {
    player.hp = Math.min(100, player.hp + FIRE_HEAL * dt);
  }
  const shelter = world.buildings.some(
    (b) => b.kind === 'leanto' && dist(player.x, player.y, b.x, b.y) < 120,
  );
  if (shelter && night) player.hp = Math.min(100, player.hp + FIRE_HEAL * 0.7 * dt);

  updateWolves(world, player, dt);
  updateWeather(world, dt);
  updateParticles(world, dt);

  if (player.hp <= 0) {
    player.hp = 0;
    world.over = true;
    events |= EVENT_OVER;
  }
  return events;
}

export function gatherYield(kind) {
  return GATHER_YIELD[kind];
}

export function gatherTime(kind) {
  return GATHER_TIME[kind];
}
