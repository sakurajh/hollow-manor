# Requirements Document

## Introduction

Hollow Manor is a generative architecture toy with a haunted-house theme. A seed
string is the only input. From it the system must derive a complete, walkable
manor: a footprint, rooms separated by load-bearing walls, doors between them,
furniture, and a roster of apparitions. The manor must be inspectable as a
survey drawing and explorable in first person, and the two views must never
disagree.

The audience is one person with a browser and ninety seconds of curiosity. That
person is unlikely to read instructions, so the first render has to be a complete
manor with no further input.

## Glossary

- **Seed** — any string. The sole input to generation.
- **Leaf** — a rectangle produced by subdividing the footprint.
- **Passage** — a leaf two to three tiles wide, treated as circulation rather
  than a room.
- **Room** — a leaf the visitor can name and furnish.
- **Property** — an invariant that must hold for every seed, checked by test.

## Requirements

### Requirement 1: Reproducible manors

**User Story:** As a visitor, I want to send someone a seed and know they will
walk into exactly the same house, so that the manor is something we can talk
about.

#### Acceptance Criteria

1. WHEN the same seed is supplied twice THEN the system SHALL produce identical
   room rectangles, door cells, props, ghosts and dread index.
2. WHEN two seeds differ THEN the system SHALL produce a different floor plan
   digest.
3. WHEN a manor is exported to JSON and read back THEN every field SHALL survive
   the round trip.

### Requirement 2: A believable plan

**User Story:** As a visitor, I want the drawing to look like a building rather
than a maze, so that the fiction holds.

#### Acceptance Criteria

1. WHEN a manor is generated THEN rooms SHALL NOT overlap and SHALL lie inside
   the grid bounds.
2. WHEN two rooms are adjacent THEN the one-tile gap between them SHALL be wall,
   not void.
3. WHEN a room is narrower than four tiles THEN the system SHALL NOT place a
   label that overflows its walls.
4. WHEN a leaf has no neighbours THEN the system SHALL NOT leave it in the plan.

### Requirement 3: Every room is reachable

**User Story:** As a visitor, I want to be able to walk into every room, so that
the house does not feel broken.

#### Acceptance Criteria

1. WHEN generation completes THEN every room SHALL touch at least one door tile.
2. WHEN the walkthrough flood-fills from the entrance THEN it SHALL reach every
   walkable tile.
3. WHEN a random door pass leaves groups disconnected THEN the system SHALL join
   them before returning.

### Requirement 4: Doors read as doors

**User Story:** As a visitor, I want openings to look like doorways, not gaps in
the wall.

#### Acceptance Criteria

1. WHEN a door is drawn on the sheet THEN it SHALL carry a leaf line and a swing
   arc whose hinge sits on the room side.
2. WHEN the camera looks through a door in the walkthrough THEN a lintel SHALL
   be rendered above the opening.
3. WHEN a door belongs to no room THEN the sheet SHALL still render it.

### Requirement 5: Furnishing and apparitions

**User Story:** As a visitor, I want each room to say what it is for, so that the
house reads as inhabited and then abandoned.

#### Acceptance Criteria

1. WHEN a room is typed THEN its furniture SHALL be drawn from that type's list.
2. WHEN a prop is placed THEN it SHALL lie inside its room and not block a door.
3. WHEN a ghost is placed THEN it SHALL stand inside its room.
4. WHEN a manor has a crypt THEN the crypt SHALL hold at least two ghosts.

### Requirement 6: The survey sheet

**User Story:** As a visitor, I want a drawing I could pin to a wall, so that the
manor feels like a real place with a paper trail.

#### Acceptance Criteria

1. WHEN the blueprint renders THEN it SHALL be a single self-contained SVG with
   no external assets.
2. WHEN a room is hovered THEN the sheet SHALL report its name, epithet, area
   and ghost count.
3. WHEN a room is clicked THEN the record panel SHALL select it.
4. WHEN the sheet is exported THEN the file SHALL open outside the app.

### Requirement 7: The walkthrough

**User Story:** As a visitor, I want to walk the halls, so that the plan becomes
a place.

#### Acceptance Criteria

1. WHEN the walkthrough starts THEN the camera SHALL spawn in the entrance room
   facing a door.
2. WHEN the visitor moves THEN collision SHALL prevent walking through walls and
   solid furniture.
3. WHEN the visitor enters a room THEN the room name and epithet SHALL appear.
4. WHEN a ghost is within four tiles THEN a whisper SHALL name it.
5. WHEN the frame budget is exceeded THEN the renderer SHALL reduce its internal
   resolution rather than drop frames.

### Requirement 8: Sharing

**User Story:** As a visitor, I want to link to a manor, so that the thing I made
still exists tomorrow.

#### Acceptance Criteria

1. WHEN the URL carries `?seed=` THEN the app SHALL raise that manor on load.
2. WHEN the URL carries `?view=walk` THEN the app SHALL open the walkthrough.
3. WHEN the seed changes THEN the URL SHALL be updated without a reload.

### Requirement 9: Reachable by everyone

**User Story:** As a visitor on a laptop, a phone, or with reduced motion, I want
the app to work.

#### Acceptance Criteria

1. WHEN the viewport is under 760 px THEN the layout SHALL stack without
   horizontal scrolling.
2. WHEN the visitor prefers reduced motion THEN room animations SHALL be
   suppressed.
3. WHEN a touch device is detected THEN a hold-to-walk control SHALL be shown.
4. WHEN the audio is not explicitly enabled THEN no sound SHALL play.

### Requirement 10: No external assets

**User Story:** As the author, I want the repository to stay small and honest, so
that the visual identity lives in the code.

#### Acceptance Criteria

1. WHEN the project is built THEN the bundle SHALL contain no image files.
2. WHEN the app boots THEN every texture and sprite SHALL be painted at runtime.
3. WHEN the build completes THEN the JavaScript payload SHALL stay under 100 kB
   before gzip.
