# Tech steering

## Stack

- TypeScript in `strict` mode, targeting ES2022.
- Vite for the dev server and the production build.
- Vitest + fast-check for the property tests.
- No runtime dependencies. If a feature needs a library, write the library.

## Commands

```bash
npm run dev        # dev server on :5173
npm run build      # type check, then build to dist/
npm run typecheck  # tsc --noEmit
npm test           # property tests, once
npm run shots      # rewrite docs/screenshots from a running dev server
npm run kiro:link  # mirror kiro/ -> .kiro/ for the IDE
```

## Hard constraints

1. **Generation is pure.** `src/core/generator.ts` must not touch the DOM, the
   clock, or `Math.random`. Given a seed it returns the same manor on any machine.
2. **The grid is the truth.** Both renderers read `manor.tiles` and
   `manor.roomOf`. Neither may keep its own geometry.
3. **No binary assets.** Textures and sprites are painted into canvases at boot.
   `dist/` must contain no image files.
4. **The core layer runs in Node.** Tests import `src/core/*` directly; any DOM
   reference there is a bug.
5. **No layout thrash in the render loop.** Measure on resize, not per frame.

## Conventions

- Named exports, no default exports except config files.
- `type` imports for type-only symbols.
- Comments explain *why*, never *what*. A comment that restates the next line is
  deleted.
- Errors are not swallowed. If a canvas context is missing, throw: there is no
  meaningful fallback and a silent failure is worse than a visible one.
- Numbers that a reader would question get a named constant with a reason.

## Performance rules

- The renderer works in a fixed internal resolution (≤ 960 px wide) and lets CSS
  scale the result. Change the scale, not the algorithm, when frames get long.
- Per-frame allocations are the enemy: buffers, gradients and texture mips are
  built once and reused.
- Anything that touches every tile at boot is allowed to be linear. Anything that
  touches every tile per frame is not.

## Testing rules

- Every invariant in `design.md` has a property test. A new invariant without a
  test is a comment, not a property.
- Generators are tested with `fast-check`, not with three hand-picked seeds.
- When a property fails, the seed is part of the failure output and must be kept
  in the test as a regression case.
