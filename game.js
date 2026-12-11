import { FLIGHT, advance, flap, makeFlight } from './physics.js';
import { artworkReady, drawFrame, fitScene } from './art.js';
import { makeSound } from './sound.js';

const byId = id => document.getElementById(id);
const stage = byId('stage');
const canvas = byId('scene');
const ctx = canvas.getContext('2d', { alpha: false });
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const coarseInput = matchMedia('(pointer: coarse)');
// Keep saved bests in cleared gaps so previous records keep their value.
const BEST_KEY = 'flappy-brush.best';
const REVENUE_PER_PASS = 1000;
const formatRevenue = new Intl.NumberFormat('en-CA', {
  style: 'currency', currency: 'CAD', maximumFractionDigits: 0,
}).format;
const MUTE_KEY = 'flappy-brush.muted';
const medals = [
  { name: 'Bronze', revenue: 5000, light: '#f2bf8e', dark: '#995b41' },
  { name: 'Silver', revenue: 12000, light: '#e6eef0', dark: '#69828c' },
  { name: 'Gold', revenue: 25000, light: '#ffe688', dark: '#9d651e' },
  { name: 'Platinum', revenue: 45000, light: '#d3f5e9', dark: '#407d81' },
];
const quips = [
  'That’s going to need another coat!',
  'That’ll buff right out. Probably.',
  'Wet paint. Very wet paint.',
  'Well, that was a brush with disaster.',
  'A little touch-up should do it.',
  'Maybe ask for a smaller fleet.',
];
const panels = { home: byId('home'), playing: byId('hud'), paused: byId('paused'), over: byId('over') };

function stored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function remember(key, value) {
  try { localStorage.setItem(key, String(value)); } catch { /* Keep the in-memory value. */ }
}

function medalIcon({ light, dark }) {
  return `<svg aria-hidden="true" width="18" height="20" viewBox="0 0 18 20" fill="none">
    <path d="M4 1h4l2 7H6L4 1Zm6 0h4l-2 7H8l2-7Z" fill="${dark}"/>
    <circle cx="9" cy="12.5" r="6" fill="${light}" stroke="${dark}" stroke-width="1.25"/>
    <path d="m9 8.7 1.14 2.28 2.51.37-1.81 1.76.43 2.5L9 14.43l-2.27 1.18.43-2.5-1.81-1.76 2.51-.37Z" fill="${dark}"/>
  </svg>`;
}

const savedBest = Number(stored(BEST_KEY));
let bestPasses = Number.isSafeInteger(savedBest) && savedBest > 0 ? savedBest : 0;
const sound = makeSound(stored(MUTE_KEY) === 'true');
const medalNodes = medals.map(medal => {
  const element = document.createElement('div');
  element.className = 'medal';
  element.innerHTML = medalIcon(medal) + '<span>' + formatRevenue(medal.revenue) + '</span>';
  byId('medals').append(element);
  return element;
});

function showRevenue(element, revenue) {
  const amount = formatRevenue(revenue);
  element.textContent = amount;
  element.style.setProperty('--amount-length', amount.length);
}

function updateBest() {
  const revenue = bestPasses * REVENUE_PER_PASS;
  showRevenue(byId('home-best'), revenue);
  showRevenue(byId('final-best'), revenue);
  medals.forEach((medal, index) => {
    const unlocked = revenue >= medal.revenue;
    const label = `${medal.name} at ${formatRevenue(medal.revenue)}${unlocked ? ', unlocked' : ''}`;
    medalNodes[index].classList.toggle('unlocked', unlocked);
    medalNodes[index].title = label;
    medalNodes[index].setAttribute('aria-label', label);
    medalNodes[index].setAttribute('role', 'img');
  });
}

function updateSound() {
  byId('sound').setAttribute('aria-pressed', String(sound.muted));
  byId('sound').setAttribute('aria-label', sound.muted ? 'Unmute sound' : 'Mute sound');
  byId('sound-label').textContent = sound.muted ? 'Sound off' : 'Sound on';
  byId('waves').toggleAttribute('hidden', sound.muted);
  byId('cross').toggleAttribute('hidden', !sound.muted);
}

let screen = 'home';
let view;
let flight;
let previousBest = bestPasses;
let particles = [];
let attempts = 0;
let overAt = -Infinity;
let startAt = 0;
let accumulator = 0;
let frameTime = 0;
let redraw = true;
let nextFrame = 0;
let lastFlap = -Infinity;

function render(now, alpha = 1) {
  if (!view) return;
  drawFrame(ctx, view, screen, flight, particles, alpha, now / 1000, !reduceMotion.matches);
  redraw = false;
}

function scheduleFrame() {
  if (!nextFrame) nextFrame = requestAnimationFrame(frame);
}

function setScreen(next, focus) {
  screen = next;
  for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== screen;
  stage.dataset.screen = screen;
  redraw = true;
  if (focus) focus.focus({ preventScroll: true });
  scheduleFrame();
}

function reportRevenue(revenue) {
  const counter = byId('revenue');
  showRevenue(counter, revenue);
  if (revenue && !reduceMotion.matches) {
    counter.animate([
      { scale: '1' }, { scale: '1.15', offset: .35 }, { scale: '1' },
    ], { duration: 220, easing: 'ease-out' });
  }
}

function start() {
  if (!view || (screen !== 'home' && screen !== 'over')) return;
  if (screen === 'over' && performance.now() - overAt < 320) return;
  sound.unlock();
  sound.play(attempts ? 'restart' : 'start');
  attempts++;
  flight = makeFlight(view.width - view.anchor);
  previousBest = bestPasses;
  particles = [];
  lastFlap = -Infinity;
  startAt = performance.now();
  accumulator = 0;
  frameTime = 0;
  reportRevenue(0);
  const tip = byId('flight-tip');
  tip.textContent = coarseInput.matches ? 'Tap to flap' : 'Click or press Space to flap';
  tip.classList.toggle('visible', attempts === 1);
  setScreen('playing', stage);
}

