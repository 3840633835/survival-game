// Embervale screenshot scenes (?shot=day|night|gather|title&seed=N).
// Each scene plays the real rules forward from a fresh world, steered by a
// simple autopilot that walks, gathers, builds and fights through the same
// update step a human plays through — so the frame is what a real game
// looks like, and the same seed always gives the same frame.
import { STEP, DAY_LENGTH } from './config.js';
import { createWorld, stepWorld, EVENT_DUSK, EVENT_DAWN } from './world.js';
import { createPlayer, stepPlayer } from './player.js';
import { createInput } from './input.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { dist } from './random.js';

function stepGame(world, player, input, mouseWorld, dt) {
  const cue = stepPlayer(world, player, input, mouseWorld, dt);
  const events = stepWorld(world, player, dt);
  return { cue, events };
}

function freshInput() {
  return createInput();
}

// Steer Wren toward (tx, ty): sets the direction keys, true when arrived.
// Arrival is per-axis, the same test the keys use, so Wren can never stall
// just outside a Euclidean radius with no key pressed.
function steerToward(input, player, tx, ty, arrive) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  input.up = dy < -arrive;
  input.down = dy > arrive;
  input.left = dx < -arrive;
  input.right = dx > arrive;
  return Math.abs(dx) <= arrive && Math.abs(dy) <= arrive;
}

