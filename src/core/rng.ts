/**
 * Deterministic pseudo-randomness.
 *
 * Every manor must be reproducible from its seed alone: the same string has to
 * produce byte-identical output on any machine. That rules out Math.random and
 * Date, so we use FNV-1a for the string hash and mulberry32 for the stream.
 * Both rely only on 32-bit integer arithmetic, which is exact in JavaScript.
 */

/** FNV-1a, 32-bit. Stable across engines and platforms. */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export class Rng {
  private state: number;

  constructor(seed: number) {
    // A zero state would make mulberry32 degenerate, so fold it to a constant.
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Uniform integer in [min, max], inclusive. */
  int(min: number, max: number): number {
    if (max < min) return min;
    return min + Math.floor(this.next() * (max - min + 1));
  }

  float(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  bool(probability = 0.5): boolean {
    return this.next() < probability;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)] as T;
  }

  /** Fisher-Yates, returns a new array. */
  shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  }

  /** Pick from a weighted list. Weights must be positive. */
  weighted<T>(items: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (const entry of items) total += entry.weight;
    let roll = this.next() * total;
    for (const entry of items) {
      roll -= entry.weight;
      if (roll <= 0) return entry.item;
    }
    return items[items.length - 1]!.item;
  }
}

/** Human-friendly seed such as "ashen-veil-3471". */
const SEED_HEADS = [
  'ashen', 'bleak', 'cinder', 'dusk', 'ember', 'frost', 'grave', 'hollow',
  'ivory', 'lunar', 'moss', 'night', 'pale', 'quiet', 'rotten', 'sable',
  'thorn', 'umber', 'velvet', 'wither', 'yew', 'crypt', 'murk', 'hush',
];
const SEED_TAILS = [
  'veil', 'bell', 'candle', 'cradle', 'door', 'garden', 'glass', 'hollow',
  'lantern', 'mirror', 'moth', 'organ', 'pew', 'quill', 'raven', 'shroud',
  'stair', 'vault', 'well', 'window', 'wreath', 'bone', 'clock', 'ash',
];

export function randomSeed(): string {
  const head = SEED_HEADS[Math.floor(Math.random() * SEED_HEADS.length)];
  const tail = SEED_TAILS[Math.floor(Math.random() * SEED_TAILS.length)];
  const number = 100 + Math.floor(Math.random() * 900);
  return `${head}-${tail}-${number}`;
}
