// Wren, the forager: movement, hunger and health, gathering, the axe,
// eating, the torch, and building. The player never touches the DOM; the
// camera and the mouse live in main.js, which translates screen pixels to
// vale coordinates for the build ghost.
import {
  PLAYER_SPEED, PLAYER_RADIUS, GATHER_RANGE, AXE_RANGE, AXE_SWING_TIME,
  BERRY_HUNGER, BERRY_HEAL, WORLD_W, WORLD_H,
} from './config.js';
import { clamp, dist } from './random.js';
import { canAfford, payCost, emptyInventory, RECIPES, ITEMS } from './craft.js';
import { addFloater, addParticles, gatherYield, gatherTime, inFirelight } from './world.js';

export function createPlayer(world) {
  return {
    x: world.spawn.x,
    y: world.spawn.y,
    vx: 0,
    vy: 0,
    facing: 1, // 1 right, -1 left
    moving: false,
    hp: 100,
    hunger: 100,
    inv: emptyInventory(),
    swingTimer: 0,
    swingHitDone: false,
    hurtTimer: 0,
    gatherTarget: null,
    gatherProgress: 0,
    buildOpen: false,
    buildRecipe: RECIPES[0],
    ghostX: 0,
    ghostY: 0,
    ghostOk: false,
    torchLit: false,
    walkPhase: 0,
  };
}

function collideCircle(p, cx, cy, r) {
  const d = dist(p.x, p.y, cx, cy);
  const min = r + PLAYER_RADIUS;
  if (d < min && d > 0.001) {
    const push = (min - d) / d;
    p.x += (p.x - cx) * push;
    p.y += (p.y - cy) * push;
  }
}

function nearestResource(world, p) {
  let best = null;
  let bestD = Infinity;
  for (const r of world.resources) {
    if (r.hits <= 0) continue;
    const d = dist(p.x, p.y, r.x, r.y);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best && bestD < GATHER_RANGE + best.r ? { res: best, dist: bestD } : null;
}

function gatherName(kind) {
  return { tree: 'Emberwood', rock: 'Flintstone', bush: 'Moonberry', grass: 'Vale fiber' }[kind];
}

function gatherItem(kind) {
  return { tree: 'wood', rock: 'stone', bush: 'berry', grass: 'fiber' }[kind];
}

function doGather(world, p, res, dt) {
  p.gatherProgress += dt / gatherTime(res.kind);
  if (p.gatherProgress >= 1) {
    p.gatherProgress = 0;
    res.hits -= 1;
    const item = gatherItem(res.kind);
    const n = gatherYield(res.kind);
    p.inv[item] += n;
    world.gathered += n;
    world.score += 2;
    addFloater(world, res.x, res.y - res.r - 8, `+${n} ${gatherName(res.kind)}`, '#ffe9a8');
    addParticles(world, res.x, res.y, 6, res.kind === 'tree' ? '#8a5a2b' : '#c9b458', 60, 50);
    if (res.hits <= 0) {
      addFloater(world, res.x, res.y - res.r - 26, res.kind === 'tree' ? 'Felled!' : 'Gathered out', '#fff');
    }
    return 'gathered';
  }
  return 'gathering';
}

function trySwing(world, p) {
  p.swingTimer = AXE_SWING_TIME;
  p.swingHitDone = false;
  return 'swing';
}

function applySwing(world, p) {
  if (p.swingHitDone) return null;
  p.swingHitDone = true;
  let hitAny = false;
  for (const w of world.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < AXE_RANGE + 14) {
      w.hp -= 1;
      w.fleeTimer = 1.1;
      w.hurtFlash = 0.25;
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(away) * 26;
      w.y += Math.sin(away) * 26;
      addFloater(world, w.x, w.y - 24, 'Hit!', '#ffb04a');
      if (w.hp <= 0) {
        w.dead = true;
        p.inv.pelt += 1;
        world.wolvesSlain += 1;
        world.wolvesDrivenOff += 1;
        world.score += 25;
        addFloater(world, w.x, w.y - 40, '+1 Hound pelt  +25', '#d9b8ff');
        addParticles(world, w.x, w.y, 12, '#5a4a63', 90, 60);
      }
      hitAny = true;
    }
  }
  // An axe swing also fells a tree faster than patient gathering.
  const near = nearestResource(world, p);
  if (near && near.res.kind === 'tree') {
    near.res.hits -= 1;
    const n = 1;
    p.inv.wood += n;
    world.gathered += n;
    world.score += 2;
    addFloater(world, near.res.x, near.res.y - 30, `+${n} Emberwood`, '#ffe9a8');
    hitAny = true;
  }
  return hitAny ? 'hit' : 'miss';
}

function tryBuild(world, p) {
  const recipe = p.buildRecipe;
  if (!p.ghostOk) return 'noghost';
  if (!canAfford(p.inv, recipe)) return 'poor';
  payCost(p.inv, recipe);
  if (recipe.id === 'torch') {
    p.inv.torch += 1;
    p.torchLit = true;
    addFloater(world, p.x, p.y - 34, 'Torch lit', '#ffb04a');
    world.score += 5;
    return 'built';
  }
  world.buildings.push({
    kind: recipe.id, x: p.ghostX, y: p.ghostY,
    hp: recipe.id === 'fence' ? 3 : 999,
    born: world.time,
  });
  world.built += 1;
  world.score += 15;
  addFloater(world, p.ghostX, p.ghostY - 30, `${recipe.name} raised!  +15`, '#a8e6a1');
  addParticles(world, p.ghostX, p.ghostY, 10, '#c9b458', 70, 70);
  return 'built';
}

