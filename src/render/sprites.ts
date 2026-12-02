/**
 * Procedural billboard sprites for the walkthrough.
 *
 * Every prop and every ghost is drawn once into a small canvas at boot. The
 * raycaster only needs the bitmap and a world size, so adding a new kind of
 * furniture means adding one drawing function here.
 */

import type { GhostKind, PropKind } from '../core/types';

const PX_PER_TILE = 320;

export interface SpriteAsset {
  canvas: HTMLCanvasElement;
  /** Width in world tiles. */
  width: number;
  /** Height in world tiles. */
  height: number;
  /** How far the bottom edge floats above the floor, in tiles. */
  lift: number;
  solid: boolean;
  /** 0..1, adds an additive glow pass. */
  glow: number;
}

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function create(widthTiles: number, heightTiles: number, paint: Painter): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(12, Math.round(widthTiles * PX_PER_TILE));
  canvas.height = Math.max(12, Math.round(heightTiles * PX_PER_TILE));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  paint(ctx, canvas.width, canvas.height);
  return canvas;
}

function glowSpot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/* ------------------------------------------------------------------ props */

const candle: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.22, w * 1.5, 'rgba(255,170,70,0.35)');
  ctx.fillStyle = '#d9cba8';
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h * 0.98);
  ctx.lineTo(w * 0.4, h * 0.3);
  ctx.lineTo(w * 0.6, h * 0.3);
  ctx.lineTo(w * 0.64, h * 0.98);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,240,0.35)';
  ctx.fillRect(w * 0.42, h * 0.32, w * 0.06, h * 0.62);
  ctx.fillStyle = '#f7e7b0';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.24, w * 0.08, h * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb648';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.21, w * 0.055, h * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
};

const candelabra: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.2, w * 0.9, 'rgba(255,160,60,0.3)');
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.95);
  ctx.lineTo(w * 0.5, h * 0.34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.18, h * 0.42);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w * 0.82, h * 0.42);
  ctx.stroke();
  ctx.fillStyle = '#2a2016';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.96, w * 0.26, h * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const cx of [0.18, 0.5, 0.82]) {
    ctx.fillStyle = '#d9cba8';
    ctx.fillRect(w * (cx - 0.035), h * (cx === 0.5 ? 0.24 : 0.32), w * 0.07, h * 0.12);
    glowSpot(ctx, w * cx, h * (cx === 0.5 ? 0.18 : 0.26), w * 0.16, 'rgba(255,180,90,0.85)');
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.ellipse(w * cx, h * (cx === 0.5 ? 0.17 : 0.25), w * 0.03, h * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
  }
};

const pumpkin: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.55, w * 0.7, 'rgba(255,120,30,0.25)');
  ctx.fillStyle = '#a84a15';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.62, w * 0.44, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8621f';
  for (const offset of [-0.26, 0, 0.26]) {
    ctx.beginPath();
    ctx.ellipse(w * (0.5 + offset), h * 0.62, w * 0.15, h * 0.33, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5f6b32';
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.3);
  ctx.quadraticCurveTo(w * 0.56, h * 0.2, w * 0.6, h * 0.24);
  ctx.stroke();
  // Carved face, lit from inside.
  ctx.fillStyle = '#1a0c05';
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.55);
  ctx.lineTo(w * 0.42, h * 0.6);
  ctx.lineTo(w * 0.3, h * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.7, h * 0.55);
  ctx.lineTo(w * 0.58, h * 0.6);
  ctx.lineTo(w * 0.7, h * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.72);
  ctx.lineTo(w * 0.36, h * 0.68);
  ctx.lineTo(w * 0.42, h * 0.73);
  ctx.lineTo(w * 0.5, h * 0.68);
  ctx.lineTo(w * 0.58, h * 0.73);
  ctx.lineTo(w * 0.64, h * 0.68);
  ctx.lineTo(w * 0.7, h * 0.72);
  ctx.lineTo(w * 0.64, h * 0.79);
  ctx.lineTo(w * 0.36, h * 0.79);
  ctx.closePath();
  ctx.fill();
  glowSpot(ctx, w * 0.5, h * 0.66, w * 0.24, 'rgba(255,140,40,0.35)');
};

