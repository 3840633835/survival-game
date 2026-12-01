# Embervale — Survive the Long Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=referral&utm_campaign=agent&ref=brisk-lark-63-4025)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/3840633835/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=referral&utm_campaign=agent&ref=brisk-lark-63-4025)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/3840633835/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=referral&utm_campaign=agent&ref=brisk-lark-63-4025)

An original survival game for make.fun's **best-survival-game-20261130-2200** bounty ($100).
You are Wren, a forager caught in a vale where the nights belong to the
gloomhounds. Gather by day, raise a campfire before dusk, and keep the
fire lit — survive 3 nights to see the dawn.

## How to play

Open `game/index.html` in a browser, or serve the folder:

```sh
cd game && python3 -m http.server 8080 --bind 127.0.0.1
# open http://127.0.0.1:8080
```

- **WASD / arrows** — move
- **E (hold)** — gather: chop emberwood, crack flintstone, pick moonberries, cut vale fiber
- **Space / click** — swing the axe (3 hits kill a gloomhound, and fell trees faster)
- **B** — build menu: campfire, lean-to, spike fence, torch — click a card, then click the ground
- **1** — eat a moonberry (+34 hunger, +6 health), **2** — light / douse the torch
- **P** — pause, **M** — mute, **R** — play again after the end

The day lasts 90 seconds, the night 60. Hounds spawn at dusk in a pack
that grows each night; they circle a campfire's glow rather than cross
it, and melt away at dawn. Hunger always falls — an empty belly eats
health. A campfire heals you nearby, a lean-to mends you faster through
the night, a spike fence wounds a charging hound, and a slain hound
leaves a pelt. Rain comes and goes; fireflies rise after dark.

The HUD shows health and hunger, the day and the sun/moon dial, a
minimap of the vale, and a six-slot inventory. Red chevrons at the screen
edge point at hounds you cannot see yet.

## What's in here

- `game/` — the game: plain static files, no build step, no network request.
  `index.html` plus `src/` modules: config (all tuning), random (seeded RNG),
  world (generation, clock, weather), player (movement, hunger, gathering,
  axe, building), creatures (gloomhound AI), craft (items and recipes),
  audio (synthesized WebAudio effects and generative music), input
  (keyboard and mouse), render (all canvas art, lighting, HUD and screens)
  and shots (screenshot scenes with an autopilot).
- `screenshots/` — 1-dusk, 2-night, 3-gather, 4-title: real renders of the
  game's own code, staged with `?shot=day|night|gather|title&seed=N`.
  The first by name is the cover.
- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json` with the
  vendored make.fun library. Run it twice and the outputs are byte-identical.
- `vendor/makefun-game.ts` — the kit's copy, unchanged.
- `METHODOLOGY.md` — design, balance and structure notes.
- `test_determinism.sh` — runs `main.ts` twice and compares the outputs byte
  for byte, then checks a fixed-seed day scene is deterministic.

## Determinism

The vale grows from a seeded RNG (`?seed=N` fixes it) and the simulation
steps at a fixed 1/60 s, so the same seed always gives the same run.
`./test_determinism.sh` passes.

## License

MIT — see `LICENSE`. All art is drawn in code, all sound is synthesized,
all names are original.
