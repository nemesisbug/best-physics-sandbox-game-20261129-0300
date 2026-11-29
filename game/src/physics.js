// The verlet physics engine: points with mass, distance links between them, and
// plain circle collision. No library — every rule here is ours, tuned so a tower
// of planks stands until it is hit, then falls apart in a satisfying way.
//
// A particle is a point with a previous position (that is its velocity). A link
// holds two particles at a rest distance; a link with breakAt snaps when it is
// stretched past that ratio, which is how structures collapse piece by piece.
// Bodies are just groups of particles and links the parts module builds.

import { AIR_DRAG, FIELD, GRAVITY, GROUND_FRICTION, HARD_HIT, ITERATIONS, PIT, PIT_FLOOR, RESTITUTION, SUBSTEPS, WALL_FRICTION } from './config.js';

export const EVENT_SNAP = 1;
export const EVENT_HARD_HIT = 2;
export const EVENT_BOUNCE = 4;

export function createPhysics() {
  const particles = [];
  const links = [];
  let wind = 0;
  let gravityScale = 1;
  let shake = 0;

  function addParticle(x, y, opts = {}) {
    const p = {
      x, y, px: x, py: y,
      r: opts.r ?? 6,
      invMass: opts.pinned ? 0 : 1 / (opts.mass ?? 1),
      gravity: opts.gravity ?? 1,
      group: opts.group ?? -1,
      pinned: !!opts.pinned,
      vx: 0, vy: 0,
    };
    particles.push(p);
    return particles.length - 1;
  }

  function addLink(a, b, opts = {}) {
    const pa = particles[a];
    const pb = particles[b];
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const link = {
      a, b,
      rest: opts.rest ?? Math.hypot(dx, dy),
      stiffness: opts.stiffness ?? 1,
      breakAt: opts.breakAt ?? Infinity,
      // A solid link is also a surface: box edges and planks can be stood
      // on, so a plank laid across two boxes rests on them instead of
      // slipping through the gap between their corner points.
      solid: !!opts.solid,
      thickness: opts.thickness ?? 6,
      alive: true,
    };
    links.push(link);
    return links.length - 1;
  }

  function pinParticle(index, pinned) {
    const p = particles[index];
    p.pinned = pinned;
    p.invMass = pinned ? 0 : 1;
  }

  function impulse(index, ix, iy) {
    const p = particles[index];
    if (p.invMass === 0) return;
    p.px -= ix * p.invMass;
    p.py -= iy * p.invMass;
  }

  /** A radial blast: everything near (x, y) is shoved away, links near the centre snap. */
  function explode(x, y, radius, power) {
    let snapped = 0;
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius || d < 1) continue;
      const force = power * (1 - d / radius);
      p.px -= (dx / d) * force;
      p.py -= (dy / d) * force - force * 0.35;
    }
    for (let i = 0; i < links.length; i += 1) {
      const link = links[i];
      if (!link.alive) continue;
      const pa = particles[link.a];
      const pb = particles[link.b];
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.6) {
        link.alive = false;
        snapped += 1;
      }
    }
    return snapped;
  }

  function step(dt, events) {
    const g = GRAVITY * gravityScale;
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.invMass === 0) continue;
        const vx = (p.x - p.px) * AIR_DRAG;
        const vy = (p.y - p.py) * AIR_DRAG;
        p.vx = vx / h;
        p.vy = vy / h;
        p.px = p.x;
        p.py = p.y;
        // Wind pushes sideways; a balloon (negative gravity) rises on its own.
        p.x += vx + wind * p.invMass * 0.4 * h * h;
        p.y += vy + g * p.gravity * h * h;
      }
      for (let it = 0; it < ITERATIONS; it += 1) {
        for (let i = 0; i < links.length; i += 1) {
          const link = links[i];
          if (!link.alive) continue;
          const pa = particles[link.a];
          const pb = particles[link.b];
          const dx = pb.x - pa.x;
          const dy = pb.y - pa.y;
          const dist = Math.hypot(dx, dy);
          if (dist === 0) continue;
          const stretch = dist / link.rest;
          if (stretch > (link.breakAt === Infinity ? Infinity : link.breakAt)) {
            link.alive = false;
            events.snaps += 1;
            events.snapX = (pa.x + pb.x) / 2;
            events.snapY = (pa.y + pb.y) / 2;
            continue;
          }
          const diff = ((dist - link.rest) / dist) * link.stiffness;
          const wsum = pa.invMass + pb.invMass;
          if (wsum === 0) continue;
          const fa = (pa.invMass / wsum) * diff;
          const fb = (pb.invMass / wsum) * diff;
          pa.x += dx * fa;
          pa.y += dy * fa;
          pb.x -= dx * fb;
          pb.y -= dy * fb;
        }
      }
      collide(events, h);
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 2.2);
  }

  function collide(events, h) {
    // Ground, ceiling and walls. Inside the pit the floor is the bottom of
    // the field, so things that fall in stay in until the player fishes them out.
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.invMass === 0) continue;
      const speed = Math.hypot(p.vx, p.vy);
      const floor = p.x > PIT.x0 && p.x < PIT.x1 ? PIT_FLOOR : FIELD.groundY;
      if (p.y + p.r > floor) {
        if (p.vy > HARD_HIT && speed > HARD_HIT) {
          events.hardHits += 1;
          events.hitX = p.x;
          events.hitY = floor;
        }
        p.y = floor - p.r;
        // Bounce a little (velocity flips, scaled by restitution), then drag
        // along the ground: horizontal speed is multiplied by friction.
        p.py = p.y - (p.py - p.y) * RESTITUTION;
        p.px = p.x - (p.x - p.px) * GROUND_FRICTION;
      }
      if (p.y - p.r < 0) {
        p.y = p.r;
        p.py = p.y - (p.py - p.y) * RESTITUTION;
      }
      if (p.x - p.r < 0) {
        p.x = p.r;
        p.px = p.x - (p.px - p.x) * WALL_FRICTION;
      }
      if (p.x + p.r > FIELD.width) {
        p.x = FIELD.width - p.r;
        p.px = p.x - (p.px - p.x) * WALL_FRICTION;
      }
    }
    // Particle against particle: circles push apart, unless they share a link.
    for (let i = 0; i < particles.length; i += 1) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j += 1) {
        const b = particles[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        if (a.group !== -1 && a.group === b.group) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = (min - d) / d;
        const wsum = a.invMass + b.invMass;
        if (wsum === 0) continue;
        const fa = (a.invMass / wsum) * overlap;
        const fb = (b.invMass / wsum) * overlap;
        // Move the previous positions by the same amount: the push is a
        // positional fix, not a velocity, so a stack that starts touching
        // settles instead of launching its parts across the yard.
        const adx = -dx * fa;
        const ady = -dy * fa;
        const bdx = dx * fb;
        const bdy = dy * fb;
        a.x += adx;
        a.y += ady;
        a.px += adx;
        a.py += ady;
        b.x += bdx;
        b.y += bdy;
        b.px += bdx;
        b.py += bdy;
      }
    }
    // Particle against solid segment: a point that touches a plank or a box
    // edge is pushed out of it, mass-weighted, so structures can be stacked.
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.invMass === 0 && p.group === -1) continue;
      for (let l = 0; l < links.length; l += 1) {
        const link = links[l];
        if (!link.alive || !link.solid) continue;
        if (link.a === i || link.b === i) continue;
        const a = particles[link.a];
        const b = particles[link.b];
        if (p.group !== -1 && p.group === a.group) continue;
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const len2 = abx * abx + aby * aby;
        if (len2 === 0) continue;
        let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = a.x + abx * t;
        const cy = a.y + aby * t;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const min = p.r + link.thickness;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        // Push the point all the way out to the rest distance, then kill
        // the velocity into the surface: the new previous position keeps
        // the tangential velocity (so parts still slide and roll) but
        // zeroes the normal component (so a resting part is held, and a
        // hard impact is absorbed instead of bounced or tunnelled through).
        // A capped push that only repositions the point loses to the link
        // solver, which restores the part's shape by shoving the corner
        // back into the segment; and a push that only moves the point adds
        // velocity every substep and launches resting parts.
        const overlap = min - d;
        const wP = p.invMass;
        const wA = a.invMass * (1 - t);
        const wB = b.invMass * t;
        const wsum = wP + wA + wB;
        if (wsum === 0) continue;
        const pdx = nx * overlap * (wP / wsum);
        const pdy = ny * overlap * (wP / wsum);
        const adx = -nx * overlap * (wA / wsum);
        const ady = -ny * overlap * (wA / wsum);
        const bdx = -nx * overlap * (wB / wsum);
        const bdy = -ny * overlap * (wB / wsum);
        p.x += pdx;
        p.y += pdy;
        a.x += adx;
        a.y += ady;
        b.x += bdx;
        b.y += bdy;
        killNormalVelocity(p, nx, ny);
        killNormalVelocity(a, nx, ny);
        killNormalVelocity(b, nx, ny);
      }
    }
  }

  /** Zero a particle's velocity into the contact normal, keeping the
   * tangential part. Called after the particle has been pushed out of a
   * segment: the push already moved the point, so the velocity it would
   * have gained is removed by moving the previous position to match. */
  function killNormalVelocity(p, nx, ny) {
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const vn = vx * nx + vy * ny;
    const tx = vx - vn * nx;
    const ty = vy - vn * ny;
    p.px = p.x - tx;
    p.py = p.y - ty;
  }

  return {
    particles,
    links,
    addParticle,
    addLink,
    pinParticle,
    impulse,
    explode,
    step,
    setWind(value) { wind = value; },
    getWind() { return wind; },
    setGravityScale(value) { gravityScale = value; },
    getGravityScale() { return gravityScale; },
    addShake(amount) { shake = Math.min(1, shake + amount); },
    getShake() { return shake; },
    /** Fresh per-step event counters the world reads and clears. */
    newEvents() { return { snaps: 0, hardHits: 0, snapX: 0, snapY: 0, hitX: 0, hitY: 0 }; },
  };
}
