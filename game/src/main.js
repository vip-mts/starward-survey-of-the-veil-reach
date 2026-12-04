// main.js — bootstrap: size the canvas, build the game from the URL query
// (seed and ?shot= presets for screenshots), and run the fixed-step loop.

import { CONFIG } from './config.js';
import { makeGame, updateGame, drawGame } from './game.js';

const canvas = document.getElementById('game');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const query = new URLSearchParams(window.location.search);
const game = makeGame(canvas, query);
const ctx = canvas.getContext('2d');
// Debug handle for play-testing: the harness reads ship, log and phase.
window.__starward = game;

// Fixed-step simulation so a shot preset renders the same state every time.
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();
let shown = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!game.shot) {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      updateGame(game, STEP);
      acc -= STEP;
      steps++;
    }
  }
  drawGame(ctx, game, now / 1000);
  shown++;
  // A ?shot= page renders its preset once and then holds still: the
  // screenshot is a deterministic render, not a moving target.
  if (game.shot && shown >= 2) return;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
