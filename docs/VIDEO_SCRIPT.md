# Demo video script

Target 2:50. Judges are not required to watch past 3:00, so the last frame should
be the closing card, not a sentence being finished.

**Before recording**

- `npm run build && npm run preview` — record against the production build, not
  the dev server, so no HMR badge is in shot.
- Browser at 1440 × 900, bookmarks bar hidden, one tab, notifications off.
- Seed the app at `?seed=ash-veil-347` so the opening image is the good manor.
- Record at 30 fps, 1080p. Do not add music over the voiceover; the app's own
  ambience is part of the demo and it is off by default.
- Keep the mouse still unless you are pointing at something.

---

## 0:00 – 0:12 · Cold open

**Screen** The survey sheet, still. No cursor. Let it sit for three seconds.

**VO** "This is a house that does not exist. It was made from a word."

---

## 0:12 – 0:30 · What it is

**Screen** Cut to the seed field. Type `mourning-hollow`, press Enter. The sheet
re-draws; rooms fade in one after another.

**VO** "Hollow Manor turns any seed into a haunted house. Rooms, corridors, doors,
furniture, and the people who did not leave. The same seed always raises the same
house, on any machine — it is a pure function from a string to a floor plan."

---

## 0:30 – 1:05 · The drawing

**Screen** Hover three rooms slowly: the crypt, the library, a bedroom. The
tooltip follows. Click the library — the record panel selects it. Point at the
title strip.

**VO** "Every manor comes with a survey sheet. Wall bands, door swings, a tint per
room type, ghost marks, a scale bar, and the title block a surveyor would have
filled in: the address, the year it was raised, and the year it was abandoned.
Hover a room to read its record. Click it to pin it."

**Screen** Click the "Kiroween" featured chip. A different manor.

**VO** "Different seed, different house. Same rules."

---

## 1:05 – 1:55 · The walkthrough

**Screen** Switch to Walkthrough. Click to enter. Walk forward with W. Turn with
the mouse into a room. The room name fades in at the top.

**VO** "Then step inside. This is the same grid, rendered in first person — walls,
floor and furniture, with a lantern that never quite reaches the corners."

**Screen** Walk toward a ghost until the whisper appears.

**VO** "Get close to one of the residents and it introduces itself by the job it
used to do."

**Screen** Open the room index, press Visit on the Ballroom. You appear there.
Look around; the candelabra and chairs are visible.

**VO** "The room index doubles as a way to travel. Pick a room, and you are
standing in it."

**Screen** Press Esc, then click the minimap area.

**VO** "W A S D to walk, mouse to look, Esc to let go."

---

## 1:55 – 2:25 · How it is built

**Screen** Cut to the browser showing `kiro/specs/hollow-manor/design.md`, scrolled
to the ten properties table. Then a quick cut to `src/core/generator.ts` around
the subdivision.

**VO** "The spec came first. Ten correctness properties — determinism, no
overlapping rooms, every room reachable — and each one is a property test, not a
hand-picked example."

**Screen** Terminal: `npm test`. Eleven tests pass in two seconds.

**VO** "The reachability test flood-fills the generated grid from the entrance. It
is the reason no manor has a sealed room."

---

## 2:25 – 2:45 · Kiro

**Screen** Sidebar of the editor: `kiro/` expanded — specs, steering, hooks,
agents. Open one hook file. Then show a Kiro session writing a task, briefly.

**VO** "Built spec-first in Kiro: requirements in EARS form, a design that turns
them into properties, tasks that reference the requirement they satisfy. Steering
documents for voice and constraints, hooks that run the type check and the tests,
and a reviewer agent that has to answer with a failing seed or admit it could not
break the build."

---

## 2:45 – 2:55 · Close

**Screen** Back to the app, sheet view, `?seed=ash-veil-347`. Cursor moves to the
seed field, types one character, stops.

**VO** "Hollow Manor. Type a word, raise a house."

**Screen** Closing card, 3 seconds: project name, demo URL, repo URL.

---

## Shot list for the editor

| # | Length | Content |
| --- | --- | --- |
| 1 | 12 s | Static sheet |
| 2 | 18 s | Seed typed, re-render |
| 3 | 35 s | Hover, click, featured seeds |
| 4 | 50 s | Walkthrough: walk, room banner, whisper, visit |
| 5 | 30 s | Design doc, generator code, `npm test` |
| 6 | 20 s | `kiro/` folder, hook file, Kiro session |
| 7 | 10 s | Closing card |

Total 2:55 with cuts.

## If it runs long

Cut in this order: the featured-seed chip, the room-index visit, the code scroll.
Never cut the ghost whisper or the test run — those are the two moments that prove
the project works.
