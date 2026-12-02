/**
 * Blueprint renderer.
 *
 * Produces a single self-contained SVG: a surveyor's sheet with a wall plan on
 * the left and a title strip down the right. Everything is drawn from the manor
 * data, so the sheet and the walkthrough can never disagree.
 *
 * The output is plain markup: it can be inlined, animated with CSS, clicked on,
 * and exported to a file without a conversion step.
 */

import { TILE_FLOOR, TILE_WALL, type Manor, type Room, type RoomTypeId } from '../core/types';
import { TILE_METRES } from '../core/generator';

const CELL = 14;
const PAD = 28;
const STRIP_W = 200;
const STRIP_GAP = 22;

const TINTS: Record<RoomTypeId, string> = {
  foyer: '#c9a227',
  parlor: '#b06a8a',
  library: '#5f7fa8',
  kitchen: '#b0894f',
  dining: '#a85f5f',
  chapel: '#8d7fae',
  crypt: '#5f5f70',
  nursery: '#a985bd',
  study: '#74845f',
  conservatory: '#4f9370',
  gallery: '#a08560',
  ballroom: '#b0a04f',
  cellar: '#7a6a58',
  stillroom: '#7f9284',
  music: '#7f6fab',
  smoking: '#96704f',
  belfry: '#80808f',
};

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case "'": return '&apos;';
      default: return '&quot;';
    }
  });
}

const round = (value: number): number => Math.round(value * 10) / 10;

interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

