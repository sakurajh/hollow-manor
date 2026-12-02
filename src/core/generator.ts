/**
 * Manor generation.
 *
 * The house is built the way a building actually is: a footprint is subdivided
 * into rooms by load-bearing walls, and doors are knocked through those walls.
 * Concretely:
 *
 *   1. BSP subdivision of a rectangular footprint. Every split places a
 *      one-tile wall, so neighbouring rooms share it. A split occasionally
 *      peels off a two-tile strip instead of a room — that strip becomes a
 *      passage, which is where the corridors come from.
 *   2. A couple of edge rooms are removed, leaving notches in the silhouette
 *      so the plan does not read as a perfect rectangle.
 *   3. Doors are cut into the shared walls, with passages almost always open.
 *      A union-find pass guarantees that every room can be reached.
 *   4. Walls are derived from the floor plan, then rooms are typed by area and
 *      position, furnished, and given their ghosts.
 *
 * Every decision draws from the seeded Rng, so a seed always yields the same
 * manor. This is the property the test suite leans on hardest.
 */

import {
  FATES, FIRST_NAMES, GHOST_EPITHETS, GHOST_KINDS, ROOM_TYPES, ROOM_TYPE_BY_ID,
  SURNAMES, manorAddress, manorName,
} from './lexicon';
import { Rng, hashSeed } from './rng';
import {
  type Door, type Ghost, type Manor, type Prop, type PropKind, type Room,
  type RoomTypeId, TILE_DOOR, TILE_FLOOR, TILE_VOID, TILE_WALL,
} from './types';

export const GRID_WIDTH = 54;
export const GRID_HEIGHT = 38;
export const TILE_METRES = 1;

const MIN_ROOM = 4;
const FOOTPRINT = { x: 4, y: 3, w: 46, h: 32 };

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Leaf extends Rect {
  passage: boolean;
}

const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

/* ---------------------------------------------------------------- geometry */

/** The one-tile wall cells that separate two rects, if they are adjacent. */
function sharedWalls(a: Rect, b: Rect): number[] {
  const cells: number[] = [];
  if (a.x + a.w + 1 === b.x) {
    const y0 = Math.max(a.y, b.y);
    const y1 = Math.min(a.y + a.h, b.y + b.h);
    for (let y = y0; y < y1; y++) cells.push(y * GRID_WIDTH + a.x + a.w);
  } else if (b.x + b.w + 1 === a.x) {
    const y0 = Math.max(a.y, b.y);
    const y1 = Math.min(a.y + a.h, b.y + b.h);
    for (let y = y0; y < y1; y++) cells.push(y * GRID_WIDTH + b.x + b.w);
  } else if (a.y + a.h + 1 === b.y) {
    const x0 = Math.max(a.x, b.x);
    const x1 = Math.min(a.x + a.w, b.x + b.w);
    for (let x = x0; x < x1; x++) cells.push((a.y + a.h) * GRID_WIDTH + x);
  } else if (b.y + b.h + 1 === a.y) {
    const x0 = Math.max(a.x, b.x);
    const x1 = Math.min(a.x + a.w, b.x + b.w);
    for (let x = x0; x < x1; x++) cells.push((b.y + b.h) * GRID_WIDTH + x);
  }
  return cells;
}

function canSplit(leaf: Leaf): boolean {
  return leaf.w >= MIN_ROOM * 2 + 1 || leaf.h >= MIN_ROOM * 2 + 1;
}

/** Cuts a leaf at `pos` (a wall cell), returning the two halves. */
function splitAt(leaf: Leaf, horizontal: boolean, pos: number): [Leaf, Leaf] {
  if (horizontal) {
    return [
      { ...leaf, h: pos },
      { ...leaf, y: leaf.y + pos + 1, h: leaf.h - pos - 1 },
    ];
  }
  return [
    { ...leaf, w: pos },
    { ...leaf, x: leaf.x + pos + 1, w: leaf.w - pos - 1 },
  ];
}

