# Design Document

## Overview

Hollow Manor has one job: turn a string into a place, then show that place twice
— as a drawing and as a first-person view — without the two ever disagreeing.

The design follows from that. A single tile grid is the source of truth. Both
renderers read the grid; neither keeps its own copy of the geometry. Everything
else (room types, furniture, ghosts, the dread index) is decoration hung off the
grid, generated last so it can never affect the structure.

The project is a static site. There is no server, no database, no API key, and no
image file in the repository. A visitor can open the built folder from a USB
stick and get the whole experience.

## Architecture

```
seed ──► generator ──► Manor (grid + rooms + doors + props + ghosts)
                          │
              ┌───────────┴────────────┐
              ▼                        ▼
      blueprint.ts (SVG)        walkthrough.ts (canvas 2D)
              │                        │
              └────────── ui/app.ts ───┘
                          │
                     styles.css
```

Four layers, each one allowed to import only the layer below:

| Layer | Files | Responsibility |
| --- | --- | --- |
| Core | `src/core/*` | Pure data and algorithms. No DOM. Runs in Node for tests. |
| Render | `src/render/*` | Turns a `Manor` into pixels or markup. No application state. |
| UI | `src/ui/app.ts` | State, events, URL, panel wiring. |
| Shell | `index.html`, `styles.css`, `main.ts` | Markup and visual language. |

The core layer has no DOM dependency, which is what makes the property tests
possible: `generateManor` is a pure function from string to data.

## Data model

```ts
Manor {
  seed, seedHash
  name, address, fate, builtYear, abandonedYears
  width, height
  tiles: Uint8Array        // 0 void, 1 floor, 2 wall, 3 door
  roomOf: Int16Array       // room id per tile, -1 for passages and walls
  rooms: Room[]            // interior rect, type, props, ghosts
  doors: Door[]            // unique cells, one room reference each
  corridorProps: Prop[]    // furniture in passages
  ghostCount, dread
}
```

`tiles` and `roomOf` are typed arrays rather than arrays of objects. A 54×38 grid
is 2,052 cells; both arrays together cost about 6 kB and are cache-friendly in
the render loop, where they are read thousands of times per frame.

`roomOf` is what keeps the two renderers honest: a tile either belongs to a room
or it does not, and both the SVG and the raycaster ask the same question.

## Generation

### 1. Footprint and subdivision

The footprint is a fixed 46×32 rectangle inside the grid, leaving a margin for
the outer wall. It is subdivided by binary space partitioning:

- Pick the largest leaf that can still be split. Splitting the largest leaf keeps
  room sizes within a factor of two of each other.
- Split along the longer axis 75% of the time, so rooms tend towards square.
- Each split places a one-tile wall. Neighbouring rooms therefore share a wall,
  which is what makes the plan read as a building.
- With 34% probability, and only if the leaf is at least 130 tiles, the split
  peels off a 2–3 tile strip instead. That strip becomes a **passage** — this is
  where corridors come from, and it caps at three passages per manor.

The loop stops at 20–24 leaves. Then up to two edge rooms are removed to notch
the silhouette, but only if no remaining leaf would be left without a neighbour.

### 2. Doors

Every pair of leaves separated by exactly one wall tile forms an adjacency. For
each adjacency the system rolls a die: 95% for pairs involving a passage, 46% for
room-to-room. A door is written into the wall cell.

Random doors do not guarantee connectivity, so the result is checked with a
union-find over the leaves. While more than one component remains, the widest
remaining adjacency crossing two components is opened. The loop is bounded by
twice the leaf count, so it always terminates.

This is the step that replaced the first implementation, which routed BFS
corridors between scattered rooms. That version was correct but looked like a
dungeon: every room was an island and every connection was a corridor. Sharing
walls first, then adding the minimum corridors, is both cheaper and more
convincing.

### 3. Walls and sealing

Any void tile orthogonally adjacent to floor or a door becomes wall. A second
pass flood-fills void from the grid border; anything unreachable is an enclosed
pocket and is filled as wall. Without that pass, wall junctions leave one-tile
holes that read as broken masonry on the sheet.

### 4. Typing, furnishing, ghosts

Rooms are typed by area and position: the southernmost room is the entrance, the
largest becomes a ballroom or gallery, the smallest a crypt, and the rest are
drawn from a weighted pool without repeats until the pool is exhausted.

Furniture comes from per-type tables. Props are placed on floor tiles that are
not adjacent to a door, so nothing blocks a doorway. Wall-mounted props
(portraits, cobwebs) are pushed onto the wall face and rotated to match.

Ghosts are budgeted per room from a type bias, capped at four, with a floor of
two for a crypt. The dread index is a clamped function of ghost count, ghost
density, and whether a crypt exists.

## Rendering: the survey sheet

The sheet is one SVG string. It is built from:

- Horizontal run-length merging of wall tiles, so ~700 wall cells become ~60
  rectangles.
- Room rectangles with a watercolour tint per type, an inset stroke, an uppercase
  label, an optional epithet and area, and prop/ghost marks.
- Door glyphs: a paper-coloured opening, a leaf line and a dashed swing arc. The
  hinge direction comes from the room centre when the door has one, and from wall
  geometry otherwise.
- A title strip: name, address, five statistics, the seed, the fate, a legend, a
  scale bar, a north arrow, and sheet metadata.