const crate: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#3f2c1b';
  ctx.fillRect(w * 0.08, h * 0.12, w * 0.84, h * 0.84);
  ctx.fillStyle = '#5b4026';
  ctx.fillRect(w * 0.11, h * 0.15, w * 0.78, h * 0.78);
  ctx.strokeStyle = '#31220f';
  ctx.lineWidth = Math.max(2, w * 0.035);
  for (const y of [0.15, 0.38, 0.62, 0.85]) {
    ctx.beginPath();
    ctx.moveTo(w * 0.11, h * y);
    ctx.lineTo(w * 0.89, h * y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h * 0.18);
  ctx.lineTo(w * 0.86, h * 0.88);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,210,0.08)';
  ctx.fillRect(w * 0.11, h * 0.15, w * 0.78, h * 0.05);
};

const coffin: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#231712';
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.06);
  ctx.lineTo(w * 0.66, h * 0.06);
  ctx.lineTo(w * 0.82, h * 0.28);
  ctx.lineTo(w * 0.7, h * 0.96);
  ctx.lineTo(w * 0.3, h * 0.96);
  ctx.lineTo(w * 0.18, h * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#43291f';
  ctx.beginPath();
  ctx.moveTo(w * 0.37, h * 0.1);
  ctx.lineTo(w * 0.63, h * 0.1);
  ctx.lineTo(w * 0.77, h * 0.3);
  ctx.lineTo(w * 0.66, h * 0.92);
  ctx.lineTo(w * 0.34, h * 0.92);
  ctx.lineTo(w * 0.23, h * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.22);
  ctx.lineTo(w * 0.5, h * 0.62);
  ctx.moveTo(w * 0.42, h * 0.32);
  ctx.lineTo(w * 0.58, h * 0.32);
  ctx.stroke();
};

const urn: Painter = (ctx, w, h) => {
  const gradient = ctx.createLinearGradient(0, h * 0.2, w, h * 0.9);
  gradient.addColorStop(0, '#6b5644');
  gradient.addColorStop(0.5, '#8a7159');
  gradient.addColorStop(1, '#4a3a2c');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.1);
  ctx.bezierCurveTo(w * 0.14, h * 0.28, w * 0.18, h * 0.78, w * 0.4, h * 0.95);
  ctx.lineTo(w * 0.6, h * 0.95);
  ctx.bezierCurveTo(w * 0.82, h * 0.78, w * 0.86, h * 0.28, w * 0.62, h * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,215,0.16)';
  ctx.beginPath();
  ctx.ellipse(w * 0.4, h * 0.5, w * 0.07, h * 0.24, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2018';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.1, w * 0.12, h * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
};

const books: Painter = (ctx, w, h) => {
  const rows = [
    { y: 0.72, color: '#5a2230', w: 0.8 },
    { y: 0.5, color: '#2c3b4a', w: 0.72 },
    { y: 0.28, color: '#4a3a22', w: 0.62 },
  ];
  for (const row of rows) {
    ctx.fillStyle = row.color;
    ctx.fillRect(w * (0.5 - row.w / 2), h * row.y, w * row.w, h * 0.2);
    ctx.fillStyle = 'rgba(230,215,180,0.5)';
    ctx.fillRect(w * (0.5 - row.w / 2), h * (row.y + 0.14), w * row.w, h * 0.03);
  }
};

const portrait: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#8a6a34';
  ctx.fillRect(w * 0.04, h * 0.03, w * 0.92, h * 0.94);
  ctx.fillStyle = '#1a1319';
  ctx.fillRect(w * 0.1, h * 0.09, w * 0.8, h * 0.82);
  // Head and shoulders, turned away.
  ctx.fillStyle = '#3a2c33';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.38, w * 0.16, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.9);
  ctx.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.78, h * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,190,120,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.02);
  ctx.strokeRect(w * 0.1, h * 0.09, w * 0.8, h * 0.82);
};

const clock: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#2c1c12';
  ctx.fillRect(w * 0.12, h * 0.02, w * 0.76, h * 0.96);
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(w * 0.17, h * 0.06, w * 0.66, h * 0.88);
  ctx.fillStyle = '#d9cba8';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.26, w * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a2016';
  ctx.lineWidth = Math.max(1, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.26);
  ctx.lineTo(w * 0.5, h * 0.15);
  ctx.moveTo(w * 0.5, h * 0.26);
  ctx.lineTo(w * 0.58, h * 0.28);
  ctx.stroke();
  ctx.fillStyle = 'rgba(10,8,6,0.65)';
  ctx.fillRect(w * 0.28, h * 0.52, w * 0.44, h * 0.36);
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = Math.max(1, w * 0.015);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.56);
  ctx.lineTo(w * 0.5, h * 0.84);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.86, w * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6a34';
  ctx.fill();
};

