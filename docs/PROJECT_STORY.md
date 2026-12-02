# Hollow Manor — project story

## Inspiration

I collect floor plans. Not the architectural kind you find in books — the ones at
the back of estate agents' listings, badly scanned, with a room labelled "store"
that is clearly not a store. A plan tells you how a building was used, and then it
tells you how it was abandoned: the room that was walled off, the door that opens
into a cupboard, the corridor that goes nowhere.

Kiroween is a Halloween hackathon, so the obvious move was pumpkins and jump
scares. I wanted the opposite: something quiet and a bit sad. A house that is
still standing, still furnished, and clearly empty.

The question I started from was: can a floor plan be so specific that it feels
like a portrait? If the plan says the nursery is next to the crypt, you already
know something about the family.

## What it does

You type a seed — any string. The app builds a manor from it: a footprint divided
into rooms by load-bearing walls, doors knocked through those walls, furniture in
each room, a roster of ghosts with names and epithets, a dread index, an address
and a one-line fate.

Then it shows you the house twice.

Once as a survey sheet: wall bands, door swings, watercolour room tints, ghost
marks, a scale bar, a north arrow, a title strip with the seed and the statistics.
It is a real drawing, not a screenshot of the game — it exports as SVG.

Once as a first-person walkthrough: a grid raycaster on a 2D canvas, with
procedural textures, floor casting, billboards for the furniture and the ghosts,
and a lantern that never quite reaches the corners. Walk into a room and its name
and epithet appear; get close to a ghost and it whispers who it used to be.

Same seed, same house. Send someone the seed and they walk into your manor, not
something that looks a bit like it.

## How we built it

I started with the spec rather than the code. In Kiro I wrote
`requirements.md` first, in EARS form, then a `design.md` that turned those
requirements into ten correctness properties, then `tasks.md`. The properties are
the spine of the project: determinism, no overlapping rooms, every room reachable,
every door on a perimeter, props inside their room, no void touching floor. Each
one is a property test in `tests/generator.test.ts`, generated with fast-check
rather than hand-picked seeds.

The generator went through three designs.

The first scattered rooms at random and connected them with BFS corridors. It
tested fine and looked like a dungeon: every room an island, every connection a
corridor, walls everywhere.

The second used an L-shaped corridor where possible and a BFS path where not, and
let rooms that happened to share a wall open a door directly. Better, but still
mostly corridors.

The third is the one that ships: binary space partitioning. A 46 × 32 footprint is
divided by walls, so rooms share walls the way rooms in a building do. About a
third of the splits peel off a two-tile strip instead of a room, and those strips
become passages. Doors are rolled per shared wall, then a union-find pass joins
whatever is still disconnected. Almost no corridors are needed, because almost
everything is already adjacent.

The renderer is deliberately old-fashioned. Walls are DDA raycasts into a
`Uint8Array` grid; the floor is cast row by row into a persistent `ImageData`;
props and ghosts are billboards with a per-column depth test. Doorways get a
lintel drawn above the opening, because without it a door reads as a hole in the
wall. Every texture is painted into a canvas at boot — six wall finishes, six
floor finishes, twenty sprites — so the repository contains no image files at all.

## Challenges we ran into

**The plan looked like a maze.** Fixed by building the house the way a builder
would: walls first, doors second. The BSP version was not just prettier, it was
less code.

**Walls with holes in them.** Wall junctions left single-tile voids that read as
broken masonry on the sheet. A flood fill from the border now marks every enclosed
pocket and fills it.

**The rooms were the wrong height.** The first walkthrough used a unit-tall wall,
which is correct for a raycaster and completely wrong for a house: rooms looked
like crawl spaces. Adding a real 2.7 m wall height and a 1.62 m eye height fixed
the whole mood in one change.

**Labels overflowing their rooms.** A room name that crosses a wall is the fastest
way to make a drawing look generated. The label size is now solved per room from
the room's width, and the italic epithet is only printed when the estimated line
actually fits.

**Two renderers drifting apart.** The fix was structural: one tile grid, and both
renderers read it. The sheet and the walkthrough cannot disagree because there is
nothing to disagree about.

## Accomplishments

- A manor is a pure function of a string. No `Math.random`, no clock, no network.
- Ten property tests, no hand-picked fixtures, and the reachability test is a real
  flood fill over the generated grid.
- Zero runtime dependencies and zero image assets: 25 kB of JavaScript gzipped for
  the whole experience, walkthrough included.
- The blueprint is a genuine SVG, so it exports, prints and scales.

## What we learned

Constraints produce style. Because there were no texture files, every surface had
to be described in code, and the manor ended up with a consistent look that a
folder of downloaded assets would not have given it.

Property tests find layout bugs that screenshots cannot. A screenshot shows one
manor; a property test shows the one seed in four hundred where a room has no
door.

And the smallest details carry the fiction: a lintel over a doorway, a room name
that fades in when you cross the threshold, a ghost that introduces itself by the
job it used to do.

## What's next

- More than one storey, with a staircase that actually connects them.
- A gallery of manors, so seeds become something to collect rather than remember.
- Sharing the walkthrough as an image, not just a link.
- A second renderer pass for furniture casting shadows, which the raycaster can
  afford now that the floor is a table lookup.