function nearestOf(world, kind) {
  let best = null;
  let bestD = Infinity;
  for (const r of world.resources) {
    if (r.kind !== kind || r.hits <= 0) continue;
    const d = dist(r.x, r.y, world.playerX ?? world.spawn.x, world.playerY ?? world.spawn.y);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

// One autopilot step: run the current task, return true when it is done.
function runTask(world, player, input, mouse, task, tick) {
  if (task.type === 'gather') {
    const item = { tree: 'wood', rock: 'stone', bush: 'berry', grass: 'fiber' }[task.kind];
    if (player.inv[item] >= task.n) return true;
    const res = nearestOf(world, task.kind);
    if (!res) return true; // nothing left of that kind: move on
    const arrived = steerToward(input, player, res.x, res.y, 46);
    input.action = arrived;
    if (tick > task.deadline) return true;
    return false;
  }
  if (task.type === 'build') {
    if (!player.buildOpen) {
      input.buildToggle = true;
      return false;
    }
    const idx = ['campfire', 'leanto', 'fence', 'torch'].indexOf(task.recipe);
    if (player.buildRecipe.id !== task.recipe) {
      input.recipeKey = idx + 1;
      return false;
    }
    const before = task.recipe === 'torch' ? player.inv.torch : world.buildings.length;
    const tx = player.x + task.dx;
    const ty = player.y + task.dy;
    mouse.x = tx;
    mouse.y = ty;
    if (task.recipe === 'torch') {
      input.mouseClicked = true;
    } else {
      steerToward(input, player, tx, ty, 120);
      input.mouseClicked = true;
    }
    const after = task.recipe === 'torch' ? player.inv.torch : world.buildings.length;
    if (after > before) {
      input.buildToggle = true; // close the menu
      return true;
    }
    if (tick > task.deadline) {
      input.buildToggle = true;
      return true;
    }
    return false;
  }
  if (task.type === 'move') {
    return steerToward(input, player, task.x, task.y, 24);
  }
  if (task.type === 'wait') {
    return world.time >= task.until;
  }
  if (task.type === 'torch') {
    if (!player.torchLit && player.inv.torch > 0) input.torch = true;
    return true;
  }
  return true;
}

// Run tasks in order, one fixed step each, until they finish or the limit.
function playTasks(world, player, tasks, limitSeconds) {
  const input = freshInput();
  const mouse = { x: player.x, y: player.y };
  let taskIndex = 0;
  let taskTick = 0;
  let until = 0;
  for (let i = 0; i < limitSeconds / STEP; i += 1) {
    if (taskIndex >= tasks.length) break;
    const task = tasks[taskIndex];
    if (task.type === 'wait' && until === 0) until = world.time + task.seconds;
    if (task.type === 'wait') task.until = until;
    // Fresh one-shot inputs every step; held keys are re-set by the task.
    input.buildToggle = false;
    input.mouseClicked = false;
    input.recipeKey = 0;
    input.torch = false;
    input.eat = false;
    input.swing = false;
    input.action = false;
    input.up = input.down = input.left = input.right = false;
    const done = runTask(world, player, input, mouse, task, taskTick);
    stepGame(world, player, input, mouse, STEP);
    taskTick += 1;
    if (done) {
      taskIndex += 1;
      taskTick = 0;
      until = 0;
    }
  }
  return { world, player };
}

// The cover: a full afternoon's work — gather, raise a campfire, a lean-to
// and a fence — ending at dusk with a gloomhound at the firelight's edge.
function stageDay(world, player) {
  world.time = 20; // morning; the work ends as dusk falls, not deep night
  playTasks(world, player, [
    { type: 'gather', kind: 'tree', n: 14, deadline: 3000 },
    { type: 'gather', kind: 'rock', n: 4, deadline: 2400 },
    { type: 'gather', kind: 'grass', n: 5, deadline: 2400 },
    { type: 'gather', kind: 'bush', n: 3, deadline: 2400 },
    { type: 'build', recipe: 'campfire', dx: 60, dy: 46, deadline: 900 },
    { type: 'build', recipe: 'leanto', dx: -96, dy: 60, deadline: 900 },
    { type: 'build', recipe: 'fence', dx: 116, dy: -30, deadline: 900 },
  ], 400);
  // Wait for dusk and for a hound to close to the firelight.
  const input = freshInput();
  const mouse = { x: player.x, y: player.y };
  for (let i = 0; i < 240 / STEP; i += 1) {
    input.up = input.down = input.left = input.right = false;
    input.action = false;
    // Stand just inside the firelight, facing the dark.
    const fire = world.buildings.find((b) => b.kind === 'campfire');
    if (fire) steerToward(input, player, fire.x + 40, fire.y + 30, 10);
    stepGame(world, player, input, mouse, STEP);
    const near = world.wolves.some((w) => dist(w.x, w.y, player.x, player.y) < 380);
    if (world.time > 94 && near) break;
    if (world.time > 120) break;
  }
  return { screen: SCREEN_PLAY, best: Math.floor(world.score) };
}

// Night: torch lit, campfire burning, three hounds circling the glow.
function stageNight(world, player) {
  world.time = 86; // minutes before dusk
  player.inv.wood = 12;
  player.inv.stone = 6;
  player.inv.berry = 5;
  player.inv.fiber = 4;
  player.inv.torch = 1;
  playTasks(world, player, [
    { type: 'build', recipe: 'campfire', dx: 40, dy: 30, deadline: 900 },
    { type: 'torch' },
  ], 200);
  const input = freshInput();
  const mouse = { x: player.x, y: player.y };
  for (let i = 0; i < 240 / STEP; i += 1) {
    input.up = input.down = input.left = input.right = false;
    input.action = false;
    const fire = world.buildings.find((b) => b.kind === 'campfire');
    if (fire) steerToward(input, player, fire.x + 70, fire.y + 56, 10);
    // Swing when a hound presses close — the axe is part of the scene.
    const close = world.wolves.find((w) => dist(w.x, w.y, player.x, player.y) < 80);
    if (close) input.swing = true;
    stepGame(world, player, input, mouse, STEP);
    const near = world.wolves.filter((w) => dist(w.x, w.y, player.x, player.y) < 420).length;
    if (world.time > 122 && near >= 2) break;
    if (world.time > 170) break;
  }
  return { screen: SCREEN_PLAY, best: Math.floor(world.score) };
}

// Gathering: mid-chop on an emberwood, the progress ring up, a berry bush
// beside, the inventory already showing the morning's work.
function stageGather(world, player) {
  world.time = 22;
  player.inv.wood = 4;
  player.inv.stone = 2;
  player.inv.berry = 3;
  const input = freshInput();
  const mouse = { x: player.x, y: player.y };
  const tree = nearestOf(world, 'tree');
  for (let i = 0; i < 120 / STEP && tree; i += 1) {
    input.up = input.down = input.left = input.right = false;
    input.action = false;
    const arrived = steerToward(input, player, tree.x, tree.y, 46);
    input.action = arrived;
    stepGame(world, player, input, mouse, STEP);
    // Stop just after the first yield lands: ring part-way, floater alive.
    if (tree.hits <= 2 && player.gatherProgress > 0.4) break;
  }
  return { screen: SCREEN_PLAY, best: Math.floor(world.score) };
}

// Title: the vale idles at dawn behind the menu.
function stageTitle(world, player) {
  world.time = 4;
  const input = freshInput();
  const mouse = { x: player.x, y: player.y };
  for (let i = 0; i < 4 / STEP; i += 1) stepGame(world, player, input, mouse, STEP);
  return { screen: SCREEN_TITLE, best: 0 };
}

// Set `world`/`player` to the named scene and return the screen to draw.
export function stageShot(name, seed) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  world.playerX = player.x;
  world.playerY = player.y;
  if (name === 'night') return { ...stageNight(world, player), world, player };
  if (name === 'gather') return { ...stageGather(world, player), world, player };
  if (name === 'title') return { ...stageTitle(world, player), world, player };
  return { ...stageDay(world, player), world, player };
}

export { EVENT_DUSK, EVENT_DAWN };
