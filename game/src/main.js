// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, fight, paused and match over.
//
// ?seed=N fixes the random stream. ?shot=start|fight|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// Press C on the title screen to toggle Player 2 between a human and the CPU.

import { FIGHTERS, STEP, WINS_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_MATCH, EVENT_ROUND, PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE } from './render.js';
import { createBrain } from './ai.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

/** Where the clickable buttons sit on the title screen, in canvas coordinates. */
const START_BUTTON = { x: 490, y: 470, w: 300, h: 62 };
const REMATCH_BUTTON = { x: 490, y: 440, w: 300, h: 62 };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(FIGHTERS.kestrel, FIGHTERS.bram, createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readWins() {
  try {
    return JSON.parse(window.localStorage.getItem(WINS_KEY) ?? '{"kestrel":0,"bram":0}');
  } catch {
    return { kestrel: 0, bram: 0 };
  }
}

function saveWins(value) {
  try {
    window.localStorage.setItem(WINS_KEY, JSON.stringify(value));
  } catch {
    // Storage can be off (private windows): the win count then lasts this visit only.
  }
}

function inBox(click, box) {
  return click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 2.4, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let cpuMode = false;
  let wins = readWins();
  let brainB = createBrain(world.fighterB, world.fighterA, createRandom(seed + 7), 0.7);
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;
  let cpuKeyLatched = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each KO.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    brainB = createBrain(world.fighterB, world.fighterA, createRandom(seed + 7), 0.7);
    accumulator = 0;
    screen = SCREEN_FIGHT;
    audio.unlock();
    audio.round();
    announce(`Round 1. Kestrel versus Bram. Fight!`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    wins[world.winner.def.id] = (wins[world.winner.def.id] || 0) + 1;
    saveWins(wins);
    audio.win();
    announce(`${world.winner.def.name} wins the match, ${world.winner.roundsWon} rounds to ${world.loser.roundsWon}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_FIGHT;
      announce('Fighting.');
    } else if (actions & ACTION_RESTART && (screen === SCREEN_FIGHT || screen === SCREEN_PAUSED || screen === SCREEN_OVER)) {
      startMatch();
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE && inBox(click, START_BUTTON)) startMatch();
      else if (screen === SCREEN_OVER && inBox(click, REMATCH_BUTTON)) startMatch();
    }
  }

  /** C on the title screen toggles Player 2 between a human and the CPU (latched, once per press). */
  function handleCpuToggleKey() {
    if (screen !== SCREEN_TITLE) {
      cpuKeyLatched = false;
      return;
    }
    const held = input.isHeld('KeyC');
    if (held && !cpuKeyLatched) {
      cpuMode = !cpuMode;
      announce(cpuMode ? 'Player 2 is now the CPU.' : 'Player 2 is now human.');
    }
    cpuKeyLatched = held;
  }

  function step() {
    const inputs = input.takeInputs();
    if (cpuMode && world.phase === PHASE_FIGHT) inputs.b = brainB.decide();
    const events = world.step(inputs.a, inputs.b);
    if (events & EVENT_HIT) {
      const hit = world.lastHit;
      if (hit && hit.move === 'special') audio.special();
      else if (hit && hit.move === 'kick') audio.hitHeavy();
      else audio.hitLight();
    }
    if (events & EVENT_ROUND) {
      audio.ko();
      audio.round();
      announce(`${world.winner.def.name} takes round ${world.round}.`);
    }
    if (events & EVENT_MATCH) {
      audio.ko();
      endMatch();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += dt;
    handleActions();
    handleClicks();
    handleCpuToggleKey();
    if (screen === SCREEN_FIGHT) {
      accumulator += dt;
      while (accumulator >= STEP && screen === SCREEN_FIGHT) {
        step();
        accumulator -= STEP;
        if (world.phase === PHASE_MATCH_END) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, clock, cpuMode);
  }

  // Leaving the tab pauses a running fight rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Skyforge Clash. Two players, one arena. Press Enter or click Fight to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