function updateBuildGhost(world, p, mouseWorld) {
  p.ghostX = mouseWorld.x;
  p.ghostY = mouseWorld.y;
  if (p.buildRecipe.id === 'torch') { p.ghostOk = true; return; }
  const d = dist(p.x, p.y, mouseWorld.x, mouseWorld.y);
  if (d > 190) { p.ghostOk = false; return; }
  // Not inside the pond, not on top of another building, not on a resource.
  const pond = world.pond;
  const pdx = (mouseWorld.x - pond.x) / (pond.rx + 10);
  const pdy = (mouseWorld.y - pond.y) / (pond.ry + 10);
  if (pdx * pdx + pdy * pdy < 1) { p.ghostOk = false; return; }
  for (const b of world.buildings) {
    if (dist(mouseWorld.x, mouseWorld.y, b.x, b.y) < 70) { p.ghostOk = false; return; }
  }
  for (const r of world.resources) {
    if (r.hits > 0 && dist(mouseWorld.x, mouseWorld.y, r.x, r.y) < r.r + 26) { p.ghostOk = false; return; }
  }
  p.ghostOk = true;
}

// One fixed step. Returns a small sound cue for main.js ('chop', 'swing',
// 'hit', 'build', 'eat', 'hurt' is raised by creatures) or null.
// One-shot inputs are consumed here, so a frame that runs several steps
// never replays one press (five berries for one key).
export function stepPlayer(world, p, input, mouseWorld, dt) {
  let cue = null;
  const buildToggle = input.buildToggle;
  input.buildToggle = false;
  const recipeKey = input.recipeKey;
  input.recipeKey = 0;
  const eatPressed = input.eat;
  input.eat = false;
  const torchPressed = input.torch;
  input.torch = false;
  const swingPressed = input.swing;
  input.swing = false;
  const clicked = input.mouseClicked;
  input.mouseClicked = false;

  if (buildToggle) {
    p.buildOpen = !p.buildOpen;
    if (!p.buildOpen) p.gatherTarget = null;
  }
  if (recipeKey >= 1 && recipeKey <= 4 && p.buildOpen) {
    p.buildRecipe = RECIPES[recipeKey - 1];
  }
  if (eatPressed && !p.buildOpen && p.inv.berry > 0) {
    p.inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + BERRY_HUNGER);
    p.hp = Math.min(100, p.hp + BERRY_HEAL);
    addFloater(world, p.x, p.y - 30, `+${BERRY_HUNGER} hunger`, '#ff9ec6');
    cue = 'eat';
  }
  if (torchPressed && !p.buildOpen && p.inv.torch > 0) {
    p.torchLit = !p.torchLit;
    addFloater(world, p.x, p.y - 30, p.torchLit ? 'Torch lit' : 'Torch out', '#ffb04a');
  }

  // Movement: walk, never through the vale's edge, a tree, a rock or a fence.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; }
  const speed = PLAYER_SPEED * (p.gatherTarget ? 0 : 1);
  p.x = clamp(p.x + mx * speed * dt, 40, WORLD_W - 40);
  p.y = clamp(p.y + my * speed * dt, 40, WORLD_H - 40);
  p.moving = len > 0;
  if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  if (p.moving) p.walkPhase += dt * 11;
  for (const r of world.resources) {
    if (r.hits <= 0) continue;
    if (r.kind === 'tree' || r.kind === 'rock') collideCircle(p, r.x, r.y, r.r * 0.75);
  }
  for (const b of world.buildings) {
    if (b.kind === 'campfire') collideCircle(p, b.x, b.y, 22);
    if (b.kind === 'leanto') collideCircle(p, b.x, b.y, 30);
    if (b.kind === 'fence') collideCircle(p, b.x, b.y, 16);
  }

  // Gathering: hold E beside a resource; the axe does the talking.
  if (input.action && !p.buildOpen) {
    const near = nearestResource(world, p);
    if (near) {
      if (p.gatherTarget !== near.res) { p.gatherTarget = near.res; p.gatherProgress = 0; }
      const out = doGather(world, p, near.res, dt);
      if (out === 'gathered') cue = 'chop';
    } else {
      p.gatherTarget = null;
      p.gatherProgress = 0;
    }
  } else {
    p.gatherTarget = null;
    p.gatherProgress = 0;
  }

  // The axe: Space or a click swings; the hit lands mid-swing.
  if (p.swingTimer > 0) {
    p.swingTimer -= dt;
    if (!p.swingHitDone && p.swingTimer < AXE_SWING_TIME * 0.55) {
      const hit = applySwing(world, p);
      if (hit === 'hit') cue = 'hit';
    }
  }
  if (swingPressed && p.swingTimer <= 0 && !p.buildOpen) {
    trySwing(world, p);
    cue = 'swing';
  }

  // Building: the ghost follows the mouse; a click raises the building.
  if (p.buildOpen) {
    updateBuildGhost(world, p, mouseWorld);
    if (clicked) {
      const out = tryBuild(world, p);
      if (out === 'built') cue = 'build';
      else if (out === 'poor') {
        addFloater(world, p.x, p.y - 30, 'Need more', '#ff8a8a');
      }
    }
  }

  if (p.hurtTimer > 0) p.hurtTimer -= dt;
  return cue;
}

export function hurtPlayer(world, p, dmg) {
  if (p.hurtTimer > 0) return;
  p.hp -= dmg;
  p.hurtTimer = 0.6;
  addFloater(world, p.x, p.y - 34, `-${dmg}`, '#ff6b6b');
  addParticles(world, p.x, p.y, 8, '#ff6b6b', 70, 60);
}

export { ITEMS };
