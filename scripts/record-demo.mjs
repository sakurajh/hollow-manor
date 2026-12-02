/**
 * Demo recording.
 *
 * Drives the real UI in a 1920×1080 context with Playwright's video recorder and
 * writes a webm plus a JSON of beat timings, which `scripts/encode-demo.mjs`
 * uses to burn in title cards. Run the dev server first.
 */

import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.DEMO_BASE ?? 'http://localhost:5173';
const RAW = path.resolve('.tmp/video-raw');

await mkdir(RAW, { recursive: true });

const browser = await chromium.launch({ channel: process.env.SHOT_CHANNEL ?? 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: RAW, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const video = page.video();

const t0 = Date.now();
const marks = [];
const mark = (label) => {
  marks.push({ label, t: Math.round((Date.now() - t0) / 100) / 10 });
  console.log(label, marks[marks.length - 1].t);
};
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`${BASE}/?seed=ash-veil-347`, { waitUntil: 'networkidle' });
mark('intro');
await wait(5200);

// Hover two rooms so the tooltip is visible on camera.
const rooms = page.locator('.room');
await rooms.nth(2).hover();
await wait(1600);
await rooms.nth(5).hover();
await wait(1600);
mark('tooltip');

await rooms.nth(2).click();
await wait(1800);

// New seed: the sheet redraws from scratch.
await page.fill('#seed', 'kiroween-2026');
await page.press('#seed', 'Enter');
await wait(700);
mark('seed');
await wait(4600);

// Walkthrough. Walk out of the foyer, then a small turn to open the corridor.
await page.click('#tab-walk');
await wait(700);
await page.evaluate(() => {
  const prompt = document.getElementById('walk-prompt');
  if (prompt) prompt.hidden = true;
});
mark('walk');
await wait(1600);
await page.keyboard.down('w');
await wait(1700);
await page.keyboard.up('w');
await wait(1200);

// Teleport to the ballroom through the room index and hold on it: this is the
// one shot where furniture, the room banner and a whisper are all on screen.
await page.click('[data-panel="rooms"]');
await wait(600);
await page.locator('.roomlist__item', { hasText: 'Ballroom' }).first().locator('.roomlist__go').click();
await wait(1500);
mark('ballroom');
await page.keyboard.down('q');
await wait(1400);
await page.keyboard.up('q');
await wait(2600);

// Back to the sheet for a third manor.
await page.click('#tab-plan');
await wait(700);
await page.fill('#seed', 'mourning-hollow');
await page.press('#seed', 'Enter');
await wait(1000);
mark('outro');
await wait(5600);

await context.close();
await browser.close();

const videoPath = video ? await video.path() : null;
await writeFile('.tmp/video-raw/marks.json', JSON.stringify({ marks, video: videoPath }, null, 2));
console.log('video:', videoPath);