const bones: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#cfc4a8';
  ctx.beginPath();
  ctx.arc(w * 0.42, h * 0.52, w * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.32, h * 0.62, w * 0.2, h * 0.14);
  ctx.fillStyle = '#2a241c';
  ctx.beginPath();
  ctx.arc(w * 0.36, h * 0.5, w * 0.045, 0, Math.PI * 2);
  ctx.arc(w * 0.48, h * 0.5, w * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.36, h * 0.66, w * 0.12, h * 0.02);
  ctx.strokeStyle = '#cfc4a8';
  ctx.lineWidth = Math.max(3, w * 0.07);
  ctx.beginPath();
  ctx.moveTo(w * 0.6, h * 0.86);
  ctx.lineTo(w * 0.86, h * 0.6);
  ctx.moveTo(w * 0.6, h * 0.66);
  ctx.lineTo(w * 0.84, h * 0.9);
  ctx.stroke();
  ctx.fillStyle = '#cfc4a8';
  for (const [x, y] of [[0.86, 0.6], [0.6, 0.66], [0.84, 0.9], [0.6, 0.86]]) {
    ctx.beginPath();
    ctx.arc(w * x, h * y, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
};

const chair: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(w * 0.28, h * 0.08, w * 0.44, h * 0.52);
  ctx.fillStyle = '#4a3223';
  ctx.fillRect(w * 0.32, h * 0.12, w * 0.36, h * 0.44);
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(w * 0.22, h * 0.58, w * 0.56, h * 0.12);
  for (const x of [0.26, 0.66]) {
    ctx.fillRect(w * x, h * 0.7, w * 0.06, h * 0.26);
  }
};

const plant: Painter = (ctx, w, h) => {
  ctx.strokeStyle = '#3c5136';
  ctx.lineWidth = Math.max(2, w * 0.04);
  for (let i = 0; i < 6; i++) {
    const spread = (i - 2.5) * 0.13;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.72);
    ctx.bezierCurveTo(
      w * (0.5 + spread), h * 0.5,
      w * (0.5 + spread * 1.6), h * 0.28,
      w * (0.5 + spread * 2), h * 0.14,
    );
    ctx.stroke();
    ctx.fillStyle = '#4a6440';
    ctx.beginPath();
    ctx.ellipse(w * (0.5 + spread * 2), h * 0.15, w * 0.06, h * 0.1, spread * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#5a3a28';
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.72);
  ctx.lineTo(w * 0.7, h * 0.72);
  ctx.lineTo(w * 0.62, h * 0.96);
  ctx.lineTo(w * 0.38, h * 0.96);
  ctx.closePath();
  ctx.fill();
};

const cauldron: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.42, w * 0.5, 'rgba(90,240,150,0.35)');
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.62, w * 0.42, h * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f232a';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.4, w * 0.44, h * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#63d68f';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.4, w * 0.36, h * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
  glowSpot(ctx, w * 0.45, h * 0.32, w * 0.3, 'rgba(150,255,190,0.35)');
  ctx.fillStyle = '#14161a';
  ctx.fillRect(w * 0.16, h * 0.8, w * 0.12, h * 0.16);
  ctx.fillRect(w * 0.72, h * 0.8, w * 0.12, h * 0.16);
};

