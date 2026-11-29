// The autopilot: a simple fighting-game brain used for two jobs. As the CPU opponent it
// plays Player 2 when the title screen's "VS CPU" toggle is on; as the shot director it
// steers both fighters while a screenshot scene is staged, so the frame shows a real fight
// the rules produced, not a posed picture.
//
// The brain is deliberately readable: close the distance, poke when in range, block when the
// opponent winds up, jump out when cornered, and spend meter on a special when it is full.

import { FIELD } from './config.js';

/**
 * Make a brain for `me` against `foe`. `skill` (0..1) tunes reaction speed and aggression;
 * the shot director runs it near 1, the CPU opponent nearer 0.7.
 */
export function createBrain(me, foe, random, skill) {
  const brain = {
    me,
    foe,
    random,
    skill: skill ?? 0.7,
    cooldown: 0,
    plan: null,

    /** One step of input for this fighter: { move, jump, block, jab, kick, special }. */
    decide() {
      const me = this.me;
      const foe = this.foe;
      const out = { move: 0, jump: false, block: false, jab: false, kick: false, special: false };
      if (this.cooldown > 0) {
        this.cooldown -= 1;
        return out;
      }
      const gap = foe.x - me.x;
      const distance = Math.abs(gap);
      const dir = gap >= 0 ? 1 : -1;
      const foeAttacking = foe.state === 'attack';
      const foeStartup = foeAttacking && foe.moveTime < (foe.def.moves[foe.move]?.startup ?? 0);

      // Block a winding-up attack when close enough to be hit.
      if (foeStartup && distance < 260 && this.random() < 0.55 + this.skill * 0.3) {
        out.block = true;
        this.cooldown = 8 + Math.floor(this.random() * 10);
        return out;
      }

      // Cornered: hop over the opponent.
      if ((me.x < 120 && foe.x > me.x) || (me.x > FIELD.width - 120 && foe.x < me.x)) {
        if (this.random() < 0.4) {
          out.jump = true;
          out.move = dir;
          this.cooldown = 20;
          return out;
        }
      }

      // Spend a full meter on the special from mid range.
      if (me.meter >= 50 && distance > 150 && distance < 320 && this.random() < 0.5) {
        out.special = true;
        this.cooldown = 30;
        return out;
      }

      // In range: throw the move that fits the distance.
      if (distance <= 130) {
        const roll = this.random();
        if (roll < 0.45) out.jab = true;
        else if (roll < 0.8) out.kick = true;
        else out.special = me.meter >= 50;
        this.cooldown = 10 + Math.floor(this.random() * (30 - this.skill * 18));
        return out;
      }

      // Out of range: walk in, sometimes hopping forward.
      out.move = dir;
      if (distance > 420 && this.random() < 0.06) out.jump = true;
      if (this.random() < 0.05) {
        this.cooldown = 12;
      }
      return out;
    },
  };
  return brain;
}
