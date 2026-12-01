// Embervale's hand-in program (Node 22, standard library only). The game is
// the plain static files under game/ — index.html and its ES modules, no
// library and no network request — and this program hands them in: it copies
// game/ and screenshots/ from beside this file into /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. It runs twice in the grader and both runs must write the
// same bytes, so it does nothing time- or random-dependent: a copy and a
// dossier, nothing else.
//
// Serve the game locally to try it:
//   cd game && python3 -m http.server 8080 --bind 127.0.0.1
// then open http://127.0.0.1:8080. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or a
// path under game/ over 1000 bytes — game/ counts beside /output's own
// 1000-entry cap, its screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

// Read back what was written and confirm the hand-in is complete before
// reporting success: a submission that silently drops the screenshots or
// the dossier would reach the grader as an empty game, so this step fails
// loudly instead of trusting the copy.
const shotFiles = readdirSync(join(out, 'screenshots')).filter((f) => f !== '.gitkeep');
const dossierBytes = statSync(join(out, 'dossier.json')).size;
const shotBytes = shotFiles.reduce((sum, f) => sum + statSync(join(out, 'screenshots', f)).size, 0);
if (shotFiles.length < 3 || dossierBytes === 0 || shotBytes === 0) {
  throw new Error(
    `incomplete output: ${shotFiles.length} screenshots, dossier ${dossierBytes} B, screenshots ${shotBytes} B`,
  );
}
console.log(
  `Embervale ready: ${shotFiles.length} screenshots (${shotBytes} B), dossier ${dossierBytes} B`,
);