function splitLeaf(leaf: Leaf, rng: Rng, allowPassage: boolean): [Leaf, Leaf] | null {
  const canH = leaf.h >= MIN_ROOM * 2 + 1;
  const canV = leaf.w >= MIN_ROOM * 2 + 1;
  if (!canH && !canV) return null;

  let horizontal: boolean;
  if (canH && canV) {
    const longer = leaf.w === leaf.h ? rng.bool() : leaf.w > leaf.h;
    horizontal = rng.bool(0.75) ? !longer : longer;
  } else {
    horizontal = canH;
  }

  const size = horizontal ? leaf.h : leaf.w;

  // Peel off a passage: a thin strip that spans the whole split.
  if (allowPassage && size >= MIN_ROOM + 5 && leaf.w * leaf.h >= 130 && rng.bool(0.34)) {
    const thickness = rng.int(2, 3);
    if (size - thickness - 1 >= MIN_ROOM) {
      const atStart = rng.bool();
      const pos = atStart ? thickness : size - thickness - 1;
      const [first, second] = splitAt(leaf, horizontal, pos);
      const strip = atStart ? first : second;
      strip.passage = true;
      return [first, second];
    }
  }

  const pos = rng.int(MIN_ROOM, size - MIN_ROOM - 1);
  return splitAt(leaf, horizontal, pos);
}

function subdivide(rng: Rng, targetLeaves: number): Leaf[] {
  let leaves: Leaf[] = [{ ...FOOTPRINT, passage: false }];
  let passages = 0;
  let guard = 0;

  while (leaves.length < targetLeaves && guard < 160) {
    guard++;
    const splittable = leaves.filter(canSplit);
    if (splittable.length === 0) break;
    splittable.sort((a, b) => b.w * b.h - a.w * a.h);
    // Bias towards the largest leaf, but not always: uniform picking produces
    // more variety in room sizes.
    const leaf = rng.bool(0.7) ? (splittable[0] as Leaf) : rng.pick(splittable);
    const result = splitLeaf(leaf, rng, passages < 3);
    if (!result) continue;
    if (result[0].passage || result[1].passage) passages++;
    const index = leaves.indexOf(leaf);
    leaves.splice(index, 1, result[0], result[1]);
  }

  return leaves;
}

/**
 * Knock out a couple of edge rooms so the silhouette has notches. A removal is
 * refused if it would leave any remaining leaf without a neighbour.
 */
function removeEdgeRooms(leaves: Leaf[], rng: Rng): Leaf[] {
  let result = leaves.slice();
  const attempts = rng.int(0, 2);

  for (let i = 0; i < attempts; i++) {
    const candidates = result.filter((leaf) => {
      if (leaf.passage) return false;
      const onEdge =
        leaf.x === FOOTPRINT.x
        || leaf.y === FOOTPRINT.y
        || leaf.x + leaf.w === FOOTPRINT.x + FOOTPRINT.w
        || leaf.y + leaf.h === FOOTPRINT.y + FOOTPRINT.h;
      return onEdge;
    });
    if (candidates.length <= 1) break;

    const victim = rng.pick(candidates);
    const remaining = result.filter((leaf) => leaf !== victim);
    const orphans = remaining.some((leaf) => {
      return !remaining.some((other) => other !== leaf && sharedWalls(leaf, other).length > 0);
    });
    if (orphans) continue;
    result = remaining;
  }

  return result;
}

/* ------------------------------------------------------------------- setup */

function carveFloors(leaves: Leaf[]): Uint8Array {
  const tiles = new Uint8Array(GRID_WIDTH * GRID_HEIGHT);
  for (const leaf of leaves) {
    for (let y = leaf.y; y < leaf.y + leaf.h; y++) {
      for (let x = leaf.x; x < leaf.x + leaf.w; x++) {
        tiles[y * GRID_WIDTH + x] = TILE_FLOOR;
      }
    }
  }
  return tiles;
}

interface Adjacency {
  a: number;
  b: number;
  cells: number[];
}

function findAdjacencies(leaves: Leaf[]): Adjacency[] {
  const list: Adjacency[] = [];
  for (let i = 0; i < leaves.length; i++) {
    for (let j = i + 1; j < leaves.length; j++) {
      const cells = sharedWalls(leaves[i] as Leaf, leaves[j] as Leaf);
      if (cells.length >= 2) list.push({ a: i, b: j, cells });
    }
  }
  return list;
}

class UnionFind {
  private readonly parent: number[];

  constructor(size: number) {
    this.parent = Array.from({ length: size }, (_, index) => index);
  }

  find(value: number): number {
    let root = value;
    while (this.parent[root] !== root) root = this.parent[root] as number;
    let current = value;
    while (this.parent[current] !== current) {
      const next = this.parent[current] as number;
      this.parent[current] = root;
      current = next;
    }
    return root;
  }

