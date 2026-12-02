/**
 * UI controller.
 *
 * Owns the tiny amount of state the page has (seed, view, selected room),
 * keeps the blueprint, the record panel and the walkthrough in sync, and wires
 * the URL so a manor can be linked to directly.
 */

import { Ambience } from '../core/audio';
import { generateManor } from '../core/generator';
import { randomSeed } from '../core/rng';
import { manorDigest, manorToJSON } from '../core/serialize';
import { dreadLabel, type Ghost, type Manor, type Room } from '../core/types';
import { renderBlueprint } from '../render/blueprint';
import { buildSprites, type SpriteLibrary } from '../render/sprites';
import { buildTextures, type TextureSet } from '../render/textures';
import { Walkthrough } from '../render/walkthrough';

type ViewId = 'plan' | 'walk';
type PanelId = 'ghosts' | 'rooms';

const FEATURED: ReadonlyArray<{ seed: string; label: string }> = [
  { seed: 'ash-veil-347', label: 'Ash Veil' },
  { seed: 'kiroween-2026', label: 'Kiroween' },
  { seed: 'mourning-hollow', label: 'Mourning Hollow' },
  { seed: 'candlewick-19', label: 'Candlewick' },
  { seed: 'frost-bell-812', label: 'Frost Bell' },
];

const DREAD_NOTES: ReadonlyArray<[number, string]> = [
  [30, 'The house is quiet. That is not the same as empty.'],
  [48, 'Doors close on their own, politely.'],
  [66, 'The staff have stopped pretending not to hear it.'],
  [84, 'Do not accept an invitation to stay the night.'],
  [101, 'The surveyor did not come back.'],
];

function $<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => {
  switch (char) {
    case '&': return '&amp;';
    case '<': return '&lt;';
    case '>': return '&gt;';
    case '"': return '&quot;';
    default: return '&#39;';
  }
});

const els = {
  seedForm: $<HTMLFormElement>('seed-form'),
  seed: $<HTMLInputElement>('seed'),
  reroll: $<HTMLButtonElement>('reroll'),
  tabPlan: $<HTMLButtonElement>('tab-plan'),
  tabWalk: $<HTMLButtonElement>('tab-walk'),
  frame: $<HTMLDivElement>('stage-frame'),
  viewPlan: $<HTMLDivElement>('view-plan'),
  viewWalk: $<HTMLDivElement>('view-walk'),
  planHost: $<HTMLDivElement>('plan-host'),
  planTip: $<HTMLDivElement>('plan-tip'),
  canvas: $<HTMLCanvasElement>('walk-canvas'),
  minimap: $<HTMLCanvasElement>('minimap'),
  walkRoom: $<HTMLDivElement>('walk-room'),
  walkWhisper: $<HTMLParagraphElement>('walk-whisper'),
  walkPrompt: $<HTMLDivElement>('walk-prompt'),
  walkEnter: $<HTMLButtonElement>('walk-enter'),
  walkForward: $<HTMLButtonElement>('walk-forward'),
  manorName: $<HTMLHeadingElement>('manor-name'),
  manorAddress: $<HTMLParagraphElement>('manor-address'),
  manorStory: $<HTMLParagraphElement>('manor-story'),
  recordNo: $<HTMLSpanElement>('record-no'),
  statRooms: $<HTMLElement>('stat-rooms'),
  statArea: $<HTMLElement>('stat-area'),
  statDoors: $<HTMLElement>('stat-doors'),
  statGhosts: $<HTMLElement>('stat-ghosts'),
  dreadWord: $<HTMLSpanElement>('dread-word'),
  dreadFill: $<HTMLElement>('dread-fill'),
  dreadNote: $<HTMLParagraphElement>('dread-note'),
  ghostList: $<HTMLUListElement>('ghost-list'),
  roomList: $<HTMLOListElement>('room-list'),
  recordTabs: Array.from(document.querySelectorAll<HTMLButtonElement>('.record__tabs button')),
  featured: $<HTMLDivElement>('featured'),
  meta: $<HTMLParagraphElement>('stage-meta'),
  footerDigest: $<HTMLSpanElement>('footer-digest'),
  exportJson: $<HTMLButtonElement>('export-json'),
  copyLink: $<HTMLButtonElement>('copy-link'),
  sound: $<HTMLButtonElement>('sound'),
  soundLabel: $<HTMLSpanElement>('sound-label'),
  toast: $<HTMLDivElement>('toast'),
};

