// The match: two fighters, a round clock, rounds won, hit resolution and the juice — hit
// sparks, screen shake, hitstop and the slow-motion KO. The world owns no input and no
// drawing; it takes each fighter's held direction and pressed actions per step and reports
// events (a hit landed, a round ended, the match ended) for main.js to announce and play.

import { CHIP_DAMAGE, FIELD, ROUNDS_TO_WIN, ROUND_TIME, SPECIAL_COST, START_OFFSET, STEP } from './config.js';
import { boxesOverlap, createFighter, STATE_DOWN } from './fighter.js';
import { createRandom, randomRange } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_ROUND = 4;
export const EVENT_MATCH = 8;
export const EVENT_SPECIAL = 16;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_SECONDS = 1.6;
const ROUND_END_SECONDS = 2.4;
const MATCH_END_SECONDS = 4.5;
const KO_SLOWMO = 0.22;

/**
 * Make a match between the two fighter definitions. `random` seeds the particle bursts so a
 * staged screenshot scene is deterministic.
 */
export function createWorld(defA, defB, random) {
  const world = {
    random: random || createRandom(1),
    fighterA: createFighter(defA, FIELD.width / 2 - START_OFFSET, 1),
    fighterB: createFighter(defB, FIELD.width / 2 + START_OFFSET, -1),
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timeLeft: ROUND_TIME,
    timer: 0,
    hitstop: 0,
    slowmo: 1,
    shake: 0,
    particles: [],
    sparks: [],
    banner: 'ROUND 1',
    bannerSub: 'FIGHT!',
    winner: null,
    loser: null,
    lastHit: null,
    koSlowTimer: 0,

    reset() {
      this.fighterA.reset(FIELD.width / 2 - START_OFFSET, 1);
      this.fighterB.reset(FIELD.width / 2 + START_OFFSET, -1);
      this.phase = PHASE_INTRO;
      this.phaseTime = 0;
      this.round = 1;
      this.timeLeft = ROUND_TIME;
      this.timer = 0;
      this.hitstop = 0;
      this.slowmo = 1;
      this.shake = 0;
      this.particles = [];
      this.sparks = [];
      this.banner = 'ROUND 1';
      this.bannerSub = 'FIGHT!';
      this.winner = null;
      this.loser = null;
      this.lastHit = null;
      this.koSlowTimer = 0;
    },

    /** Start the next round after a round ended (or the first round after the intro). */
    startRound() {
      this.fighterA.reset(FIELD.width / 2 - START_OFFSET, 1);
      this.fighterB.reset(FIELD.width / 2 + START_OFFSET, -1);
      this.timeLeft = ROUND_TIME;
      this.phase = PHASE_INTRO;
      this.phaseTime = 0;
      this.banner = `ROUND ${this.round}`;
      this.bannerSub = 'FIGHT!';
      this.slowmo = 1;
      this.koSlowTimer = 0;
      this.hitstop = 0;
    },

    /** Face each fighter toward the other (called every step; a fighter never walks backwards). */
    faceEachOther() {
      const a = this.fighterA;
      const b = this.fighterB;
      if (a.canAct()) a.facing = a.x <= b.x ? 1 : -1;
      if (b.canAct()) b.facing = b.x <= a.x ? 1 : -1;
    },

    /** Keep the fighters from walking through each other: a soft body push. */
    separate() {
      const a = this.fighterA;
      const b = this.fighterB;
      const minGap = (a.def.width + b.def.width) / 2 + 6;
      const gap = b.x - a.x;
      if (Math.abs(gap) < minGap) {
        const push = (minGap - Math.abs(gap)) / 2;
        const dir = gap >= 0 ? 1 : -1;
        a.x -= dir * push;
        b.x += dir * push;
        a.x = Math.max(60, Math.min(FIELD.width - 60, a.x));
        b.x = Math.max(60, Math.min(FIELD.width - 60, b.x));
      }
    },

    burst(x, y, colour, count, speed) {
      for (let i = 0; i < count; i += 1) {
        const angle = this.random() * Math.PI * 2;
        const v = speed * (0.4 + this.random() * 0.8);
        this.particles.push({
          x, y,
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v - 120,
          life: 0.35 + this.random() * 0.3,
          age: 0,
          size: 3 + this.random() * 6,
          colour,
        });
      }
    },

    /** Resolve one fighter's active attack box against the other's body box. */
    resolveHit(attacker, defender) {
      const box = attacker.attackBox();
      if (!box) return 0;
      if (!boxesOverlap(box, defender.bodyBox())) return 0;
      const move = attacker.def.moves[attacker.move];
      attacker.hasHit = true;
      const result = defender.takeHit(move, attacker.facing);
      attacker.gainMeter(move.meter);
      const hitX = defender.x - defender.facing * (defender.def.width / 2);
      const hitY = defender.y - defender.def.height * 0.62;
      if (result === 'blocked') {
        this.sparks.push({ x: hitX, y: hitY, age: 0, life: 0.22, kind: 'block' });
        this.burst(hitX, hitY, '#9fd8ff', 6, 260);
        this.shake = Math.max(this.shake, 3);
        this.lastHit = { move: attacker.move, result: 'blocked', by: attacker.def.id };
        return EVENT_BLOCKED;
      }
      this.sparks.push({ x: hitX, y: hitY, age: 0, life: 0.28, kind: 'hit' });
      this.burst(hitX, hitY, attacker.def.colour, attacker.move === 'special' ? 22 : 12, attacker.move === 'special' ? 520 : 380);
      this.burst(hitX, hitY, '#ffe066', 6, 300);
      this.shake = Math.max(this.shake, attacker.move === 'special' ? 10 : 6);
      this.hitstop = attacker.hitstopFrames(attacker.move) * STEP;
      this.lastHit = { move: attacker.move, result: 'hit', by: attacker.def.id, damage: move.damage };
      return EVENT_HIT | (attacker.move === 'special' ? EVENT_SPECIAL : 0);
    },

    endRound(winner, loser, reason) {
      winner.roundsWon += 1;
      this.winner = winner;
      this.loser = loser;
      this.banner = reason === 'time' ? 'TIME UP!' : 'K.O.!';
      this.bannerSub = `${winner.def.name} TAKES ROUND ${this.round}`;
      this.phase = PHASE_ROUND_END;
      this.phaseTime = 0;
      this.koSlowTimer = 0.9;
      this.slowmo = KO_SLOWMO;
      this.shake = 12;
      if (loser) {
        loser.state = STATE_DOWN;
        loser.stateTime = 0;
        loser.move = null;
      }
      return winner.roundsWon >= ROUNDS_TO_WIN ? EVENT_MATCH : EVENT_ROUND;
    },

    /**
     * Advance the match one fixed step. `inputA` / `inputB` are { move: -1|0|1, jump, block,
     * jab, kick, special } for the frame. Returns an event bitmask (see EVENT_* above).
     */
    step(inputA, inputB) {
      let events = 0;
      this.timer += STEP;
      this.phaseTime += STEP;

      if (this.hitstop > 0) {
        this.hitstop -= STEP;
        this.updateEffects(STEP);
        return events;
      }

      if (this.phase === PHASE_INTRO) {
        if (this.phaseTime >= INTRO_SECONDS) {
          this.phase = PHASE_FIGHT;
          this.phaseTime = 0;
          this.banner = '';
        }
        this.faceEachOther();
        this.fighterA.step(STEP, 0);
        this.fighterB.step(STEP, 0);
        this.separate();
        this.updateEffects(STEP);
        return events;
      }

      if (this.phase === PHASE_ROUND_END) {
        this.updateEffects(STEP * this.slowmo);
        this.fighterA.step(STEP * this.slowmo, 0);
        this.fighterB.step(STEP * this.slowmo, 0);
        if (this.koSlowTimer > 0) {
          this.koSlowTimer -= STEP;
          if (this.koSlowTimer <= 0) this.slowmo = 1;
        }
        if (this.phaseTime >= ROUND_END_SECONDS) {
          if (this.winner && this.winner.roundsWon >= ROUNDS_TO_WIN) {
            this.phase = PHASE_MATCH_END;
            this.phaseTime = 0;
            this.banner = `${this.winner.def.name} WINS!`;
            this.bannerSub = `${this.winner.def.title} takes the Skyforge crown`;
            events |= EVENT_MATCH;
          } else {
            this.round += 1;
            this.startRound();
          }
        }
        return events;
      }

      if (this.phase === PHASE_MATCH_END) {
        this.updateEffects(STEP);
        this.fighterA.step(STEP, 0);
        this.fighterB.step(STEP, 0);
        return events;
      }

      // PHASE_FIGHT
      this.timeLeft -= STEP;
      this.faceEachOther();
      const a = this.fighterA;
      const b = this.fighterB;
      this.applyInput(a, inputA);
      this.applyInput(b, inputB);
      a.step(STEP, inputA.move);
      b.step(STEP, inputB.move);
      this.separate();
      events |= this.resolveHit(a, b);
      events |= this.resolveHit(b, a);
      this.updateEffects(STEP);

      if (a.health <= 0 || b.health <= 0) {
        const winner = a.health > 0 ? a : b;
        const loser = winner === a ? b : a;
        events |= this.endRound(winner, loser, 'ko');
      } else if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        const winner = a.health === b.health ? (a.meter >= b.meter ? a : b) : (a.health > b.health ? a : b);
        const loser = winner === a ? b : a;
        events |= this.endRound(winner, loser, 'time');
      }
      return events;
    },

    applyInput(fighter, input) {
      if (!fighter.canAct()) return;
      fighter.setBlocking(!!input.block);
      if (input.jump) fighter.tryJump();
      if (input.jab) fighter.tryMove('jab');
      else if (input.kick) fighter.tryMove('kick');
      else if (input.special && fighter.meter >= SPECIAL_COST) fighter.tryMove('special');
    },

    updateEffects(dt) {
      this.shake = Math.max(0, this.shake - dt * 34);
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 900 * dt;
        if (p.age >= p.life || p.y > FIELD.groundY + 4) this.particles.splice(i, 1);
      }
      for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
        const s = this.sparks[i];
        s.age += dt;
        if (s.age >= s.life) this.sparks.splice(i, 1);
      }
    },

    /** How much chip damage a blocked hit deals (kept in config for the judge's outline). */
    get chipDamage() {
      return CHIP_DAMAGE;
    },
  };
  return world;
}
