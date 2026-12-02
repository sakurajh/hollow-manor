/**
 * Turns the raw screen recording into the upload-ready demo.
 *
 * Trims the blank lead-in, burns in a handful of caption cards timed from the
 * beats recorded by `record-demo.mjs`, and encodes H.264 720p with faststart so
 * YouTube accepts it immediately.
 *
 *   npm run demo        # record + encode
 */

import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const RAW = path.resolve('.tmp/video-raw');
const OUT_DIR = path.resolve('docs/video');
const OUT = path.join(OUT_DIR, 'hollow-manor-demo.mp4');

const { marks, video } = JSON.parse(await readFile(path.join(RAW, 'marks.json'), 'utf8'));
if (!video) throw new Error('No recording found. Run scripts/record-demo.mjs first.');

const at = (label) => marks.find((mark) => mark.label === label)?.t ?? 0;
const trim = Math.max(0, at('intro') - 0.4);
// Caption times are measured on the encoded timeline, not the raw one, so
// they are used as-is: the trim has already happened by this point.
const t = (seconds) => Math.max(0, seconds);

await mkdir(OUT_DIR, { recursive: true });
await copyFile('C:/Windows/Fonts/segoeui.ttf', path.join(RAW, 'demo-font.ttf')).catch(() => {});

const cards = [
  { start: 0.2, end: 3.6, text: 'HOLLOW MANOR', size: 46, y: 'h/2-46', scrim: true },
  { start: 0.2, end: 3.6, text: 'every seed raises a different haunted house', size: 22, y: 'h/2+16', scrim: true },
  { start: 4.4, end: 9.6, text: 'Hover a room for its record. Click to pin it.', size: 22, y: 'h-50' },
  { start: 9.9, end: 12.6, text: 'Built spec-first in Kiro with specs steering hooks and agents', size: 21, y: 'h-50' },
  { start: 15.4, end: 19.0, text: 'Step inside. The same tile grid rendered by a raycaster.', size: 22, y: 'h-50' },
  { start: 24.0, end: 26.8, text: 'Rooms furniture and whoever stayed behind', size: 22, y: 'h-50' },
  { start: 28.2, end: 99, text: 'hollow-manor.app.workbuddy.host', size: 24, y: 'h-50' },
];

const escape = (text) => text.replace(/([:',\\])/g, '\\$1');

const filters = [
  'scale=1280:648:flags=lanczos',
  'fps=30',
  // A 72 px band under the app gives captions somewhere to live without
  // covering the drawing.
  'pad=1280:720:0:0:color=black',
  'drawbox=x=0:y=648:w=iw:h=72:color=0x0a0711:t=fill',
  "drawbox=x=0:y=0:w=iw:h=648:color=black@0.74:t=fill:enable='between(t,0.15,3.7)'",
  ...cards.map((card) => {
    const from = t(card.start).toFixed(2);
    const to = t(card.end).toFixed(2);
    return [
      'drawtext=fontfile=demo-font.ttf',
      `text='${escape(card.text)}'`,
      `fontsize=${card.size}`,
      'fontcolor=white',
      'x=(w-text_w)/2',
      `y=${card.y}`,
      'box=0',
      `enable='between(t,${from},${to})'`,
    ].join(':');
  }),
  'format=yuv420p',
];

const args = [
  '-y',
  '-ss', trim.toFixed(2),
  '-i', video,
  '-vf', filters.join(','),
  '-c:v', 'libx264',
  '-preset', 'slow',
  '-crf', '20',
  '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart',
  '-an',
  OUT,
];

console.log('encoding', OUT);
execFileSync('ffmpeg', args, { stdio: 'inherit', cwd: RAW });
console.log('done');