let manor: Manor;
let textures: TextureSet;
let sprites: SpriteLibrary;
let walker: Walkthrough | null = null;
let currentView: ViewId = 'plan';
let selectedRoomId = -1;

const ambience = new Ambience();
let toastTimer = 0;
let bannerTimer = 0;

const isTouch = (): boolean => window.matchMedia('(hover: none)').matches;

function toast(message: string): void {
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), 2200);
}

function download(name: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function syncUrl(): void {
  const url = new URL(window.location.href);
  url.searchParams.set('seed', manor.seed);
  if (currentView === 'walk') url.searchParams.set('view', 'walk');
  else url.searchParams.delete('view');
  window.history.replaceState(null, '', url);
}

/* ------------------------------------------------------------------ record */

function renderRecord(): void {
  els.manorName.textContent = manor.name;
  els.manorAddress.textContent = manor.address;
  els.manorStory.textContent = `Raised in ${manor.builtYear}. Empty for ${manor.abandonedYears} years, after ${manor.fate}.`;
  els.recordNo.textContent = `№ ${String((manor.seedHash % 9000) + 1000)}`;

  const area = manor.rooms.reduce((sum, room) => sum + room.area, 0);
  els.statRooms.textContent = String(manor.rooms.length);
  els.statArea.textContent = `${area} m²`;
  els.statArea.classList.toggle('is-long', `${area} m²`.length > 6);
  els.statDoors.textContent = String(manor.doors.length);
  els.statGhosts.textContent = String(manor.ghostCount);

  els.dreadWord.textContent = dreadLabel(manor.dread);
  els.dreadFill.style.setProperty('--dread', `${manor.dread}%`);
  const note = DREAD_NOTES.find(([limit]) => manor.dread < limit);
  els.dreadNote.textContent = note ? note[1] : '';

  renderGhosts();
  renderRooms();
  els.footerDigest.textContent = `MANOR ${manorDigest(manor)}`;
}

function renderGhosts(): void {
  const rows: string[] = [];
  for (const room of manor.rooms) {
    for (const ghost of room.ghosts) {
      rows.push(
        `<li class="roster__item">`
        + `<span class="roster__kind" data-kind="${ghost.kind}"></span>`
        + `<span class="roster__body">`
        + `<span class="roster__name">${escapeHtml(ghost.name)}</span>`
        + `<span class="roster__epithet">${escapeHtml(ghost.epithet)}</span>`
        + `</span>`
        + `<span class="roster__room">${escapeHtml(room.name.replace(/^The /, ''))}</span>`
        + `</li>`,
      );
    }
  }
  els.ghostList.innerHTML = rows.join('');
}

function renderRooms(): void {
  const rows = manor.rooms.map((room, index) => {
    const number = String(index + 1).padStart(2, '0');
    return (
      `<li class="roomlist__item" data-room="${room.id}">`
      + `<span class="roomlist__meta">${number}</span>`
      + `<span class="roomlist__body">`
      + `<span class="roomlist__name">${escapeHtml(room.name)}</span>`
      + `<span class="roomlist__epithet">${escapeHtml(room.epithet)}</span>`
      + `</span>`
      + `<span class="roomlist__meta">${room.area} m² · ${room.ghosts.length}</span>`
      + `<button class="roomlist__go" type="button" data-visit="${room.id}">Visit</button>`
      + `</li>`
    );
  });
  els.roomList.innerHTML = rows.join('');
}

function setPanel(panel: PanelId): void {
  els.ghostList.hidden = panel !== 'ghosts';
  els.roomList.hidden = panel !== 'rooms';
  for (const tab of els.recordTabs) {
    tab.setAttribute('aria-selected', String(tab.dataset.panel === panel));
  }
}

function selectRoom(id: number): void {
  const next = selectedRoomId === id ? -1 : id;
  selectedRoomId = next;

  for (const node of Array.from(document.querySelectorAll('.room.is-selected'))) {
    node.classList.remove('is-selected');
  }
  for (const node of Array.from(document.querySelectorAll('.roomlist__item.is-selected'))) {
    node.classList.remove('is-selected');
  }

  if (next < 0) return;
  document.querySelector(`.room[data-room="${next}"]`)?.classList.add('is-selected');
  const row = document.querySelector(`.roomlist__item[data-room="${next}"]`);
  row?.classList.add('is-selected');
  row?.scrollIntoView({ block: 'nearest' });
  setPanel('rooms');
}

/* -------------------------------------------------------------------- view */

function showRoomBanner(room: Room | null): void {
  if (!room) return;
  const name = els.walkRoom.querySelector('.walk-room__name');
  const epithet = els.walkRoom.querySelector('.walk-room__epithet');
  if (name) name.textContent = room.name;
  if (epithet) epithet.textContent = room.epithet;
  els.walkRoom.classList.add('is-visible');
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => els.walkRoom.classList.remove('is-visible'), 3800);
}