Room label size is solved per room: `(width - 14) / (characters × 0.74)`, clamped
to 5.4–11 units. The epithet is only printed when the estimated line width fits
inside the room, because a long italic line bleeding across a wall is the fastest
way to make a drawing look generated rather than drawn.

The whole sheet is sized to the drawing's bounding box, not the grid, so no manor
floats in a sea of empty paper.

## Rendering: the walkthrough

A grid raycaster on a 2D canvas, in the tradition of Wolfenstein 3D.

**Walls — DDA.** For each screen column, march the ray through the grid until it
hits a non-walkable tile. The perpendicular distance gives the column height:

```
wallHeight = WALL_HEIGHT × H / distance
top        = horizon − (WALL_HEIGHT − EYE_HEIGHT) × H / distance
```

With `WALL_HEIGHT = 2.7 m` and `EYE_HEIGHT = 1.62 m`, rooms have a real ceiling
height instead of the crawl-space proportions you get from a unit-tall wall.

Texture sampling uses a 1-pixel-wide source slice stretched to the column, which
lets the browser's `drawImage` do the scaling in native code. Wall textures are
stacked three times vertically at build time so texels stay roughly square over
2.7 m.

**Doorways.** The DDA keeps marching through door tiles, remembering the nearest
one. After the wall behind it is drawn, a lintel band is painted at the door's
distance. This is the cheapest way to make openings read as doors; the
alternative — treating door tiles as partial-height walls — needs a full
multi-hit renderer.

**Floor.** Classic floor casting: for each screen row below the horizon, the row
distance is `EYE_HEIGHT × H / (y − horizon)`, and the world position steps across
the row. Pixels are written straight into the frame's `ImageData`, sampled from
pre-darkened mip levels (eight per floor style) so distance fog costs a table
lookup instead of arithmetic. One `putImageData` per frame.

**Sprites.** Props and ghosts are billboards. Each is transformed into camera
space, depth-sorted, and drawn with a per-column depth test against the wall
buffer. Contiguous visible spans are merged into a single `drawImage`, so a
sprite behind a wall corner costs two calls, not two hundred.

**Lighting.** Four cheap passes: per-column distance shading, a vertical ceiling
occlusion gradient, an additive lantern glow at the centre, and a vignette. No
per-pixel work beyond the floor cast.

**Movement.** Velocity is clamped, then applied axis by axis so the player slides
along walls instead of sticking. Collision samples the four corners of a 0.23 m
radius against the tile grid and against solid props.

## Correctness properties

Each property is checked by `tests/generator.test.ts` with `fast-check`, 20–40
generated seeds per property.

| # | Property | Test |
| --- | --- | --- |
| P1 | Same seed ⇒ same digest | `is deterministic for a given seed` |
| P2 | Different seeds ⇒ different manors | `produces distinct manors for distinct seeds` |
| P3 | Rooms inside bounds, never overlapping | `keeps every room inside the grid and non-overlapping` |
| P4 | Room interiors are floor; every room touches a door | `fills room interiors with floor and leaves no room sealed` |
| P5 | All walkable tiles reachable from the entrance | `connects every walkable tile to the entrance` |
| P6 | Door cells lie on a room perimeter | `places doors on room perimeters only` |
| P7 | Props and ghosts stay inside their room | `keeps props and ghosts inside their room` |
| P8 | Ghost count adds up; dread is clamped | `counts ghosts consistently and clamps dread` |
| P9 | JSON round trip is lossless | `survives a JSON round trip` |
| P10 | No void tile touches floor | `never leaves a floor tile in the void without a wall` |

P5 is the important one. It is a flood fill over the real grid, so it catches the
class of bug where a room is drawn but cannot be entered.

## Error handling

The generator cannot throw on any string input: seeds are trimmed, empty seeds
become `hollow`, and hashing is total. A seed whose subdivision comes out cramped
(under 14 rooms) is retried against a salted RNG stream, up to six times, then the
best attempt is kept. The retry is deterministic, so the guarantee "same seed,
same manor" survives it.

The renderer assumes `Manor` is valid; the property tests are the contract that
makes that safe.

## Performance

Budgets, measured on the dev machine:

| Path | Budget | Actual |
| --- | --- | --- |
| Generate a manor | 16 ms | ~4 ms |
| Build the SVG | 16 ms | ~3 ms |
| Render frame at 900 px wide | 16 ms | 5–9 ms |
| Cold boot (textures + sprites) | 120 ms | ~60 ms |

The internal render resolution is capped at 960 px wide and 92% of the CSS width.
When the frame budget is tight, that scale is the dial: fewer pixels, same scene.

## Decisions and trade-offs

**Typed arrays over object graphs.** Less readable in a debugger, but the render
loop touches tiles millions of times per session.

**BSP over corridor routing.** A BSP plan is a building; a corridor plan is a
dungeon. The cost is a rectangular silhouette, which is why edge rooms are
removed.

**SVG over canvas for the sheet.** Text stays selectable, rooms are DOM nodes that
can be hovered and animated, and export is `outerHTML`. The cost is that a very
large manor would produce a lot of nodes; run-length merging keeps it near 150.

**No texture files.** Every wall, floor, prop and ghost is painted into a canvas
at boot. It keeps the repository honest and the bundle at 25 kB gzipped, at the
cost of a stylised look rather than photographic detail.

**Pointer lock over drag-to-look.** Pointer lock is what makes a first-person
view feel right. Touch devices get drag-to-look and a hold-to-walk button because
pointer lock does not exist there.
