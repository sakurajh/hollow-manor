/**
 * Core data model for Hollow Manor.
 *
 * The manor is a tile grid plus a list of rooms. Everything that the renderer
 * needs is derived from these two structures, which keeps the blueprint (SVG)
 * and the walkthrough (raycaster) guaranteed to agree with each other.
 */

export const TILE_VOID = 0;
export const TILE_FLOOR = 1;
export const TILE_WALL = 2;
export const TILE_DOOR = 3;

export type TileKind =
  | typeof TILE_VOID
  | typeof TILE_FLOOR
  | typeof TILE_WALL
  | typeof TILE_DOOR;

/** A tile is walkable when it is floor or an open door. */
export function isWalkable(tile: number): boolean {
  return tile === TILE_FLOOR || tile === TILE_DOOR;
}

export type WallStyle = 'brick' | 'plaster' | 'wood' | 'stone' | 'tile' | 'wallpaper';
export type FloorStyle = 'boards' | 'checker' | 'flagstone' | 'carpet' | 'mosaic' | 'dirt';

export type PropKind =
  | 'candle'
  | 'candelabra'
  | 'pumpkin'
  | 'crate'
  | 'coffin'
  | 'urn'
  | 'books'
  | 'portrait'
  | 'clock'
  | 'bones'
  | 'chair'
  | 'plant'
  | 'cauldron'
  | 'gargoyle'
  | 'web';

export type GhostKind = 'wisp' | 'shade' | 'revenant' | 'lantern' | 'poltergeist';

export type RoomTypeId =
  | 'foyer'
  | 'parlor'
  | 'library'
  | 'kitchen'
  | 'dining'
  | 'chapel'
  | 'crypt'
  | 'nursery'
  | 'study'
  | 'conservatory'
  | 'gallery'
  | 'ballroom'
  | 'cellar'
  | 'stillroom'
  | 'music'
  | 'smoking'
  | 'belfry';

export interface RoomType {
  id: RoomTypeId;
  /** Short label used in room names, e.g. "Library" -> "The East Library". */
  label: string;
  /** Relative chance of being picked for a leftover room. */
  weight: number;
  floor: FloorStyle;
  wall: WallStyle;
  /** Multiplier applied to the room's ghost budget. */
  ghostBias: number;
  props: ReadonlyArray<{ kind: PropKind; count: readonly [number, number] }>;
  epithets: readonly string[];
}

export interface Prop {
  kind: PropKind;
  /** Tile coordinates of the cell the prop sits in. */
  x: number;
  y: number;
  /** Sub-tile offset so props do not all sit dead centre. */
  ox: number;
  oy: number;
  /** Rotation in radians, used by flat props such as portraits and webs. */
  rot: number;
}

export interface Ghost {
  id: number;
  name: string;
  epithet: string;
  kind: GhostKind;
  x: number;
  y: number;
}

export interface Room {
  id: number;
  /** Interior rectangle, in tiles. Walls live outside this rectangle. */
  x: number;
  y: number;
  w: number;
  h: number;
  type: RoomTypeId;
  name: string;
  epithet: string;
  floor: FloorStyle;
  wall: WallStyle;
  /** Floor area in square metres, rounded. */
  area: number;
  props: Prop[];
  ghosts: Ghost[];
}

export interface Door {
  x: number;
  y: number;
  /** The room this door opens into. */
  roomId: number;
}

export interface Manor {
  version: 1;
  seed: string;
  seedHash: number;
  name: string;
  address: string;
  fate: string;
  builtYear: number;
  abandonedYears: number;
  width: number;
  height: number;
  tiles: Uint8Array;
  /** Room id per tile, or -1 for corridors and walls. */
  roomOf: Int16Array;
  rooms: Room[];
  doors: Door[];
  /** Furniture standing in passages, which belong to no room. */
  corridorProps: Prop[];
  ghostCount: number;
  dread: number;
}

export function manorIndex(manor: Manor, x: number, y: number): number {
  return y * manor.width + x;
}

export function tileAt(manor: Manor, x: number, y: number): TileKind {
  if (x < 0 || y < 0 || x >= manor.width || y >= manor.height) return TILE_VOID;
  return manor.tiles[y * manor.width + x] as TileKind;
}

export function roomAt(manor: Manor, x: number, y: number): Room | null {
  if (x < 0 || y < 0 || x >= manor.width || y >= manor.height) return null;
  const id = manor.roomOf[y * manor.width + x];
  return id >= 0 ? manor.rooms[id] ?? null : null;
}

export function dreadLabel(dread: number): string {
  if (dread < 30) return 'Settled';
  if (dread < 48) return 'Unquiet';
  if (dread < 66) return 'Restless';
  if (dread < 84) return 'Malevolent';
  return 'Devouring';
}
