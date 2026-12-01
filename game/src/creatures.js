// Gloomhounds: the vale's night threat. They stalk from the dark, circle
// a campfire's glow rather than cross it, and charge anything warm outside
// the light. A fence wound turns them; an axe wound sends them running;
// a slain hound leaves a pelt.
import { WOLF_SPEED, WOLF_BITE_COOLDOWN, WOLF_BITE_DAMAGE, WOLF_HP, CAMPFIRE_LIGHT } from './config.js';
import { clamp, dist, range } from './random.js';
import { inFirelight } from './world.js';
import { hurtPlayer } from './player.js';

export function createWolf(x, y, rng) {
  return {
    x, y,
    hp: WOLF_HP,
    angle: range(rng, 0, Math.PI * 2),
    state: 'stalk',
    biteCd: 0,
    fleeTimer: 0,
    hurtFlash: 0,
    howlTimer: range(rng, 2, 6),
    dead: false,
    phase: range(rng, 0, Math.PI * 2),
  };
}

function nearestFence(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    if (b.kind !== 'fence') continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best ? { fence: best, dist: bestD } : null;
}

export function updateWolves(world, player, dt) {
  for (let i = world.wolves.length - 1; i >= 0; i -= 1) {
    const w = world.wolves[i];
    if (w.dead) { world.wolves.splice(i, 1); continue; }
    if (w.hurtFlash > 0) w.hurtFlash -= dt;
    if (w.biteCd > 0) w.biteCd -= dt;
    if (w.fleeTimer > 0) w.fleeTimer -= dt;
    w.phase += dt * 6;

    const dPlayer = dist(w.x, w.y, player.x, player.y);
    const playerLit = inFirelight(world, player.x, player.y);

    let vx = 0;
    let vy = 0;
    if (w.fleeTimer > 0) {
      // Running from the axe: straight away from Wren.
      const a = Math.atan2(w.y - player.y, w.x - player.x);
      vx = Math.cos(a);
      vy = Math.sin(a);
      w.state = 'flee';
    } else if (dPlayer < 46) {
      // Close enough to bite — but not if Wren stands in firelight.
      if (playerLit) {
        const a = Math.atan2(w.y - player.y, w.x - player.x);
        vx = Math.cos(a) * 0.7;
        vy = Math.sin(a) * 0.7;
        w.state = 'circle';
      } else if (w.biteCd <= 0) {
        w.biteCd = WOLF_BITE_COOLDOWN;
        hurtPlayer(world, player, WOLF_BITE_DAMAGE);
        w.state = 'bite';
      }
    } else if (dPlayer < 520) {
      // Chase, but skirt the campfire's glow instead of walking through it.
      const fire = world.buildings.find((b) => b.kind === 'campfire');
      let ax = player.x - w.x;
      let ay = player.y - w.y;
      const len = Math.hypot(ax, ay) || 1;
      ax /= len;
      ay /= len;
      if (fire) {
        const dFire = dist(w.x + ax * 40, w.y + ay * 40, fire.x, fire.y);
        if (dFire < CAMPFIRE_LIGHT * 0.9) {
          // Steer around the glow: circle the fire at its edge.
          const fa = Math.atan2(w.y - fire.y, w.x - fire.x) + 0.9;
          vx = Math.cos(fa);
          vy = Math.sin(fa);
          w.state = 'circle';
        } else {
          vx = ax;
          vy = ay;
          w.state = 'chase';
        }
      } else {
        vx = ax;
        vy = ay;
        w.state = 'chase';
      }
    } else {
      // Too far to care: drift, sniffing the dark — with a slow pull toward
      // Wren, so a stalking hound closes in instead of wandering off.
      w.howlTimer -= dt;
      if (w.howlTimer <= 0) {
        w.howlTimer = range(world.rng, 6, 14);
        const toward = Math.atan2(player.y - w.y, player.x - w.x);
        w.angle = toward + range(world.rng, -0.9, 0.9);
      }
      vx = Math.cos(w.angle) * 0.25;
      vy = Math.sin(w.angle) * 0.25;
      w.state = 'stalk';
    }

    const speed = w.state === 'flee' ? WOLF_SPEED * 1.25 : WOLF_SPEED * (w.state === 'chase' ? 1 : 0.7);
    w.x = clamp(w.x + vx * speed * dt, 40, 2600 - 40);
    w.y = clamp(w.y + vy * speed * dt, 40, 1800 - 40);

    // A spike fence wounds a charging hound and turns it.
    const fence = nearestFence(world, w.x, w.y);
    if (fence && fence.dist < 26 && w.state === 'chase') {
      w.hp -= 1;
      w.fleeTimer = 1.4;
      w.hurtFlash = 0.3;
      fence.fence.hp -= 1;
      if (fence.fence.hp <= 0) {
        world.buildings.splice(world.buildings.indexOf(fence.fence), 1);
      }
      if (w.hp <= 0) {
        w.dead = true;
        player.inv.pelt += 1;
        world.wolvesSlain += 1;
        world.wolvesDrivenOff += 1;
        world.score += 25;
      }
    }
  }

  // Daybreak: the pack is gone with the dark (counted at dawn in world.js).
}