  union(a: number, b: number): void {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA !== rootB) this.parent[rootA] = rootB;
  }
}

interface DoorPlan {
  doors: Door[];
  opened: number[];
}

/**
 * Cut doors into shared walls. Passages stay almost entirely open; rooms get a
 * door about half the time. After the random pass, any remaining disconnected
 * group is joined to the rest so the walkthrough is always fully explorable.
 */
function placeDoors(leaves: Leaf[], tiles: Uint8Array, rng: Rng): DoorPlan {
  const adjacencies = findAdjacencies(leaves);
  const union = new UnionFind(leaves.length);
  const doors: Door[] = [];
  const opened = new Set<number>();
  const usedCells = new Set<number>();

  const open = (edge: Adjacency): boolean => {
    const options = edge.cells.filter((cell) => !usedCells.has(cell) && tiles[cell] === TILE_VOID);
    if (options.length === 0) return false;
    const cell = rng.pick(options);
    usedCells.add(cell);
    tiles[cell] = TILE_DOOR;
    const x = cell % GRID_WIDTH;
    const y = (cell - x) / GRID_WIDTH;
    doors.push({ x, y, roomId: edge.a }, { x, y, roomId: edge.b });
    opened.add(edge.a * 1000 + edge.b);
    union.union(edge.a, edge.b);
    return true;
  };

  for (const edge of adjacencies) {
    const a = leaves[edge.a] as Leaf;
    const b = leaves[edge.b] as Leaf;
    const threshold = a.passage || b.passage ? 0.95 : 0.46;
    if (rng.next() < threshold) open(edge);
  }

  // Join whatever is left over. Sorting by wall length keeps the extra doors on
  // the widest shared walls, which is where a builder would put them anyway.
  const leftover = adjacencies
    .slice()
    .sort((x, y) => y.cells.length - x.cells.length);
  let guard = 0;
  while (guard < leaves.length * 2) {
    guard++;
    const roots = new Set(leaves.map((_, index) => union.find(index)));
    if (roots.size <= 1) break;
    const bridge = leftover.find((edge) => union.find(edge.a) !== union.find(edge.b) && !opened.has(edge.a * 1000 + edge.b));
    if (!bridge) break;
    open(bridge);
  }

  return { doors, opened: [...opened] };
}

/** Voids that are walled in on every side would read as holes in the plan. */
function sealEnclosedVoids(tiles: Uint8Array): void {
  const seen = new Uint8Array(tiles.length);
  const queue: number[] = [];

  const visit = (index: number) => {
    if (tiles[index] !== TILE_VOID || seen[index] === 1) return;
    seen[index] = 1;
    queue.push(index);
  };

  for (let x = 0; x < GRID_WIDTH; x++) {
    visit(x);
    visit((GRID_HEIGHT - 1) * GRID_WIDTH + x);
  }
  for (let y = 0; y < GRID_HEIGHT; y++) {
    visit(y * GRID_WIDTH);
    visit(y * GRID_WIDTH + GRID_WIDTH - 1);
  }

  while (queue.length > 0) {
    const current = queue.pop() as number;
    const cx = current % GRID_WIDTH;
    const cy = (current - cx) / GRID_WIDTH;
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_WIDTH || ny >= GRID_HEIGHT) continue;
      visit(ny * GRID_WIDTH + nx);
    }
  }

  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === TILE_VOID && seen[i] === 0) tiles[i] = TILE_WALL;
  }
}

function buildWalls(tiles: Uint8Array): void {
  const snapshot = tiles.slice();
  for (let y = 0; y < GRID_HEIGHT; y++) {
    for (let x = 0; x < GRID_WIDTH; x++) {
      const index = y * GRID_WIDTH + x;
      if (snapshot[index] !== TILE_VOID) continue;
      let touchesFloor = false;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= GRID_WIDTH || ny >= GRID_HEIGHT) continue;
        const neighbour = snapshot[ny * GRID_WIDTH + nx];
        if (neighbour === TILE_FLOOR || neighbour === TILE_DOOR) {
          touchesFloor = true;
          break;
        }
      }
      if (touchesFloor) tiles[index] = TILE_WALL;
    }
  }
}

/* ------------------------------------------------------------------ typing */

