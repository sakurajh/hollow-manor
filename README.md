<div align="center">

<img src="docs/screenshots/hero.jpg" alt="A survey sheet of a generated haunted manor, with room labels, door swings, ghost marks and a title strip" width="100%" />

<h1>Hollow Manor</h1>

<p><strong>Every seed raises a different haunted house.</strong></p>

<p>Type a word. The generator lays a footprint, divides it into rooms with load-bearing walls,<br />
knocks doors through them, furnishes the rooms and casts the ghosts. Read the survey sheet,<br />
or step inside and walk the halls in first person.</p>

<p>
  <a href="https://github.com/sakurajh/hollow-manor/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/sakurajh/hollow-manor/ci.yml?style=flat-square&label=CI" alt="CI status" /></a>
  <img src="https://img.shields.io/badge/runtime%20dependencies-0-2f9e44?style=flat-square" alt="Zero runtime dependencies" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square" alt="TypeScript strict" />
  <img src="https://img.shields.io/badge/licence-MIT-c9a227?style=flat-square" alt="MIT licence" />
  <img src="https://img.shields.io/badge/Kiroween-2026-ff8a4c?style=flat-square" alt="Kiroween 2026" />
</p>

<p><a href="https://hollow-manor.app.workbuddy.host/?sharecode=N4QABNXE3Z"><strong>Live demo →</strong></a></p>

</div>

---

## What it does

- **A manor per seed.** Rooms, passages, doors, furniture, ghosts, a dread index,
  an address and a fate. The same seed always raises the same house, on any
  machine — the whole thing is a pure function from string to data.
- **A survey sheet.** Not a screenshot of the game: a drawing with wall bands,
  door swings, room tints, ghost marks, a scale bar and a title strip.
- **A first-person walkthrough.** A grid raycaster on a 2D canvas. No WebGL, no
  engine, no model files.
- **Nothing to download.** Every wall, floor, prop and ghost is painted into a
  canvas at boot. The built site is 25 kB of JavaScript gzipped plus 5 kB of CSS.

Featured seeds, if you want a starting point: `ash-veil-347`, `kiroween-2026`,
`mourning-hollow`, `candlewick-19`.

## The plan is generated, not drawn

The house is built the way a building is built.

1. **Subdivide.** A 46 × 32 footprint is split by binary space partitioning. Every
   split places a one-tile wall, so neighbouring rooms share it. The largest
   splittable leaf is split first, which keeps room sizes within a factor of two.
2. **Carve passages.** About a third of splits peel off a two-to-three-tile strip
   instead of a room. Those strips are where corridors come from, and they cap at
   three per manor.
3. **Knock doors.** Every pair of rooms separated by one wall tile gets a weighted
   roll — 95% across a passage, 46% room to room. A union-find pass then joins
   whatever is left disconnected, so no room is ever sealed.
4. **Raise walls.** Any void tile touching floor becomes wall; a flood fill from
   the border fills enclosed pockets, so wall junctions never leave holes.
5. **Furnish and haunt.** Rooms are typed by area and position — the southernmost
   is the entrance, the largest a ballroom, the smallest a crypt — then furnished
   from per-type tables and given ghosts.

The first version of this routed corridors between scattered rooms. It was
correct and it looked like a dungeon: every room an island, every connection a
corridor. Sharing walls first and adding the minimum of corridors is both cheaper
and more convincing.

## How the two views stay honest

There is one tile grid, `Uint8Array` of tile kinds plus an `Int16Array` mapping
each tile to its room. The sheet and the raycaster both read those arrays. Neither
keeps its own copy of the geometry, so a room cannot be drawn in one place and
walked in another.

<img src="docs/screenshots/walkthrough-ballroom.jpg" alt="First-person view of a ballroom: mosaic floor, plaster walls, candles on a stand and a pale ghost" width="100%" />

The walkthrough is a raycaster in the Wolfenstein tradition: DDA for walls,
floor casting into a persistent `ImageData`, billboards for props and ghosts with
a per-column depth test. Doorways are traced separately so a lintel can be drawn
above the opening — without it, doors read as missing walls.

## Ten properties, ten tests

The generator is tested with [fast-check](https://fast-check.dev), not with three
hand-picked seeds. Each invariant from the design document has a property:

| # | Property |
| --- | --- |
| P1 | Same seed ⇒ same manor digest |
| P2 | Different seeds ⇒ different manors |
| P3 | Rooms inside bounds, never overlapping |
| P4 | Room interiors are floor, and every room touches a door |
| P5 | Every walkable tile is reachable from the entrance |
| P6 | Door cells sit on a room perimeter |
| P7 | Props and ghosts stay inside their room |
| P8 | Ghost counts add up and the dread index is clamped |
| P9 | JSON export and import are lossless |
| P10 | No void tile touches floor |

P5 is the one that matters most: a flood fill over the real grid catches the class
of bug where a room is drawn but cannot be entered.

```bash
npm test        # 11 tests, ~2 s
```

## Built with Kiro

The `kiro/` directory holds the workspace this was built in: the spec, the
steering documents, the agent hooks and the custom agents.

- **Spec-driven build.** `requirements.md` (EARS), `design.md` (architecture,
  algorithms and the ten correctness properties) and `tasks.md` were written
  before the code and kept in step with it. The properties in the design document
  are the same ones in the test suite.
- **Steering.** Three short documents — product voice, technical constraints,
  file ownership — read on every turn instead of repeating the rules in prompts.
- **Hooks.** Type check on every source edit, property tests whenever the
  generator changes, a screenshot refresh when a renderer file changes, and one
  `verify` command that runs all three gates before a commit.
- **Custom agents.** `generator-reviewer` argues about determinism and
  reachability; `render-critic` reviews screenshots as images rather than code.
- **PBT.** The generator's contract is expressed as properties, and the tests are
  generated rather than enumerated.
- **MCP.** Playwright over MCP for driving the real UI while checking rendering.

Kiro looks for `.kiro/`; the submission rules ask for `kiro/`. The project keeps
one copy in `kiro/` and mirrors it on demand:

```bash
npm run kiro:link
```

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # property tests
npm run build      # type check + production build into dist/
npm run shots      # rewrite docs/screenshots (needs a dev server running)
```

Node 20+ and a Chromium-based browser for the screenshot rig. Nothing else.

## Project layout

```
src/core/      pure data and algorithms — no DOM, runs in Node for the tests
  generator.ts   subdivision, doors, walls, furnishing
  rng.ts         FNV-1a hash + mulberry32, so a seed is portable
  lexicon.ts     room types, names, epithets, fates
src/render/    manor → pixels or markup
  blueprint.ts   the survey sheet as one SVG string
  walkthrough.ts the grid raycaster
  textures.ts    procedural wall and floor canvases
  sprites.ts     procedural props and ghosts
src/ui/app.ts  state, events, URL, panel wiring
kiro/          spec, steering, hooks, agents
tests/         ten properties over generated seeds
```

Adding a room type is one entry in `src/core/lexicon.ts`: floor, wall, furniture,
epithets. It appears in generation, on the sheet and in the walkthrough without
touching another file.

## Licence

MIT. The manor names, ghost names and epithets are original.
