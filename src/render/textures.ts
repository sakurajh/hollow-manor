/**
 * Procedural textures.
 *
 * The whole project ships without image assets: every wall and floor texture is
 * painted into a 64×64 canvas at boot. That keeps the bundle tiny, avoids
 * loading flicker, and means the look is part of the code rather than a folder
 * of JPEGs nobody can diff.
 */

import { Rng, hashSeed } from '../core/rng';
import type { FloorStyle, WallStyle } from '../core/types';

export const TEXTURE_SIZE = 64;

export const WALL_ORDER: readonly WallStyle[] = [
  'brick', 'plaster', 'wood', 'stone', 'tile', 'wallpaper',
];
export const FLOOR_ORDER: readonly FloorStyle[] = [
  'boards', 'checker', 'flagstone', 'carpet', 'mosaic', 'dirt',
];

export const WALL_INDEX: Record<WallStyle, number> = {
  brick: 0, plaster: 1, wood: 2, stone: 3, tile: 4, wallpaper: 5,
};
export const FLOOR_INDEX: Record<FloorStyle, number> = {
  boards: 0, checker: 1, flagstone: 2, carpet: 3, mosaic: 4, dirt: 5,
};

export interface TextureSet {
  walls: HTMLCanvasElement[];
  floors: HTMLCanvasElement[];
}

function makeCanvas(size = TEXTURE_SIZE): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return { canvas, ctx };
}

function grain(ctx: CanvasRenderingContext2D, rng: Rng, amount: number): void {
  const image = ctx.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const delta = (rng.next() * 2 - 1) * amount;
    data[i] = Math.max(0, Math.min(255, (data[i] as number) + delta));
    data[i + 1] = Math.max(0, Math.min(255, (data[i + 1] as number) + delta));
    data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] as number) + delta));
  }
  ctx.putImageData(image, 0, 0);
}

function shade(hex: string, factor: number): string {
  const value = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((value >> 16) & 255) * factor);
  const g = Math.min(255, ((value >> 8) & 255) * factor);
  const b = Math.min(255, (value & 255) * factor);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function brick(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#3a2c2e';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  const rowHeight = 8;
  for (let row = 0; row < TEXTURE_SIZE / rowHeight; row++) {
    const offset = row % 2 === 0 ? 0 : -8;
    for (let col = -1; col < 9; col++) {
      const x = col * 16 + offset;
      const y = row * rowHeight;
      const tint = 0.75 + rng.next() * 0.45;
      ctx.fillStyle = shade('#7d4a45', tint);
      ctx.fillRect(x + 1, y + 1, 14, rowHeight - 2);
      ctx.fillStyle = `rgba(255,220,190,${0.05 + rng.next() * 0.05})`;
      ctx.fillRect(x + 1, y + 1, 14, 1);
    }
  }
  grain(ctx, rng, 14);
}

function plaster(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#8b8071';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let i = 0; i < 46; i++) {
    const x = rng.next() * TEXTURE_SIZE;
    const y = rng.next() * TEXTURE_SIZE;
    const r = 3 + rng.next() * 10;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng.bool(0.55);
    gradient.addColorStop(0, dark ? 'rgba(38,32,28,0.16)' : 'rgba(126,116,98,0.14)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hairline cracks.
  ctx.strokeStyle = 'rgba(28,22,20,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    let x = rng.next() * TEXTURE_SIZE;
    let y = rng.next() * TEXTURE_SIZE;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 8; step++) {
      x += (rng.next() - 0.5) * 10;
      y += rng.next() * 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  grain(ctx, rng, 10);
}

function wood(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#3d2a1e';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let plank = 0; plank < 4; plank++) {
    const x = plank * 16;
    ctx.fillStyle = shade('#6d4a30', 0.8 + rng.next() * 0.4);
    ctx.fillRect(x + 1, 0, 14, TEXTURE_SIZE);
    ctx.strokeStyle = 'rgba(20,12,8,0.34)';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const gx = x + 3 + rng.next() * 10;
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 3, 20, gx - 3, 44, gx + 2, 64);
    }
    ctx.stroke();
  }
  grain(ctx, rng, 9);
}

function stone(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#2e2a2c';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const x = col * 32 + (row % 2 === 0 ? 0 : 16);
      const y = row * 32;
      ctx.fillStyle = shade('#6f6a5f', 0.8 + rng.next() * 0.35);
      ctx.fillRect(x + 1, y + 1, 30, 30);
      ctx.fillStyle = 'rgba(255,255,240,0.06)';
      ctx.fillRect(x + 1, y + 1, 30, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 1, y + 29, 30, 2);
    }
  }
  grain(ctx, rng, 12);
}

function tile(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#3e3b38';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = shade('#a9a99c', 0.82 + rng.next() * 0.3);
      ctx.fillRect(col * 16 + 1, row * 16 + 1, 14, 14);
      if (rng.bool(0.25)) {
        ctx.fillStyle = 'rgba(70,60,40,0.18)';
        ctx.fillRect(col * 16 + 2, row * 16 + 2, 12, 12);
      }
    }
  }
  grain(ctx, rng, 10);
}

