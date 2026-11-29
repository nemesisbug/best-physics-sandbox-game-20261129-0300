// The renderer: sky, hills, the yard and every part, drawn on one canvas.
// Parts carry their own shapes (plank, box, ball, wheel, balloon, rope,
// wrecking ball, star crate), so a screenshot always shows what the physics
// is really doing. Clouds drift, the sun glows, impacts shake the view and
// a collapsing tower leaves dust behind it.

import { FIELD, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let clouds = [];
  for (let i = 0; i < 6; i += 1) {
    clouds.push({ x: (i * 240 + 60) % 1280, y: 40 + (i % 3) * 46, s: 0.7 + (i % 3) * 0.25, v: 6 + i * 2 });
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(320, Math.round(rect.width * dpr));
    canvas.height = Math.max(240, Math.round(rect.height * dpr));
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    return { scale, ox, oy, dpr };
  }

  function drawCloud(x, y, s) {
    ctx.fillStyle = PALETTE.cloud;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, y + 4 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(x - 26 * s, y + 6 * s, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBackground(dt) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun with a soft glow, top right.
    const glow = ctx.createRadialGradient(1130, 80, 10, 1130, 80, 120);
    glow.addColorStop(0, 'rgba(255, 210, 62, 0.9)');
    glow.addColorStop(1, 'rgba(255, 210, 62, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(1000, -40, 260, 240);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1130, 80, 34, 0, Math.PI * 2);
    ctx.fill();
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x > FIELD.width + 80) c.x = -80;
      drawCloud(c.x, c.y, c.s);
    }
    // Rolling hills behind the yard.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.quadraticCurveTo(320, 430, 640, 505);
    ctx.quadraticCurveTo(960, 570, 1280, 490);
    ctx.lineTo(1280, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 545);
    ctx.quadraticCurveTo(400, 490, 800, 540);
    ctx.quadraticCurveTo(1100, 575, 1280, 535);
    ctx.lineTo(1280, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    // The pit is a dug-out trench the ball must be bridged across.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = '#54331a';
    ctx.fillRect(560, FIELD.groundY, 380, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, FIELD.groundY, 560, 10);
    ctx.fillRect(940, FIELD.groundY, FIELD.width - 940, 10);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, 560, 4);
    ctx.fillRect(940, FIELD.groundY, FIELD.width - 940, 4);
    // Pit walls and warning stripes on the edges.
    ctx.fillStyle = '#3d2712';
    ctx.fillRect(556, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
    ctx.fillRect(940, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i % 2 ? '#ffd23e' : '#231a00';
      ctx.fillRect(544 + i * 12, FIELD.groundY - 12, 12, 12);
      ctx.fillRect(944 - i * 12, FIELD.groundY - 12, 12, 12);
    }
    // Distance markers along the ground.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('START', 180, FIELD.groundY + 34);
    ctx.fillText('THE PIT — BRIDGE IT!', 660, FIELD.height - 12);
    ctx.fillText('FINISH', 1050, FIELD.groundY + 34);
  }

  function drawFlagLine(challenge) {
    if (!challenge || challenge.id !== 'tower') return;
    const y = challenge.flagY;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(60, y);
    ctx.lineTo(1220, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('FLAG LINE — build up to here!', 70, y - 10);
    ctx.beginPath();
    ctx.moveTo(1220, y);
    ctx.lineTo(1200, y - 10);
    ctx.lineTo(1200, y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlank(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(-len / 2, -8, len, 16);
    ctx.fillStyle = PALETTE.woodLight;
    ctx.fillRect(-len / 2, -8, len, 5);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(-len / 2, 4, len, 4);
    ctx.fillStyle = '#7a4d00';
    ctx.beginPath();
    ctx.arc(-len / 2 + 9, 0, 3, 0, Math.PI * 2);
    ctx.arc(len / 2 - 9, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBox(points) {
    // A box whose links have snapped (a bomb, a wrecking ball) comes apart:
    // its corners fly away from each other, and filling the quad through
    // them would paint a giant triangle across the yard. Draw a broken
    // box as its four corner fragments instead.
    const diag = Math.hypot(points[0].x - points[2].x, points[0].y - points[2].y);
    if (diag > 90) {
      ctx.fillStyle = PALETTE.crate;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(points[i].x, points[i].y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fillStyle = PALETTE.crate;
    ctx.fill();
    ctx.strokeStyle = '#8a4d1d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    ctx.lineTo(points[2].x, points[2].y);
    ctx.moveTo(points[1].x, points[1].y);
    ctx.lineTo(points[3].x, points[3].y);
    ctx.strokeStyle = 'rgba(138, 77, 29, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawBall(p, color, dark, r) {
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, color);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawWheel(p, r) {
    ctx.fillStyle = PALETTE.wheel;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.metalLight;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.wheelHub;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBalloon(top, basket, color) {
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(top.x - 8, top.y + 14);
    ctx.lineTo(basket.x, basket.y - 6);
    ctx.moveTo(top.x + 8, top.y + 14);
    ctx.lineTo(basket.x, basket.y - 6);
    ctx.stroke();
    const grad = ctx.createRadialGradient(top.x - 7, top.y - 8, 4, top.x, top.y, 22);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, color);
    grad.addColorStop(1, '#8f1d2c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(top.x, top.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(basket.x - 8, basket.y - 6, 16, 12);
  }

  function drawStar(points) {
    drawBox(points);
    const cx = (points[0].x + points[2].x) / 2;
    const cy = (points[0].y + points[2].y) / 2;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? 13 : 6;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a86f00';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawWreck(hook, ball) {
    // The crane beam hangs just above the hook, with a short chain down to it.
    ctx.fillStyle = '#f2b705';
    ctx.fillRect(hook.x - 90, hook.y - 30, 180, 12);
    ctx.fillStyle = '#231a00';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('CRANE', hook.x - 78, hook.y - 19);
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hook.x, hook.y - 18);
    ctx.lineTo(hook.x, hook.y);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
    const grad = ctx.createRadialGradient(ball.x - 10, ball.y - 10, 4, ball.x, ball.y, 30);
    grad.addColorStop(0, '#e8edf2');
    grad.addColorStop(0.4, '#8d99ae');
    grad.addColorStop(1, '#3c4454');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawPart(part, physics) {
    if (!part.alive) return;
    const ps = part.points.map((i) => physics.particles[i]);
    if (ps.some((p) => p.x < -500)) return;
    if (part.draw === 'plank') drawPlank(ps[0], ps[1]);
    else if (part.draw === 'box') drawBox(ps);
    else if (part.draw === 'ball') {
      // The big one is the steel ball for the bridge challenge; the small
      // ones are the red bouncy balls the player drops.
      if (ps[0].r >= 20) drawBall(ps[0], '#c3cede', '#3c4454', ps[0].r);
      else drawBall(ps[0], PALETTE.ball, '#7d1f33', ps[0].r);
    }
    else if (part.draw === 'wheel') drawWheel(ps[0], ps[0].r);
    else if (part.draw === 'balloon') drawBalloon(ps[0], ps[1], part.id % 2 ? PALETTE.balloon : PALETTE.balloon2);
    else if (part.draw === 'star') drawStar(ps);
    else if (part.draw === 'wreck') drawWreck(ps[0], ps[1]);
    else if (part.draw === 'rope') {
      ctx.strokeStyle = PALETTE.rope;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ps[0].x, ps[0].y);
      for (let i = 1; i < ps.length; i += 1) ctx.lineTo(ps[i].x, ps[i].y);
      ctx.stroke();
    }
    // A pinned point shows a little bolt.
    for (const p of ps) {
      if (p.pinned) {
        ctx.fillStyle = '#b388ff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawEffects(effects) {
    for (const e of effects) {
      ctx.globalAlpha = Math.max(0, e.life / e.max);
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawDragPreview(input, world) {
    if (input.selected !== 'plank' || !input.dragStart || !input.mouse.down) return;
    const a = input.dragStart;
    const b = input.mouse;
    ctx.strokeStyle = 'rgba(255, 210, 62, 0.9)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function drawBanner(world) {
    if (!world.banner) return;
    ctx.save();
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 32, 47, 0.85)';
    const w = ctx.measureText(world.banner).width + 40;
    ctx.fillRect((FIELD.width - w) / 2, 90, w, 52);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(world.banner, FIELD.width / 2, 126);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(14, 22, 34, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press Space or Esc to keep playing', FIELD.width / 2, FIELD.height / 2 + 40);
    ctx.restore();
  }

  function draw(state) {
    const { world, screen, best, input, dt } = state;
    const view = resize();
    const physics = world.physics;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const shake = physics.getShake();
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 14 : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 10 : 0;
    ctx.save();
    ctx.translate(view.ox + sx * view.scale, view.oy + sy * view.scale);
    ctx.scale(view.scale, view.scale);
    drawBackground(dt);
    drawGround();
    drawFlagLine(world.currentChallenge());
    for (const part of world.parts) drawPart(part, physics);
    drawEffects(world.effects);
    if (screen === SCREEN_PLAY && input) drawDragPreview(input, world);
    drawBanner(world);
    if (screen === SCREEN_PAUSED) drawPaused();
    ctx.restore();
    // The mouse works in CSS pixels, so the view is handed over in CSS pixels too.
    if (input) input.setView(view.scale / view.dpr, view.ox / view.dpr, view.oy / view.dpr);
    return view;
  }

  return { draw, resize };
}