function showWhisper(ghost: Ghost | null): void {
  if (!ghost) {
    els.walkWhisper.classList.remove('is-visible');
    return;
  }
  els.walkWhisper.textContent = `${ghost.name}, ${ghost.epithet}`;
  els.walkWhisper.classList.add('is-visible');
}

function ensureWalker(): Walkthrough {
  if (!walker) {
    walker = new Walkthrough(els.canvas, manor, textures, sprites, {
      minimap: els.minimap,
      onRoomChange: showRoomBanner,
      onGhostNear: showWhisper,
      onLockChange: (locked) => {
        els.walkPrompt.hidden = locked || isTouch();
      },
    });
  }
  return walker;
}

function setView(view: ViewId): void {
  currentView = view;
  const walking = view === 'walk';
  els.viewPlan.hidden = walking;
  els.viewWalk.hidden = !walking;
  els.frame.classList.toggle('is-walk', walking);
  els.tabPlan.setAttribute('aria-selected', String(!walking));
  els.tabWalk.setAttribute('aria-selected', String(walking));

  if (walking) {
    const instance = ensureWalker();
    window.requestAnimationFrame(() => {
      instance.resize();
      instance.start();
    });
    els.walkPrompt.hidden = !isTouch() && document.pointerLockElement !== els.canvas;
  } else {
    walker?.stop();
    if (document.pointerLockElement === els.canvas) document.exitPointerLock();
  }
  syncUrl();
}

/* -------------------------------------------------------------- generation */

function applyManor(seed: string): void {
  manor = generateManor(seed);
  selectedRoomId = -1;

  els.seed.value = manor.seed;
  els.planHost.innerHTML = renderBlueprint(manor);
  els.planTip.classList.remove('is-visible');
  walker?.setManor(manor);

  renderRecord();
  els.meta.textContent = `seed ${manor.seedHash.toString(16).toUpperCase().padStart(8, '0')} · ${manor.rooms.length} rooms · ${manor.ghostCount} ghosts`;
  document.title = `${manor.name} — Hollow Manor`;

  if (currentView === 'walk' && walker) {
    window.requestAnimationFrame(() => {
      walker?.resize();
      walker?.start();
    });
  }
  syncUrl();
}

/* ------------------------------------------------------------------ events */

function bindBlueprint(): void {
  els.planHost.addEventListener('pointermove', (event) => {
    const target = (event.target as Element | null)?.closest('.room');
    if (!target) {
      els.planTip.classList.remove('is-visible');
      return;
    }
    const id = Number((target as SVGGElement).dataset.room);
    const room = manor.rooms[id];
    if (!room) return;

    els.planTip.innerHTML = `<b>${escapeHtml(room.name)}</b><em>${escapeHtml(room.epithet)}</em>`
      + `<span>${room.area} m² · ${room.ghosts.length} apparition${room.ghosts.length === 1 ? '' : 's'}</span>`;
    const frame = els.frame.getBoundingClientRect();
    const left = Math.min(frame.width - 268, Math.max(12, event.clientX - frame.left + 18));
    const top = Math.min(frame.height - 96, Math.max(12, event.clientY - frame.top + 18));
    els.planTip.style.left = `${left}px`;
    els.planTip.style.top = `${top}px`;
    els.planTip.classList.add('is-visible');
  });

  els.planHost.addEventListener('pointerleave', () => {
    els.planTip.classList.remove('is-visible');
  });

  els.planHost.addEventListener('click', (event) => {
    const target = (event.target as Element | null)?.closest('.room');
    if (!target) return;
    const id = Number((target as SVGGElement).dataset.room);
    if (Number.isFinite(id)) selectRoom(id);
  });
}