function wallpaper(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#54405c';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let x = 0; x < TEXTURE_SIZE; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(255,220,190,0.06)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(x, 0, 4, TEXTURE_SIZE);
  }
  ctx.fillStyle = 'rgba(200,160,120,0.16)';
  for (let y = 8; y < TEXTURE_SIZE; y += 16) {
    for (let x = 4; x < TEXTURE_SIZE; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x + 3, y);
      ctx.lineTo(x, y + 3);
      ctx.lineTo(x - 3, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  grain(ctx, rng, 8);
}

function boards(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#3a2a1e';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let row = 0; row < 8; row++) {
    const y = row * 8;
    ctx.fillStyle = shade('#6b4a31', 0.78 + rng.next() * 0.4);
    ctx.fillRect(0, y + 1, TEXTURE_SIZE, 6);
    ctx.strokeStyle = 'rgba(15,10,6,0.55)';
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const gy = y + 2 + rng.next() * 4;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(20, gy + rng.next() * 2 - 1, 40, gy - rng.next() * 2, 64, gy);
    }
    ctx.stroke();
    if (rng.bool(0.3)) {
      ctx.fillStyle = 'rgba(20,12,8,0.6)';
      ctx.beginPath();
      ctx.arc(rng.next() * 64, y + 4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  grain(ctx, rng, 9);
}

function checker(ctx: CanvasRenderingContext2D, rng: Rng): void {
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const light = (row + col) % 2 === 0;
      ctx.fillStyle = light ? shade('#c9c0aa', 0.72 + rng.next() * 0.2) : shade('#38322e', 0.9);
      ctx.fillRect(col * 32, row * 32, 32, 32);
    }
  }
  ctx.fillStyle = 'rgba(30,25,20,0.35)';
  ctx.fillRect(31, 0, 2, 64);
  ctx.fillRect(0, 31, 64, 2);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(30,24,18,${rng.next() * 0.12})`;
    ctx.fillRect(rng.next() * 64, rng.next() * 64, rng.next() * 5, rng.next() * 3);
  }
  grain(ctx, rng, 8);
}

function flagstone(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#2a2622';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = col * 22 + (row % 2 === 0 ? 0 : 10) - 4;
      const y = row * 22;
      const w = 18 + rng.next() * 4;
      const h = 18 + rng.next() * 3;
      ctx.fillStyle = shade('#6b665c', 0.75 + rng.next() * 0.4);
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + w - 2, y + 1 + rng.next() * 2);
      ctx.lineTo(x + w - 1, y + h - 2);
      ctx.lineTo(x + 3, y + h - 1);
      ctx.closePath();
      ctx.fill();
    }
  }
  grain(ctx, rng, 12);
}

function carpet(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#5c1f2b';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.strokeStyle = 'rgba(150,110,60,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 56, 56);
  ctx.strokeStyle = 'rgba(150,110,60,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(9, 9, 46, 46);
  ctx.fillStyle = 'rgba(160,120,70,0.14)';
  for (let y = 16; y < 52; y += 12) {
    for (let x = 16; x < 52; x += 12) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  grain(ctx, rng, 16);
}

function mosaic(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#1b1a18';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const palette = ['#5a6f68', '#7a6a4a', '#4a4a56', '#6b5a4a'];
      ctx.fillStyle = shade(palette[Math.floor(rng.next() * palette.length)] as string, 0.7 + rng.next() * 0.5);
      ctx.fillRect(col * 8 + 1, row * 8 + 1, 6, 6);
    }
  }
  grain(ctx, rng, 10);
}

function dirt(ctx: CanvasRenderingContext2D, rng: Rng): void {
  ctx.fillStyle = '#48382b';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let i = 0; i < 120; i++) {
    const r = rng.next() * 3 + 0.6;
    ctx.fillStyle = shade('#5a4636', 0.6 + rng.next() * 0.7);
    ctx.beginPath();
    ctx.arc(rng.next() * 64, rng.next() * 64, r, 0, Math.PI * 2);
    ctx.fill();
  }
  grain(ctx, rng, 18);
}

const WALL_PAINTERS: Record<WallStyle, (ctx: CanvasRenderingContext2D, rng: Rng) => void> = {
  brick, plaster, wood, stone, tile, wallpaper,
};
const FLOOR_PAINTERS: Record<FloorStyle, (ctx: CanvasRenderingContext2D, rng: Rng) => void> = {
  boards, checker, flagstone, carpet, mosaic, dirt,
};

/**
 * A wall is 2.7 m tall, so a 64 px square texture would stretch badly. The
 * pattern is stacked three times into a 64×192 sheet, which gives roughly
 * square texels once it is wrapped around the wall.
 */
const WALL_REPEATS = 3;

function tileVertically(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE * WALL_REPEATS;
  const ctx = canvas.getContext('2d');
  if (!ctx) return source;
  for (let i = 0; i < WALL_REPEATS; i++) {
    ctx.drawImage(source, 0, i * TEXTURE_SIZE);
  }
  return canvas;
}

export function buildTextures(): TextureSet {
  const walls = WALL_ORDER.map((style) => {
    const { canvas, ctx } = makeCanvas();
    WALL_PAINTERS[style](ctx, new Rng(hashSeed(`wall:${style}`)));
    return tileVertically(canvas);
  });
  const floors = FLOOR_ORDER.map((style) => {
    const { canvas, ctx } = makeCanvas();
    FLOOR_PAINTERS[style](ctx, new Rng(hashSeed(`floor:${style}`)));
    return canvas;
  });
  return { walls, floors };
}
