/**
 * The vocabulary of the manor: room blueprints, ghost names, house names.
 *
 * Keeping the copy in one place makes it easy to keep the tone consistent
 * (period gothic, dry, never jokey) and lets the generator stay purely
 * structural.
 */

import type { GhostKind, RoomType } from './types';

export const ROOM_TYPES: readonly RoomType[] = [
  {
    id: 'foyer',
    label: 'Foyer',
    weight: 0,
    floor: 'boards',
    wall: 'wallpaper',
    ghostBias: 0.8,
    props: [
      { kind: 'candelabra', count: [1, 1] },
      { kind: 'clock', count: [0, 1] },
      { kind: 'portrait', count: [1, 2] },
    ],
    epithets: [
      'where the door will not stay shut',
      'where every guest was announced twice',
      'the last room to keep its warmth',
      'where the bell-pull rings by itself',
    ],
  },
  {
    id: 'parlor',
    label: 'Parlor',
    weight: 10,
    floor: 'carpet',
    wall: 'wallpaper',
    ghostBias: 1,
    props: [
      { kind: 'chair', count: [2, 4] },
      { kind: 'portrait', count: [1, 2] },
      { kind: 'candelabra', count: [1, 1] },
    ],
    epithets: [
      'where the tea was poured for four',
      'smelling faintly of cold lavender',
      'where the conversation stopped',
      'with a fire that has never been lit',
    ],
  },
  {
    id: 'library',
    label: 'Library',
    weight: 9,
    floor: 'boards',
    wall: 'wood',
    ghostBias: 1.3,
    props: [
      { kind: 'books', count: [5, 8] },
      { kind: 'candle', count: [1, 3] },
      { kind: 'chair', count: [1, 2] },
    ],
    epithets: [
      'where the books reshelve themselves',
      'the room that reads back',
      'where the catalogue ends at M',
      'where no one has finished a page',
    ],
  },
  {
    id: 'kitchen',
    label: 'Kitchen',
    weight: 8,
    floor: 'checker',
    wall: 'tile',
    ghostBias: 0.7,
    props: [
      { kind: 'crate', count: [2, 4] },
      { kind: 'cauldron', count: [1, 1] },
      { kind: 'urn', count: [1, 3] },
    ],
    epithets: [
      'where the hearth was never banked',
      'smelling of bones and rosemary',
      'where the knives remember',
      'where the oven is always warm',
    ],
  },
  {
    id: 'dining',
    label: 'Dining Room',
    weight: 7,
    floor: 'carpet',
    wall: 'wood',
    ghostBias: 1.1,
    props: [
      { kind: 'chair', count: [3, 5] },
      { kind: 'candelabra', count: [2, 3] },
      { kind: 'portrait', count: [1, 1] },
    ],
    epithets: [
      'set for a dinner that never ended',
      'where the plates are always warm',
      'with thirteen chairs and twelve names',
      'where the wine turned to dust',
    ],
  },
  {
    id: 'chapel',
    label: 'Chapel',
    weight: 5,
    floor: 'flagstone',
    wall: 'stone',
    ghostBias: 1.4,
    props: [
      { kind: 'candle', count: [4, 7] },
      { kind: 'gargoyle', count: [1, 2] },
      { kind: 'chair', count: [1, 2] },
    ],
    epithets: [
      'where one pew is always occupied',
      'where the candles relight',
      'the only room without an echo',
      'where the hymn stops at the third verse',
    ],
  },
  {
    id: 'crypt',
    label: 'Crypt',
    weight: 4,
    floor: 'flagstone',
    wall: 'stone',
    ghostBias: 1.8,
    props: [
      { kind: 'coffin', count: [2, 4] },
      { kind: 'bones', count: [2, 4] },
      { kind: 'candle', count: [1, 2] },
    ],
    epithets: [
      'where the floor is warmer than the air',
      'the room the house built first',
      'where the names have worn off',
      'where the dust will not settle',
    ],
  },
  {
    id: 'nursery',
    label: 'Nursery',
    weight: 5,
    floor: 'boards',
    wall: 'wallpaper',
    ghostBias: 1.5,
    props: [
      { kind: 'chair', count: [1, 2] },
      { kind: 'pumpkin', count: [1, 1] },
      { kind: 'urn', count: [0, 1] },
    ],
    epithets: [
      'where the rocking chair keeps time',
      'with a crib no one will move',
      'where the toys face the door',
      'where the lullaby is hummed off-key',
    ],
  },
  {
    id: 'study',
    label: 'Study',
    weight: 7,
    floor: 'carpet',
    wall: 'wood',
    ghostBias: 1,
    props: [
      { kind: 'books', count: [3, 5] },
      { kind: 'candle', count: [1, 2] },
      { kind: 'clock', count: [0, 1] },
      { kind: 'chair', count: [1, 1] },
    ],
    epithets: [
      'where the ink never dries',
      'where a letter is always half-written',
      'where the clock disagrees with the house',
      'where the desk was cleared in a hurry',
    ],
  },
  {
    id: 'conservatory',
    label: 'Conservatory',
    weight: 5,
    floor: 'mosaic',
    wall: 'plaster',
    ghostBias: 0.9,
    props: [
      { kind: 'plant', count: [4, 6] },
      { kind: 'urn', count: [1, 2] },
    ],
    epithets: [
      'where the plants grew the wrong way',
      'glass roof, no sky',
      'where something still waters them',
      'warm, and entirely without light',
    ],
  },
  {
    id: 'gallery',
    label: 'Gallery',
    weight: 6,
    floor: 'boards',
    wall: 'plaster',
    ghostBias: 1.2,
    props: [
      { kind: 'portrait', count: [5, 8] },
      { kind: 'candelabra', count: [2, 3] },
    ],
    epithets: [
      'where the portraits face the wall',
      'where every ancestor is turned away',
      'long enough to lose your nerve',
      'where the frames outnumber the family',
    ],
  },
  {
    id: 'ballroom',
    label: 'Ballroom',
    weight: 4,
    floor: 'mosaic',
    wall: 'plaster',
    ghostBias: 1.3,
    props: [
      { kind: 'candelabra', count: [3, 5] },
      { kind: 'chair', count: [2, 4] },
    ],
    epithets: [
      'where the music stopped mid-bar',
      'with a floor worn by dancers',
      'where the chandelier still sways',
      'where the last waltz is still going',
    ],
  },
  {
    id: 'cellar',
    label: 'Cellar',
    weight: 6,
    floor: 'dirt',
    wall: 'brick',
    ghostBias: 1.4,
    props: [
      { kind: 'crate', count: [3, 5] },
      { kind: 'urn', count: [2, 4] },
      { kind: 'bones', count: [1, 2] },
    ],
    epithets: [
      'where the stairs go down one step too far',
      'where the house keeps its water',
      'damp, and never quite empty',
      'where the wine went sour in the bottle',
    ],
  },
  {
    id: 'stillroom',
    label: 'Stillroom',
    weight: 5,
    floor: 'flagstone',
    wall: 'brick',
    ghostBias: 1.1,
    props: [
      { kind: 'urn', count: [2, 4] },
      { kind: 'crate', count: [1, 2] },
      { kind: 'bones', count: [1, 1] },
    ],
    epithets: [
      'where everything is labelled in a dead hand',
      'smelling of tincture and iron',
      'where the jars are still sealed',
      'where the recipe was never written down',
    ],
  },
  {
    id: 'music',
    label: 'Music Room',
    weight: 4,
    floor: 'boards',
    wall: 'wallpaper',
    ghostBias: 1.2,
    props: [
      { kind: 'chair', count: [2, 3] },
      { kind: 'clock', count: [0, 1] },
      { kind: 'candle', count: [1, 1] },
    ],
    epithets: [
      'where the piano plays with the lid shut',
      'where the metronome has not stopped',
      'tuned to a house that is no longer here',
      'where the sheet music is upside down',
    ],
  },
  {
    id: 'smoking',
    label: 'Smoking Room',
    weight: 4,
    floor: 'carpet',
    wall: 'wood',
    ghostBias: 0.9,
    props: [
      { kind: 'chair', count: [2, 3] },
      { kind: 'portrait', count: [1, 2] },
      { kind: 'clock', count: [0, 1] },
    ],
    epithets: [
      'where the smoke never cleared',
      'where the arguments are still going',
      'where the decanter is empty',
      'where no one has laughed since',
    ],
  },
  {
    id: 'belfry',
    label: 'Belfry',
    weight: 2,
    floor: 'boards',
    wall: 'stone',
    ghostBias: 1.6,
    props: [
      { kind: 'bones', count: [1, 2] },
      { kind: 'candle', count: [1, 1] },
      { kind: 'web', count: [2, 3] },
    ],
    epithets: [
      'where the rope is cut but the bell rings',
      'open to a sky that has no stars',
      'where the birds will not land',
      'where the wind is always the same note',
    ],
  },
];