function bindEvents(): void {
  els.seedForm.addEventListener('submit', (event) => {
    event.preventDefault();
    applyManor(els.seed.value);
  });

  els.reroll.addEventListener('click', () => {
    applyManor(randomSeed());
  });

  els.tabPlan.addEventListener('click', () => setView('plan'));
  els.tabWalk.addEventListener('click', () => setView('walk'));

  for (const tab of els.recordTabs) {
    tab.addEventListener('click', () => {
      const panel = tab.dataset.panel;
      if (panel === 'ghosts' || panel === 'rooms') setPanel(panel);
    });
  }

  els.roomList.addEventListener('click', (event) => {
    const visit = (event.target as Element | null)?.closest('[data-visit]');
    if (visit) {
      const id = Number((visit as HTMLElement).dataset.visit);
      const room = manor.rooms[id];
      if (room) {
        setView('walk');
        ensureWalker().teleportTo(room);
        selectRoom(id);
      }
      return;
    }
    const row = (event.target as Element | null)?.closest('[data-room]');
    if (row) selectRoom(Number((row as HTMLElement).dataset.room));
  });

  els.walkEnter.addEventListener('click', () => {
    els.walkPrompt.hidden = true;
    if (!isTouch()) void els.canvas.requestPointerLock();
  });

  els.canvas.addEventListener('click', () => {
    if (!isTouch()) {
      els.walkPrompt.hidden = true;
      void els.canvas.requestPointerLock();
    }
  });

  const holdForward = (event: PointerEvent) => {
    event.preventDefault();
    walker?.setForward(true);
    els.walkForward.setPointerCapture(event.pointerId);
  };
  const releaseForward = () => walker?.setForward(false);
  els.walkForward.addEventListener('pointerdown', holdForward);
  els.walkForward.addEventListener('pointerup', releaseForward);
  els.walkForward.addEventListener('pointercancel', releaseForward);
  els.walkForward.addEventListener('pointerleave', releaseForward);

  els.exportJson.addEventListener('click', () => {
    download(`hollow-manor-${manor.seed.replace(/[^\w-]+/g, '_')}.json`, manorToJSON(manor), 'application/json');
    toast('Manor record exported');
  });

  els.copyLink.addEventListener('click', async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', manor.seed);
    try {
      await navigator.clipboard.writeText(url.toString());
      toast('Link copied');
    } catch {
      toast(url.toString());
    }
  });

  els.sound.addEventListener('click', async () => {
    const on = await ambience.toggle();
    els.sound.setAttribute('aria-pressed', String(on));
    els.soundLabel.textContent = on ? 'Sound on' : 'Sound off';
  });

  els.featured.addEventListener('click', (event) => {
    const chip = (event.target as Element | null)?.closest('[data-seed]');
    if (!chip) return;
    applyManor((chip as HTMLElement).dataset.seed ?? '');
  });

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => walker?.resize());
    observer.observe(els.frame);
  }
}

function renderFeatured(): void {
  const chips = FEATURED.map((entry) => {
    return `<button class="chip" type="button" data-seed="${escapeHtml(entry.seed)}">${escapeHtml(entry.label)}</button>`;
  });
  els.featured.innerHTML = `<span class="chips__label">Featured</span>${chips.join('')}`;
}

/* -------------------------------------------------------------------- boot */

export function boot(): void {
  textures = buildTextures();
  sprites = buildSprites();
  renderFeatured();

  const params = new URLSearchParams(window.location.search);
  const requested = params.get('seed')?.trim();
  applyManor(requested || randomSeed());
  bindEvents();
  bindBlueprint();

  if (params.get('view') === 'walk') {
    setView('walk');
  }
}
