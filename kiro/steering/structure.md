# Structure steering

## Layout

```
src/
  core/        pure data and algorithms, no DOM
    types.ts       tile kinds, Room, Manor, helpers
    rng.ts         FNV-1a hash, mulberry32, seed generator
    lexicon.ts     room types, names, epithets, fates
    generator.ts   BSP subdivision, doors, walls, furnishing
    serialize.ts   JSON export and round trip
    audio.ts       Web Audio ambience
  render/      manor -> pixels or markup, no app state
    textures.ts    procedural wall and floor canvases
    sprites.ts     procedural prop and ghost canvases
    blueprint.ts   the survey sheet as one SVG string
    walkthrough.ts the grid raycaster
  ui/
    app.ts         state, events, URL, panel wiring
  main.ts        entry point
  styles.css     the whole visual language
tests/
  generator.test.ts  ten properties over generated seeds
scripts/
  capture.mjs     screenshot rig
  kiro-link.mjs   kiro/ -> .kiro/
```

## Ownership rules

- `core/` may not import from `render/` or `ui/`.
- `render/` may import from `core/` and from each other only through types.
- `ui/` is the only place that reads the DOM for application state.
- `index.html` holds structure and copy, never logic.

## Where to add things

**A new room type** — `core/lexicon.ts` only. Add an entry to `ROOM_TYPES` with
floor, wall, furniture and epithets. It shows up in generation, the sheet and the
walkthrough without touching another file.

**A new prop** — a painter in `render/sprites.ts`, an entry in `PROP_PAINTERS`, a
case in `blueprint.ts` for the plan mark, and a row in a room type's `props`.

**A new wall or floor finish** — a painter and an entry in `WALL_PAINTERS` or
`FLOOR_PAINTERS`, plus the style name in `core/types.ts`. The index maps in
`textures.ts` keep the renderer's typed arrays in sync.

**A new view** — a section in `index.html`, a branch in `ui/app.ts`'s `setView`,
and a component in `render/`. Do not add geometry logic to `app.ts`.

## Naming

- Grid constants are `SCREAMING_SNAKE` and live next to the code that uses them.
- `room` is always a `Room` (a leaf with a name), `leaf` is a subdivision
  rectangle that may still be a passage, `rect` is bare geometry.
- Tile kinds are `TILE_*`; distances in tiles are plain numbers and named `…Tiles`
  only when the unit would otherwise be ambiguous.