const gargoyle: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#3a3a3c';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.62, w * 0.24, h * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.26, w * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.28, h * 0.45);
  ctx.lineTo(w * 0.06, h * 0.3);
  ctx.lineTo(w * 0.2, h * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.72, h * 0.45);
  ctx.lineTo(w * 0.94, h * 0.3);
  ctx.lineTo(w * 0.8, h * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e0a040';
  ctx.beginPath();
  ctx.arc(w * 0.45, h * 0.25, w * 0.028, 0, Math.PI * 2);
  ctx.arc(w * 0.55, h * 0.25, w * 0.028, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2a2c';
  ctx.fillRect(w * 0.34, h * 0.88, w * 0.12, h * 0.1);
  ctx.fillRect(w * 0.54, h * 0.88, w * 0.12, h * 0.1);
};

const web: Painter = (ctx, w, h) => {
  ctx.strokeStyle = 'rgba(220,220,215,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  const cx = w * 0.05;
  const cy = h * 0.05;
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * w, cy + Math.sin(angle) * h);
    ctx.stroke();
  }
  for (let ring = 1; ring <= 4; ring++) {
    const radius = (ring / 4) * w;
    ctx.beginPath();
    for (let i = 0; i <= 7; i++) {
      const angle = (i / 7) * (Math.PI / 2);
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius * (h / w);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
};

/* ----------------------------------------------------------------- ghosts */

const wisp: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.45, w * 0.55, 'rgba(150,240,210,0.45)');
  const gradient = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, w * 0.34);
  gradient.addColorStop(0, 'rgba(235,255,248,0.95)');
  gradient.addColorStop(0.55, 'rgba(150,240,215,0.55)');
  gradient.addColorStop(1, 'rgba(120,220,200,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.42, w * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,250,230,0.35)';
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.6);
  ctx.quadraticCurveTo(w * 0.3, h * 0.86, w * 0.5, h * 0.92);
  ctx.quadraticCurveTo(w * 0.7, h * 0.86, w * 0.66, h * 0.6);
  ctx.closePath();
  ctx.fill();
};

const shade: Painter = (ctx, w, h) => {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, 'rgba(18,16,26,0.96)');
  gradient.addColorStop(0.7, 'rgba(14,12,20,0.9)');
  gradient.addColorStop(1, 'rgba(10,8,14,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.06);
  ctx.bezierCurveTo(w * 0.82, h * 0.12, w * 0.78, h * 0.58, w * 0.88, h * 0.96);
  ctx.lineTo(w * 0.12, h * 0.96);
  ctx.bezierCurveTo(w * 0.22, h * 0.58, w * 0.18, h * 0.12, w * 0.5, h * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cfe9ff';
  ctx.beginPath();
  ctx.ellipse(w * 0.4, h * 0.28, w * 0.035, h * 0.018, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.6, h * 0.28, w * 0.035, h * 0.018, 0, 0, Math.PI * 2);
  ctx.fill();
  glowSpot(ctx, w * 0.4, h * 0.28, w * 0.12, 'rgba(180,230,255,0.35)');
  glowSpot(ctx, w * 0.6, h * 0.28, w * 0.12, 'rgba(180,230,255,0.35)');
};

const revenant: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.4, w * 0.5, 'rgba(210,220,190,0.25)');
  ctx.fillStyle = 'rgba(226,222,196,0.9)';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.16, w * 0.15, h * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.4, h * 0.27, w * 0.2, h * 0.08);
  ctx.beginPath();
  ctx.moveTo(w * 0.32, h * 0.33);
  ctx.lineTo(w * 0.68, h * 0.33);
  ctx.lineTo(w * 0.62, h * 0.74);
  ctx.lineTo(w * 0.38, h * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(226,222,196,0.8)';
  ctx.lineWidth = Math.max(3, w * 0.05);
  ctx.beginPath();
  ctx.moveTo(w * 0.4, h * 0.36);
  ctx.lineTo(w * 0.18, h * 0.6);
  ctx.moveTo(w * 0.6, h * 0.36);
  ctx.lineTo(w * 0.82, h * 0.6);
  ctx.moveTo(w * 0.44, h * 0.74);
  ctx.lineTo(w * 0.4, h * 0.96);
  ctx.moveTo(w * 0.56, h * 0.74);
  ctx.lineTo(w * 0.6, h * 0.96);
  ctx.stroke();
  ctx.fillStyle = '#1a1a16';
  ctx.beginPath();
  ctx.ellipse(w * 0.44, h * 0.15, w * 0.035, h * 0.03, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.56, h * 0.15, w * 0.035, h * 0.03, 0, 0, Math.PI * 2);
  ctx.fill();
};

const lantern: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.55, w * 0.6, 'rgba(255,180,80,0.5)');
  ctx.strokeStyle = '#2a2018';
  ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.14, w * 0.1, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.fillRect(w * 0.3, h * 0.2, w * 0.4, h * 0.05);
  ctx.fillRect(w * 0.3, h * 0.72, w * 0.4, h * 0.06);
  ctx.fillStyle = 'rgba(255,200,120,0.28)';
  ctx.fillRect(w * 0.33, h * 0.25, w * 0.34, h * 0.47);
  const core = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.2);
  core.addColorStop(0, 'rgba(255,245,210,0.95)');
  core.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = core;
  ctx.fillRect(w * 0.2, h * 0.3, w * 0.6, h * 0.4);
};

