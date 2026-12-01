// Embervale main: the game loop, the screens, and the glue between the
// simulation (world/player/creatures) and the canvas (render). Fixed
// 1/60 s steps, so the same seed and the same inputs always replay the
// same vale. ?shot=day|night|gather|title&seed=N stages a screenshot
// scene through the real update step and freezes it for the camera.
import { VIEW_W, VIEW_H, STEP, DAY_LENGTH } from './config.js';
import { createWorld, stepWorld, EVENT_OVER, EVENT_WIN, EVENT_DAWN, EVENT_DUSK } from './world.js';
import { createPlayer, stepPlayer } from './player.js';
import { createInput, attachInput, consume } from './input.js';
import { drawGame, cameraFor, screenToWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN, SCREEN_PAUSE } from './render.js';
import { stageShot } from './shots.js';
import { initAudio, toggleMute, sfx, musicTick } from './audio.js';
import { RECIPES } from './craft.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot') || '';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

let world;
let player;
let screen = SCREEN_TITLE;
let frozen = false;
let timeSec = 0;
let lastTs = 0;
let acc = 0;
const input = createInput();
attachInput(input, canvas);

function newRun() {
  world = createWorld(seed);
  player = createPlayer(world);
  world.playerX = player.x;
  world.playerY = player.y;
  screen = SCREEN_TITLE;
}

function stepGame(dt) {
  const cam = cameraFor(player);
  const mouseWorld = screenToWorld(cam, input.mouseX, input.mouseY);
  const cue = stepPlayer(world, player, input, mouseWorld, dt);
  const events = stepWorld(world, player, dt);
  if (cue === 'chop') sfx.chop();
  else if (cue === 'swing') sfx.swing();
  else if (cue === 'hit') sfx.hit();
  else if (cue === 'build') { sfx.build(); sfx.fire(); }
  else if (cue === 'eat') sfx.eat();
  if (events & EVENT_DUSK) { sfx.dusk(); sfx.growl(); }
  if (events & EVENT_DAWN) sfx.dawn();
  if (events & EVENT_WIN) { sfx.win(); screen = SCREEN_WIN; }
  if (events & EVENT_OVER) { sfx.lose(); screen = SCREEN_OVER; }
  musicTick(dt, world.time % DAY_LENGTH > DAY_LENGTH * 0.6);
}

// Build-menu card clicks are screen-space: pick a recipe before the sim
// sees the click, and swallow it so it never also places a building.
function handleBuildCardClick() {
  if (!player.buildOpen || !input.mouseClicked) return;
  const cards = [
    { id: 'campfire', y: 136 },
    { id: 'leanto', y: 198 },
    { id: 'fence', y: 260 },
    { id: 'torch', y: 322 },
  ];
  for (const card of cards) {
    if (input.mouseX >= 22 && input.mouseX <= 306 && input.mouseY >= card.y && input.mouseY <= card.y + 54) {
      player.buildRecipe = RECIPES.find((r) => r.id === card.id) || player.buildRecipe;
      input.mouseClicked = false;
      input.swing = false;
      return;
    }
  }
}

function frame(ts) {
  requestAnimationFrame(frame);
  if (frozen) {
    drawGame(ctx, world, player, screen, timeSec);
    return;
  }
  const dt = Math.min(0.1, (ts - lastTs) / 1000 || 0);
  lastTs = ts;
  timeSec += dt;

  // One-shot inputs, consumed once per frame.
  const woke = consume(input, 'anyKey') || input.mouseClicked;
  if (woke) initAudio();
  if (screen === SCREEN_TITLE && woke) {
    screen = SCREEN_PLAY;
    input.mouseClicked = false;
  }
  if (consume(input, 'mute')) toggleMute();
  if (consume(input, 'pause') && (screen === SCREEN_PLAY || screen === SCREEN_PAUSE)) {
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
  }
  if (consume(input, 'restart') && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
    newRun();
  }
  handleBuildCardClick();

  if (screen === SCREEN_PLAY) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      stepGame(STEP);
      acc -= STEP;
      n += 1;
      if (screen !== SCREEN_PLAY) break;
    }
    if (n === 5) acc = 0;
  }
  // Consume the rest of the one-shots so a held frame never replays them.
  // (buildToggle/eat/torch/swing/click are already consumed in stepPlayer.)
  input.anyKey = false;
  drawGame(ctx, world, player, screen, timeSec);
}

if (shotName) {
  // Screenshot mode: stage the scene through the real sim, draw it once,
  // and freeze — the camera gets a still frame of a real game.
  const staged = stageShot(shotName, seed);
  world = staged.world;
  player = staged.player;
  screen = staged.screen;
  timeSec = 0;
  drawGame(ctx, world, player, screen, timeSec);
  frozen = true;
  requestAnimationFrame(frame);
} else {
  newRun();
  requestAnimationFrame((ts) => {
    lastTs = ts;
    requestAnimationFrame(frame);
  });
}
