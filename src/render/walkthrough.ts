/**
 * First-person walkthrough.
 *
 * A grid raycaster (DDA walls, floor casting, billboard sprites) running on a
 * single 2D canvas. No WebGL, no dependencies — the whole renderer is about
 * four hundred lines and it keeps the build under a few hundred kilobytes.
 *
 * Rendering order: ceiling gradient → floor → walls → sprites → vignette.
 */

import { TILE_METRES, SOLID_PROPS } from '../core/generator';
import {
  type Ghost, type Manor, type Prop, type Room,
  TILE_DOOR, isWalkable, roomAt, tileAt,
} from '../core/types';
import { FLOOR_INDEX, WALL_INDEX, type TextureSet } from './textures';
import type { SpriteAsset, SpriteLibrary } from './sprites';

const FOV = 1.22; // horizontal field of view in radians (~70°)
const MAX_DEPTH = 22;
const EYE_HEIGHT = 1.62;
const WALL_HEIGHT = 2.7;
const PLAYER_RADIUS = 0.23;
const SPRITE_LIMIT = 26;

interface Billboard {
  x: number;
  y: number;
  asset: SpriteAsset;
  /** Vertical bob in tiles, used by ghosts. */
  bob: number;
  ghost?: Ghost;
  prop?: Prop;
}

export interface WalkthroughOptions {
  onRoomChange?: (room: Room | null) => void;
  onGhostNear?: (ghost: Ghost | null) => void;
  onLockChange?: (locked: boolean) => void;
  minimap?: HTMLCanvasElement;
}

