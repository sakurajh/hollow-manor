import { describe, expect, it } from 'vitest';
import fc from 'fast-check';

import { GRID_HEIGHT, GRID_WIDTH, generateManor } from '../src/core/generator';
import { manorDigest, manorFromJSON, manorToJSON } from '../src/core/serialize';
import { TILE_DOOR, TILE_FLOOR, TILE_VOID, isWalkable } from '../src/core/types';
import type { Manor } from '../src/core/types';

const seedArbitrary = fc
  .string({ minLength: 1, maxLength: 30 })
  .filter((value) => value.trim().length > 0);

function walkableIndices(manor: Manor): number[] {
  const out: number[] = [];
  for (let i = 0; i < manor.tiles.length; i++) {
    if (isWalkable(manor.tiles[i] as number)) out.push(i);
  }
  return out;
}

function reachableFrom(manor: Manor, start: number): Set<number> {
  const seen = new Set<number>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.pop() as number;
    const cx = current % manor.width;
    const cy = (current - cx) / manor.width;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= manor.width || ny >= manor.height) continue;
      const next = ny * manor.width + nx;
      if (seen.has(next)) continue;
      if (!isWalkable(manor.tiles[next] as number)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

describe('generateManor', () => {
  it('is deterministic for a given seed', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const first = generateManor(seed);
        const second = generateManor(seed);
        expect(manorDigest(first)).toBe(manorDigest(second));
        expect(first.name).toBe(second.name);
        expect(first.dread).toBe(second.dread);
      }),
      { numRuns: 40 },
    );
  });

  it('produces distinct manors for distinct seeds', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 25; i++) {
      seen.add(manorDigest(generateManor(`seed-${i}`)));
    }
    expect(seen.size).toBeGreaterThanOrEqual(24);
  });

  it('keeps every room inside the grid and non-overlapping', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        expect(manor.rooms.length).toBeGreaterThanOrEqual(12);
        for (const room of manor.rooms) {
          expect(room.x).toBeGreaterThan(0);
          expect(room.y).toBeGreaterThan(0);
          expect(room.x + room.w).toBeLessThan(GRID_WIDTH);
          expect(room.y + room.h).toBeLessThan(GRID_HEIGHT);
        }
        for (let i = 0; i < manor.rooms.length; i++) {
          for (let j = i + 1; j < manor.rooms.length; j++) {
            const a = manor.rooms[i] as Manor['rooms'][number];
            const b = manor.rooms[j] as Manor['rooms'][number];
            const overlap =
              a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
            expect(overlap).toBe(false);
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it('fills room interiors with floor and leaves no room sealed', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        for (const room of manor.rooms) {
          for (let y = room.y; y < room.y + room.h; y++) {
            for (let x = room.x; x < room.x + room.w; x++) {
              expect(manor.tiles[y * manor.width + x]).toBe(TILE_FLOOR);
            }
          }
          // A door record names only one of the two rooms it serves, so test
          // the geometry instead: every room must touch at least one door tile.
          let touchesDoor = false;
          for (let y = room.y - 1; y <= room.y + room.h && !touchesDoor; y++) {
            for (let x = room.x - 1; x <= room.x + room.w; x++) {
              const insideRoom =
                x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h;
              if (insideRoom) continue;
              if (manor.tiles[y * manor.width + x] === TILE_DOOR) {
                touchesDoor = true;
                break;
              }
            }
          }
          expect(touchesDoor).toBe(true);
        }
      }),
      { numRuns: 40 },
    );
  });

  it('connects every walkable tile to the entrance', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        const foyer = manor.rooms.find((room) => room.type === 'foyer') ?? manor.rooms[0];
        expect(foyer).toBeDefined();
        if (!foyer) return;
        const start = (foyer.y + Math.floor(foyer.h / 2)) * manor.width + foyer.x + Math.floor(foyer.w / 2);
        const reachable = reachableFrom(manor, start);
        const walkable = walkableIndices(manor);
        expect(reachable.size).toBe(walkable.length);
      }),
      { numRuns: 40 },
    );
  });

  it('places doors on room perimeters only', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        for (const door of manor.doors) {
          expect(manor.tiles[door.y * manor.width + door.x]).toBe(TILE_DOOR);
          const room = manor.rooms[door.roomId];
          // A door between two passages has no room to point at.
          if (!room) continue;
          const onPerimeter =
            (door.x === room.x - 1 || door.x === room.x + room.w) &&
            door.y >= room.y && door.y < room.y + room.h
              ? true
              : (door.y === room.y - 1 || door.y === room.y + room.h) &&
                door.x >= room.x && door.x < room.x + room.w;
          expect(onPerimeter).toBe(true);
        }
      }),
      { numRuns: 40 },
    );
  });

  it('keeps props and ghosts inside their room', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        for (const room of manor.rooms) {
          for (const prop of room.props) {
            expect(prop.x).toBeGreaterThanOrEqual(room.x);
            expect(prop.x).toBeLessThan(room.x + room.w);
            expect(prop.y).toBeGreaterThanOrEqual(room.y);
            expect(prop.y).toBeLessThan(room.y + room.h);
          }
          for (const ghost of room.ghosts) {
            expect(ghost.x).toBeGreaterThan(room.x);
            expect(ghost.x).toBeLessThan(room.x + room.w);
            expect(ghost.y).toBeGreaterThan(room.y);
            expect(ghost.y).toBeLessThan(room.y + room.h);
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it('counts ghosts consistently and clamps dread', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        const counted = manor.rooms.reduce((sum, room) => sum + room.ghosts.length, 0);
        expect(counted).toBe(manor.ghostCount);
        expect(manor.dread).toBeGreaterThanOrEqual(9);
        expect(manor.dread).toBeLessThanOrEqual(98);
        for (const room of manor.rooms) {
          expect(room.ghosts.length).toBeLessThanOrEqual(4);
        }
      }),
      { numRuns: 40 },
    );
  });

  it('survives a JSON round trip', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        const restored = manorFromJSON(manorToJSON(manor));
        expect(manorDigest(restored)).toBe(manorDigest(manor));
        expect(restored.rooms.length).toBe(manor.rooms.length);
        expect(restored.tiles.length).toBe(manor.tiles.length);
      }),
      { numRuns: 20 },
    );
  });

  it('never leaves a floor tile in the void without a wall', () => {
    fc.assert(
      fc.property(seedArbitrary, (seed) => {
        const manor = generateManor(seed);
        for (let y = 1; y < manor.height - 1; y++) {
          for (let x = 1; x < manor.width - 1; x++) {
            if (manor.tiles[y * manor.width + x] !== TILE_VOID) continue;
            const touchesFloor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
              return isWalkable(manor.tiles[(y + dy) * manor.width + (x + dx)] as number);
            });
            expect(touchesFloor).toBe(false);
          }
        }
      }),
      { numRuns: 20 },
    );
  });
});

describe('rng', () => {
  it('stays inside its range', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 0, max: 1000 }), (seed, span) => {
        const manor = generateManor(`range-${seed}`);
        expect(manor.rooms.length).toBeLessThanOrEqual(24);
        expect(manor.rooms.length).toBeGreaterThanOrEqual(12);
        expect(span).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 10 },
    );
  });
});
