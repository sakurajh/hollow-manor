/**
 * Serialisation for the "export record" button and for the round-trip property
 * test. Typed arrays are not JSON-friendly, so they are written as plain arrays
 * and rebuilt on the way back in.
 */

import type { Manor, Room } from './types';

interface ManorFile {
  format: 'hollow-manor/1';
  seed: string;
  seedHash: number;
  name: string;
  address: string;
  fate: string;
  builtYear: number;
  abandonedYears: number;
  width: number;
  height: number;
  tiles: number[];
  roomOf: number[];
  rooms: Room[];
  doors: Manor['doors'];
  corridorProps: Manor['corridorProps'];
  ghostCount: number;
  dread: number;
}

export function manorToJSON(manor: Manor): string {
  const file: ManorFile = {
    format: 'hollow-manor/1',
    seed: manor.seed,
    seedHash: manor.seedHash,
    name: manor.name,
    address: manor.address,
    fate: manor.fate,
    builtYear: manor.builtYear,
    abandonedYears: manor.abandonedYears,
    width: manor.width,
    height: manor.height,
    tiles: Array.from(manor.tiles),
    roomOf: Array.from(manor.roomOf),
    rooms: manor.rooms,
    doors: manor.doors,
    corridorProps: manor.corridorProps,
    ghostCount: manor.ghostCount,
    dread: manor.dread,
  };
  return JSON.stringify(file, null, 2);
}

export function manorFromJSON(text: string): Manor {
  const file = JSON.parse(text) as ManorFile;
  if (file.format !== 'hollow-manor/1') throw new Error('Unknown manor format');
  return {
    version: 1,
    seed: file.seed,
    seedHash: file.seedHash,
    name: file.name,
    address: file.address,
    fate: file.fate,
    builtYear: file.builtYear,
    abandonedYears: file.abandonedYears,
    width: file.width,
    height: file.height,
    tiles: Uint8Array.from(file.tiles),
    roomOf: Int16Array.from(file.roomOf),
    rooms: file.rooms,
    doors: file.doors,
    corridorProps: file.corridorProps ?? [],
    ghostCount: file.ghostCount,
    dread: file.dread,
  };
}

/** Stable short digest, used by tests and by the record panel. */
export function manorDigest(manor: Manor): string {
  let hash = 0x811c9dc5;
  const feed = (value: string) => {
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  };
  feed(manor.seed);
  feed(String(manor.rooms.length));
  for (let i = 0; i < manor.tiles.length; i++) feed(String(manor.tiles[i]));
  for (const room of manor.rooms) feed(`${room.name}|${room.ghosts.length}`);
  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
}