export const ROOM_TYPE_BY_ID = new Map(ROOM_TYPES.map((type) => [type.id, type]));

export const FIRST_NAMES = [
  'Edith', 'Ambrose', 'Cecily', 'Silas', 'Rowena', 'Barnaby', 'Lavinia', 'Ezekiel',
  'Maud', 'Percival', 'Agnes', 'Thaddeus', 'Constance', 'Oswin', 'Prudence',
  'Alistair', 'Hesper', 'Mortimer', 'Iris', 'Gideon', 'Winifred', 'Casper',
  'Delphine', 'Erasmus', 'Isolde', 'Jasper', 'Lenora', 'Obadiah', 'Verity', 'Wren',
];

export const SURNAMES = [
  'Ashcombe', 'Blackwell', 'Crane', 'Dunmore', 'Eldergrove', 'Fairweather',
  'Grimsby', 'Harrow', 'Ivers', 'Jessop', 'Kirkby', 'Lockwood', 'Marlowe',
  'Netherby', 'Oakes', 'Pike', 'Quill', 'Rookwood', 'Sable', 'Thorne',
  'Underhill', 'Vane', 'Wexley', 'Yarrow', 'Marrow', 'Pellam', 'Stroud',
];

export const GHOST_EPITHETS = [
  'who counts the stairs each night',
  'of the east window',
  'who never left the library',
  'the last to dine',
  'who hums in the cellar',
  'of the locked nursery',
  'who walks the gallery backwards',
  'the keeper of the bell',
  'who waters nothing',
  'of the cold hearth',
  'who answers from the well',
  'the second bride',
  'who mends the chairs',
  'of the long corridor',
  'who reads by no light',
  'who knocks exactly three times',
  'of the drowned garden',
  'who keeps the clocks wrong',
  'the guest who never signed',
  'who sweeps a floor that is already clean',
  'of the north stair',
  'who calls the house by its old name',
  'who apologises in the walls',
  'of the unlit lamp',
];

