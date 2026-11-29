// Every tuning number, colour and move definition in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. SKYFORGE CLASH is an original two-player fighting game: Kestrel, the Gale
// Falcon, against Bram, the Ember Boar, on a floating arena above the clouds at dusk.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock; a round that runs out goes to the fighter with more health. */
export const ROUND_TIME = 60;

/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

/** Meter (0-100) a fighter needs for a special; meter grows when landing or taking hits. */
export const SPECIAL_COST = 50;

/** Chip damage a blocked hit still deals. */
export const CHIP_DAMAGE = 1;

/** Frames of hitstop (both fighters frozen) on a landed hit, scaled by move power. */
export const HITSTOP = { light: 3, medium: 5, heavy: 8 };

/** How far apart the fighters start, in pixels from the centre line. */
export const START_OFFSET = 260;

export const FIGHTERS = {
  kestrel: {
    id: 'kestrel',
    name: 'KESTREL',
    title: 'the Gale Falcon',
    colour: '#2fd6c8',
    dark: '#0e7d74',
    accent: '#b8fff4',
    width: 64,
    height: 148,
    walkSpeed: 340,
    jumpSpeed: 980,
    health: 100,
    moves: {
      jab:     { damage: 6,  range: 92,  startup: 0.08, active: 0.06, recover: 0.14, hitstun: 0.28, blockstun: 0.16, push: 90,  meter: 8,  label: 'Wing Jab' },
      kick:    { damage: 11, range: 132, startup: 0.14, active: 0.07, recover: 0.26, hitstun: 0.42, blockstun: 0.24, push: 170, meter: 12, label: 'Talonsweep Kick' },
      special: { damage: 17, range: 210, startup: 0.18, active: 0.10, recover: 0.38, hitstun: 0.55, blockstun: 0.30, push: 260, meter: 0,  label: 'Gale Talon Rush', dash: 720 },
    },
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Ember Boar',
    colour: '#ff7a3c',
    dark: '#a83c10',
    accent: '#ffe1b8',
    width: 84,
    height: 156,
    walkSpeed: 250,
    jumpSpeed: 900,
    health: 100,
    moves: {
      jab:     { damage: 8,  range: 96,  startup: 0.11, active: 0.06, recover: 0.18, hitstun: 0.30, blockstun: 0.18, push: 110, meter: 8,  label: 'Tusk Jab' },
      kick:    { damage: 14, range: 138, startup: 0.18, active: 0.08, recover: 0.32, hitstun: 0.46, blockstun: 0.26, push: 210, meter: 12, label: 'Ember Stomp' },
      special: { damage: 21, range: 220, startup: 0.22, active: 0.12, recover: 0.44, hitstun: 0.60, blockstun: 0.32, push: 320, meter: 0,  label: 'Ember Charge', dash: 660 },
    },
  },
};

export const PALETTE = {
  skyTop: '#1b1035',
  skyMid: '#5b2350',
  skyLow: '#c65a3c',
  sun: '#ffb347',
  cloud: '#f7c9a8',
  cloudDark: '#8a5578',
  mountainFar: '#3c2350',
  mountainNear: '#2a1840',
  arenaStone: '#4a3a5e',
  arenaStoneDark: '#332847',
  arenaEdge: '#6b5578',
  arenaGlow: '#ff9a3c',
  pillar: '#241a33',
  text: '#fff4e0',
  muted: '#c9a8c0',
  panel: 'rgba(20, 12, 32, 0.72)',
  healthFull: '#7dff6a',
  healthMid: '#ffd23c',
  healthLow: '#ff4b3e',
  healthBack: '#2a1530',
  meter: '#38c6ff',
  ko: '#ff3b30',
  spark: '#ffe066',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the match wins are kept between visits (this browser only). */
export const WINS_KEY = 'skyforge-clash.wins';
