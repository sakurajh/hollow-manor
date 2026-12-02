/**
 * Screenshot rig.
 *
 * Renders the running app in an installed Chromium browser and writes the images
 * used by the README and the submission page. It drives the real UI — clicking
 * the room index and the "Visit" buttons — so a broken interaction shows up as a
 * broken screenshot.
 *
 *   npm run dev          # in one terminal
 *   npm run shots        # in another
 */

import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.SHOT_BASE ?? 'http://localhost:5173';
const OUT = path.resolve(process.env.SHOT_OUT ?? 'docs/screenshots');
const SCALE = Number(process.env.SHOT_SCALE ?? 2);
const HEADLESS = process.env.SHOT_HEADFUL !== '1';

async function launch() {
  const channels = [process.env.SHOT_CHANNEL, 'msedge', 'chrome', undefined].filter(Boolean);
  let lastError;
  for (const channel of channels) {
    try {
      return await chromium.launch({ channel, headless: HEADLESS });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const browser = await launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: SCALE,
});
const page = await context.newPage();

await mkdir(OUT, { recursive: true });

// JPEG at 2x keeps the repository light without visible loss on a screenshot.
const shot = async (name, options = {}) => {
  await page.screenshot({
    path: path.join(OUT, `${name}.jpg`),
    type: 'jpeg',
    quality: 92,
    ...options,
  });
  console.log('captured', name);
};

const open = async (query) => {
  await page.goto(`${BASE}/${query}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
};

// 1. Hero: the survey sheet.
await open('?seed=ash-veil-347');
await shot('hero');

// 2. A second manor, to show the generator's range.
await open('?seed=kiroween-2026');
await shot('blueprint-kiroween');

// 3. A denser plan.
await open('?seed=mourning-hollow');
await shot('blueprint-mourning-hollow');

// 4. Walkthrough, looking down a passage.
await open('?seed=ash-veil-347&view=walk');
await page.evaluate(() => {
  const prompt = document.getElementById('walk-prompt');
  if (prompt) prompt.hidden = true;
});
await page.waitForTimeout(400);
await shot('walkthrough-corridor');

// 5. Walkthrough, standing in the ballroom: exercises the room index + visit
//    flow and shows furniture, a ghost and the whisper line.
await page.click('[data-panel="rooms"]');
const ballroom = page.locator('.roomlist__item', { hasText: 'Ballroom' }).first();
await ballroom.locator('.roomlist__go').click();
await page.waitForTimeout(700);
await page.keyboard.down('e');
await page.waitForTimeout(280);
await page.keyboard.up('e');
await page.waitForTimeout(400);
await shot('walkthrough-ballroom');

// 6. Mobile layout.
await page.setViewportSize({ width: 430, height: 900 });
await open('?seed=ash-veil-347');
await shot('mobile');

await browser.close();
console.log(`\nWrote ${OUT}`);
