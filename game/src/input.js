// Mouse, keyboard and toolbar input. The toolbar is real DOM buttons (crisp
// text in the screenshots); the canvas takes the pointer for building.
//
// Placing a plank is a drag: press where it starts, release where it ends.
// Other parts drop where clicked. Grab drags the nearest point; Pin toggles a
// point fixed in the sky; Erase deletes a whole part; Bomb and the wrecking
// ball are the fun. Keys: 1-5 pick a part, G grab, X erase, B bomb, Q quake,
// W wind, Space pause, N next challenge, C clear, R reset.

import { TOOLS } from './config.js';
import { makeBall, makeBalloon, makeBox, makePlank, makeWheel } from './parts.js';

export const ACTION_PAUSE = 1;
export const ACTION_CONFIRM = 2;

export function createInput(canvas, toolbarEl, world, onAction) {
  let selected = 'plank';
  let mouse = { x: 0, y: 0, down: false };
  let dragStart = null;
  let grabbed = -1;
  let grabOffset = { x: 0, y: 0 };
  let actions = 0;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  const buttons = new Map();
  for (const tool of TOOLS) {
    if (tool.group && !toolbarEl.querySelector(`[data-group="${tool.group}"]`)) {
      const label = document.createElement('span');
      label.className = 'group-label';
      label.dataset.group = tool.group;
      label.textContent = tool.group;
      toolbarEl.appendChild(label);
    }
    const button = document.createElement('button');
    button.className = 'tool';
    button.dataset.tool = tool.id;
    button.innerHTML = `<span class="swatch" style="background:${tool.color}"></span>${tool.label}`;
    button.addEventListener('click', () => select(tool.id));
    toolbarEl.appendChild(button);
    buttons.set(tool.id, button);
  }
  const hint = document.createElement('span');
  hint.id = 'hint';
  hint.textContent = 'Drag to place a plank \u00b7 1-5 parts \u00b7 G grab \u00b7 X erase \u00b7 B bomb \u00b7 Q quake \u00b7 Space pause';
  toolbarEl.appendChild(hint);

  function select(id) {
    selected = id;
    for (const [key, button] of buttons) button.classList.toggle('active', key === id);
    const tool = TOOLS.find((t) => t.id === id);
    if (tool && (tool.id === 'ball-wreck' || tool.id === 'quake' || tool.id === 'wind')) {
      fireTool(tool.id);
      select('grab');
      return;
    }
    if (tool && tool.id === 'bomb') {
      // Bombs are placed by clicking, like a part.
    }
  }

  function fireTool(id) {
    if (id === 'ball-wreck') {
      const ball = world.buildWreckingBall();
      world.burst(640, 60, 12, '#ffd23e', 180);
      return ball;
    }
    if (id === 'quake') {
      const physics = world.physics;
      for (let i = 0; i < physics.particles.length; i += 1) {
        if (physics.particles[i].invMass === 0) continue;
        physics.impulse(i, (Math.random() - 0.5) * 500, -260 - Math.random() * 200);
      }
      physics.addShake(1);
      world.burst(640, 540, 30, '#8d99ae', 240);
    }
    if (id === 'wind') {
      world.physics.setWind(world.physics.getWind() === 0 ? 900 : 0);
    }
  }

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function nearestParticle(x, y, maxDist = 34) {
    const physics = world.physics;
    let best = -1;
    let bestD = maxDist;
    for (let i = 0; i < physics.particles.length; i += 1) {
      const p = physics.particles[i];
      if (p.x < -500) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function partAt(x, y) {
    const index = nearestParticle(x, y, 40);
    if (index === -1) return null;
    for (const part of world.parts) {
      if (part.alive && part.points.includes(index)) return part;
    }
    return null;
  }

  function placePart(x, y) {
    if (selected === 'plank') return null; // Planks need a drag.
    if (selected === 'ball') return world.addPart(makeBall(world.physics, x, y, 16));
    if (selected === 'box') return world.addPart(makeBox(world.physics, x, y, 44));
    if (selected === 'wheel') return world.addPart(makeWheel(world.physics, x, y, 22));
    if (selected === 'balloon') return world.addPart(makeBalloon(world.physics, x, y));
    if (selected === 'bomb') {
      const snapped = world.physics.explode(x, y, 130, 900);
      world.burst(x, y, 36, '#ff6b35', 420);
      world.burst(x, y, 20, '#ffd23e', 300);
      world.physics.addShake(0.7);
      return { bomb: true, snapped };
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const pos = toWorld(event.clientX, event.clientY);
    mouse = { x: pos.x, y: pos.y, down: true };
    if (selected === 'grab') {
      grabbed = nearestParticle(pos.x, pos.y, 46);
      if (grabbed !== -1) {
        const p = world.physics.particles[grabbed];
        grabOffset = { x: p.x - pos.x, y: p.y - pos.y };
      }
    } else if (selected === 'pin') {
      const index = nearestParticle(pos.x, pos.y, 30);
      if (index !== -1) {
        const p = world.physics.particles[index];
        world.physics.pinParticle(index, !p.pinned);
        world.burst(p.x, p.y, 8, '#b388ff', 120);
      }
    } else if (selected === 'erase') {
      const part = partAt(pos.x, pos.y);
      if (part) {
        world.removePart(part);
        world.burst(pos.x, pos.y, 10, '#ff8a5c', 160);
      }
    } else if (selected === 'plank') {
      dragStart = pos;
    } else {
      placePart(pos.x, pos.y);
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = toWorld(event.clientX, event.clientY);
    mouse = { x: pos.x, y: pos.y, down: mouse.down };
    if (grabbed !== -1) {
      const p = world.physics.particles[grabbed];
      const tx = pos.x + grabOffset.x;
      const ty = pos.y + grabOffset.y;
      p.x += (tx - p.x) * 0.5;
      p.y += (ty - p.y) * 0.5;
      p.px = p.x;
      p.py = p.y;
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const pos = toWorld(event.clientX, event.clientY);
    if (selected === 'plank' && dragStart) {
      const dx = pos.x - dragStart.x;
      const dy = pos.y - dragStart.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        const clamped = Math.min(len, 260);
        const nx = dragStart.x + (dx / len) * clamped;
        const ny = dragStart.y + (dy / len) * clamped;
        world.addPart(makePlank(world.physics, dragStart.x, dragStart.y, nx, ny));
      }
    }
    dragStart = null;
    grabbed = -1;
    mouse.down = false;
    event.preventDefault();
  });

  canvas.addEventListener('pointerleave', () => {
    grabbed = -1;
    dragStart = null;
    mouse.down = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const map = { Digit1: 'plank', Digit2: 'box', Digit3: 'ball', Digit4: 'wheel', Digit5: 'balloon', KeyG: 'grab', KeyX: 'erase', KeyP: 'pin' };
    if (map[event.code]) {
      select(map[event.code]);
      return;
    }
    if (event.code === 'KeyB') { select('bomb'); return; }
    if (event.code === 'KeyQ') { fireTool('quake'); return; }
    if (event.code === 'KeyW') { fireTool('wind'); return; }
    if (event.code === 'KeyN') { world.nextChallenge(); return; }
    if (event.code === 'KeyC') { onAction('clear'); return; }
    if (event.code === 'KeyR') { onAction('reset'); return; }
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'Escape') {
      actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });

  window.addEventListener('blur', () => {
    grabbed = -1;
    dragStart = null;
    mouse.down = false;
  });

  select('plank');

  return {
    get selected() { return selected; },
    get mouse() { return mouse; },
    get dragStart() { return dragStart; },
    setView(s, ox, oy) { scale = s; offsetX = ox; offsetY = oy; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    select,
    fireTool,
  };
}