export const GHOST_KINDS: readonly GhostKind[] = [
  'wisp', 'wisp', 'shade', 'shade', 'revenant', 'lantern', 'poltergeist',
];

const NAME_HEADS = [
  'Ash', 'Bleak', 'Crow', 'Dusk', 'Elder', 'Fen', 'Gallows', 'Grave', 'Hollow',
  'Ivy', 'Lament', 'Mourn', 'Night', 'Oak', 'Pale', 'Quiet', 'Raven', 'Sorrow',
  'Thorn', 'Umber', 'Veil', 'Wither', 'Yew', 'Ember', 'Marrow', 'Mire', 'Wolfs',
];
const NAME_TAILS = [
  'grave', 'wood', 'moor', 'hall', 'croft', 'hollow', 'mere', 'thorn', 'bourne',
  'fell', 'hurst', 'wick', 'gate', 'shaw', 'clough', 'barrow', 'stead', 'reach',
];
const HOUSE_WORDS = [
  'Manor', 'House', 'Hall', 'Grange', 'Priory', 'Lodge', 'Keep', 'Abbey', 'Rectory',
];

export function manorName(rng: { pick: <T>(items: readonly T[]) => T }): string {
  const head = rng.pick(NAME_HEADS);
  const tail = rng.pick(NAME_TAILS);
  const word = rng.pick(HOUSE_WORDS);
  return `${head}${tail} ${word}`;
}

const VILLAGES = [
  'Ashcombe', 'Netherby', 'Wexley', 'Harrowgate', 'Blackmoor', 'Elderstow',
  'Marrowdale', 'Yewbridge', 'Fenwick', 'Coldharbour', 'Grimsby Cross',
];
const STREETS = [
  'Hollow Lane', 'the Old Coach Road', 'Vesper Row', 'Candlewick Walk',
  'the Drowned Mile', 'Gallows Hill', 'Mourning Close', 'Thistle Rise',
];

export function manorAddress(rng: { int: (a: number, b: number) => number; pick: <T>(items: readonly T[]) => T; bool: (p?: number) => boolean }): string {
  const street = rng.pick(STREETS);
  const village = rng.pick(VILLAGES);
  if (street.startsWith('the ')) return `${street.charAt(0).toUpperCase()}${street.slice(1)}, ${village}`;
  return `No. ${rng.int(2, 97)} ${street}, ${village}`;
}

export const FATES = [
  'the east wing failed',
  'the well ran dry',
  'the last heir stopped writing',
  'the bells began ringing on their own',
  'the servants left in a single night',
  'the garden would not stop growing',
  'the surveyor refused to sign the plan',
  'the household accounts were found balanced to the penny',
  'a door was added that leads nowhere',
  'the portraits were turned to the wall',
];

export const SURVEYORS = [
  'H. Marrow, Surveyor of Unquiet Ground',
  'The Hollow Manor Survey Office',
  'E. Vane & Sons, Estate Draughtsmen',
  'Office of the County Surveyor, Ashcombe',
];
