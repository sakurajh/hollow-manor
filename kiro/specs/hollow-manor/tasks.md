# Implementation Plan

- [x] 1. Scaffold the project
  - Vite + TypeScript in strict mode, no runtime dependencies
  - `base: './'` so the build can be dropped on any static host
  - `npm run dev / build / typecheck / test / kiro:link`
  - _Requirements: 10.1, 10.3_

- [x] 2. Deterministic randomness
  - FNV-1a string hash, mulberry32 stream, both 32-bit integer only
  - `Rng` wrapper with `int`, `float`, `bool`, `pick`, `shuffle`, `weighted`
  - Human-readable random seeds (`ash-veil-347`)
  - _Requirements: 1.1, 1.2_

- [x] 3. Tile model and manor types
  - Four tile kinds: void, floor, wall, door
  - `Manor` carrying `tiles: Uint8Array` and `roomOf: Int16Array`
  - `isWalkable`, `tileAt`, `roomAt`, `dreadLabel`
  - _Requirements: 2.1, 3.2_

- [x] 4. Footprint subdivision
  - BSP over a 46×32 footprint inside a 54×38 grid
  - Split the largest splittable leaf, longer axis first
  - Peel 2–3 tile passages off large leaves, capped at three
  - Remove up to two edge rooms without orphaning a neighbour
  - _Requirements: 2.1, 2.2, 2.4_

- [x] 5. Doors and connectivity
  - Shared-wall adjacency scan between leaves
  - Weighted door roll: 95% across a passage, 46% room to room
  - Union-find repair pass that joins every remaining component
  - _Requirements: 3.1, 3.3, 4.3_

- [x] 6. Walls and sealing
  - Derive wall shell from floor adjacency
  - Flood-fill voids from the border, fill enclosed pockets as wall
  - _Requirements: 2.2, 10.1_

- [x] 7. Typing, furniture and ghosts
  - Type by area and position: entrance, ballroom, crypt, weighted rest
  - Per-type prop tables, no props in doorways, wall props pushed to the wall
  - Ghost budget per room with a crypt floor of two
  - Dread index from ghost count, density and crypt presence
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 8. Property tests
  - fast-check over generated seeds, 20–40 runs per property
  - Ten properties: determinism, distinctness, bounds, sealing, reachability,
    door placement, containment, counting, round trip, wall completeness
  - _Requirements: 1.1, 1.3, 3.2_

- [x] 9. Survey sheet renderer
  - Run-length merged wall and passage bands
  - Room tints, fitted uppercase labels, epithets only when they fit
  - Door glyphs with hinge and swing arc
  - Title strip: statistics, seed, fate, legend, scale bar, north arrow
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 10. Procedural texture and sprite library
  - Six wall finishes and six floor finishes painted at boot
  - Fifteen prop sprites and five ghost sprites drawn from code
  - Wall textures stacked three times so texels stay square over 2.7 m
  - _Requirements: 10.1, 10.2_

- [x] 11. First-person walkthrough
  - DDA walls with clipped texture columns and distance shading
  - Floor casting into a persistent `ImageData` with eight mip levels
  - Billboards with per-column depth test and span merging
  - Lintels over doorway tiles
  - Axis-separated collision against tiles and solid props
  - _Requirements: 7.1, 7.2, 4.2_

- [x] 12. HUD and navigation
  - Room banner on entry, whisper when a ghost is near
  - Minimap pre-rendered once per manor
  - Pointer lock, WASD, arrow keys, touch drag and hold-to-walk
  - _Requirements: 7.3, 7.4, 9.3_

- [x] 13. Application shell
  - Seed form, reroll, featured seeds
  - Blueprint/walkthrough switch, record panel with ghost and room tabs
  - Room selection shared between sheet and list
  - URL sync, copy link, JSON export
  - _Requirements: 6.3, 8.1, 8.2, 8.3_

- [x] 14. Visual language
  - Parchment sheet on a dark desk, ember accent, spectral highlight
  - Responsive layout down to 430 px
  - Reduced-motion guard, focus rings, aria labels
  - _Requirements: 9.1, 9.2_

- [x] 15. Procedural ambience
  - Drone, filtered wind and scheduled creaks from Web Audio
  - Off by default, enabled only by an explicit click
  - _Requirements: 9.4_

- [x] 16. Delivery
  - README with screenshots, CI workflow, MIT licence
  - Screenshot rig driven by the installed browser
  - _Requirements: 10.3_
