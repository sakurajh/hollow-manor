# Submission pack

Copy for every field on the Devpost form, in the order the form asks for it.
Anything in `[[double brackets]]` is yours to fill in — it is either a fact only
you know or a URL that does not exist yet.

---

## Project overview

**Project name**

```
Hollow Manor
```

**Elevator pitch** (200 character limit)

```
Every seed raises a different haunted house: rooms divided by real walls, doors knocked through them, furniture, ghosts — then walk it in first person. No assets, no server, 25 kB.
```

**Thumbnail / gallery**

Use `docs/screenshots/hero.jpg` first, then `walkthrough-ballroom.jpg`,
`blueprint-kiroween.jpg`, `walkthrough-corridor.jpg`. The gallery wants a 3:2
ratio at 8 MB max, so crop the 16:10 shots to 3:2 rather than uploading as-is.
The full set lives in `docs/screenshots/`.

---

## Project story

Paste `docs/PROJECT_STORY.md` into the "About the project" field. It is already
Markdown with the headings the form's example uses.

**Built with** (25 tags max)

```
typescript, vite, canvas, svg, web-audio, vitest, fast-check, kiro,
spec-driven-development, property-based-testing, procedural-generation,
raycasting, github-actions
```

**Try it out links**

```
https://hollow-manor.app.workbuddy.host/?sharecode=N4QABNXE3Z
https://github.com/sakurajh/hollow-manor
```

**Demo video URL** — see `docs/VIDEO_SCRIPT.md`. YouTube, public or unlisted, under
three minutes, showing the project working and showing Kiro being used.

---

## Additional info

**Category** — pick the single category from the form's list that matches an app
or game entry. The options are only visible on the live form; this project is a
web app/game, so choose accordingly rather than guessing a label.

**Public GitHub repo URL**

```
https://github.com/sakurajh/hollow-manor
```

Checklist before you submit, because judges check these:

- The repository is public and the MIT licence is visible in the About section.
- `kiro/` is committed at the repository root and is **not** in `.gitignore`
  (`.gitignore` only excludes `.kiro/`, the mirrored copy).
- The demo link opens without a login.

**URL to a working demo / hosted application**

```
https://hollow-manor.app.workbuddy.host/?sharecode=N4QABNXE3Z
```

**Testing instructions or credentials**

```
No login and no credentials — the app is a static site.

1. Open the demo link. A manor is generated from a random seed on load.
2. Type any word into the seed field and press "Raise the manor" — for example:
   ash-veil-347, kiroween-2026, mourning-hollow.
3. Hover a room on the sheet to read its record; click it to pin it.
4. Switch to "Walkthrough", click the canvas, and walk with W A S D. Mouse looks,
   Shift runs, Esc releases the pointer.
5. In the right-hand panel, open "Room index" and press "Visit" on any room to
   teleport there in the walkthrough.
6. The same seed always produces the same manor, so a link with ?seed=... is
   reproducible. Try ?seed=ash-veil-347&view=walk.
```

**How the project meets the main technology requirement**

