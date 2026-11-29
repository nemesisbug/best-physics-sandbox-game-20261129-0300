// Every tuning number, colour and challenge in one place. The yard is a fixed
// 1280x620 logical area; the renderer scales it to the stage, so no rule below
// depends on the window size.

export const FIELD = { width: 1280, height: 620, groundY: 560 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;
/** Physics substeps per fixed step, and constraint relaxation passes per substep.
 * A tall stack needs many passes: each pass carries a correction only one
 * link deep, so a five-storey tower sags and snaps its links at 10. Three
 * substeps also shrink each gravity step, so the stack sinks less per frame. */
export const SUBSTEPS = 3;
export const ITERATIONS = 25;

export const GRAVITY = 1500;
export const MOON_GRAVITY = 420;
export const AIR_DRAG = 0.999;
export const GROUND_FRICTION = 0.82;
export const WALL_FRICTION = 0.4;
export const RESTITUTION = 0.22;

/** The pit: a dug-out trench in the ground the ball must be bridged across.
 * Inside it the floor is the bottom of the field, not the ground line. */
export const PIT = { x0: 560, x1: 940 };
export const PIT_FLOOR = FIELD.height;

/** How far a link may stretch past its rest length before it snaps. A loaded
 * stack stretches its links a little just by standing there, so the break
 * point sits well above the static stretch: a wrecking ball still snaps
 * links easily, but a tower at rest does not tear itself apart. */
export const BREAK_STRETCH = 1.45;
/** Impact speed that counts as a hard hit (dust, sound, wreck points). Set
 * well above the solver's settling corrections: a resting stack's corners
 * shift a few pixels a substep as it settles, and that shift reads as a
 * huge velocity if the bar is low. Only a real fall or a smash counts. */
export const HARD_HIT = 650;

export const PALETTE = {
  skyTop: '#5aa9e6',
  skyBottom: '#bfe3f7',
  sun: '#ffd23e',
  cloud: '#ffffff',
  hillFar: '#7fb069',
  hillNear: '#5b8c4a',
  groundTop: '#8a5a2b',
  ground: '#6b4423',
  grass: '#69a84f',
  wood: '#c98f4e',
  woodDark: '#a06a2e',
  woodLight: '#e0aa6a',
  metal: '#8d99ae',
  metalDark: '#5c677d',
  metalLight: '#c3cede',
  ball: '#ef476f',
  wheel: '#2b2d42',
  wheelHub: '#ffd23e',
  balloon: '#ff5964',
  balloon2: '#06d6a0',
  rope: '#e9c46a',
  star: '#ffd23e',
  crate: '#e07b39',
  text: '#eef1f5',
  muted: '#8b93a3',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wreckyard.best';

/** Toolbar buttons, in order. kind is the part or tool the button selects. */
export const TOOLS = [
  { id: 'plank', label: 'Plank', kind: 'part', color: '#c98f4e', group: 'BUILD' },
  { id: 'box', label: 'Box', kind: 'part', color: '#e07b39', group: 'BUILD' },
  { id: 'ball', label: 'Ball', kind: 'part', color: '#ef476f', group: 'BUILD' },
  { id: 'wheel', label: 'Wheel', kind: 'part', color: '#2b2d42', group: 'BUILD' },
  { id: 'balloon', label: 'Balloon', kind: 'part', color: '#ff5964', group: 'BUILD' },
  { id: 'grab', label: 'Grab', kind: 'tool', color: '#4fc3f7', group: 'TOOLS' },
  { id: 'pin', label: 'Pin', kind: 'tool', color: '#b388ff', group: 'TOOLS' },
  { id: 'erase', label: 'Erase', kind: 'tool', color: '#ff8a5c', group: 'TOOLS' },
  { id: 'ball-wreck', label: 'Wrecking Ball', kind: 'tool', color: '#ffd23e', group: 'WRECK' },
  { id: 'bomb', label: 'Bomb', kind: 'tool', color: '#ff3b30', group: 'WRECK' },
  { id: 'quake', label: 'Quake', kind: 'tool', color: '#8d99ae', group: 'WRECK' },
  { id: 'wind', label: 'Wind Gust', kind: 'tool', color: '#7fe7dc', group: 'WRECK' },
];

/** The three challenges, cycled in order. Each has a goal the world checks. */
export const CHALLENGES = [
  {
    id: 'tower',
    name: 'Tower Up!',
    brief: 'Build a tower to the flag!',
    detail: 'Stack parts until something you built touches the yellow flag line.',
    // The flag sits just above the tower that is already standing, so one
    // more level on it (or a fresh five-high stack) wins. It was higher,
    // but a stack that tall topples on its own in this engine, so no
    // honest build could ever reach it.
    flagY: 380,
    reward: 500,
  },
  {
    id: 'star',
    name: 'Star Drop',
    brief: 'Knock the golden star off its shelf!',
    detail: 'The star crate sits high on a shelf. Knock it off so it lands on the ground.',
    reward: 400,
  },
  {
    id: 'bridge',
    name: 'Bridge It',
    brief: 'Bridge the gap — roll the ball across!',
    detail: 'Span the pit with planks and boxes, then let the steel ball roll to the far side.',
    reward: 600,
  },
];

/** Points for wrecking: a snapped link, a hard landing, a part knocked loose. */
export const POINTS = { snap: 15, hardHit: 5, starLand: 250, ballAcross: 300 };