function planBounds(manor: Manor): Bounds {
  let minX = manor.width;
  let minY = manor.height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < manor.height; y++) {
    for (let x = 0; x < manor.width; x++) {
      if (manor.tiles[y * manor.width + x] === 0) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const margin = 1;
  return {
    x: minX - margin,
    y: minY - margin,
    w: maxX - minX + 1 + margin * 2,
    h: maxY - minY + 1 + margin * 2,
  };
}

/** Merge horizontal runs of matching tiles into single rectangles. */
function runRects(
  manor: Manor,
  predicate: (index: number) => boolean,
): Array<{ x: number; y: number; w: number }> {
  const runs: Array<{ x: number; y: number; w: number }> = [];
  for (let y = 0; y < manor.height; y++) {
    let start = -1;
    for (let x = 0; x <= manor.width; x++) {
      const match = x < manor.width && predicate(y * manor.width + x);
      if (match && start < 0) start = x;
      if (!match && start >= 0) {
        runs.push({ x: start, y, w: x - start });
        start = -1;
      }
    }
  }
  return runs;
}

function dreadWord(dread: number): string {
  if (dread < 30) return 'settled';
  if (dread < 48) return 'unquiet';
  if (dread < 66) return 'restless';
  if (dread < 84) return 'malevolent';
  return 'devouring';
}

export function renderBlueprint(manor: Manor): string {
  const bounds = planBounds(manor);
  const planW = bounds.w * CELL;
  const planH = bounds.h * CELL;
  const planX = PAD;
  const planY = PAD;
  const stripX = planX + planW + STRIP_GAP;
  const sheetW = stripX + STRIP_W + PAD;
  const sheetH = planH + PAD * 2;

  const px = (x: number): number => planX + (x - bounds.x) * CELL;
  const py = (y: number): number => planY + (y - bounds.y) * CELL;

  const solidAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= manor.width || y >= manor.height) return true;
    const tile = manor.tiles[y * manor.width + x];
    return tile === TILE_WALL || tile === 0;
  };

  const walls = runRects(manor, (index) => manor.tiles[index] === TILE_WALL)
    .map((run) => `<rect x="${round(px(run.x))}" y="${round(py(run.y))}" width="${round(run.w * CELL)}" height="${CELL}" fill="#3a3040"/>`)
    .join('');

  const passages = runRects(manor, (index) => manor.tiles[index] === TILE_FLOOR && manor.roomOf[index] < 0)
    .map((run) => `<rect x="${round(px(run.x))}" y="${round(py(run.y))}" width="${round(run.w * CELL)}" height="${CELL}" fill="#d6cbb4"/>`)
    .join('');

  const doorMarkup = (door: { x: number; y: number; roomId: number }): string => {
    const room = door.roomId >= 0 ? manor.rooms[door.roomId] : undefined;
    const cx = px(door.x) + CELL / 2;
    const cy = py(door.y) + CELL / 2;
    const half = CELL / 2;
    const r = CELL;
    const opening = `<rect x="${cx - half}" y="${cy - half}" width="${CELL}" height="${CELL}" fill="#e9e0cd"/>`;
    const horizontalWall = solidAt(door.x - 1, door.y) && solidAt(door.x + 1, door.y);
    const roomCx = room ? px(room.x + room.w / 2) : cx;
    const roomCy = room ? py(room.y + room.h / 2) : cy;

    if (horizontalWall) {
      const dir = room ? (roomCy > cy ? 1 : -1) : 1;
      const tipY = cy + dir * r;
      const leaf = `<path d="M ${cx - half} ${cy} L ${cx - half} ${tipY}" stroke="#5a4a56" stroke-width="1.2" fill="none"/>`;
      const swing = `<path d="M ${cx - half} ${tipY} A ${r} ${r} 0 0 ${dir > 0 ? 0 : 1} ${cx + half} ${cy}" fill="none" stroke="#9c8c96" stroke-width="0.6" stroke-dasharray="2 2"/>`;
      return opening + leaf + swing;
    }

    const dir = room ? (roomCx > cx ? 1 : -1) : 1;
    const tipX = cx + dir * r;
    const leaf = `<path d="M ${cx} ${cy - half} L ${tipX} ${cy - half}" stroke="#5a4a56" stroke-width="1.2" fill="none"/>`;
    const swing = `<path d="M ${tipX} ${cy - half} A ${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${cx} ${cy + half}" fill="none" stroke="#9c8c96" stroke-width="0.6" stroke-dasharray="2 2"/>`;
    return opening + leaf + swing;
  };

  const doors = manor.doors.map(doorMarkup).join('');

  const propMarkup = (room: Room, clear: (x: number, y: number) => boolean): string => {
    let out = '';
    for (const prop of room.props) {
      const x = px(prop.x + prop.ox);
      const y = py(prop.y + prop.oy);
      if (!clear(x, y)) continue;
      switch (prop.kind) {
        case 'candle':
        case 'candelabra':
          out += `<circle cx="${round(x)}" cy="${round(y)}" r="1.6" fill="#c98a2e"/>`;
          break;
        case 'pumpkin':
          out += `<circle cx="${round(x)}" cy="${round(y)}" r="2.8" fill="#c8621f" opacity="0.85"/>`;
          break;
        case 'coffin':
          out += `<rect x="${round(x - 3.4)}" y="${round(y - 1.8)}" width="6.8" height="3.6" rx="1.2" fill="#4a3a30" opacity="0.8"/>`;
          break;
        case 'crate':
          out += `<rect x="${round(x - 2.4)}" y="${round(y - 2.4)}" width="4.8" height="4.8" fill="none" stroke="#6a5140" stroke-width="1"/>`;
          break;
        case 'urn':
          out += `<circle cx="${round(x)}" cy="${round(y)}" r="2.2" fill="none" stroke="#6a5140" stroke-width="0.9"/>`;
          break;
        case 'books':
          out += `<rect x="${round(x - 2.6)}" y="${round(y - 1.3)}" width="5.2" height="2.6" fill="#5f7fa8" opacity="0.55"/>`;
          break;
        case 'bones':
          out += `<circle cx="${round(x)}" cy="${round(y)}" r="1.7" fill="#b8ab92"/>`;
          break;
        case 'chair':
          out += `<rect x="${round(x - 1.5)}" y="${round(y - 1.5)}" width="3" height="3" fill="#6a5140" opacity="0.5"/>`;
          break;
        case 'plant':
          out += `<circle cx="${round(x)}" cy="${round(y)}" r="2.4" fill="none" stroke="#4f9370" stroke-width="0.9"/>`;
          break;
        case 'cauldron':
          out += `<circle cx="${round(x)}" cy="${round(y)}" r="3.2" fill="#3c4a3a" opacity="0.75"/><circle cx="${round(x)}" cy="${round(y)}" r="1.5" fill="#63d68f" opacity="0.6"/>`;
          break;
        case 'gargoyle':
          out += `<rect x="${round(x - 2.2)}" y="${round(y - 2.2)}" width="4.4" height="4.4" fill="#6a6a70" opacity="0.55"/>`;
          break;
        case 'clock':
          out += `<circle cx="${round(x)}" cy="${round(y)}" r="2.6" fill="none" stroke="#4a3a30" stroke-width="1"/><path d="M ${round(x)} ${round(y)} v -1.5" stroke="#4a3a30" stroke-width="0.8"/>`;
          break;
        case 'portrait':
          out += `<rect x="${round(x - 1.7)}" y="${round(y - 1.7)}" width="3.4" height="3.4" fill="none" stroke="#8a6a34" stroke-width="0.9"/>`;
          break;
        case 'web':
          out += `<path d="M ${round(x - 2.2)} ${round(y - 2.2)} l 4.4 0 l -4.4 4.4 z" fill="none" stroke="#c9c2b0" stroke-width="0.7"/>`;
          break;
        default:
          break;
      }
    }
    return out;
  };

  const rooms = manor.rooms
    .map((room, index) => {
      const tint = TINTS[room.type];
      const x = px(room.x);
      const y = py(room.y);
      const w = room.w * CELL;
      const h = room.h * CELL;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const label = room.name.replace(/^The /, '').toUpperCase();

      const fontSize = Math.max(5.4, Math.min(11, (w - 14) / (label.length * 0.74)));
      // The epithet is written in italics at 7 units; only print it when the
      // whole line fits inside the room, otherwise it bleeds across the walls.
      const showEpithet = h >= 66 && room.epithet.length * 3.5 < w - 12;
      const showArea = h >= 46;
      const nameY = cy - (showEpithet ? 5 : showArea ? 3 : 0);
      const areaLabel = `${room.area} m²`;

      // Marks are suppressed inside the label block: a ghost ring sitting on
      // top of a room name is the one collision the sheet cannot afford.
      const blockWidth = Math.max(
        label.length * fontSize * 0.7,
        showEpithet ? room.epithet.length * 3.5 : 0,
        showArea ? areaLabel.length * 3.9 : 0,
      );
      const blockTop = nameY - fontSize;
      const blockBottom = showArea ? cy + (showEpithet ? 17 : 11) : cy + 6;
      const clear = (mx: number, my: number): boolean => {
        return mx < cx - blockWidth / 2 - 3 || mx > cx + blockWidth / 2 + 3
          || my < blockTop || my > blockBottom;
      };

      return [
        `<g class="room" data-room="${room.id}" role="listitem" aria-label="${escapeXml(`${room.name}, ${room.area} square metres, ${room.ghosts.length} apparitions`)}" style="--i:${index}">`,
        `<rect class="room__floor" x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" fill="${tint}" opacity="0.16"/>`,
        `<rect class="room__edge" x="${round(x + 0.6)}" y="${round(y + 0.6)}" width="${round(w - 1.2)}" height="${round(h - 1.2)}" fill="none" stroke="${tint}" stroke-width="0.8" opacity="0.42"/>`,
        `<rect class="room__hit" x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" fill="transparent"/>`,
        `<text class="room__name" x="${round(cx)}" y="${round(nameY)}" font-size="${round(fontSize)}" text-anchor="middle">${escapeXml(label)}</text>`,
        showEpithet
          ? `<text class="room__epithet" x="${round(cx)}" y="${round(cy + 6)}" font-size="7" text-anchor="middle">${escapeXml(room.epithet)}</text>`
          : '',
        showArea
          ? `<text class="room__area" x="${round(cx)}" y="${round(cy + (showEpithet ? 15 : 9))}" font-size="6.4" text-anchor="middle">${areaLabel}</text>`
          : '',
        propMarkup(room, clear),
        room.ghosts
          .filter((ghost) => clear(px(ghost.x), py(ghost.y)))
          .map((ghost) => {
            const gx = px(ghost.x);
            const gy = py(ghost.y);
            return `<g class="ghost-mark"><circle cx="${round(gx)}" cy="${round(gy)}" r="2.6" fill="none" stroke="#963a4a" stroke-width="1"/><circle cx="${round(gx)}" cy="${round(gy)}" r="0.9" fill="#963a4a"/></g>`;
          })
          .join(''),
        `</g>`,
      ].join('');
    })
    .join('');

  /* ------------------------------------------------------------ title strip */

  const area = manor.rooms.reduce((sum, room) => sum + room.area, 0);
  const stats: Array<[string, string]> = [
    ['ROOMS', String(manor.rooms.length)],
    ['GHOSTS', String(manor.ghostCount)],
    ['DOORS', String(manor.doors.length)],
    ['DREAD', `${manor.dread} · ${dreadWord(manor.dread)}`],
    ['FLOOR AREA', `${area} m²`],
  ];

  let stripY = planY;
  const strip: string[] = [];

  strip.push(`<text x="${stripX}" y="${stripY + 13}" font-size="15" letter-spacing="2.6" fill="#2b2330" font-family="Georgia, serif">HOLLOW MANOR</text>`);
  strip.push(`<text x="${stripX}" y="${stripY + 26}" font-size="7" letter-spacing="1.4" fill="#7a6a7a" font-family="monospace">GROUND FLOOR SURVEY</text>`);
  stripY += 44;
  strip.push(`<line x1="${stripX}" y1="${stripY}" x2="${stripX + STRIP_W}" y2="${stripY}" stroke="#3a3040" stroke-width="0.8" opacity="0.55"/>`);
  stripY += 18;

  strip.push(`<text x="${stripX}" y="${stripY}" font-size="12.5" fill="#2b2330" font-family="Georgia, serif">${escapeXml(manor.name)}</text>`);
  stripY += 13;
  const address = manor.address;
  strip.push(`<text x="${stripX}" y="${stripY}" font-size="7" fill="#6a5c6c" font-family="Georgia, serif">${escapeXml(address.length > 34 ? `${address.slice(0, 33)}…` : address)}</text>`);
  stripY += 11;
  strip.push(`<text x="${stripX}" y="${stripY}" font-size="7" fill="#6a5c6c" font-family="Georgia, serif">Raised ${manor.builtYear} · empty ${manor.abandonedYears} years</text>`);
  stripY += 18;
  strip.push(`<line x1="${stripX}" y1="${stripY}" x2="${stripX + STRIP_W}" y2="${stripY}" stroke="#3a3040" stroke-width="0.8" opacity="0.55"/>`);
  stripY += 16;

  for (const [label, value] of stats) {
    strip.push(`<text x="${stripX}" y="${stripY}" font-size="6.6" letter-spacing="1.1" fill="#8a7a86" font-family="monospace">${label}</text>`);
    strip.push(`<text x="${stripX + STRIP_W}" y="${stripY}" font-size="9.5" text-anchor="end" fill="#2b2330" font-family="monospace">${escapeXml(value)}</text>`);
    stripY += 17;
  }

  stripY += 4;
  strip.push(`<line x1="${stripX}" y1="${stripY}" x2="${stripX + STRIP_W}" y2="${stripY}" stroke="#3a3040" stroke-width="0.8" opacity="0.55"/>`);
  stripY += 15;

  strip.push(`<text x="${stripX}" y="${stripY}" font-size="6.6" letter-spacing="1.1" fill="#8a7a86" font-family="monospace">SEED</text>`);
  stripY += 12;
  strip.push(`<text x="${stripX}" y="${stripY}" font-size="9" fill="#2b2330" font-family="monospace">${escapeXml(manor.seed.length > 26 ? `${manor.seed.slice(0, 25)}…` : manor.seed)}</text>`);
  stripY += 18;

  strip.push(`<text x="${stripX}" y="${stripY}" font-size="6.6" letter-spacing="1.1" fill="#8a7a86" font-family="monospace">DRAWN AFTER</text>`);
  stripY += 11;
  const stripBottom = planY + planH;
  const fate = manor.fate.length > 36 ? `${manor.fate.slice(0, 35)}…` : manor.fate;
  strip.push(`<text x="${stripX}" y="${stripY}" font-size="7.4" fill="#6a5c6c" font-family="Georgia, serif" font-style="italic">${escapeXml(fate)}</text>`);

  // Legend
  const legendY = stripBottom - 176;
  strip.push(`<line x1="${stripX}" y1="${legendY - 16}" x2="${stripX + STRIP_W}" y2="${legendY - 16}" stroke="#3a3040" stroke-width="0.8" opacity="0.55"/>`);
  strip.push(`<circle cx="${stripX + 4}" cy="${legendY}" r="2.8" fill="none" stroke="#963a4a" stroke-width="1"/><circle cx="${stripX + 4}" cy="${legendY}" r="0.9" fill="#963a4a"/>`);
  strip.push(`<text x="${stripX + 14}" y="${legendY + 2.6}" font-size="6.6" letter-spacing="0.6" fill="#6a5c6c" font-family="monospace">RECORDED APPARITION</text>`);
  strip.push(`<rect x="${stripX + 1}" y="${legendY + 13}" width="6" height="4.4" fill="none" stroke="#6a5140" stroke-width="0.9"/>`);
  strip.push(`<text x="${stripX + 14}" y="${legendY + 19}" font-size="6.6" letter-spacing="0.6" fill="#6a5c6c" font-family="monospace">FURNITURE</text>`);
  strip.push(`<path d="M ${stripX + 1} ${legendY + 32} h 7" stroke="#5a4a56" stroke-width="1.1"/>`);
  strip.push(`<path d="M ${stripX + 8} ${legendY + 32} A 7 7 0 0 1 ${stripX + 1} ${legendY + 39}" fill="none" stroke="#9c8c96" stroke-width="0.6" stroke-dasharray="2 2"/>`);
  strip.push(`<text x="${stripX + 14}" y="${legendY + 38}" font-size="6.6" letter-spacing="0.6" fill="#6a5c6c" font-family="monospace">DOOR SWING</text>`);

  const scaleBarWidth = (10 / TILE_METRES) * CELL;
  const scaleY = stripBottom - 84;

  strip.push(`<g transform="translate(${stripX} ${scaleY})">`);
  strip.push(`<rect x="0" y="0" width="${round(scaleBarWidth)}" height="4.5" fill="none" stroke="#3a3040" stroke-width="0.9"/>`);
  strip.push(`<rect x="0" y="0" width="${round(scaleBarWidth / 2)}" height="4.5" fill="#3a3040"/>`);
  strip.push(`<rect x="${round(scaleBarWidth / 2)}" y="0" width="${round(scaleBarWidth / 2)}" height="4.5" fill="#e9e0cd"/>`);
  strip.push(`<text x="0" y="13" font-size="6.4" fill="#6a5c6c" font-family="monospace">0</text>`);
  strip.push(`<text x="${round(scaleBarWidth / 2)}" y="13" font-size="6.4" text-anchor="middle" fill="#6a5c6c" font-family="monospace">5</text>`);
  strip.push(`<text x="${round(scaleBarWidth)}" y="13" font-size="6.4" text-anchor="end" fill="#6a5c6c" font-family="monospace">10 m</text>`);
  strip.push(`</g>`);

  strip.push(`<g transform="translate(${stripX + STRIP_W - 18} ${stripBottom - 78})">`);
  strip.push(`<path d="M 0 24 L 0 0 L 5 9 L 0 6 L -5 9 Z" fill="#3a3040"/>`);
  strip.push(`<text x="0" y="34" font-size="7" text-anchor="middle" letter-spacing="1.4" fill="#3a3040" font-family="monospace">N</text>`);
  strip.push(`</g>`);

  strip.push(`<text x="${stripX}" y="${stripBottom - 12}" font-size="6.4" letter-spacing="1" fill="#8a7a86" font-family="monospace">SHEET 01/01</text>`);
  strip.push(`<text x="${stripX + STRIP_W}" y="${stripBottom - 12}" font-size="6.4" text-anchor="end" letter-spacing="1" fill="#8a7a86" font-family="monospace">1 SQ = ${TILE_METRES} M</text>`);

  /* ------------------------------------------------------------------ sheet */

  return [
    `<svg class="blueprint" viewBox="0 0 ${round(sheetW)} ${round(sheetH)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(`Survey drawing of ${manor.name}`)}">`,
    `<defs>`,
    `<pattern id="bp-grid" width="${CELL}" height="${CELL}" patternUnits="userSpaceOnUse">`,
    `<path d="M ${CELL} 0 L 0 0 0 ${CELL}" fill="none" stroke="#3a3040" stroke-width="0.35" opacity="0.14"/>`,
    `</pattern>`,
    `<filter id="bp-paper" x="0" y="0" width="100%" height="100%">`,
    `<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="noise"/>`,
    `<feColorMatrix in="noise" type="saturate" values="0"/>`,
    `<feComponentTransfer><feFuncA type="linear" slope="0.05"/></feComponentTransfer>`,
    `</filter>`,
    `<linearGradient id="bp-wash" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0" stop-color="#fff8e8" stop-opacity="0.4"/>`,
    `<stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/>`,
    `<stop offset="1" stop-color="#6b5a4a" stop-opacity="0.16"/>`,
    `</linearGradient>`,
    `</defs>`,
    `<rect width="${round(sheetW)}" height="${round(sheetH)}" fill="#e9e0cd"/>`,
    `<rect width="${round(sheetW)}" height="${round(sheetH)}" fill="url(#bp-wash)"/>`,
    `<rect width="${round(sheetW)}" height="${round(sheetH)}" filter="url(#bp-paper)" opacity="0.85"/>`,
    `<rect x="${planX}" y="${planY}" width="${round(planW)}" height="${round(planH)}" fill="url(#bp-grid)"/>`,
    passages ? `<g class="passages">${passages}</g>` : '',
    rooms,
    `<g class="walls">${walls}</g>`,
    `<g class="doors">${doors}</g>`,
    `<g class="plan-frame" fill="none" stroke="#3a3040">`,
    `<rect x="${planX - 10}" y="${planY - 10}" width="${round(planW + 20)}" height="${round(planH + 20)}" stroke-width="1.3"/>`,
    `<rect x="${planX - 5}" y="${planY - 5}" width="${round(planW + 10)}" height="${round(planH + 10)}" stroke-width="0.45" opacity="0.45"/>`,
    `</g>`,
    `<line x1="${stripX - STRIP_GAP / 2}" y1="${planY - 10}" x2="${stripX - STRIP_GAP / 2}" y2="${planY + planH + 10}" stroke="#3a3040" stroke-width="0.5" opacity="0.2"/>`,
    `<g class="strip">${strip.join('')}</g>`,
    `<rect x="9" y="9" width="${round(sheetW - 18)}" height="${round(sheetH - 18)}" fill="none" stroke="#3a3040" stroke-width="0.6" opacity="0.3"/>`,
    `</svg>`,
  ].join('');
}
