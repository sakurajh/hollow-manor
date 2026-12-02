/**
 * Kiro looks for its workspace files in `.kiro/` at the project root, while the
 * Kiroween submission rules ask for a visible `kiro/` directory. This project
 * keeps the readable copy in `kiro/` and mirrors it to `.kiro/` on demand.
 *
 *   npm run kiro:link
 *
 * The mirrored directory is ignored by git, so there is exactly one source of
 * truth and no duplicated specs to drift apart.
 */

import { cp, mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const source = path.join(root, 'kiro');
const target = path.join(root, '.kiro');

try {
  await stat(source);
} catch {
  console.error('No kiro/ directory found. Run this from the project root.');
  process.exit(1);
}

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true });

console.log('Mirrored kiro/ -> .kiro/');
console.log('Open the project in Kiro to pick up the specs, steering, hooks and agents.');
