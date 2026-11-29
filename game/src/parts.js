// Part factories: every thing the player can build is a small group of verlet
// particles and links. A part knows how to draw itself from its particles, so
// the renderer never guesses a shape from raw points.
//
// Kinds: plank (a beam between two ends), box (four corners, braced), ball
// (one heavy point), wheel (one point that rolls), balloon (one point that
// floats up on a string), star crate (a box with a golden star inside).
// Links inside a part are breakable, so a hard hit snaps a plank off a tower
// instead of the whole tower falling as one stiff lump.

import { BREAK_STRETCH } from './config.js';

let nextGroup = 1;

function newPart(kind, group, points, links, draw) {
  // scenery: fixed set dressing (the shelf) that no challenge counts, so a
  // shelf plank sitting above the flag line cannot complete Tower Up!
  // on its own. Player-placed parts are never scenery.
  return { id: group, kind, points, links, draw, alive: true, born: 0, scenery: false };
}

export function makePlank(physics, x1, y1, x2, y2) {
  const group = nextGroup;
  nextGroup += 1;
  const a = physics.addParticle(x1, y1, { r: 7, mass: 2, group });
  const b = physics.addParticle(x2, y2, { r: 7, mass: 2, group });
  const link = physics.addLink(a, b, { stiffness: 1, breakAt: BREAK_STRETCH, solid: true, thickness: 8 });
  return newPart('plank', group, [a, b], [link], 'plank');
}

export function makeBox(physics, cx, cy, size) {
  const group = nextGroup;
  nextGroup += 1;
  const h = size / 2;
  const corners = [
    physics.addParticle(cx - h, cy - h, { r: 7, mass: 2, group }),
    physics.addParticle(cx + h, cy - h, { r: 7, mass: 2, group }),
    physics.addParticle(cx + h, cy + h, { r: 7, mass: 2, group }),
    physics.addParticle(cx - h, cy + h, { r: 7, mass: 2, group }),
  ];
  const links = [];
  for (let i = 0; i < 4; i += 1) {
    // The four edges are solid surfaces other parts can rest on; the two
    // diagonals are braces only, so things can still be pushed into a box.
    links.push(physics.addLink(corners[i], corners[(i + 1) % 4], { stiffness: 1, breakAt: BREAK_STRETCH, solid: true, thickness: 5 }));
  }
  links.push(physics.addLink(corners[0], corners[2], { stiffness: 0.9, breakAt: BREAK_STRETCH }));
  links.push(physics.addLink(corners[1], corners[3], { stiffness: 0.9, breakAt: BREAK_STRETCH }));
  return newPart('box', group, corners, links, 'box');
}

export function makeBall(physics, x, y, r = 16) {
  const group = nextGroup;
  nextGroup += 1;
  const p = physics.addParticle(x, y, { r, mass: 3, group });
  return newPart('ball', group, [p], [], 'ball');
}

export function makeWheel(physics, x, y, r = 22) {
  const group = nextGroup;
  nextGroup += 1;
  const p = physics.addParticle(x, y, { r, mass: 2.5, group });
  return newPart('wheel', group, [p], [], 'wheel');
}

export function makeBalloon(physics, x, y) {
  const group = nextGroup;
  nextGroup += 1;
  // The balloon floats up (strong negative gravity); the basket hangs below
  // it on a string. The balloon is light and very buoyant, so the pair rises
  // even with the basket dragging under it.
  const top = physics.addParticle(x, y, { r: 20, mass: 0.6, group, gravity: -2 });
  const basket = physics.addParticle(x, y + 46, { r: 8, mass: 0.5, group });
  const link = physics.addLink(top, basket, { stiffness: 0.95, breakAt: BREAK_STRETCH });
  return newPart('balloon', group, [top, basket], [link], 'balloon');
}

/** The golden star crate: a box that carries the challenge star. */
export function makeStarCrate(physics, cx, cy, size = 44) {
  const part = makeBox(physics, cx, cy, size);
  part.kind = 'star';
  part.draw = 'star';
  return part;
}

/** A heavy steel wrecking ball hung from a pinned crane hook by a chain. */
export function makeWreckingBall(physics, hookX, hookY, length = 220) {
  const group = nextGroup;
  nextGroup += 1;
  const hook = physics.addParticle(hookX, hookY, { r: 6, pinned: true, group });
  const ball = physics.addParticle(hookX + length * 0.7, hookY + length * 0.7, { r: 30, mass: 14, group });
  const link = physics.addLink(hook, ball, { stiffness: 1, breakAt: Infinity });
  const part = newPart('wreck', group, [hook, ball], [link], 'wreck');
  part.hook = hook;
  part.ball = ball;
  return part;
}

/** A rope: a chain of small points, for hanging things and tying them down. */
export function makeRope(physics, x1, y1, x2, y2, segments = 6) {
  const group = nextGroup;
  nextGroup += 1;
  const points = [];
  const links = [];
  let prev = physics.addParticle(x1, y1, { r: 4, mass: 0.5, group });
  points.push(prev);
  for (let i = 1; i <= segments; i += 1) {
    const t = i / segments;
    const p = physics.addParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, { r: 4, mass: 0.5, group });
    points.push(p);
    links.push(physics.addLink(prev, p, { stiffness: 1, breakAt: BREAK_STRETCH }));
    prev = p;
  }
  return newPart('rope', group, points, links, 'rope');
}