function mipLevels(texture: HTMLCanvasElement): Uint32Array[] {
  const ctx = texture.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const image = ctx.getImageData(0, 0, 64, 64);
  const source = new Uint32Array(image.data.buffer.slice(0));
  const levels: Uint32Array[] = [];
  for (let level = 0; level < 8; level++) {
    const factor = 0.1 + (level / 7) * 0.9;
    const out = new Uint32Array(64 * 64);
    for (let i = 0; i < source.length; i++) {
      const value = source[i] as number;
      const r = ((value & 255) * factor) | 0;
      const g = (((value >> 8) & 255) * factor) | 0;
      const b = (((value >> 16) & 255) * factor) | 0;
      out[i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
    levels.push(out);
  }
  return levels;
}

export class Walkthrough {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly options: WalkthroughOptions;

  private manor: Manor;
  private textures: TextureSet;
  private sprites: SpriteLibrary;

  private wallIndex: Uint8Array = new Uint8Array(0);
  private floorIndex: Uint8Array = new Uint8Array(0);
  private floorMips: Uint32Array[][] = [];

  private props: Billboard[] = [];
  private ghosts: Billboard[] = [];
  private solidProps: Array<{ x: number; y: number }> = [];
  private baseMap: HTMLCanvasElement | null = null;

  private player = { x: 2.5, y: 2.5, angle: 0 };
  private pitch = 0;
  private bob = 0;
  private walkPhase = 0;
  private keys = new Set<string>();
  private virtualForward = false;

  private width = 0;
  private height = 0;
  private zbuffer = new Float32Array(0);
  private floorBuffer: ImageData | null = null;
  private floorPixels: Uint32Array | null = null;
  private ceilingGradient: CanvasGradient | null = null;
  private vignette: CanvasGradient | null = null;
  private lantern: CanvasGradient | null = null;
  private topShade: CanvasGradient | null = null;

  private running = false;
  private frame = 0;
  private lastTime = 0;
  private currentRoomId = -2;
  private nearGhostId = -1;
  private ghostClock = 0;

  constructor(
    canvas: HTMLCanvasElement,
    manor: Manor,
    textures: TextureSet,
    sprites: SpriteLibrary,
    options: WalkthroughOptions = {},
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.options = options;
    this.textures = textures;
    this.sprites = sprites;
    this.manor = manor;
    this.floorMips = textures.floors.map((texture) => mipLevels(texture));
    this.setManor(manor);
    this.attach();
  }

  /* ------------------------------------------------------------ lifecycle */

  setManor(manor: Manor): void {
    this.manor = manor;
    this.buildStyleMaps();
    this.buildBillboards();
    this.buildMinimapBase();
    this.spawn();
    this.currentRoomId = -2;
    this.nearGhostId = -1;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  destroy(): void {
    this.stop();
    this.detach();
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const width = Math.max(360, Math.min(960, Math.round(rect.width * 0.92)));
    const height = Math.max(220, Math.round((width * rect.height) / rect.width));
    if (width === this.width && height === this.height) return;

    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.zbuffer = new Float32Array(width);
    this.floorBuffer = this.ctx.createImageData(width, height);
    this.floorPixels = new Uint32Array(this.floorBuffer.data.buffer);

    const ceiling = this.ctx.createLinearGradient(0, 0, 0, height);
    ceiling.addColorStop(0, '#0a0710');
    ceiling.addColorStop(0.42, '#150e1c');
    ceiling.addColorStop(0.52, '#241a2b');
    ceiling.addColorStop(1, '#0c0912');
    this.ceilingGradient = ceiling;

    const vignette = this.ctx.createRadialGradient(
      width / 2, height * 0.52, Math.min(width, height) * 0.18,
      width / 2, height * 0.52, Math.max(width, height) * 0.74,
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(0.55, 'rgba(4,3,8,0.26)');
    vignette.addColorStop(1, 'rgba(3,2,6,0.7)');
    this.vignette = vignette;

    const lantern = this.ctx.createRadialGradient(
      width / 2, height * 0.54, 0,
      width / 2, height * 0.54, Math.max(width, height) * 0.5,
    );
    lantern.addColorStop(0, 'rgba(255,182,104,0.18)');
    lantern.addColorStop(0.4, 'rgba(255,146,76,0.05)');
    lantern.addColorStop(1, 'rgba(0,0,0,0)');
    this.lantern = lantern;

    // Ceiling occlusion: near walls lose the top third to shadow, which also
    // hides the repeat seam where the wall texture wraps.
    const topShade = this.ctx.createLinearGradient(0, 0, 0, height * 0.58);
    topShade.addColorStop(0, 'rgba(4,3,7,0.55)');
    topShade.addColorStop(1, 'rgba(4,3,7,0)');
    this.topShade = topShade;
  }

  /** Places the camera at the centre of a room, facing its busiest wall. */
  teleportTo(room: Room): void {
    this.player.x = room.x + room.w / 2;
    this.player.y = room.y + room.h / 2;
    const doors = this.manor.doors.filter((door) => door.roomId === room.id);
    if (doors.length > 0) {
      const door = doors[0] as { x: number; y: number };
      this.player.angle = Math.atan2(door.y + 0.5 - this.player.y, door.x + 0.5 - this.player.x);
    } else {
      this.player.angle = Math.PI / 2;
    }
    this.pitch = 0;
    this.walkPhase = 0;
  }

  setForward(pressed: boolean): void {
    this.virtualForward = pressed;
  }

  /* --------------------------------------------------------------- set-up */

  private spawn(): void {
    const foyer = this.manor.rooms.find((room) => room.type === 'foyer') ?? this.manor.rooms[0];
    if (!foyer) {
      this.player = { x: 2.5, y: 2.5, angle: 0 };
      return;
    }
    this.teleportTo(foyer);
  }

  private buildStyleMaps(): void {
    const { width, height, tiles, roomOf, rooms } = this.manor;
    this.wallIndex = new Uint8Array(width * height);
    this.floorIndex = new Uint8Array(width * height);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const tile = tiles[index] as number;
        const roomId = roomOf[index] as number;
        const room = roomId >= 0 ? rooms[roomId] : undefined;

        if (tile === TILE_DOOR || isWalkable(tile)) {
          this.floorIndex[index] = room ? FLOOR_INDEX[room.floor] : FLOOR_INDEX.boards;
          if (tile !== TILE_DOOR) continue;
        }
        // Walls take their finish from the nearest room, so a library's books
        // do not stop at the doorway.
        let style = WALL_INDEX.plaster;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const neighbourRoom = roomOf[ny * width + nx] as number;
          if (neighbourRoom >= 0) {
            style = WALL_INDEX[(rooms[neighbourRoom] as Room).wall];
            break;
          }
        }
        this.wallIndex[index] = style;
      }
    }
  }

  private buildBillboards(): void {
    this.props = [];
    this.solidProps = [];
    this.ghosts = [];

    const addProp = (prop: Prop) => {
      const asset = this.sprites.props[prop.kind];
      let x = prop.x + prop.ox;
      let y = prop.y + prop.oy;
      if (prop.kind === 'portrait' || prop.kind === 'web') {
        // Wall-mounted: push the billboard back onto the wall face.
        x += Math.cos(prop.rot + Math.PI) * 0.42;
        y += Math.sin(prop.rot + Math.PI) * 0.42;
      }
      this.props.push({ x, y, asset, bob: 0, prop });
      if (SOLID_PROPS.has(prop.kind)) this.solidProps.push({ x, y });
    };

    for (const prop of this.manor.corridorProps) addProp(prop);

    for (const room of this.manor.rooms) {
      for (const prop of room.props) addProp(prop);
      for (const ghost of room.ghosts) {
        this.ghosts.push({
          x: ghost.x,
          y: ghost.y,
          asset: this.sprites.ghosts[ghost.kind],
          bob: 0,
          ghost,
        });
      }
    }
  }

  private buildMinimapBase(): void {
    const scale = 4;
    const canvas = document.createElement('canvas');
    canvas.width = this.manor.width * scale;
    canvas.height = this.manor.height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = 'rgba(8,6,12,0.0)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < this.manor.height; y++) {
      for (let x = 0; x < this.manor.width; x++) {
        const tile = this.manor.tiles[y * this.manor.width + x] as number;
        if (tile === 0) continue;
        const roomId = this.manor.roomOf[y * this.manor.width + x] as number;
        if (tile === TILE_DOOR) ctx.fillStyle = 'rgba(255,146,84,0.9)';
        else if (roomId >= 0) ctx.fillStyle = 'rgba(196,178,148,0.4)';
        else ctx.fillStyle = 'rgba(150,140,130,0.26)';
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    this.baseMap = canvas;
  }

  /* ---------------------------------------------------------------- input */

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '].includes(key)) {
      event.preventDefault();
    }
    this.keys.add(key);
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (document.pointerLockElement !== this.canvas) return;
    this.look(event.movementX, event.movementY);
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (document.pointerLockElement !== this.canvas && event.pointerType === 'mouse') {
      void this.canvas.requestPointerLock();
    }
  };

  private touchDrag: { id: number; x: number; y: number; moved: boolean } | null = null;

  private onTouchStart = (event: TouchEvent): void => {
    const touch = event.changedTouches[0];
    if (!touch) return;
    this.touchDrag = { id: touch.identifier, x: touch.clientX, y: touch.clientY, moved: false };
  };

  private onTouchMove = (event: TouchEvent): void => {
    if (!this.touchDrag) return;
    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i] as Touch;
      if (touch.identifier !== this.touchDrag.id) continue;
      const dx = touch.clientX - this.touchDrag.x;
      const dy = touch.clientY - this.touchDrag.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) this.touchDrag.moved = true;
      this.look(dx * 1.6, dy * 1.2);
      this.touchDrag.x = touch.clientX;
      this.touchDrag.y = touch.clientY;
      event.preventDefault();
    }
  };

  private onTouchEnd = (): void => {
    this.touchDrag = null;
  };

  private onLockChange = (): void => {
    this.options.onLockChange?.(document.pointerLockElement === this.canvas);
  };

  private onResize = (): void => {
    this.resize();
  };

  private attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onLockChange);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd);
    this.canvas.addEventListener('touchcancel', this.onTouchEnd);
    this.resize();
  }

  private detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchEnd);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  private look(dx: number, dy: number): void {
    this.player.angle += dx * 0.0024;
    this.pitch = Math.max(
      -this.height * 0.22,
      Math.min(this.height * 0.22, this.pitch - dy * 0.9),
    );
  }

  /* ------------------------------------------------------------ simulation */

  private canStand(x: number, y: number): boolean {
    const r = PLAYER_RADIUS;
    for (const [dx, dy] of [[r, r], [r, -r], [-r, r], [-r, -r]] as const) {
      if (!isWalkable(tileAt(this.manor, Math.floor(x + dx), Math.floor(y + dy)))) return false;
    }
    for (const prop of this.solidProps) {
      if (Math.abs(prop.x - x) < 0.44 && Math.abs(prop.y - y) < 0.44) return false;
    }
    return true;
  }

  private update(dt: number): void {
    const keys = this.keys;
    const forward = (keys.has('w') || keys.has('arrowup') || this.virtualForward ? 1 : 0)
      - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    const strafe = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
    const turn = (keys.has('arrowright') || keys.has('e') ? 1 : 0)
      - (keys.has('arrowleft') || keys.has('q') ? 1 : 0);

    if (turn !== 0) this.player.angle += turn * 2.1 * dt;

    const speed = keys.has('shift') ? 3.4 : 1.95;
    const sin = Math.sin(this.player.angle);
    const cos = Math.cos(this.player.angle);
    let vx = (cos * forward - sin * strafe) * speed;
    let vy = (sin * forward + cos * strafe) * speed;

    const length = Math.hypot(vx, vy);
    if (length > speed) {
      vx = (vx / length) * speed;
      vy = (vy / length) * speed;
    }

    if (vx !== 0 || vy !== 0) {
      const nextX = this.player.x + vx * dt;
      if (this.canStand(nextX, this.player.y)) this.player.x = nextX;
      const nextY = this.player.y + vy * dt;
      if (this.canStand(this.player.x, nextY)) this.player.y = nextY;
      this.walkPhase += length * dt * 4.4;
    } else {
      this.walkPhase += dt * 0.6;
    }

    this.bob = Math.sin(this.walkPhase) * (length > 0 ? 2.6 : 0.5);

    this.ghostClock += dt;
    for (const ghost of this.ghosts) {
      ghost.bob = Math.sin(this.ghostClock * 1.1 + ghost.x * 2.3) * 0.09
        + Math.sin(this.ghostClock * 0.37 + ghost.y) * 0.05;
    }

    const room = roomAt(this.manor, Math.floor(this.player.x), Math.floor(this.player.y));
    const roomId = room ? room.id : -1;
    if (roomId !== this.currentRoomId) {
      this.currentRoomId = roomId;
      this.options.onRoomChange?.(room);
    }

    let nearest: Ghost | null = null;
    let nearestDistance = 3.6;
    for (const ghost of this.ghosts) {
      if (!ghost.ghost) continue;
      const distance = Math.hypot(ghost.x - this.player.x, ghost.y - this.player.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = ghost.ghost;
      }
    }
    const nearestId = nearest ? nearest.id : -1;
    if (nearestId !== this.nearGhostId) {
      this.nearGhostId = nearestId;
      this.options.onGhostNear?.(nearest);
    }
  }

  /* -------------------------------------------------------------- painting */

  private drawFloor(horizon: number): void {
    const buffer = this.floorBuffer;
    const pixels = this.floorPixels;
    if (!buffer || !pixels) return;

    const { width: W, height: H } = this;
    const startY = Math.max(0, Math.floor(horizon) + 1);
    const dirX = Math.cos(this.player.angle);
    const dirY = Math.sin(this.player.angle);
    const planeX = -dirY * Math.tan(FOV / 2);
    const planeY = dirX * Math.tan(FOV / 2);
    const rayX0 = dirX - planeX;
    const rayY0 = dirY - planeY;
    const rayX1 = dirX + planeX;
    const rayY1 = dirY + planeY;

    for (let y = startY; y < H; y += 2) {
      const p = y - horizon;
      if (p <= 0.5) continue;
      const rowDistance = (EYE_HEIGHT * H) / p;
      if (rowDistance > MAX_DEPTH + 8) continue;

      const stepX = (rowDistance * (rayX1 - rayX0)) / W;
      const stepY = (rowDistance * (rayY1 - rayY0)) / W;
      let fx = this.player.x + rowDistance * rayX0;
      let fy = this.player.y + rowDistance * rayY0;

      const level = Math.max(0, Math.min(7, 7 - Math.floor(rowDistance / 2.4)));
      const row = y * W;
      const row2 = Math.min(H - 1, y + 1) * W;

      for (let x = 0; x < W; x += 2) {
        const cellX = Math.floor(fx);
        const cellY = Math.floor(fy);
        let style = 0;
        if (cellX >= 0 && cellY >= 0 && cellX < this.manor.width && cellY < this.manor.height) {
          style = this.floorIndex[cellY * this.manor.width + cellX] as number;
        }
        const tex = (this.floorMips[style] as Uint32Array[])[level] as Uint32Array;
        const texX = (fx * 64) & 63;
        const texY = (fy * 64) & 63;
        const color = tex[((texY & 63) << 6) + (texX & 63)] as number;
        pixels[row + x] = color;
        pixels[row + x + 1] = color;
        pixels[row2 + x] = color;
        pixels[row2 + x + 1] = color;
        fx += stepX * 2;
        fy += stepY * 2;
      }
    }

    this.ctx.putImageData(buffer, 0, 0, 0, startY, W, H - startY);
  }

  private drawWalls(horizon: number, flicker: number): void {
    const { width: W, height: H, ctx } = this;
    const dirX = Math.cos(this.player.angle);
    const dirY = Math.sin(this.player.angle);
    const planeX = -dirY * Math.tan(FOV / 2);
    const planeY = dirX * Math.tan(FOV / 2);
    const step = W > 720 ? 2 : 1;

    for (let column = 0; column < W; column += step) {
      const cameraX = (2 * column) / W - 1;
      const rayX = dirX + planeX * cameraX;
      const rayY = dirY + planeY * cameraX;

      let mapX = Math.floor(this.player.x);
      let mapY = Math.floor(this.player.y);
      const deltaX = Math.abs(rayX) < 1e-6 ? 1e6 : Math.abs(1 / rayX);
      const deltaY = Math.abs(rayY) < 1e-6 ? 1e6 : Math.abs(1 / rayY);
      const stepX = rayX < 0 ? -1 : 1;
      const stepY = rayY < 0 ? -1 : 1;
      let sideX = (rayX < 0 ? this.player.x - mapX : mapX + 1 - this.player.x) * deltaX;
      let sideY = (rayY < 0 ? this.player.y - mapY : mapY + 1 - this.player.y) * deltaY;

      let side = 0;
      let distance = 0;
      let hit = false;
      // The nearest doorway the ray passes through, if any: it still needs a
      // lintel drawn above the opening, otherwise doors read as missing walls.
      let doorDistance = 0;
      let doorSide = 0;
      let doorMapX = 0;
      let doorMapY = 0;
      for (let guard = 0; guard < 128; guard++) {
        if (sideX < sideY) {
          distance = sideX;
          sideX += deltaX;
          mapX += stepX;
          side = 0;
        } else {
          distance = sideY;
          sideY += deltaY;
          mapY += stepY;
          side = 1;
        }
        if (mapX < 0 || mapY < 0 || mapX >= this.manor.width || mapY >= this.manor.height) break;
        const tile = this.manor.tiles[mapY * this.manor.width + mapX] as number;
        if (tile === TILE_DOOR && doorDistance === 0) {
          doorDistance = distance;
          doorSide = side;
          doorMapX = mapX;
          doorMapY = mapY;
        }
        if (!isWalkable(tile)) {
          hit = true;
          break;
        }
      }
      if (!hit || distance <= 0.0001) {
        this.zbuffer[column] = MAX_DEPTH * 2;
        continue;
      }

      const perpDistance = Math.max(0.08, distance);
      this.zbuffer[column] = perpDistance;
      for (let i = 1; i < step; i++) this.zbuffer[column + i] = perpDistance;

      const wallHeight = (WALL_HEIGHT * H) / perpDistance;
      let drawStart = horizon - ((WALL_HEIGHT - EYE_HEIGHT) * H) / perpDistance;
      let height = wallHeight;
      let sourceY = 0;
      let sourceHeight = 1;

      if (drawStart < 0) {
        const cut = -drawStart / wallHeight;
        sourceY = cut;
        sourceHeight = 1 - cut;
        height = wallHeight - (-drawStart);
        drawStart = 0;
      }
      if (drawStart + height > H) {
        const cut = (drawStart + height - H) / wallHeight;
        sourceHeight -= cut;
        height = H - drawStart;
      }
      if (height <= 0 || sourceHeight <= 0) continue;

      // Texture column.
      const hitX = this.player.x + perpDistance * rayX;
      const hitY = this.player.y + perpDistance * rayY;
      let wallX = side === 0 ? hitY : hitX;
      wallX -= Math.floor(wallX);
      let texX = Math.floor(wallX * 64);
      if ((side === 0 && rayX > 0) || (side === 1 && rayY < 0)) texX = 63 - texX;

      const style = this.wallIndex[mapY * this.manor.width + mapX] as number;
      const texture = this.textures.walls[style] as HTMLCanvasElement;
      const texHeight = texture.height;
      ctx.drawImage(
        texture,
        texX, sourceY * texHeight, 1, Math.max(1, sourceHeight * texHeight),
        column, drawStart, step, height,
      );

      const fog = Math.min(1, perpDistance / 26);
      const darkness = Math.min(0.9, 0.03 + fog * 0.7 + (side === 1 ? 0.08 : 0)) * flicker;
      ctx.fillStyle = `rgba(9,6,12,${darkness})`;
      ctx.fillRect(column, drawStart, step, height);

      // Lintel over any doorway this column passed through.
      if (doorDistance > 0.18 && doorDistance < perpDistance) {
        const doorHitX = this.player.x + doorDistance * rayX;
        const doorHitY = this.player.y + doorDistance * rayY;
        let doorWallX = doorSide === 0 ? doorHitY : doorHitX;
        doorWallX -= Math.floor(doorWallX);
        let doorTexX = Math.floor(doorWallX * 64);
        if ((doorSide === 0 && rayX > 0) || (doorSide === 1 && rayY < 0)) doorTexX = 63 - doorTexX;

        const lintelTop = horizon - ((WALL_HEIGHT - EYE_HEIGHT) * H) / doorDistance;
        const lintelBottom = horizon - ((WALL_HEIGHT - 0.62 - EYE_HEIGHT) * H) / doorDistance;
        if (lintelBottom > lintelTop) {
          const doorTexture = this.textures.walls[
            this.wallIndex[doorMapY * this.manor.width + doorMapX] as number
          ] as HTMLCanvasElement;
          const lintelSource = Math.max(4, Math.round((0.7 / WALL_HEIGHT) * doorTexture.height));
          ctx.drawImage(
            doorTexture,
            doorTexX, 0, 1, lintelSource,
            column, lintelTop, step, lintelBottom - lintelTop,
          );
          const doorFog = Math.min(1, doorDistance / 26);
          const doorDark = Math.min(0.92, 0.02 + doorFog * 0.78 + (doorSide === 1 ? 0.08 : 0)) * flicker;
          ctx.fillStyle = `rgba(9,6,12,${doorDark})`;
          ctx.fillRect(column, lintelTop, step, lintelBottom - lintelTop);
        }
      }
    }
  }

  private drawSprites(horizon: number): void {
    const { width: W, height: H, ctx } = this;
    const dirX = Math.cos(this.player.angle);
    const dirY = Math.sin(this.player.angle);
    const planeX = -dirY * Math.tan(FOV / 2);
    const planeY = dirX * Math.tan(FOV / 2);
    const invDet = 1 / (planeX * dirY - dirX * planeY);

    const visible: Array<{ depth: number; screenX: number; top: number; width: number; height: number; asset: SpriteAsset; ghost: boolean }> = [];

    const consider = (item: Billboard, ghost: boolean) => {
      const dx = item.x - this.player.x;
      const dy = item.y - this.player.y;
      const transformX = invDet * (dirY * dx - dirX * dy);
      const depth = invDet * (-planeY * dx + planeX * dy);
      if (depth < 0.22 || depth > MAX_DEPTH) return;
      if (Math.abs(transformX) > depth * 1.9) return;

      const screenX = (W / 2) * (1 + transformX / depth);
      const scale = H / depth;
      const height = item.asset.height * scale;
      const width = item.asset.width * scale;
      const floorLine = horizon + scale * EYE_HEIGHT;
      const bottom = floorLine - item.asset.lift * scale - item.bob * scale;
      const top = bottom - height;
      if (screenX + width / 2 < 0 || screenX - width / 2 > W) return;
      visible.push({ depth, screenX, top, width, height, asset: item.asset, ghost });
    };

    for (const prop of this.props) consider(prop, false);
    for (const ghost of this.ghosts) consider(ghost, true);

    visible.sort((a, b) => b.depth - a.depth);

    // Sorted far to near; keep the nearest N when the screen is crowded.
    const drawList = visible.length > SPRITE_LIMIT
      ? visible.slice(visible.length - SPRITE_LIMIT)
      : visible;

    for (const sprite of drawList) {
      const left = sprite.screenX - sprite.width / 2;
      const alpha = sprite.ghost ? 0.82 + 0.14 * Math.sin(this.ghostClock * 1.7 + sprite.depth) : 1;
      ctx.globalAlpha = Math.max(0.35, Math.min(1, alpha));

      let runStart = -1;
      const startColumn = Math.max(0, Math.floor(left));
      const endColumn = Math.min(W - 1, Math.ceil(left + sprite.width));

      const flush = (from: number, to: number) => {
        if (to <= from) return;
        const srcX = ((from - left) / sprite.width) * sprite.asset.canvas.width;
        const srcW = ((to - from) / sprite.width) * sprite.asset.canvas.width;
        ctx.drawImage(
          sprite.asset.canvas,
          Math.max(0, srcX), 0, Math.max(1, srcW), sprite.asset.canvas.height,
          from, sprite.top, to - from, sprite.height,
        );
      };

      for (let column = startColumn; column <= endColumn; column += 2) {
        const inFront = sprite.depth < (this.zbuffer[column] as number);
        if (inFront && runStart < 0) runStart = column;
        if (!inFront && runStart >= 0) {
          flush(runStart, column);
          runStart = -1;
        }
      }
      if (runStart >= 0) flush(runStart, endColumn + 2);

      // Emissive pass: a soft additive bloom in front of the sprite.
      if (sprite.asset.glow > 0.4 && !sprite.ghost) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.12 * sprite.asset.glow;
        ctx.drawImage(sprite.asset.canvas, left, sprite.top, sprite.width, sprite.height);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
    }
  }

  private drawVignette(): void {
    const { ctx } = this;
    if (this.lantern) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = this.lantern;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (this.vignette) {
      ctx.fillStyle = this.vignette;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawMinimap(): void {
    const minimap = this.options.minimap;
    if (!minimap || !this.baseMap) return;
    const ctx = minimap.getContext('2d');
    if (!ctx) return;
    const scale = minimap.width / this.manor.width;

    ctx.clearRect(0, 0, minimap.width, minimap.height);
    ctx.drawImage(this.baseMap, 0, 0, minimap.width, minimap.height);

    for (const ghost of this.ghosts) {
      ctx.fillStyle = 'rgba(150,240,215,0.75)';
      ctx.beginPath();
      ctx.arc(ghost.x * scale, ghost.y * scale, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = this.player.x * scale;
    const py = this.player.y * scale;
    const angle = this.player.angle;
    ctx.fillStyle = '#ff9254';
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(angle) * 6, py + Math.sin(angle) * 6);
    ctx.lineTo(px + Math.cos(angle + 2.5) * 4, py + Math.sin(angle + 2.5) * 4);
    ctx.lineTo(px + Math.cos(angle - 2.5) * 4, py + Math.sin(angle - 2.5) * 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,146,84,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const reach = 14;
    ctx.lineTo(px + Math.cos(angle - 0.5) * reach, py + Math.sin(angle - 0.5) * reach);
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(angle + 0.5) * reach, py + Math.sin(angle + 0.5) * reach);
    ctx.stroke();
  }

  private render(now: number): void {
    const { ctx, width: W, height: H } = this;
    const time = now / 1000;
    const flicker = 0.9 + 0.06 * Math.sin(time * 3.1) + 0.04 * Math.sin(time * 7.7 + 1.3);
    const horizon = H / 2 + this.pitch + this.bob;

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    if (this.ceilingGradient) {
      ctx.fillStyle = this.ceilingGradient;
      ctx.fillRect(0, 0, W, Math.max(0, horizon));
    }

    this.drawFloor(horizon);
    this.drawWalls(horizon, flicker);
    if (this.topShade) {
      ctx.fillStyle = this.topShade;
      ctx.fillRect(0, 0, W, H * 0.58);
    }
    this.drawSprites(horizon);
    this.drawVignette();
    this.drawMinimap();
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000 || 0);
    this.lastTime = now;
    if (this.width === 0) this.resize();
    this.update(dt);
    this.render(now);
    this.frame = requestAnimationFrame(this.tick);
  };

  /** Distance travelled per tile, exposed for the HUD. */
  get tileMetres(): number {
    return TILE_METRES;
  }
}
