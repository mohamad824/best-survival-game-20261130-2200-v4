[![Competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/mohamad824/best-survival-game-20261130-2200-v4/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/mohamad824/best-survival-game-20261130-2200-v4/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

# Five Stones in 3D — David vs Goliath

A shepherd boy, five smooth stones, and three nights against a giant. This is a real-time 3D survival game built for the make.fun bounty [Best Survival Game](https://make.fun/c/best-survival-game-20261130-2200): gather stone, wood, berries, vine and herbs by day on a low-poly island; craft a sling, torch, campfire, meals, shelter and snares before dark; then survive the night while Goliath — eight times your height, with a glowing weak point in his brow — hunts you between the trees. Chip his hide on the first two nights, and on the third, fell him before dawn.

## How to play

| Input | Action |
|---|---|
| WASD / Arrow keys | Move |
| Drag mouse | Orbit camera |
| Mouse wheel | Zoom |
| SPACE | Gather from the nearest node |
| Mouse click | Throw a stone toward the click (needs a sling) |
| 1 | Craft Sling (2 Wood + 1 Vine) |
| 2 | Craft Torch (1 Wood + 1 Herb) |
| 3 | Craft Campfire (3 Wood + 2 Stone) |
| 4 | Cook a meal at a campfire (1 Herb + 2 Berries, or 1 Meat) |
| 5 | Craft Shelter (4 Wood + 2 Vine) |
| 6 | Craft Snare Trap (1 Wood + 1 Vine) |
| Q | Eat a cooked meal (+60 hunger, +30 health) |
| F | Feed the nearest campfire 1 Wood (+60s of burn) |
| P / Esc | Pause |
| M | Mute |
| R | Restart |

## The loop

**Gather → Craft → Survive → Fell.** Days last about 100 seconds: harvest stone piles, trees, berry bushes, vine tangles and herb patches while watching health, hunger and warmth. Nights last about 70 seconds: wolves circle in the dark, warmth drains away from firelight, and Goliath stomps and hurls boulders at you. Body hits deal 4 damage; hits on his glowing brow gem deal 12. He retreats wounded on nights one and two, but on night three he can fall — and chained brow hits multiply your score toward an S grade.

## Screenshots

- `screenshots/01-cover.jpg` — David raises his sling against Goliath at dusk.
- `screenshots/02-day.jpg` — Morning on day one: gathering stones while the giant watches from the ridge.
- `screenshots/03-night.jpg` — Campfire and torchlight against wolves and the giant under the moon.
- `screenshots/04-dawn.jpg` — The giant has fallen; dawn breaks over the island.

## Technology

Built with Three.js (r149), vendored locally under `game/vendor/` — the game makes zero network requests and runs fully offline. All geometry, animation, particles and WebAudio sound effects are generated in code; there are no external assets, fonts, or fetches. The entry is packaged by `main.ts` (Node 22 standard library only), which copies the game and screenshots and writes the make.fun dossier.

## License

MIT — see `LICENSE`.