function togglePause() {
  if (screen === 'playing') {
    accumulator = 0;
    setScreen('paused', byId('resume'));
  } else if (screen === 'paused') {
    sound.unlock();
    frameTime = 0;
    setScreen('playing', stage);
  }
}

function home() {
  flight = undefined;
  particles = [];
  setScreen('home', byId('play'));
}

function spray(count) {
  if (reduceMotion.matches) return;
  const angle = flight.angle;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: -31 * Math.cos(angle), y: flight.y - 31 * Math.sin(angle) + Math.random() * 7 - 3,
      vx: -50 - Math.random() * 89, vy: -20 + Math.random() * 66,
      size: 1.4 + Math.random() * 2, life: .23 + Math.random() * .21,
      color: i % 3 === 0 ? '#ffdb88' : '#e78d57',
    });
  }
}

function moveParticles(dt) {
  for (const drop of particles) {
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    drop.vy += 84 * dt;
    drop.life -= dt;
  }
  particles = particles.filter(drop => drop.life > 0);
}

function doFlap() {
  if (screen !== 'playing') return;
  const now = performance.now();
  if (now - lastFlap < 65) return;
  lastFlap = now;
  flap(flight);
  spray(2);
  sound.unlock();
  sound.play('flap');
  byId('flight-tip').classList.remove('visible');
}

function finish() {
  const record = flight.score > previousBest;
  const revenue = flight.score * REVENUE_PER_PASS;
  const medal = medals.filter(item => revenue >= item.revenue).pop();
  showRevenue(byId('final-revenue'), revenue);
  const label = byId('result-label');
  label.textContent = record ? '★ New Best Revenue' : 'Game over';
  label.classList.toggle('record', record);
  byId('result-heading').textContent = record ? 'Fresh coat! New record.' : 'Back to the brush!';
  byId('quip').textContent = quips[(attempts - 1) % quips.length];
  const earned = byId('earned');
  earned.hidden = !medal;
  earned.innerHTML = medal ? medalIcon(medal) + medal.name + ' medal' : '';
  spray(9);
  sound.play('crash');
  if (record) sound.play('record', .23);
  overAt = performance.now();
  setScreen('over', byId('again'));
}

function frame(now) {
  nextFrame = 0;
  const elapsed = frameTime ? Math.min((now - frameTime) / 1000, .06) : 0;
  frameTime = now;
  if (screen === 'playing') {
    accumulator += elapsed;
    while (accumulator >= FLIGHT.step) {
      advance(flight, view.width - view.anchor);
      moveParticles(FLIGHT.step);
      accumulator -= FLIGHT.step;
      if (flight.passed) {
        reportRevenue(flight.score * REVENUE_PER_PASS);
        sound.play('score');
        if (flight.score > bestPasses) {
          bestPasses = flight.score;
          remember(BEST_KEY, bestPasses);
          updateBest();
        }
      }
      if (flight.crash) {
        finish();
        break;
      }
    }
    if (now - startAt > 2400) byId('flight-tip').classList.remove('visible');
    render(now, screen === 'playing' ? accumulator / FLIGHT.step : 1);
  } else if (screen === 'over' && particles.length) {
    moveParticles(elapsed);
    render(now);
  } else if (redraw || (screen === 'home' && !reduceMotion.matches)) {
    render(now);
  }
  if (screen === 'playing' || (screen === 'home' && !reduceMotion.matches)
    || (screen === 'over' && particles.length)) scheduleFrame();
}

function resize() {
  const fitted = fitScene(canvas, ctx);
  if (!fitted) return;
  view = fitted;
  render(performance.now());
  scheduleFrame();
}

byId('play').addEventListener('click', start);
byId('again').addEventListener('click', start);
byId('pause').addEventListener('click', togglePause);
byId('resume').addEventListener('click', togglePause);
byId('pause-home').addEventListener('click', home);
byId('over-home').addEventListener('click', home);
byId('sound').addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  if (!sound.muted) sound.play('start');
  remember(MUTE_KEY, sound.muted);
  updateSound();
});

function pointerFlap(event) {
  if (screen === 'playing' && (event.button === undefined || event.button === 0) &&
    event.isPrimary !== false && !event.target.closest('button')) {
    event.preventDefault();
    doFlap();
  }
}

if ('PointerEvent' in window) {
  stage.addEventListener('pointerdown', pointerFlap);
} else {
  stage.addEventListener('touchstart', pointerFlap, { passive: false });
  stage.addEventListener('mousedown', pointerFlap);
}

document.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.code === 'Space' || event.key === ' ') {
    if (event.target.closest?.('button')) return;
    event.preventDefault();
    if (event.repeat) return;
    if (screen === 'playing') doFlap();
    else if (screen === 'paused') togglePause();
    else start();
  }
  if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
    if (screen !== 'playing' && screen !== 'paused') return;
    event.preventDefault();
    if (!event.repeat) togglePause();
  }
});

for (const event of ['gesturestart', 'gesturechange', 'contextmenu']) {
  stage.addEventListener(event, e => e.preventDefault(), { passive: false });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'playing') togglePause();
});
reduceMotion.addEventListener('change', () => { redraw = true; scheduleFrame(); });
if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
else window.addEventListener('resize', resize);

updateBest();
updateSound();
resize();
setScreen('home');
artworkReady.then(() => render(performance.now()));
if (window.isSecureContext && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      console.warn('Flappy Brush could not prepare offline play.', error);
    });
  });
}