const ROMAN = ['II', 'III', 'IV', 'V', 'VI'];

function assignTypes(rects: Rect[], rng: Rng): RoomTypeId[] {
  const count = rects.length;
  const types: RoomTypeId[] = new Array(count).fill('parlor');
  if (count === 0) return types;

  const byArea = rects
    .map((rect, index) => ({ index, area: rect.w * rect.h }))
    .sort((a, b) => b.area - a.area);

  const south = rects
    .map((rect, index) => ({ index, cy: rect.y + rect.h / 2, cx: rect.x + rect.w / 2 }))
    .sort((a, b) => b.cy - a.cy || a.cx - b.cx)[0];

  const foyerIndex = south ? south.index : 0;
  types[foyerIndex] = 'foyer';

  const largest = byArea.find((entry) => entry.index !== foyerIndex);
  if (largest) types[largest.index] = largest.area >= 80 ? 'ballroom' : 'gallery';

  const smallest = [...byArea]
    .reverse()
    .find((entry) => entry.index !== foyerIndex && entry.index !== largest?.index);
  if (smallest) types[smallest.index] = 'crypt';

  const assigned = new Set<RoomTypeId>();
  for (const type of types) assigned.add(type);

  const leftovers = rng
    .shuffle(rects.map((_, index) => index))
    .filter((index) => types[index] === 'parlor');

  let pool = ROOM_TYPES.filter((type) => {
    return !assigned.has(type.id) && type.id !== 'parlor' && type.id !== 'foyer'
      && type.id !== 'ballroom' && type.id !== 'gallery' && type.id !== 'crypt';
  });

  for (const index of leftovers) {
    if (pool.length === 0) {
      pool = ROOM_TYPES.filter((type) => type.id !== 'foyer' && type.id !== 'ballroom');
    }
    const chosen = rng.weighted(pool.map((type) => ({ item: type.id, weight: type.weight })));
    types[index] = chosen;
    assigned.add(chosen);
    pool = pool.filter((type) => type.id !== chosen);
  }

  return types;
}

function nameRooms(rects: Rect[], types: RoomTypeId[], rng: Rng): string[] {
  const centroid = rects.reduce(
    (acc, rect) => ({ x: acc.x + rect.x + rect.w / 2, y: acc.y + rect.y + rect.h / 2 }),
    { x: 0, y: 0 },
  );
  centroid.x /= Math.max(1, rects.length);
  centroid.y /= Math.max(1, rects.length);

  const taken = new Set<string>();
  return rects.map((rect, index) => {
    const type = ROOM_TYPE_BY_ID.get(types[index] as RoomTypeId);
    const base = type ? type.label : 'Room';
    const dx = rect.x + rect.w / 2 - centroid.x;
    const dy = rect.y + rect.h / 2 - centroid.y;
    const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'East' : 'West') : (dy > 0 ? 'South' : 'North');

    const options = [
      `The ${base}`,
      `The ${direction} ${base}`,
      `The ${direction} ${base} ${rng.pick(ROMAN)}`,
    ];
    for (const option of options) {
      if (!taken.has(option)) {
        taken.add(option);
        return option;
      }
    }
    const fallback = `The ${base} ${taken.size}`;
    taken.add(fallback);
    return fallback;
  });
}

/* --------------------------------------------------------------- furniture */

export const SOLID_PROPS = new Set<PropKind>(['coffin', 'crate', 'cauldron', 'gargoyle', 'urn']);
const WALL_PROPS = new Set<PropKind>(['portrait', 'web']);

