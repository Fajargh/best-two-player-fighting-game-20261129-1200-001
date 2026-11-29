// The renderer: everything the player sees, painted on one canvas. The stage is a floating
// arena above the clouds at dusk — a low sun, layered mountains, drifting clouds, stone
// platform with a glowing edge and two braziers. The fighters are drawn as bold vector
// silhouettes, each with its own shape and palette (Kestrel the falcon: slim, teal, winged;
// Bram the boar: broad, ember-orange, tusked), so they read at a glance even when the
// screenshot is shrunk. The HUD carries both health bars, the round clock, round pips and
// the special meters; hit sparks, particles and screen shake sell every landed blow.

import { FIELD, FONT, PALETTE } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_BLOCKSTUN, STATE_DOWN, STATE_HIT, STATE_JUMP, STATE_WALK } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Make a renderer for `canvas`; it scales the 1280x720 field to the window. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky(t) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.45, PALETTE.skyMid);
    grad.addColorStop(0.78, PALETTE.skyLow);
    grad.addColorStop(1, '#3a1c40');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Low sun with a warm halo.
    const sunX = FIELD.width / 2;
    const sunY = 330;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
    halo.addColorStop(0, 'rgba(255, 190, 90, 0.85)');
    halo.addColorStop(0.35, 'rgba(255, 140, 70, 0.35)');
    halo.addColorStop(1, 'rgba(255, 140, 70, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
    ctx.fill();

    // Far mountains, then near mountains.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(180, 420); ctx.lineTo(360, 540); ctx.lineTo(560, 400);
    ctx.lineTo(760, 545); ctx.lineTo(960, 415); ctx.lineTo(1140, 540);
    ctx.lineTo(1280, 460); ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.lineTo(220, 500); ctx.lineTo(430, 590); ctx.lineTo(700, 480);
    ctx.lineTo(940, 595); ctx.lineTo(1130, 510); ctx.lineTo(1280, 580);
    ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();

    // Drifting clouds, two layers so the sky never looks flat.
    for (let i = 0; i < 7; i += 1) {
      const cx = ((i * 317 + t * (8 + i * 3)) % (FIELD.width + 360)) - 180;
      const cy = 90 + (i % 3) * 62;
      const scale = 0.7 + (i % 3) * 0.35;
      ctx.fillStyle = i % 2 ? 'rgba(247, 201, 168, 0.5)' : 'rgba(138, 85, 120, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 90 * scale, 20 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 55 * scale, cy + 8, 60 * scale, 16 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawArena(t) {
    // Floating platform: stone slab, glowing rim, hanging underside.
    ctx.fillStyle = PALETTE.arenaStoneDark;
    ctx.beginPath();
    ctx.moveTo(60, FIELD.groundY);
    ctx.lineTo(1220, FIELD.groundY);
    ctx.lineTo(1170, 700);
    ctx.lineTo(640, 716);
    ctx.lineTo(110, 700);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.arenaStone;
    ctx.fillRect(60, FIELD.groundY - 14, 1160, 16);
    ctx.fillStyle = PALETTE.arenaGlow;
    ctx.fillRect(60, FIELD.groundY - 14, 1160, 3);
    // Stone seams on the slab.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let x = 180; x < 1220; x += 160) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY - 12);
      ctx.lineTo(x - 12, FIELD.groundY + 2);
      ctx.stroke();
    }
    // Centre emblem: a small sun sigil inlaid in the stone.
    ctx.strokeStyle = 'rgba(255, 154, 60, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, FIELD.groundY - 6, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, FIELD.groundY - 6, 12, 0, Math.PI * 2);
    ctx.stroke();

    // Two braziers at the arena's ends, flames flickering.
    for (const bx of [110, 1170]) {
      ctx.fillStyle = PALETTE.pillar;
      ctx.fillRect(bx - 8, FIELD.groundY - 78, 16, 66);
      ctx.fillStyle = '#6b4a2a';
      ctx.beginPath();
      ctx.moveTo(bx - 22, FIELD.groundY - 76);
      ctx.lineTo(bx + 22, FIELD.groundY - 76);
      ctx.lineTo(bx + 12, FIELD.groundY - 58);
      ctx.lineTo(bx - 12, FIELD.groundY - 58);
      ctx.closePath();
      ctx.fill();
      const flick = Math.sin(t * 9 + bx) * 4;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(bx - 12, FIELD.groundY - 76);
      ctx.quadraticCurveTo(bx - 18, FIELD.groundY - 108 + flick, bx, FIELD.groundY - 118 + flick);
      ctx.quadraticCurveTo(bx + 18, FIELD.groundY - 108 + flick, bx + 12, FIELD.groundY - 76);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(bx - 6, FIELD.groundY - 76);
      ctx.quadraticCurveTo(bx - 8, FIELD.groundY - 98, bx, FIELD.groundY - 104);
      ctx.quadraticCurveTo(bx + 8, FIELD.groundY - 98, bx + 6, FIELD.groundY - 76);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** Draw one fighter at its current pose. `t` is the scene clock for idle bobbing. */
  function drawFighter(f, t) {
    const def = f.def;
    const x = f.x;
    const ground = f.y;
    const dir = f.facing;
    const h = def.height;
    const w = def.width;
    const bob = Math.sin(t * 3 + (def.id === 'kestrel' ? 0 : 2)) * 3;
    const crouch = f.state === STATE_BLOCK || f.state === STATE_BLOCKSTUN ? 0.86 : 1;
    const bodyH = h * crouch;
    const top = ground - bodyH;
    const recoil = f.state === STATE_HIT ? -dir * 10 : 0;
    const down = f.state === STATE_DOWN;

    ctx.save();
    ctx.translate(x + recoil, ground);
    if (down) ctx.rotate(dir * Math.PI / 2 * 0.94);

    // Shadow stays on the ground even while the fighter is airborne.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, FIELD.groundY - ground + 4, w * 0.62, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // The origin is already at the fighter's feet (f.y drops below the ground mid-jump),
    // so only the idle bob shifts the body.
    ctx.translate(0, bob * (f.state === STATE_HIT ? 0 : 1) * 0.4);

    const flash = f.state === STATE_HIT && Math.floor(t * 30) % 2 === 0;
    const main = flash ? '#ffffff' : def.colour;
    const dark = def.dark;
    const accent = def.accent;

    // Back leg and front leg (walk cycle swings them; attack lunges the front leg).
    const walkSwing = f.state === STATE_WALK ? Math.sin(f.walkPhase) * 14 : 0;
    const lunge = f.state === STATE_ATTACK ? dir * 16 : 0;
    ctx.fillStyle = dark;
    ctx.fillRect(-w * 0.22 - 8 + walkSwing * 0.4, -52, 16, 52);
    ctx.fillStyle = main;
    ctx.fillRect(w * 0.08 - 8 - walkSwing * 0.4 + lunge * 0.5, -54, 16, 54);

    // Torso: a broad chest plate with a belt.
    ctx.fillStyle = main;
    rr(-w * 0.5, -bodyH + 34, w, bodyH - 86, 14);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-w * 0.5, -bodyH + 78, w, 10);
    ctx.fillStyle = accent;
    ctx.fillRect(-6, -bodyH + 78, 12, 10);

    // Back arm (guarded) and front arm (the striking limb).
    const armReach = attackExtension(f);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-dir * w * 0.28, -bodyH + 52);
    ctx.lineTo(-dir * (w * 0.42), -bodyH + 84);
    ctx.stroke();
    ctx.strokeStyle = main;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(dir * w * 0.22, -bodyH + 50);
    ctx.lineTo(dir * (w * 0.34 + armReach), -bodyH + 50 + armTilt(f));
    ctx.stroke();
    // Fist.
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(dir * (w * 0.34 + armReach), -bodyH + 50 + armTilt(f), 11, 0, Math.PI * 2);
    ctx.fill();

    // Head: falcon beak and crest for Kestrel, boar snout and tusks for Bram.
    const headY = -bodyH + 22;
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.arc(0, headY, 24, 0, Math.PI * 2);
    ctx.fill();
    if (def.id === 'kestrel') {
      // Swept crest feathers.
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(-6, headY - 18);
      ctx.lineTo(-34, headY - 40);
      ctx.lineTo(-2, headY - 26);
      ctx.lineTo(-26, headY - 52);
      ctx.lineTo(6, headY - 28);
      ctx.closePath();
      ctx.fill();
      // Beak.
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(dir * 16, headY - 4);
      ctx.lineTo(dir * 40, headY + 4);
      ctx.lineTo(dir * 16, headY + 10);
      ctx.closePath();
      ctx.fill();
      // Wing on the back.
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(-dir * w * 0.3, -bodyH + 44);
      ctx.quadraticCurveTo(-dir * (w * 0.9), -bodyH + 70, -dir * (w * 0.75), -bodyH + 108);
      ctx.quadraticCurveTo(-dir * (w * 0.45), -bodyH + 92, -dir * w * 0.3, -bodyH + 66);
      ctx.closePath();
      ctx.fill();
    } else {
      // Boar ears.
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(-16, headY - 16);
      ctx.lineTo(-26, headY - 38);
      ctx.lineTo(-6, headY - 24);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(12, headY - 18);
      ctx.lineTo(24, headY - 38);
      ctx.lineTo(26, headY - 20);
      ctx.closePath();
      ctx.fill();
      // Snout.
      ctx.fillStyle = dark;
      rr(dir * 8, headY - 2, 26, 16, 6);
      ctx.fill();
      // Tusks.
      ctx.strokeStyle = '#fff4e0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(dir * 22, headY + 12);
      ctx.quadraticCurveTo(dir * 34, headY + 2, dir * 30, headY - 8);
      ctx.stroke();
      // Back spikes.
      ctx.fillStyle = accent;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-dir * (w * 0.3) - i * 4, -bodyH + 44 + i * 16);
        ctx.lineTo(-dir * (w * 0.3) - 14 - i * 4, -bodyH + 52 + i * 16);
        ctx.lineTo(-dir * (w * 0.3) - i * 4, -bodyH + 58 + i * 16);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Eye: fierce, always looking at the foe.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(dir * 8, headY - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1035';
    ctx.beginPath();
    ctx.arc(dir * 10, headY - 6, 3, 0, Math.PI * 2);
    ctx.fill();

    // Block guard: a translucent shield arc in front.
    if (f.state === STATE_BLOCK || f.state === STATE_BLOCKSTUN) {
      ctx.strokeStyle = 'rgba(159, 216, 255, 0.9)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(dir * (w * 0.55), -bodyH + 60, 46, -Math.PI / 2.4, Math.PI / 2.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** How far the striking arm extends, by the current move and its progress. */
  function attackExtension(f) {
    if (f.state !== STATE_ATTACK || !f.move) return 0;
    const move = f.def.moves[f.move];
    const t = f.moveTime;
    const peak = move.range * 0.55;
    if (t < move.startup) return (t / move.startup) * peak * 0.5;
    if (t < move.startup + move.active) return peak;
    const rec = (t - move.startup - move.active) / move.recover;
    return peak * Math.max(0, 1 - rec);
  }

  function armTilt(f) {
    if (f.state !== STATE_ATTACK || !f.move) return 0;
    if (f.move === 'kick') return 26;
    if (f.move === 'special') return -6;
    return 4;
  }

  function drawHealthBar(x, y, w, health, flip, colour) {
    ctx.fillStyle = PALETTE.healthBack;
    rr(x, y, w, 26, 6);
    ctx.fill();
    const frac = Math.max(0, health / 100);
    const fillW = (w - 6) * frac;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, PALETTE.healthLow);
    grad.addColorStop(0.5, PALETTE.healthMid);
    grad.addColorStop(1, PALETTE.healthFull);
    ctx.fillStyle = grad;
    const fx = flip ? x + w - 3 - fillW : x + 3;
    rr(fx, y + 3, fillW, 20, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,244,224,0.85)';
    ctx.lineWidth = 2;
    rr(x, y, w, 26, 6);
    ctx.stroke();
  }

  function drawMeter(x, y, w, meter, colour, flip) {
    ctx.fillStyle = 'rgba(20,12,32,0.8)';
    rr(x, y, w, 12, 6);
    ctx.fill();
    const frac = Math.max(0, Math.min(1, meter / 100));
    const fillW = (w - 4) * frac;
    ctx.fillStyle = frac >= 0.5 ? PALETTE.meter : '#2a6f8f';
    const fx = flip ? x + w - 2 - fillW : x + 2;
    rr(fx, y + 2, fillW, 8, 4);
    ctx.fill();
    if (frac >= 0.5) {
      ctx.fillStyle = '#bff1ff';
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('SPECIAL READY', x + w / 2, y - 4);
    }
  }

  function drawPips(cx, y, won, colour) {
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.arc(cx + i * 26, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < won ? colour : 'rgba(255,244,224,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,224,0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawHud(world) {
    const a = world.fighterA;
    const b = world.fighterB;
    // Name plates.
    ctx.textAlign = 'left';
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillStyle = a.def.colour;
    ctx.fillText(a.def.name, 40, 58);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px ' + FONT;
    ctx.fillText(a.def.title, 40, 78);
    ctx.textAlign = 'right';
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillStyle = b.def.colour;
    ctx.fillText(b.def.name, 1240, 58);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px ' + FONT;
    ctx.fillText(b.def.title, 1240, 78);

    drawHealthBar(40, 92, 480, a.health, false, a.def.colour);
    drawHealthBar(760, 92, 480, b.health, true, b.def.colour);

    // Round clock in the middle.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.arc(640, 105, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.arenaGlow;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = world.timeLeft <= 10 ? '#ff6b5e' : PALETTE.text;
    ctx.font = 'bold 30px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(world.timeLeft)), 640, 116);

    // Round pips under the clock, and the round label.
    drawPips(604, 152, a.roundsWon, a.def.colour);
    drawPips(648, 152, b.roundsWon, b.def.colour);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText(`ROUND ${world.round}`, 640, 178);

    // Special meters at the bottom corners.
    drawMeter(40, 664, 300, a.meter, a.def.colour, false);
    drawMeter(940, 664, 300, b.meter, b.def.colour, true);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('P1 METER', 40, 656);
    ctx.textAlign = 'right';
    ctx.fillText('P2 METER', 1240, 656);
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const alpha = 1 - p.age / p.life;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const s of world.sparks) {
      const frac = s.age / s.life;
      const size = (s.kind === 'block' ? 34 : 52) * (1 - frac * 0.6);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(frac * 1.2);
      ctx.globalAlpha = 1 - frac;
      ctx.strokeStyle = s.kind === 'block' ? '#9fd8ff' : PALETTE.spark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const angle = (i * Math.PI) / 2;
        ctx.moveTo(Math.cos(angle) * 6, Math.sin(angle) * 6);
        ctx.lineTo(Math.cos(angle) * size, Math.sin(angle) * size);
      }
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 8 * (1 - frac), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(text, sub, t) {
    if (!text) return;
    const pop = Math.min(1, t * 4);
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(0.8 + pop * 0.2, 0.8 + pop * 0.2);
    ctx.textAlign = 'center';
    ctx.font = 'bold 96px ' + FONT;
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20,10,30,0.9)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = text === 'K.O.!' ? PALETTE.ko : PALETTE.text;
    ctx.fillText(text, 0, 0);
    if (sub) {
      ctx.font = 'bold 30px ' + FONT;
      ctx.lineWidth = 8;
      ctx.strokeText(sub, 0, 52);
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(sub, 0, 52);
    }
    ctx.restore();
  }

  function drawTitle(world, t, cpuMode) {
    drawSky(t);
    drawArena(t);
    // The two fighters face off on the arena, idle and ready.
    const a = world.fighterA;
    const b = world.fighterB;
    a.x = FIELD.width / 2 - 300;
    b.x = FIELD.width / 2 + 300;
    // On the title screen the fighters stand on the control cards' top edge, so their full
    // silhouettes show between the name cards and the panels.
    a.y = 560;
    b.y = 560;
    a.facing = 1;
    b.facing = -1;
    a.state = 'idle';
    b.state = 'idle';

    // Title block.
    ctx.textAlign = 'center';
    ctx.font = 'bold 92px ' + FONT;
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(20,10,30,0.92)';
    ctx.strokeText('SKYFORGE', 640, 150);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText('SKYFORGE', 640, 150);
    ctx.font = 'bold 92px ' + FONT;
    ctx.strokeText('CLASH', 640, 240);
    ctx.fillStyle = PALETTE.arenaGlow;
    ctx.fillText('CLASH', 640, 240);
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('TWO WARRIORS  ·  ONE ARENA  ·  BEST OF THREE', 640, 282);

    // Fighter cards.
    for (const [f, cx] of [[a, 400], [b, 880]]) {
      ctx.fillStyle = PALETTE.panel;
      rr(cx - 150, 330, 300, 96, 12);
      ctx.fill();
      ctx.strokeStyle = f.def.colour;
      ctx.lineWidth = 3;
      rr(cx - 150, 330, 300, 96, 12);
      ctx.stroke();
      ctx.fillStyle = f.def.colour;
      ctx.font = 'bold 30px ' + FONT;
      ctx.fillText(f.def.name, cx, 368);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '17px ' + FONT;
      ctx.fillText(f.def.title, cx, 394);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '15px ' + FONT;
      const moves = f.def.moves;
      ctx.fillText(`${moves.jab.label} · ${moves.kick.label}`, cx, 416);
    }

    // Start button (also clickable).
    const pulse = 0.85 + Math.sin(t * 4) * 0.15;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.arenaGlow;
    rr(490, 470, 300, 62, 12);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#241a33';
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillText('FIGHT  —  ENTER', 640, 510);

    // Controls, both players, side by side.
    ctx.fillStyle = PALETTE.panel;
    rr(180, 556, 420, 110, 12);
    ctx.fill();
    rr(680, 556, 420, 110, 12);
    ctx.fill();
    ctx.fillStyle = a.def.colour;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText('PLAYER 1 — KESTREL', 390, 584);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px ' + FONT;
    ctx.fillText('Move  A / D      Jump  W      Block  S', 390, 610);
    ctx.fillText('Jab  F      Kick  G      Special  H', 390, 636);
    ctx.fillStyle = b.def.colour;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText(cpuMode ? 'PLAYER 2 — BRAM (CPU)' : 'PLAYER 2 — BRAM', 890, 584);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px ' + FONT;
    ctx.fillText('Move  ← / →      Jump  ↑      Block  ↓', 890, 610);
    ctx.fillText('Jab  K      Kick  L      Special  ;', 890, 636);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px ' + FONT;
    ctx.fillText('Click FIGHT or press Enter to start  ·  C toggles CPU for Player 2  ·  Esc pauses', 640, 696);

    // Fighters last, standing in front of the control cards so their full silhouettes show.
    drawFighter(a, t);
    drawFighter(b, t);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,10,30,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = '20px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Esc or P to resume  ·  R to restart the match', 640, 380);
  }

  function drawMatchEnd(world, t) {
    ctx.fillStyle = 'rgba(20,10,30,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = world.winner;
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px ' + FONT;
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20,10,30,0.92)';
    ctx.strokeText(`${w.def.name} WINS!`, 640, 300);
    ctx.fillStyle = w.def.colour;
    ctx.fillText(`${w.def.name} WINS!`, 640, 300);
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${w.def.title} takes the Skyforge crown — ${w.roundsWon} rounds to ${world.loser.roundsWon}`, 640, 350);
    ctx.font = '20px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    const pulse = 0.7 + Math.sin(t * 4) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press R or click REMATCH to fight again', 640, 410);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.arenaGlow;
    rr(490, 440, 300, 62, 12);
    ctx.fill();
    ctx.fillStyle = '#241a33';
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillText('REMATCH', 640, 480);
  }

  return {
    /** Paint the current scene. `screen` is one of the SCREEN_* constants. */
    draw(world, screen, t, cpuMode) {
      fit();
      const shakeX = world.shake ? (Math.random() - 0.5) * world.shake : 0;
      const shakeY = world.shake ? (Math.random() - 0.5) * world.shake : 0;
      ctx.save();
      ctx.translate(shakeX, shakeY);
      if (screen === SCREEN_TITLE) {
        drawTitle(world, t, cpuMode);
      } else {
        drawSky(t);
        drawArena(t);
        drawFighter(world.fighterA, t);
        drawFighter(world.fighterB, t);
        drawParticles(world);
        drawHud(world);
        if (world.phase === PHASE_INTRO || world.phase === PHASE_ROUND_END) {
          drawBanner(world.banner, world.bannerSub, world.phaseTime);
        }
        if (screen === SCREEN_OVER || world.phase === PHASE_MATCH_END) drawMatchEnd(world, t);
        if (screen === SCREEN_PAUSED) drawPaused();
      }
      ctx.restore();
    },
  };
}