const poltergeist: Painter = (ctx, w, h) => {
  glowSpot(ctx, w * 0.5, h * 0.5, w * 0.55, 'rgba(160,190,255,0.3)');
  ctx.strokeStyle = 'rgba(200,215,255,0.55)';
  ctx.lineWidth = Math.max(2, w * 0.02);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, w * (0.12 + i * 0.06), i * 0.7, i * 0.7 + Math.PI * 1.3);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(225,235,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(w * 0.42, h * 0.46, w * 0.035, h * 0.02, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.58, h * 0.46, w * 0.035, h * 0.02, 0, 0, Math.PI * 2);
  ctx.fill();
};

/* ------------------------------------------------------------------ index */

const PROP_PAINTERS: Record<PropKind, { paint: Painter; width: number; height: number; lift: number; solid: boolean; glow: number }> = {
  candle: { paint: candle, width: 0.24, height: 0.5, lift: 0, solid: false, glow: 0.5 },
  candelabra: { paint: candelabra, width: 0.5, height: 0.9, lift: 0, solid: false, glow: 0.7 },
  pumpkin: { paint: pumpkin, width: 0.55, height: 0.55, lift: 0, solid: false, glow: 0.35 },
  crate: { paint: crate, width: 0.62, height: 0.6, lift: 0, solid: true, glow: 0 },
  coffin: { paint: coffin, width: 0.95, height: 0.62, lift: 0, solid: true, glow: 0 },
  urn: { paint: urn, width: 0.45, height: 0.62, lift: 0, solid: true, glow: 0 },
  books: { paint: books, width: 0.45, height: 0.4, lift: 0, solid: false, glow: 0 },
  portrait: { paint: portrait, width: 0.6, height: 0.5, lift: 0.4, solid: false, glow: 0 },
  clock: { paint: clock, width: 0.5, height: 0.95, lift: 0, solid: false, glow: 0 },
  bones: { paint: bones, width: 0.5, height: 0.34, lift: 0, solid: false, glow: 0 },
  chair: { paint: chair, width: 0.48, height: 0.72, lift: 0, solid: false, glow: 0 },
  plant: { paint: plant, width: 0.5, height: 0.8, lift: 0, solid: false, glow: 0 },
  cauldron: { paint: cauldron, width: 0.62, height: 0.62, lift: 0, solid: true, glow: 0.5 },
  gargoyle: { paint: gargoyle, width: 0.58, height: 0.62, lift: 0, solid: true, glow: 0 },
  web: { paint: web, width: 0.55, height: 0.55, lift: 0.42, solid: false, glow: 0 },
};

const GHOST_PAINTERS: Record<GhostKind, { paint: Painter; width: number; height: number; lift: number; glow: number }> = {
  wisp: { paint: wisp, width: 0.62, height: 0.72, lift: 0.55, glow: 0.9 },
  shade: { paint: shade, width: 1.05, height: 1.5, lift: 0.1, glow: 0.25 },
  revenant: { paint: revenant, width: 0.7, height: 1.05, lift: 0.06, glow: 0.3 },
  lantern: { paint: lantern, width: 0.5, height: 0.62, lift: 0.65, glow: 0.95 },
  poltergeist: { paint: poltergeist, width: 0.8, height: 0.8, lift: 0.7, glow: 0.5 },
};

export interface SpriteLibrary {
  props: Record<PropKind, SpriteAsset>;
  ghosts: Record<GhostKind, SpriteAsset>;
}

export function buildSprites(): SpriteLibrary {
  const props = {} as Record<PropKind, SpriteAsset>;
  for (const [kind, spec] of Object.entries(PROP_PAINTERS) as Array<[PropKind, typeof PROP_PAINTERS[PropKind]]>) {
    props[kind] = {
      canvas: create(spec.width, spec.height, spec.paint),
      width: spec.width,
      height: spec.height,
      lift: spec.lift,
      solid: spec.solid,
      glow: spec.glow,
    };
  }
  const ghosts = {} as Record<GhostKind, SpriteAsset>;
  for (const [kind, spec] of Object.entries(GHOST_PAINTERS) as Array<[GhostKind, typeof GHOST_PAINTERS[GhostKind]]>) {
    ghosts[kind] = {
      canvas: create(spec.width, spec.height, spec.paint),
      width: spec.width,
      height: spec.height,
      lift: spec.lift,
      solid: false,
      glow: spec.glow,
    };
  }
  return { props, ghosts };
}