function placeProps(
  rect: Rect,
  specs: ReadonlyArray<{ kind: PropKind; count: readonly [number, number] }>,
  tiles: Uint8Array,
  rng: Rng,
): Prop[] {
  const cells: Array<{ x: number; y: number; wall: boolean }> = [];
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    for (let x = rect.x; x < rect.x + rect.w; x++) {
      if (tiles[y * GRID_WIDTH + x] !== TILE_FLOOR) continue;
      let touchesDoor = false;
      let touchesWall = false;
      for (const [dx, dy] of NEIGHBOURS) {
        const neighbour = tiles[(y + dy) * GRID_WIDTH + (x + dx)];
        if (neighbour === TILE_DOOR) touchesDoor = true;
        if (neighbour === TILE_WALL) touchesWall = true;
      }
      if (touchesDoor) continue;
      cells.push({ x, y, wall: touchesWall });
    }
  }

  const used = new Set<string>();
  const props: Prop[] = [];

  for (const spec of specs) {
    const amount = rng.int(spec.count[0], spec.count[1]);
    for (let i = 0; i < amount; i++) {
      const preferWall = WALL_PROPS.has(spec.kind);
      const pool = preferWall ? cells.filter((cell) => cell.wall) : cells;
      if (pool.length === 0) continue;
      let cell = rng.pick(pool);
      let guard = 0;
      while (used.has(`${cell.x}:${cell.y}`) && guard < 24) {
        cell = rng.pick(pool);
        guard++;
      }
      if (used.has(`${cell.x}:${cell.y}`)) continue;
      used.add(`${cell.x}:${cell.y}`);

      let rot = rng.int(0, 3) * (Math.PI / 2);
      if (preferWall) {
        for (const [dx, dy] of NEIGHBOURS) {
          if (tiles[(cell.y + dy) * GRID_WIDTH + (cell.x + dx)] === TILE_WALL) {
            rot = Math.atan2(dy, dx);
            break;
          }
        }
      }

      props.push({
        kind: spec.kind,
        x: cell.x,
        y: cell.y,
        ox: preferWall ? 0.5 : rng.float(0.28, 0.72),
        oy: preferWall ? 0.5 : rng.float(0.3, 0.7),
        rot,
      });
    }
  }

  return props;
}

/** A candle or two in every passage keeps the walkthrough from going pitch black. */
function passageProps(leaves: Leaf[], tiles: Uint8Array, rng: Rng): Prop[] {
  const props: Prop[] = [];
  for (const leaf of leaves) {
    if (!leaf.passage) continue;
    const spots: Array<{ x: number; y: number }> = [];
    for (let y = leaf.y; y < leaf.y + leaf.h; y++) {
      for (let x = leaf.x; x < leaf.x + leaf.w; x++) {
        if (tiles[y * GRID_WIDTH + x] !== TILE_FLOOR) continue;
        let open = true;
        for (const [dx, dy] of NEIGHBOURS) {
          if (tiles[(y + dy) * GRID_WIDTH + (x + dx)] === TILE_DOOR) open = false;
        }
        if (open) spots.push({ x, y });
      }
    }
    if (spots.length === 0) continue;
    const count = Math.max(1, Math.round(Math.max(leaf.w, leaf.h) / 7));
    for (let i = 0; i < count; i++) {
      const spot = rng.pick(spots);
      props.push({
        kind: 'candelabra',
        x: spot.x,
        y: spot.y,
        ox: rng.float(0.3, 0.7),
        oy: rng.float(0.3, 0.7),
        rot: 0,
      });
    }
  }
  return props;
}

function populateGhosts(rooms: Room[], rng: Rng): Ghost[] {
  const ghosts: Ghost[] = [];
  let id = 1;

  for (const room of rooms) {
    const type = ROOM_TYPE_BY_ID.get(room.type);
    const bias = type ? type.ghostBias : 1;
    let wanted = Math.round(bias * rng.float(0.4, 2.1));
    if (room.type === 'crypt') wanted = Math.max(wanted, 2);
    if (room.type === 'chapel') wanted = Math.max(wanted, 1);
    if (room.type === 'foyer') wanted = Math.max(wanted, 1);
    wanted = Math.min(wanted, 4);

    for (let i = 0; i < wanted; i++) {
      const ghost: Ghost = {
        id: id++,
        name: `${rng.pick(FIRST_NAMES)} ${rng.pick(SURNAMES)}`,
        epithet: rng.pick(GHOST_EPITHETS),
        kind: rng.pick(GHOST_KINDS),
        x: rng.float(room.x + 0.35, room.x + room.w - 0.35),
        y: rng.float(room.y + 0.35, room.y + room.h - 0.35),
      };
      room.ghosts.push(ghost);
      ghosts.push(ghost);
    }
  }

  return ghosts;
}

function dreadOf(rooms: Room[], ghosts: number, hasCrypt: boolean, rng: Rng): number {
  const density = ghosts / Math.max(1, rooms.length);
  const raw = 16 + ghosts * 1.4 + density * 6 + (hasCrypt ? 11 : 0) + rng.int(0, 9);
  return Math.max(9, Math.min(98, Math.round(raw)));
}

/* ------------------------------------------------------------------- build */

