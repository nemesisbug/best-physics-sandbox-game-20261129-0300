// The screenshot scenes behind ?shot=start|collapse|bridge|wrecked. Each one
// plays the real rules forward from a fresh yard for a fixed number of steps,
// so the frame is what a short game really looks like and the same seed
// always gives the same frame. The wrecking ball is swung, the bombs go off
// and the bridge is built by the same code the player uses.

import { FIELD, STEP } from './config.js';
import { makeBall, makeBox, makePlank } from './parts.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const COLLAPSE_SECONDS = 2.6;
const BRIDGE_SECONDS = 1.4;
const WRECKED_SECONDS = 4.5;

function stepWorld(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

/** A tall, stable tower right under the crane, for the wrecking ball.
 * A pyramid that narrows as it rises, so every box is fully supported by
 * the boxes under it: three on the ground, two on those, then a single
 * column up to six storeys. Boxes alone, no plank caps, for the same
 * reason as the yard tower. */
function buildShotTower(world) {
  const cx = 640;
  for (const x of [cx - 40, cx, cx + 40]) world.addPart(makeBox(world.physics, x, FIELD.groundY - 20, 38));
  for (const x of [cx - 20, cx + 20]) world.addPart(makeBox(world.physics, x, FIELD.groundY - 60, 38));
  for (let level = 2; level < 6; level += 1) {
    world.addPart(makeBox(world.physics, cx, FIELD.groundY - 20 - level * 40, 38));
  }
  world.addPart(makeBox(world.physics, cx, FIELD.groundY - 20 - 6 * 40, 36));
  world.addPart(makeBall(world.physics, cx + 60, FIELD.groundY - 20 - 6 * 40, 16));
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any other name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'collapse') {
    buildShotTower(world);
    const wreck = world.buildWreckingBall();
    world.physics.impulse(wreck.ball, 620, -120);
    stepWorld(world, 1.1);
    world.physics.impulse(wreck.ball, 500, 0);
    stepWorld(world, COLLAPSE_SECONDS - 1.1);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'bridge') {
    // A plank bridge across the pit, pinned at both banks, with the steel
    // ball rolling across the middle of it.
    const left = world.addPart(makePlank(world.physics, 540, FIELD.groundY - 8, 750, FIELD.groundY - 8));
    const right = world.addPart(makePlank(world.physics, 750, FIELD.groundY - 8, 960, FIELD.groundY - 8));
    world.physics.pinParticle(left.points[0], true);
    world.physics.pinParticle(right.points[1], true);
    const support = world.addPart(makeBox(world.physics, 750, FIELD.groundY + 14, 44));
    world.physics.pinParticle(support.points[0], true);
    world.physics.pinParticle(support.points[1], true);
    const ball = world.steelBall;
    if (ball) {
      const p = world.physics.particles[ball.points[0]];
      p.x = 700;
      p.y = FIELD.groundY - 32;
      p.px = p.x - 3;
      p.py = p.y;
      world.physics.impulse(ball.points[0], 320, 0);
    }
    stepWorld(world, BRIDGE_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'wrecked') {
    buildShotTower(world);
    const wreck = world.buildWreckingBall();
    world.physics.impulse(wreck.ball, 620, -120);
    stepWorld(world, 1.0);
    world.physics.explode(640, 380, 260, 900);
    world.physics.explode(420, 480, 200, 700);
    stepWorld(world, WRECKED_SECONDS - 1.0);
    world.setBanner('WRECKED!');
    return { screen: SCREEN_PLAY };
  }
  stepWorld(world, START_SECONDS);
  return { screen: SCREEN_TITLE };
}
