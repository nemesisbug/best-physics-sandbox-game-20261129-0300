// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over (the yard never really ends — the "over" screen
// is the challenge-complete celebration).
//
// ?seed=N fixes the yard. ?shot=start|collapse|bridge|wrecked (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const overlay = document.getElementById('overlay');
const card = document.getElementById('card');
const challengeEl = document.getElementById('challenge');
const scoreEl = document.getElementById('score');
const wreckEl = document.getElementById('wreck');
const bestEl = document.getElementById('best');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** Errors the page hit, for the play-test to read back. */
window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message || event.error || 'unknown error'));
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function showOverlay(html) {
  card.innerHTML = html;
  overlay.style.display = 'flex';
}

function hideOverlay() {
  overlay.style.display = 'none';
}

function titleCard() {
  return `<h1>WRECK<span>YARD</span></h1>
    <p class="big">Build it. Wreck it.</p>
    <p>Build towers, bridges and wild machines from planks, boxes, balls,
    wheels and balloons — then knock them down with the wrecking ball,
    bombs and earthquakes.</p>
    <p>Beat all 3 challenges: <b>Tower Up!</b> &middot; <b>Star Drop</b> &middot; <b>Bridge It</b></p>
    <button id="startBtn">START BUILDING</button>
    <p>Click a part below, then click or drag in the yard to build.</p>`;
}

function updateHud(screen, best) {
  const challenge = world.currentChallenge();
  challengeEl.innerHTML = `Challenge: <b>${challenge.name} — ${challenge.brief}</b>`;
  scoreEl.textContent = String(world.score);
  wreckEl.textContent = String(world.wreck);
  bestEl.textContent = String(best);
  // The overlay is re-rendered only when the screen changes: rebuilding it
  // every frame would throw away the Start button while it is being clicked.
  if (screen !== updateHud.lastScreen) {
    updateHud.lastScreen = screen;
    if (screen === SCREEN_TITLE) showOverlay(titleCard());
    else hideOverlay();
  }
}
updateHud.lastScreen = null;

function runShot(name) {
  const scene = stageShot(name, world);
  updateHud(scene.screen, 0);
  // Build the toolbar too, so the screenshots show the build/spawn tools
  // exactly as the player sees them. (The shot does not run the game
  // loop, so the buttons sit idle; they are there to be seen.)
  createInput(canvas, document.getElementById('toolbar'), world, () => {});
  let painted = 0;
  function paint() {
    renderer.draw({ world, screen: scene.screen, best: 0, input: null, dt: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const toolbarEl = document.getElementById('toolbar');
  const input = createInput(canvas, toolbarEl, world, (action) => {
    if (action === 'reset') {
      world.reset();
      screen = SCREEN_PLAY;
      announce('Fresh yard. Build something tall.');
    } else if (action === 'clear') {
      for (const part of [...world.parts]) {
        if (part.kind !== 'wreck') world.removePart(part);
      }
      announce('Yard cleared.');
    }
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastScore = 0;
  let lastWreck = 0;
  let challengeFlash = 0;

  world.reset();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce('Playing. Build something, then wreck it.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const events = world.step(STEP);
    if (events) {
      audio.chime();
      challengeFlash = 2.5;
      announce(`Challenge complete! ${world.currentChallenge().name} done — ${world.currentChallenge().reward} points.`);
    }
    if (world.score > lastScore) {
      if (world.score - lastScore >= 15) audio.snap();
      else audio.thud();
    }
    if (world.wreck > lastWreck + 60) audio.boom();
    lastScore = world.score;
    lastWreck = world.wreck;
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_TITLE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (challengeFlash > 0) challengeFlash -= dt;
    renderer.draw({ world, screen, best, input, dt });
    updateHud(screen, best);
  }

  // The Start button is rebuilt whenever the title screen shows, so the
  // click is handled by delegation on the card, not by a one-time listener.
  card.addEventListener('click', (event) => {
    if (event.target.id === 'startBtn') startGame();
  });
  canvas.addEventListener('pointerdown', () => {
    if (screen === SCREEN_TITLE) startGame();
    audio.unlock();
  });

  // Leaving the tab pauses a running game rather than letting it wreck unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wreckyard. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