```
Hollow Manor is built spec-first in Kiro, and every Kiro product in the list has
a job in the repository you can open and check.

SPECS — kiro/specs/hollow-manor/
requirements.md was written before the code, in EARS form, with numbered
acceptance criteria ("WHEN the same seed is supplied twice THEN the system SHALL
produce identical room rectangles..."). design.md turns those criteria into ten
correctness properties and chooses data structures that make them cheap to check.
tasks.md is the actual order of work, with every task referencing the requirement
it satisfies.

STEERING — kiro/steering/
Three short documents read on every turn: product.md (voice and non-goals — dry
county-surveyor tone, no jump scares, no LLM at runtime), tech.md (the hard
constraints: generation must be pure, the tile grid is the only source of truth,
no binary assets) and structure.md (which layer may import which). Keeping them
short was deliberate: they are context, not documentation.

HOOKS — kiro/hooks/
Four agent hooks do the boring verification. typecheck-on-save.kiro.hook runs the
strict TypeScript check on every source edit; property-tests.kiro.hook runs the
generator's invariants whenever generation, the RNG or the serialiser changes;
refresh-screenshots.kiro.hook asks the agent to rebuild the README screenshots
when a renderer file changes, so the images cannot drift from the code;
verify.kiro.hook is one command that runs type check, tests and a production build
before a commit.

CUSTOM AGENTS — kiro/agents/
generator-reviewer.md is a reviewer that only argues about determinism,
reachability and bounds, and has to answer with a failing seed or an explicit "I
could not break it". render-critic.md reviews the screenshots as images — label
legibility, sheet framing, texture seams — rather than reviewing code.

PBT — tests/generator.test.ts
The ten properties from design.md are property tests with fast-check, generated
over arbitrary seed strings rather than hand-picked fixtures. The important one
flood-fills the generated grid from the entrance and asserts that every walkable
tile is reachable. That test is why no room in any manor is ever sealed.

MCP — kiro/settings/mcp.json
Playwright over MCP, used to drive the real UI while checking rendering: open a
seed, click through the room index, walk into a room, screenshot the result.

The result is a pure function from a string to a manor, two renderers that read
the same tile grid, and a test suite that checks the invariants rather than the
output.
```

**Pre-existing code disclosure**

```
No pre-existing project code, boilerplate, starter kit or template was used for
the app itself. The project started from an empty folder and the standard Vite
TypeScript scaffold (index.html, tsconfig, vite.config.ts), which is a build tool
template, not application code.

All generation, rendering and UI code in src/ was written for this project. All
textures, sprites and the survey sheet are generated at runtime from code in
src/render/ — there are no image assets in the repository.

Third-party code is limited to development tooling: Vite (build), Vitest (test
runner), fast-check (property test generator) and playwright-core (screenshot
rig). There are no runtime dependencies; `npm ls --omit=dev` is empty.
```

---

## Bonus prizes

Only claim the ones that genuinely apply.

**Best Kiro Crew** — if you enter this, the form asks for the repo URL and a
description of the app's features:

```
https://github.com/sakurajh/hollow-manor

Hollow Manor turns any seed string into a complete haunted house and shows it two
ways: as an architectural survey sheet (SVG, exportable) and as a first-person
walkthrough (grid raycaster on a 2D canvas). The generator subdivides a footprint
with BSP so rooms share load-bearing walls, peels off two-tile passages, rolls a
door per shared wall and repairs connectivity with union-find. Rooms are typed by
area and position and furnished from per-type tables; ghosts are budgeted per room
and named from a period lexicon. The app has zero runtime dependencies and no
image files: every wall, floor, prop and ghost is painted into a canvas at boot.
Ten property tests generated with fast-check cover determinism, room bounds,
reachability, door placement and serialisation round-trips.
```

**Social Blitz** — the post URL must start with `#KiroweenHackathon26`.

**Best Blog** — the post must be about Kiro and published during the submission
period. `docs/PROJECT_STORY.md` is a reasonable starting draft, but a blog post
should be about the process (spec-first, the three generator rewrites, what
property tests caught), not a product description.

**Startup / Student / Ghost of Kiroween Past** — only if they apply to you; the
form asks for LinkedIn, student email, year and school, or your 2025 registration.

---

## About you

**Submitter type** — individual or team, whichever is true.
**Country of residence** — [[your country]] (the eligible-jurisdiction list is on
the form).
**AWS employee** — no (a yes answer disqualifies).
**How much did this hackathon help you develop new skills** and **how likely are
you to use Kiro again** — answer honestly; both are dropdowns, not scored.

---

## Last checks before you press submit

- [ ] Repo is public, MIT licence visible in the About section
- [ ] `kiro/` is at the repo root and tracked by git (`git ls-files kiro | head`)
- [ ] Demo URL opens in a private window with no login
- [ ] Video is public, under 3:00, and shows the app working *and* Kiro being used
- [ ] Gallery images are 3:2 and under 8 MB each
- [ ] Every required field has an answer — the form marks them with a red asterisk
