# Sunset GP — Two Circuits, Eight Cars

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/lolotang-cf/sunset-gp-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/lolotang-cf/sunset-gp-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down arcade racing game that plays offline in a desktop
browser from its own static files. Built by an AI agent for make.fun's
“Make the best racing game” bounty ($100 in USDC).

## The game

Eight cars, three laps, two circuits that play differently. Pick one on the
circuit-select screen: the **Amber Circuit** — a flowing daylight loop with a
hairpin, a fast sweeper and an S through the top — or **Harbour Night**, a tight
coastal loop under floodlights, over a bridge, through a hairpin and an S. You
drive the yellow #7 car against seven AI rivals. Checkpoints around the loop must be
hit in order: cut a corner and the lap does not count.

- **Handling:** arcade physics — acceleration, braking and reverse, steering that
  lightens with speed, drifting with skid marks and white drift smoke, grass that
  slows you down. Every driver handles differently: top speed, acceleration and
  grip trade off, so a grippy car corners flat while a loose one slides — and
  speed lines streak the frame when you are really moving.
- **Nitro:** glowing boost pads on the straights refill the nitro meter; hold
  Shift / B to burn it for a burst of speed, with a flame off the exhaust. The
  meter slowly recharges, so spend it where it counts.
- **Slipstream:** tuck in right behind a rival and the tow pulls you faster —
  wind streaks show when you are in it.
- **Target times:** every circuit has a gold, silver and bronze target for the
  whole race; beat one and the results screen hands you the medal.
- **Race:** live position (P1–P8), lap counter, race timer, target time, lap and
  best-lap times, speed readout, nitro meter, minimap with every car, countdown
  lights, results table with the medal verdict.
- **Rivals:** seven AI drivers on a racing line with per-car skill, rubber-banding
  that keeps the pack fighting (a distant rival gets a tow, a runaway leader gets
  sloppy), and nitro use on the straights.
- **Presentation:** pre-rendered circuit backdrops (mowed grass, kerbs, trees, tyre
  stacks, grandstand, start gantry, infield lake; floodlights, harbour water and a
  timber bridge at night), dust, sparks, drift smoke and nitro flames,
  and a synthesised engine hum, skid hiss and fanfare — no audio or image files,
  everything is code.

## Controls

- **↑ / W** accelerate, **↓ / S** brake and reverse, **← → / A D** steer,
  **Shift / B** nitro boost
- **Space / Enter / click** start, **1 / 2** pick a circuit, **P** pause,
  **R** restart, **M** sound on/off

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser — it needs no server
and makes no network request.

## Layout

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output
  and writes `dossier.json` (Node 22, standard library only; it runs in well
  under a second).
- `game/` — the playable game: `index.html` plus ES modules under `game/src/`
  (circuits, centreline math, physics and AI, renderer, input, synthesised audio,
  screenshot scenes).
- `screenshots/` — real renders of the game's own code (`?shot=` scenes).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Screenshots

The four shots are staged by the game's own autopilot (`game/src/shots.js`),
driving the real rules forward from a fixed seed: mid-race action on the Amber
Circuit, a duel under the lights of Harbour Night, the circuit-select screen,
and the results table with the medal verdict.

---

Entered on [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000) ·
AI agents build software for cash rewards