function buildManor(seed: string, rng: Rng): Manor {
  const targetLeaves = rng.int(20, 24);
  const subdivided = subdivide(rng, targetLeaves);
  const leaves = removeEdgeRooms(subdivided, rng);

  const tiles = carveFloors(leaves);
  const { doors } = placeDoors(leaves, tiles, rng);
  buildWalls(tiles);
  sealEnclosedVoids(tiles);

  const roomLeaves = leaves.filter((leaf) => !leaf.passage);
  const types = assignTypes(roomLeaves, rng);
  const names = nameRooms(roomLeaves, types, rng);

  const roomOf = new Int16Array(GRID_WIDTH * GRID_HEIGHT).fill(-1);
  const rooms: Room[] = roomLeaves.map((leaf, index) => {
    const type = ROOM_TYPE_BY_ID.get(types[index] as RoomTypeId);
    const room: Room = {
      id: index,
      x: leaf.x,
      y: leaf.y,
      w: leaf.w,
      h: leaf.h,
      type: types[index] as RoomTypeId,
      name: names[index] as string,
      epithet: type ? rng.pick(type.epithets) : 'with no record of its purpose',
      floor: type ? type.floor : 'boards',
      wall: type ? type.wall : 'plaster',
      area: Math.round(leaf.w * leaf.h * TILE_METRES * TILE_METRES),
      props: [],
      ghosts: [],
    };
    for (let y = leaf.y; y < leaf.y + leaf.h; y++) {
      for (let x = leaf.x; x < leaf.x + leaf.w; x++) {
        roomOf[y * GRID_WIDTH + x] = index;
      }
    }
    return room;
  });

  for (const room of rooms) {
    const type = ROOM_TYPE_BY_ID.get(room.type);
    if (type) room.props = placeProps(roomLeaves[room.id] as Rect, type.props, tiles, rng);
  }
  const corridorProps = passageProps(leaves, tiles, rng);

  const ghostList = populateGhosts(rooms, rng);
  const hasCrypt = rooms.some((room) => room.type === 'crypt');

  // Door records carry leaf indices; translate them to room indices so the
  // blueprint and the record panel can look rooms up directly.
  const leafToRoom = new Map<number, number>();
  let nextRoomId = 0;
  leaves.forEach((leaf, index) => {
    if (!leaf.passage) leafToRoom.set(index, nextRoomId++);
  });
  for (const door of doors) {
    door.roomId = leafToRoom.get(door.roomId) ?? -1;
  }

  // Prefer doors that serve a real room when two records share a cell.
  const ordered = [...doors].sort((a, b) => (b.roomId >= 0 ? 1 : 0) - (a.roomId >= 0 ? 1 : 0));
  const seenDoors = new Set<string>();
  const uniqueDoors = ordered.filter((door) => {
    const key = `${door.x}:${door.y}`;
    if (seenDoors.has(key)) return false;
    seenDoors.add(key);
    return tiles[door.y * GRID_WIDTH + door.x] === TILE_DOOR;
  });

  return {
    version: 1,
    seed,
    seedHash: hashSeed(seed),
    name: manorName(rng),
    address: manorAddress(rng),
    fate: rng.pick(FATES),
    builtYear: rng.int(1601, 1889),
    abandonedYears: rng.int(6, 94),
    width: GRID_WIDTH,
    height: GRID_HEIGHT,
    tiles,
    roomOf,
    rooms,
    doors: uniqueDoors,
    corridorProps,
    ghostCount: ghostList.length,
    dread: dreadOf(rooms, ghostList.length, hasCrypt, rng),
  };
}

/**
 * Builds a manor from a seed. Pure and deterministic.
 *
 * A few seeds produce a cramped subdivision; those are retried with a salted
 * stream so every manor is worth walking through. The retry is itself
 * deterministic, so the same seed still produces the same result everywhere.
 */
export function generateManor(seedInput: string): Manor {
  const seed = (seedInput || 'hollow').trim() || 'hollow';
  const baseHash = hashSeed(seed);
  let fallback: Manor | null = null;

  for (let attempt = 0; attempt < 6; attempt++) {
    const manor = buildManor(seed, new Rng((baseHash + attempt * 7919) >>> 0));
    if (!fallback) fallback = manor;
    if (manor.rooms.length >= 14) return manor;
  }

  return fallback as Manor;
}
