# Auralis Vale — A Tiny Open World

![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/mendoll57/auralis-vale-open-world/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/mendoll57/auralis-vale-open-world/reward.svg)

A complete, original 2D open-world adventure that plays offline in a desktop
browser from its own static files. No build step, no network requests, no
external assets: every sprite is drawn on canvas and every sound is
procedural WebAudio.

Built for the [make.fun](https://make.fun) bounty
**“Make the best open world game”**:
https://make.fun/bounty/best-open-world-game-20261224-0000

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. The game also
fits phone portrait screens with touch controls.

## Controls

- **WASD / Arrow keys** — move · **Shift** — sprint or gallop (uses energy)
- **Mouse click / tap** — walk to a point, or swing at a nearby slime
- **E / INTERACT** — talk, ride Bramble the horse, fish, cook, shop, signposts
- **Space / SWING** — swing your practice sword
- **Tab** — full map & fast-travel · **J** — quest journal
- **F** — photo mode (hide HUD) · **Q** — eat soup · **M** — sound · **P** — pause

## The world

Explore a 3400×2400 valley with six named landmarks — Sunpetal Village,
Whisperpine Forest, Mirrorlake, Dawnspire Peak, the Ruins of Ondrel and
Gullsong Harbor — joined by dirt roads, a river and a waterfall. A
six-stage quest chain (gather moon-herbs, earn a fisher's blessing, recover
sun-crystals from slime-guarded ruins, relight the Dawn Shrine, return home)
shows its task and reward at all times, with a golden route and compass
guiding you across the map.

Living-world systems: eight villagers on daily schedules who shelter from
rain, a rideable horse, a cat that adopts you, chickens, shy deer, dock
fishing with a timing bar, campfire cooking, a market shop, signpost
fast-travel, achievements and exploration tracking. Presentation includes a
full day/night cycle with sun-following shadows, animated water with foam
and jumping fish, dawn fog on the lake, a rotating lighthouse beam,
chimney smoke, drifting cloud shadows, falling leaves and a procedural
soundscape (dawn birds, night crickets, lapping water, terrain footsteps).

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page, HUD panels and overlays |
| `game/src/config.js` | Landmarks, roads, quests, villagers, shop stock |
| `game/src/worldgen.js` | Seeded generation of the valley and its wildlife |
| `game/src/state.js` | The shared mutable game state |
| `game/src/systems.js` | Movement, quests, dialogue, fishing, cooking, combat |
| `game/src/render-world.js` | Terrain, water, buildings, lighthouse, props |
| `game/src/render-actors.js` | Characters, creatures, route guide, atmosphere |
| `game/src/hud.js` | Quest panel, compass, minimap, full map, journal, shop |
| `game/src/input.js` | Keyboard, mouse and touch controls |
| `game/src/audio.js` | Procedural music and sound effects |
| `game/src/shots.js` | Screenshot staging (`?shot=cover|map|night|shop`) |
| `game/src/main.js` | Boot, camera and frame loop |
| `main.ts` | Hands `game/` + `screenshots/` in with a dossier |
| `vendor/makefun-game.ts` | make.fun kit library, unchanged |

## Hand in / check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`. All code, names, art and sound are original.
