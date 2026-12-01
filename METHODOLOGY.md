# Embervale — methodology

## The game

Embervale is an original top-down 2D survival game. Wren, a forager, is
caught in a vale where the nights belong to the gloomhounds. By day she
gathers emberwood, flintstone, moonberries and vale fiber; before dusk she
raises a campfire, a lean-to and spike fences; at night she keeps the fire
lit, eats what she gathered, and drives the hounds off with her axe.
Survive 3 nights to see the dawn and win.

## The loop, and why it is a survival game

- **Gather → craft → danger.** Wood, stone and fiber are gathered from
  trees, rocks and grass; berries from bushes. A campfire (5 wood, 3 stone)
  heals anyone near it and its light is the one ground hounds will not
  cross. A lean-to (8 wood, 4 fiber) mends Wren faster through the night.
  A spike fence (4 wood) wounds a charging hound and turns it. A torch
  (2 wood, 1 fiber) carries light with her. Every craft spends a resource
  that could have been something else.
- **Day and night change what is safe.** The day is 90 seconds, the night
  60. Hounds spawn only at dusk, in a pack that grows by one each night,
  and melt away at dawn. Hunger falls all day; an empty belly eats health.
- **Choices spend one resource to save another.** Eat a moonberry now for
  hunger, or keep it for the health it also restores when a hound bites?
  Stand in the firelight and heal, or run out into the dark to finish a
  wounded hound for its pelt?

## Balance (measured, not guessed)

- Player 195 px/s, hound 168 px/s: Wren can outrun a hound, but not while
  gathering. A bite is 12 damage with a 0.9 s cooldown; a hound has 3 HP
  and the axe kills in 3 hits. A slain hound leaves a pelt (+25 score).
- Hunger drains 0.42/s (100 hunger lasts ~4 minutes); a berry restores 34
  hunger and 6 health. A campfire heals 2.2 health/s nearby.
- The fixed-seed autopilot in `game/src/shots.js` gathers 14 wood, 4 stone,
  5 fiber and 3 berries and raises all three buildings in ~70 seconds of
  game time, ending at dusk with 100 HP — the first day is winnable with
  room to spare, and the third night is the real test.

## Structure

One clear job per file, named for what it does:

| file | job |
| --- | --- |
| `game/src/config.js` | every tuning number |
| `game/src/random.js` | seeded RNG (mulberry32) |
| `game/src/world.js` | the vale: generation, clock, weather, wolves, particles |
| `game/src/player.js` | Wren: movement, hunger/health, gathering, axe, building |
| `game/src/creatures.js` | gloomhound AI: stalk, chase, circle the firelight, flee |
| `game/src/craft.js` | items and recipes |
| `game/src/audio.js` | synthesized WebAudio effects and generative music |
| `game/src/input.js` | keyboard + mouse state (the autopilot writes the same fields) |
| `game/src/render.js` | all canvas art, the lighting pass, the HUD, the screens |
| `game/src/shots.js` | staged screenshot scenes, played by a real autopilot |
| `game/src/main.js` | the loop, the screens, the glue |

## Determinism

The simulation runs off one seeded stream (`mulberry32`) and a fixed
1/60 s step; `Math.random` never appears in the simulation (only in
render-only sparkle and in the audio melody). `./test_determinism.sh`
runs `main.ts` twice and compares the outputs byte for byte, then plays
the fixed-seed day scene twice and compares the resulting state.

## Screenshots

`?shot=day|night|gather|title&seed=N` stages a scene by playing the real
update step forward with an autopilot (walk, gather, build, fight) and
freezing it for the camera — real renders of the game's own code, never
mockups:

- `1-dusk.png` (cover): dusk, campfire + lean-to + fence raised, inventory
  stocked, two gloomhounds at the firelight's edge with ember eyes.
- `2-night.png`: deep night, torch lit, rain, fireflies, two hounds
  circling the glow.
- `3-gather.png`: morning, mid-chop on an emberwood with the progress
  ring up and `+2 Emberwood` floating.
- `4-title.png`: the title over the vale at dawn.

## Sound

All sound is synthesized with WebAudio — no audio files. Chops, pickups,
build thuds, growls, fire crackle, and a slow generative plucked melody
(pentatonic by day, low and sparse at night). Audio starts only on the
player's first gesture; `M` mutes.

## Originality

Every name, sprite, sound and line of code is original to this vale.
Nothing is copied from a commercial game, and no library is vendored:
the game is plain canvas and ES modules written for this entry.
