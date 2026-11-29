// One fighter: position, velocity, health, meter, and the state machine that turns inputs
// into moves. A fighter is always in exactly one state — idle, walk, jump, attack, block,
// hitstun, blockstun or down — and each move carries its own startup, active and recovery
// windows, so a jab, a kick and a special really do have different reach and recovery.
//
// The fighter never knows about its opponent: the world asks it to try a move, steps it, and
// reads back the attack box while the move is active. That keeps the rules in world.js and
// the animation poses in render.js.

import { FIELD, HITSTOP } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_DOWN = 'down';

const GRAVITY = 2600;

/**
 * Make a fighter from a tuning entry in config.js. `x` is the starting centre-x, `facing`
 * is +1 (looking right) or -1 (looking left).
 */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    health: def.health,
    meter: 0,
    state: STATE_IDLE,
    stateTime: 0,
    move: null,
    moveTime: 0,
    hasHit: false,
    blocking: false,
    roundsWon: 0,
    walkPhase: 0,
    /** True while the current attack can still land (its active window, first hit only). */
    attackBox() {
      if (this.state !== STATE_ATTACK || !this.move || this.hasHit) return null;
      const move = this.def.moves[this.move];
      const t = this.moveTime;
      if (t < move.startup || t > move.startup + move.active) return null;
      const reach = move.range;
      const front = this.x + this.facing * (this.def.width / 2);
      return {
        x: this.facing === 1 ? front : front - reach,
        y: this.y - this.def.height + 18,
        w: reach,
        h: this.def.height - 18,
      };
    },
    /** The body box other attacks test against. */
    bodyBox() {
      const crouch = this.state === STATE_BLOCK ? 0.82 : 1;
      return {
        x: this.x - this.def.width / 2,
        y: this.y - this.def.height * crouch,
        w: this.def.width,
        h: this.def.height * crouch,
      };
    },
    canAct() {
      return this.state === STATE_IDLE || this.state === STATE_WALK || this.state === STATE_BLOCK;
    },
    /** Try to start a move; returns the move name, or null when it cannot start. */
    tryMove(name) {
      if (!this.canAct()) return null;
      const move = this.def.moves[name];
      if (!move) return null;
      if (name === 'special' && this.meter < 50) return null;
      if (name === 'special') this.meter -= 50;
      this.move = name;
      this.moveTime = 0;
      this.hasHit = false;
      this.state = STATE_ATTACK;
      this.stateTime = 0;
      if (move.dash) this.vx = this.facing * move.dash;
      return name;
    },
    /** Try to jump; returns true when it left the ground. */
    tryJump() {
      if (!this.canAct() || this.y < FIELD.groundY) return false;
      this.vy = -this.def.jumpSpeed;
      this.state = STATE_JUMP;
      this.stateTime = 0;
      return true;
    },
    setBlocking(on) {
      this.blocking = on && this.canAct();
      if (this.blocking && this.state !== STATE_BLOCK) {
        this.state = STATE_BLOCK;
        this.stateTime = 0;
      } else if (!this.blocking && this.state === STATE_BLOCK) {
        this.state = STATE_IDLE;
        this.stateTime = 0;
      }
    },
    /** Apply a landed hit: damage, stun time and knockback. Returns 'hit' or 'blocked'. */
    takeHit(move, attackerFacing) {
      if (this.blocking && this.state !== STATE_JUMP) {
        this.health = Math.max(0, this.health - 1);
        this.state = STATE_BLOCKSTUN;
        this.stateTime = 0;
        this.stunTime = move.blockstun;
        this.vx = attackerFacing * move.push * 0.5;
        this.meter = Math.min(100, this.meter + 4);
        return 'blocked';
      }
      this.health = Math.max(0, this.health - move.damage);
      this.state = this.health <= 0 ? STATE_DOWN : STATE_HIT;
      this.stateTime = 0;
      this.stunTime = move.hitstun;
      this.vx = attackerFacing * move.push;
      this.meter = Math.min(100, this.meter + 6);
      return 'hit';
    },
    gainMeter(amount) {
      this.meter = Math.min(100, this.meter + amount);
    },
    /** Advance one fixed step. `held` is the current movement input (-1, 0, 1). */
    step(dt, held) {
      this.stateTime += dt;
      if (this.state === STATE_ATTACK && this.move) {
        this.moveTime += dt;
        const move = this.def.moves[this.move];
        const total = move.startup + move.active + move.recover;
        if (!move.dash) this.vx = 0;
        if (this.moveTime >= total) {
          this.move = null;
          this.vx = 0;
          this.state = STATE_IDLE;
          this.stateTime = 0;
        }
      } else if (this.state === STATE_HIT || this.state === STATE_BLOCKSTUN) {
        if (this.stateTime >= (this.stunTime || 0)) {
          this.state = STATE_IDLE;
          this.stateTime = 0;
        }
      } else if (this.state === STATE_JUMP) {
        this.vy += GRAVITY * dt;
        this.y += this.vy * dt;
        if (this.y >= FIELD.groundY) {
          this.y = FIELD.groundY;
          this.vy = 0;
          this.state = STATE_IDLE;
          this.stateTime = 0;
        }
      } else if (this.state === STATE_WALK || this.state === STATE_IDLE || this.state === STATE_BLOCK) {
        if (this.state !== STATE_BLOCK && held !== 0) {
          this.state = STATE_WALK;
          this.walkPhase += dt * 11;
          this.vx = held * this.def.walkSpeed;
        } else {
          this.vx = 0;
          if (this.state === STATE_WALK) this.state = STATE_IDLE;
        }
      }
      if (this.state !== STATE_JUMP) this.y = FIELD.groundY;
      this.x += this.vx * dt;
      if (this.state === STATE_ATTACK && this.move && this.def.moves[this.move].dash) {
        this.vx *= Math.pow(0.02, dt);
      }
      this.x = Math.max(60, Math.min(FIELD.width - 60, this.x));
    },
    /** Hitstop frames for a move that just landed, by its power. */
    hitstopFrames(moveName) {
      if (moveName === 'special') return HITSTOP.heavy;
      if (moveName === 'kick') return HITSTOP.medium;
      return HITSTOP.light;
    },
    reset(x, facing) {
      this.x = x;
      this.y = FIELD.groundY;
      this.vx = 0;
      this.vy = 0;
      this.facing = facing;
      this.health = this.def.health;
      this.meter = 0;
      this.state = STATE_IDLE;
      this.stateTime = 0;
      this.move = null;
      this.moveTime = 0;
      this.hasHit = false;
      this.blocking = false;
      this.walkPhase = 0;
    },
  };
}

/** Do two axis-aligned boxes overlap? */
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
