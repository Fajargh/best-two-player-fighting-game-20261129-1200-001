// The screenshot scenes behind ?shot=start|fight|end. Each one plays the real rules forward
// from a fresh match for a fixed number of steps, steered by the autopilot brains, so the
// frame is what a short game really looks like and the same seed always gives the same
// frame. The start scene is the title screen; the fight scene catches both fighters trading
// blows mid-round; the end scene plays until a fighter wins the match, so it shows the
// winner banner over the fallen loser.

import { STEP } from './config.js';
import { createBrain } from './ai.js';
import { EVENT_MATCH, EVENT_ROUND, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { SCREEN_FIGHT, SCREEN_OVER, SCREEN_TITLE } from './render.js';

const FIGHT_SECONDS = 14;
const END_LIMIT_SECONDS = 300;

/**
 * Set `world` to the named scene (start, fight or end; any other name is start) and return
 * the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'fight' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  const brainA = createBrain(world.fighterA, world.fighterB, world.random, 0.95);
  const brainB = createBrain(world.fighterB, world.fighterA, world.random, 0.9);
  const limit = name === 'end' ? END_LIMIT_SECONDS : FIGHT_SECONDS;
  let events = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    const inputA = brainA.decide();
    const inputB = brainB.decide();
    events = world.step(inputA, inputB);
    if (name === 'fight' && world.phase === PHASE_FIGHT && world.timer > 8) break;
    if (name === 'end' && (events & EVENT_MATCH)) break;
    if (name === 'end' && world.phase === PHASE_MATCH_END) break;
    if (name === 'end' && (events & EVENT_ROUND) && world.winner && world.winner.roundsWon >= 2) break;
  }
  if (name === 'end') {
    // Let the round-end slow-motion finish so the match-end "WINS!" screen is fully up.
    for (let index = 0; index < 3.0 / STEP; index += 1) {
      world.step({ move: 0, jump: false, block: false, jab: false, kick: false, special: false },
        { move: 0, jump: false, block: false, jab: false, kick: false, special: false });
      if (world.phase === PHASE_MATCH_END) break;
    }
    return { screen: world.phase === PHASE_MATCH_END ? SCREEN_OVER : SCREEN_FIGHT };
  }
  return { screen: SCREEN_FIGHT };
}
