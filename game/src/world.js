// The world: everything in the yard, the score, the three challenges and the
// little bursts of dust and sparks that sell a hit. The physics engine owns the
// points and links; the world owns what they mean.
//
// Presets build the opening yard and the challenge scenes (a tower, a shelf
// with a star, a pit with a bridge gap). Challenges are checked every step:
// a tower that touches the flag line, a star that lands on the ground, a
// steel ball that rolls across the pit.

import { BREAK_STRETCH, CHALLENGES, FIELD, POINTS } from './config.js';
import { makeBall, makeBalloon, makeBox, makePlank, makeStarCrate, makeWheel, makeWreckingBall } from './parts.js';
import { createPhysics } from './physics.js';

export const EVENT_CHALLENGE_DONE = 1;
export const EVENT_STAR_LANDED = 2;
export const EVENT_BALL_ACROSS = 4;

export function createWorld(random) {
  const physics = createPhysics();
  let parts = [];
  let effects = [];
  let score = 0;
  let wreck = 0;
  let challengeIndex = 0;
  let challengeDone = false;
  let challengeTimer = 0;
  // The tower challenge only counts when something stays above the flag
  // line for a full second: a box launched upward by the wrecking ball
  // passes the line in a few frames, and that is not a tower.
  let towerHold = 0;
  // Same idea for the star: it has to stay down for half a second, so a
  // crate merely passing the line on its way down does not count.
  let starHold = 0;
  let starPart = null;
  let steelBall = null;
  let wreckBall = null;
  let time = 0;
  let slowmo = 0;
  let banner = '';

  function addPart(part) {
    part.born = time;
    parts.push(part);
    return part;
  }

  function removePart(part) {
    part.alive = false;
    for (const index of part.points) {
      physics.particles[index].invMass = 0;
      physics.particles[index].x = -1000;
      physics.particles[index].y = -1000;
      physics.particles[index].px = -1000;
      physics.particles[index].py = -1000;
    }
    for (const index of part.links) physics.links[index].alive = false;
  }

  function burst(x, y, count, color, speed = 160) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      effects.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        life: 0.5 + random() * 0.5,
        max: 1,
        size: 2 + random() * 4,
        color,
      });
    }
    if (effects.length > 400) effects.splice(0, effects.length - 400);
  }

  /** The ground, the pit and the shelf are scenery the physics never moves.
   * The star shelf is a little table standing on the ground: two long legs,
   * pinned where they meet the dirt, and a top plank for the star to sit on. */
  function buildStatic() {
    const legL = addPart(makePlank(physics, 1020, 300, 1020, FIELD.groundY - 4));
    const legR = addPart(makePlank(physics, 1180, 300, 1180, FIELD.groundY - 4));
    const top = addPart(makePlank(physics, 1020, 300, 1180, 300));
    // The shelf is set dressing, not a build: mark it scenery so its top
    // plank (which sits above the tower flag line) cannot complete Tower
    // Up! by itself.
    legL.scenery = true;
    legR.scenery = true;
    top.scenery = true;
    // The shelf is scenery, not a build: both ends of both legs are pinned,
    // so the frame cannot rack or lean, and the star stays put until the
    // player knocks it off. (An earlier version pinned only the feet, and
    // the frame sheared sideways under the star's weight.)
    physics.pinParticle(legL.points[0], true);
    physics.pinParticle(legL.points[1], true);
    physics.pinParticle(legR.points[0], true);
    physics.pinParticle(legR.points[1], true);
    // Weld the shelf top to the leg tops: without a link the top plank is
    // only balanced on two points, and the first thing set on it knocks it off.
    physics.addLink(legL.points[0], top.points[0], { stiffness: 1, breakAt: Infinity });
    physics.addLink(legR.points[0], top.points[1], { stiffness: 1, breakAt: Infinity });
  }

  function buildTowerPreset() {
    // A sturdy three-storey tower, centre-left, in brickwork: the bottom
    // level has three boxes, the next two, the top one, each upper box
    // centred on the joint below. Every upper box is fully supported by
    // the boxes under it: a level that overhangs the one below tips off
    // within a second, so the tower narrows as it rises, like a pyramid.
    // Boxes alone, no plank caps: a plank's ends land on the boxes'
    // corners and the two fight each other apart.
    const cx = 420;
    for (const x of [cx - 40, cx, cx + 40]) addPart(makeBox(physics, x, FIELD.groundY - 20, 38));
    for (const x of [cx - 20, cx + 20]) addPart(makeBox(physics, x, FIELD.groundY - 60, 38));
    addPart(makeBox(physics, cx, FIELD.groundY - 100, 38));
    // Two cap boxes on the same spot: they settle a few pixels apart and
    // brace each other, which is what holds the top of the tower steady.
    // (Tried one cap alone and two side by side: the first topples, the
    // second pair's inner corners sit 4px apart and repel each other
    // hard enough to launch a box across the yard.)
    addPart(makeBox(physics, cx, FIELD.groundY - 140, 36));
    addPart(makeBox(physics, cx, FIELD.groundY - 140, 36));
    addPart(makeBalloon(physics, 700, 300));
    addPart(makeBall(physics, 220, FIELD.groundY - 18, 18));
  }

  function buildStarPreset() {
    // The crate's bottom corners start exactly at rest distance (15px)
    // above the shelf line: any penetration makes the segment push shove
    // the corners hard enough for the link solver to fight it, and the
    // crate slowly sinks through the plank. At rest distance the push is
    // a hair's breadth, so the crate just sits there.
    starPart = addPart(makeStarCrate(physics, 1100, 262, 46));
    addPart(makeBox(physics, 300, FIELD.groundY - 22, 44));
    // A wheel parked under the star shelf, well clear of the pit.
    addPart(makeWheel(physics, 1100, FIELD.groundY - 24, 24));
  }

  function buildBridgePreset() {
    // The pit: a gap in the ground the ball must cross. Drawn by the renderer,
    // checked here by the ball's x position.
    steelBall = addPart(makeBall(physics, 180, FIELD.groundY - 20, 20));
    physics.particles[steelBall.points[0]].invMass = 1 / 6;
    // A crate on the right bank, past the pit, to build with.
    // A spare crate on the far right bank, for the Bridge It challenge.
    // It sits clear of the shelf leg: the leg's segment collision reaches
    // 15px from its centreline, and the crate used to stand 8px from it,
    // so the leg shoved the crate left, off the bank and into the pit.
    addPart(makeBox(physics, 1230, FIELD.groundY - 22, 44));
  }

  function buildWreckingBall() {
    // A long rope: the hook is at the top of the yard, and the ball has to
    // reach the tower tops (a 240 rope only hung to y=280, above every
    // tower the player can build, so the ball could never hit anything).
    wreckBall = addPart(makeWreckingBall(physics, 640, 40, 480));
    // Give it a swing to start with: leftward, toward the tower, hard
    // enough to actually break it (a gentler swing only nudged it; the
    // ball is heavy, so the impulse has to be big to move it).
    physics.impulse(wreckBall.ball, -1500, 0);
    return wreckBall;
  }

  function reset() {
    parts = [];
    effects = [];
    score = 0;
    wreck = 0;
    challengeDone = false;
    challengeTimer = 0;
    towerHold = 0;
    starHold = 0;
    starPart = null;
    steelBall = null;
    wreckBall = null;
    time = 0;
    slowmo = 0;
    banner = '';
    physics.particles.length = 0;
    physics.links.length = 0;
    physics.setWind(0);
    physics.setGravityScale(1);
    buildStatic();
    buildTowerPreset();
    buildStarPreset();
    buildBridgePreset();
  }

  function currentChallenge() {
    return CHALLENGES[challengeIndex % CHALLENGES.length];
  }

  function checkChallenges() {
    if (challengeDone) return 0;
    const challenge = currentChallenge();
    let done = false;
    if (challenge.id === 'tower') {
      // Balloons float up on their own, so they do not count as a tower:
      // the player has to stack something solid up to the flag line. The
      // star crate is scenery for another challenge, so it does not count
      // either, even though it sits high on its shelf. And the stack has
      // to hold for a full second, so a box flung upward does not count.
      let above = false;
      for (const part of parts) {
        if (!part.alive || part.scenery || part.kind === 'wreck' || part.kind === 'balloon' || part.kind === 'star') continue;
        for (const index of part.points) {
          if (physics.particles[index].y < challenge.flagY) { above = true; break; }
        }
        if (above) break;
      }
      towerHold = above ? towerHold + 1 : 0;
      if (towerHold >= 60) done = true;
    } else if (challenge.id === 'star' && starPart && starPart.alive) {
      // The star's lowest corner: points[0] is the top-left corner, which
      // sits 46px above the ground even when the crate has landed, so
      // checking it alone would never fire. "Down" means well below the
      // shelf (y=300), not necessarily on the bare ground: the star can
      // land on the wheel or a crate under the shelf, and that still
      // counts as knocked off.
      let lowestY = -Infinity;
      for (const index of starPart.points) {
        lowestY = Math.max(lowestY, physics.particles[index].y);
      }
      starHold = lowestY > 450 ? starHold + 1 : 0;
      if (starHold >= 30) {
        done = true;
        score += POINTS.starLand;
        banner = 'STAR DOWN! +250';
        burst(physics.particles[starPart.points[0]].x, lowestY, 40, '#ffd23e', 260);
      }
    } else if (challenge.id === 'bridge' && steelBall && steelBall.alive) {
      const p = physics.particles[steelBall.points[0]];
      if (p.x > 980 && p.y > FIELD.groundY - 60) {
        done = true;
        score += POINTS.ballAcross;
        banner = 'BALL ACROSS! +300';
        burst(p.x, p.y, 40, '#06d6a0', 260);
      }
    }
    if (done) {
      challengeDone = true;
      challengeTimer = 2.5;
      score += challenge.reward;
      return EVENT_CHALLENGE_DONE;
    }
    return 0;
  }

  function step(dt) {
    const scaled = slowmo > 0 ? dt * 0.35 : dt;
    if (slowmo > 0) slowmo -= dt;
    time += scaled;
    const events = physics.newEvents();
    physics.step(scaled, events);
    if (events.snaps > 0) {
      score += POINTS.snap * events.snaps;
      wreck += POINTS.snap * events.snaps;
      burst(events.snapX, events.snapY, 10, '#c98f4e', 200);
      physics.addShake(0.25);
      if (events.snaps >= 3) slowmo = 0.45;
    }
    // Hard landings count only once the yard has settled: the first second
    // after a reset is all solver corrections, and every one of those reads
    // as a huge impact velocity if it is scored.
    if (time < 1) events.hardHits = 0;
    if (events.hardHits > 0) {
      score += POINTS.hardHit * events.hardHits;
      wreck += POINTS.hardHit * events.hardHits;
      burst(events.hitX, events.hitY, 8, '#d8cdbb', 140);
      physics.addShake(0.12);
    }
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      const e = effects[i];
      e.life -= scaled;
      e.x += e.vx * scaled;
      e.y += e.vy * scaled;
      e.vy += 500 * scaled;
      if (e.life <= 0) effects.splice(i, 1);
    }
    if (challengeTimer > 0) {
      challengeTimer -= dt;
      if (challengeTimer <= 0) {
        challengeIndex += 1;
        challengeDone = false;
        towerHold = 0;
        starHold = 0;
        banner = '';
        if (currentChallenge().id === 'star' && (!starPart || !starPart.alive)) {
          starPart = addPart(makeStarCrate(physics, 1100, 262, 46));
        }
        if (currentChallenge().id === 'bridge' && (!steelBall || !steelBall.alive)) {
          buildBridgePreset();
        }
      }
    }
    return checkChallenges();
  }

  function nextChallenge() {
    challengeIndex += 1;
    challengeDone = false;
    banner = '';
  }

  return {
    physics,
    get parts() { return parts; },
    get effects() { return effects; },
    get score() { return score; },
    get wreck() { return wreck; },
    get time() { return time; },
    get banner() { return banner; },
    get starPart() { return starPart; },
    get steelBall() { return steelBall; },
    get wreckBall() { return wreckBall; },
    currentChallenge,
    checkChallenges,
    addPart,
    removePart,
    burst,
    buildWreckingBall,
    reset,
    step,
    nextChallenge,
    setSlowmo(value) { slowmo = value; },
    /** Put words across the yard (used by the wrecked screenshot scene). */
    setBanner(text) { banner = text; },
  };
}
