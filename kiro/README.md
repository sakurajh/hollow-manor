# Kiro workspace

This directory is the project's Kiro workspace, committed at the repository root
because the Kiroween submission rules ask for a visible `kiro/` folder.

Kiro itself reads `.kiro/` (with a dot). To reopen the project in the IDE and
have the spec session, steering documents, hooks and agents load:

```bash
npm run kiro:link   # mirrors kiro/ -> .kiro/
```

`.kiro/` is git-ignored, so there is exactly one copy of every document and no
drift between the two.

## What is in here

| Path | Purpose |
| --- | --- |
| `specs/hollow-manor/requirements.md` | What the manor must do, in EARS form |
| `specs/hollow-manor/design.md` | Architecture, algorithms and the correctness properties |
| `specs/hollow-manor/tasks.md` | The task list the build was driven from |
| `steering/product.md` | Voice, audience, non-goals |
| `steering/tech.md` | Stack, commands, hard constraints |
| `steering/structure.md` | Where code lives and why |
| `hooks/` | Agent hooks that run type checks and tests |
| `agents/` | Custom agents used while building |
| `settings/mcp.json` | MCP servers available to the agent |

## How the spec was used

1. `requirements.md` was written before any code. Each acceptance criterion is
   phrased so it can become a test.
2. `design.md` turned those criteria into ten correctness properties, then chose
   data structures that make the properties cheap to check.
3. `tasks.md` was worked top to bottom; the boxes are the actual order of work.
4. Steering documents were kept short on purpose — they are read on every turn,
   so they describe constraints, not tutorials.

The ten properties in `design.md` map one-to-one onto `tests/generator.test.ts`.
If a change breaks a property, CI fails before the blueprint can lie about it.
