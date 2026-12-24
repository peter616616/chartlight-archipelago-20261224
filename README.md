# chartlight-archipelago-20261224

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/peter616616/chartlight-archipelago-20261224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/peter616616/chartlight-archipelago-20261224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Chartlight Archipelago** — an open-world voyage across seven islands. You are Wren, cartographer of the archipelago: walk the villages and beaches on foot, board your skiff at any dock and sail the open sea between ports, follow the red route plotted on your chart, and relight the three beacons before the storm season.

![Cover — the whole archipelago charted behind the title](screenshots/1-cover.jpg)

## The voyage

A six-quest story teaches the world in order: meet Harbor Master Mara, gather the torn chart shards, deliver a letter across the water to Gullcap, mend its lighthouse with chopped timber, gather tide herbs for the Temple of Tides, fetch lantern oil from Sunpalm Market, and light the great Lantern Rock lighthouse. Then the archipelago stays open for free sailing.

![On foot in Brineport Village — quest card, minimap route, dialogue](screenshots/2-walk.jpg)

## Systems

- **Two ways to cross the world** — walking (run, dash, stamina) and sailing (wind, weather, gust-boost, landing at docks or any shore).
- **A chart that matches the world** — minimap with every island, landmark pin, your skiff and the plotted route; press **M** for the full parchment chart with named landmarks and a legend. Click anywhere to plot a waypoint and the route redraws on chart and sea alike.
- **Landmarks that pull you forward** — two lighthouses, the Temple of Tides, Sunpalm Market, the Mistral Wind Shrine, Whisper Falls, the Cartographer's Tower, seven harbours; discovering each one charts it for XP.
- **People** — ten named islanders with posts, gossip and quest dialogue; Rurik's ferry sails its route whether you watch or not.
- **Day, night and weather** — a working clock and compass, dusk lanterns and rotating lighthouse beams, clear skies, fair breezes and squalls that change how the skiff sails.
- **Gathering and levelling** — chart shards, timber, tide herbs, lantern oil, shell coin caches; hearts, stamina, XP and cartographer levels; pinch crabs guard the beaches.

![Under sail between Gullcap and the Isle of Tides](screenshots/3-sail.jpg)

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrows | Walk; steer and trim sail on water |
| Shift | Run · catch more wind |
| Space | Dash · gust-boost |
| E | Talk, gather, chop, repair, board / land the skiff |
| Mouse click | Plot a waypoint |
| Wheel | Zoom camera |
| M | Full chart |
| H / P / Esc | Help · pause · close panels |
| N | Sound on / off |
| R | Restart (victory screen) |

![Dusk at Lantern Rock — all three beacons lit](screenshots/4-night.jpg)

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no network requests, every script inside `game/`. Hand-in check:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Design

All art is drawn in code on a 2D canvas (sea, shores, villages, people, the skiff), so the whole world ships as a handful of readable source files, each with one job: `world.js` (islands, landmarks, people, quests), `render.js` (painting the archipelago), `hud.js` (quest card, chart, dialogue, screens), `input.js`, `sound.js` (oscillator harbour sounds), and `main.js` (state, movement, quests, the frame loop). Screenshots are real renders of the game posed at the voyage's four beats via `?shot=cover|walk|sail|night` (see `shots.json`).

## Verification

- `node --check` passes on every game module.
- Served with `node serve.ts` and rendered in headless Chrome at 1280×800 for all four screenshots; no console errors.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice produces identical `out/` (game, screenshots, dossier.json).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
