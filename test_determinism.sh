#!/bin/sh
# Determinism check for the Embervale entry: the hand-in program (main.ts)
# must write byte-identical output on two runs, and the game must boot and
# simulate identically from a fixed seed.
set -e
cd "$(dirname "$0")"

echo "== main.ts determinism =="
rm -rf /tmp/embervale-out-a /tmp/embervale-out-b
mkdir -p /tmp/embervale-out-a /tmp/embervale-out-b
MAKEFUN_OUTPUT_DIR=/tmp/embervale-out-a node main.ts
MAKEFUN_OUTPUT_DIR=/tmp/embervale-out-b node main.ts
diff -r /tmp/embervale-out-a /tmp/embervale-out-b
echo "main.ts outputs are byte-identical"

echo "== game boots from a fixed seed =="
node --input-type=module -e "
import { stageShot } from './game/src/shots.js';
const runs = [];
for (let r = 0; r < 2; r += 1) {
  const s = stageShot('day', 7);
  runs.push(JSON.stringify({
    screen: s.screen,
    score: Math.floor(s.world.score),
    time: Math.round(s.world.time * 100),
    hp: Math.round(s.player.hp),
    inv: s.player.inv,
    buildings: s.world.buildings.map((b) => [b.kind, Math.round(b.x), Math.round(b.y)]),
    wolves: s.world.wolves.map((w) => [Math.round(w.x), Math.round(w.y), w.hp]),
  }));
}
if (runs[0] !== runs[1]) { console.error('MISMATCH', runs); process.exit(1); }
console.log('fixed-seed day scene is deterministic:', runs[0]);
"
echo "ALL CHECKS PASSED"
