// Second Look — a spot-the-difference gallery.
//
// Six paintings hang in the gallery, each in two near-identical versions.
// Click (or arrow-key + Enter) every place where the twins disagree before
// your three hearts run out. Hints cost points, quick finds chain into
// combos, and finishing a painting earns stars that unlock the next room.
//
// Everything is drawn on one canvas: the paintings themselves come from
// scenes.js, where each scene is a single scene graph rendered twice with
// a handful of deliberate mutations switched on for the right-hand twin.

import { SCENES, SCENE_SIZE } from './scenes.js';
import { Sfx } from './audio.js';

const W = 1280;
const H = 800;
const PANEL = 576; // on-screen size of one painting
const PANEL_X = [40, 664];
const PANEL_Y = 116;
const SCALE = PANEL / SCENE_SIZE;

const INK = '#f4ead8';
const INK_DIM = 'rgba(244,234,216,0.66)';
const GOLD = '#e9c46a';
const GREEN = '#2fbf71';
const RED = '#e4572e';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sfx = new Sfx();

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // deterministic screenshot staging, see stageShot()

// -------------------------------------------------------------- progress ---

const SAVE_KEY = 'second-look-v1';
let progress = { unlocked: 1, stars: {}, best: {}, muted: false };
if (!SHOT) {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (saved && typeof saved === 'object') progress = { ...progress, ...saved };
  } catch {
    // A fresh gallery is fine.
  }
}
sfx.muted = !!progress.muted;

function saveProgress() {
  if (SHOT) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Private mode etc. — the game still plays.
  }
}

// ----------------------------------------------------------------- state ---

const game = {
  screen: 'title', // title | levels | play
  level: 0,
  found: new Set(),
  foundAt: new Map(),
  mistakes: 0,
  hearts: 3,
  hintsLeft: 3,
  hintsUsed: 0,
  hintId: null,
  hintUntil: 0,
  score: 0,
  combo: 0,
  lastFindAt: -10,
  elapsed: 0,
  paused: false,
  over: null, // null | 'win' | 'fail'
  overAt: 0,
  winStats: null,
  message: '',
  messageUntil: 0,
  particles: [],
  floaters: [],
  wrongMarks: [],
  shakeUntil: 0,
  mouse: { x: -100, y: -100, inside: false },
  cursor: { x: 300, y: 300, shown: false },
  buttons: [],
};

let now = 0; // seconds, frozen in screenshot mode
let lastFrame = performance.now();

function scene() {
  return SCENES[game.level];
}

function activeDiffs() {
  return scene().diffs.slice(0, scene().count);
}

function remaining() {
  return activeDiffs().length - game.found.size;
}

function say(text, seconds = 3.2) {
  game.message = text;
  game.messageUntil = now + seconds;
  statusEl.textContent = text;
}

function startLevel(index) {
  game.level = index;
  game.screen = 'play';
  game.found = new Set();
  game.foundAt = new Map();
  game.mistakes = 0;
  game.hearts = 3;
  game.hintsLeft = 3;
  game.hintsUsed = 0;
  game.hintId = null;
  game.score = 0;
  game.combo = 0;
  game.lastFindAt = -10;
  game.elapsed = 0;
  game.paused = false;
  game.over = null;
  game.winStats = null;
  game.particles = [];
  game.floaters = [];
  game.wrongMarks = [];
  game.cursor = { x: 300, y: 300, shown: false };
  say(`${scene().name} — find ${scene().count} differences.`, 4);
}

// ---------------------------------------------------------------- logic ----

function burst(sceneX, sceneY) {
  for (const px of PANEL_X) {
    const cx = px + sceneX * SCALE;
    const cy = PANEL_Y + sceneY * SCALE;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 60 + Math.random() * 130;
      game.particles.push({
        x: cx, y: cy,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 40,
        born: now, life: 0.7 + Math.random() * 0.4,
        r: 2.4 + Math.random() * 3,
        colour: [GOLD, GREEN, '#ffffff', '#f2a541'][i % 4],
      });
    }
  }
}

function floater(panelIndex, sceneX, sceneY, text, colour) {
  game.floaters.push({
    x: PANEL_X[panelIndex] + sceneX * SCALE,
    y: PANEL_Y + sceneY * SCALE - 34,
    text, colour, born: now,
  });
}

function guess(panelIndex, sceneX, sceneY) {
  if (game.screen !== 'play' || game.paused || game.over) return;
  const diffs = activeDiffs();
  const hit = diffs.find((d) => Math.hypot(d.x - sceneX, d.y - sceneY) <= d.r);
  if (hit && game.found.has(hit.id)) {
    say('That one is already circled.');
    return;
  }
  if (!hit) {
    game.mistakes += 1;
    game.hearts -= 1;
    game.combo = 0;
    game.score = Math.max(0, game.score - 150);
    game.elapsed += 5;
    game.shakeUntil = now + 0.4;
    game.wrongMarks.push({ panel: panelIndex, x: sceneX, y: sceneY, born: now });
    floater(panelIndex, sceneX, sceneY, '−150 · +5s', '#ff9a7a');
    sfx.wrong();
    if (game.hearts <= 0) {
      game.over = 'fail';
      game.overAt = now;
      sfx.fail();
      say('Out of hearts — the twins keep their secrets this time.');
    } else {
      say(`Not there. ${game.hearts} ${game.hearts === 1 ? 'heart' : 'hearts'} left.`);
    }
    return;
  }
  // A find.
  game.found.add(hit.id);
  game.foundAt.set(hit.id, now);
  if (game.hintId === hit.id) game.hintId = null;
  game.combo = now - game.lastFindAt <= 6 ? game.combo + 1 : 0;
  game.lastFindAt = now;
  const gained = 1000 + game.combo * 250;
  game.score += gained;
  burst(hit.x, hit.y);
  floater(panelIndex, hit.x, hit.y, `+${gained}`, GOLD);
  sfx.find(game.combo);
  const left = remaining();
  if (left === 0) {
    finishLevel();
  } else {
    say(`Found — ${hit.label}! ${left} still hiding.`);
  }
}

function useHint() {
  if (game.screen !== 'play' || game.paused || game.over) return;
  if (game.hintsLeft <= 0) {
    say('No hints left in this room.');
    return;
  }
  const unfound = activeDiffs().filter((d) => !game.found.has(d.id));
  if (!unfound.length) return;
  const pick = unfound[Math.floor(Math.random() * unfound.length)];
  game.hintsLeft -= 1;
  game.hintsUsed += 1;
  game.score = Math.max(0, game.score - 300);
  game.hintId = pick.id;
  game.hintUntil = now + 2.6;
  sfx.hint();
  say('The amber ring is showing you where to look…');
}

function finishLevel() {
  const timeBonus = Math.max(0, 3000 - Math.floor(game.elapsed) * 10);
  const heartBonus = game.hearts * 500;
  game.score += timeBonus + heartBonus;
  let stars = 1;
  if (game.mistakes + game.hintsUsed <= 2) stars = 2;
  if (game.mistakes === 0 && game.hintsUsed === 0 && game.elapsed <= scene().par) stars = 3;
  game.winStats = {
    time: game.elapsed,
    mistakes: game.mistakes,
    hints: game.hintsUsed,
    timeBonus,
    heartBonus,
    total: game.score,
    stars,
  };
  game.over = 'win';
  game.overAt = now;
  sfx.win();
  const id = scene().id;
  progress.stars[id] = Math.max(progress.stars[id] || 0, stars);
  progress.best[id] = Math.max(progress.best[id] || 0, game.score);
  progress.unlocked = Math.max(progress.unlocked, Math.min(SCENES.length, game.level + 2));
  saveProgress();
  say(`${scene().name} restored — every difference found!`);
}

// ---------------------------------------------------------------- input ----

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = toLogical(event);
  game.mouse.x = p.x;
  game.mouse.y = p.y;
  game.mouse.inside = true;
});

canvas.addEventListener('pointerleave', () => {
  game.mouse.inside = false;
});

canvas.addEventListener('pointerdown', (event) => {
  sfx.ensure();
  const p = toLogical(event);
  game.mouse.x = p.x;
  game.mouse.y = p.y;
  for (const button of game.buttons) {
    if (p.x >= button.x && p.x <= button.x + button.w && p.y >= button.y && p.y <= button.y + button.h) {
      if (button.disabled) return;
      sfx.click();
      button.action();
      return;
    }
  }
  if (game.screen === 'play' && !game.paused && !game.over) {
    for (let i = 0; i < 2; i++) {
      const lx = p.x - PANEL_X[i];
      const ly = p.y - PANEL_Y;
      if (lx >= 0 && lx <= PANEL && ly >= 0 && ly <= PANEL) {
        game.cursor.shown = false;
        guess(i, lx / SCALE, ly / SCALE);
        return;
      }
    }
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) event.preventDefault();
  sfx.ensure();
  if (key === 'm' || key === 'M') {
    toggleMute();
    return;
  }
  if (game.screen === 'title') {
    if (key === 'Enter' || key === ' ') startLevel(Math.min(progress.unlocked, SCENES.length) - 1);
    if (key === 'l' || key === 'L') game.screen = 'levels';
    return;
  }
  if (game.screen === 'levels') {
    if (key === 'Escape') game.screen = 'title';
    const n = Number.parseInt(key, 10);
    if (n >= 1 && n <= SCENES.length && n <= progress.unlocked) startLevel(n - 1);
    return;
  }
  // Play screen.
  if (key === 'Escape') {
    if (game.paused || game.over) game.screen = 'levels';
    else game.paused = true;
    return;
  }
  if (key === 'p' || key === 'P') {
    if (!game.over) game.paused = !game.paused;
    return;
  }
  if (game.paused || game.over) {
    if (key === 'Enter' && game.over === 'win' && game.level + 1 < SCENES.length) startLevel(game.level + 1);
    if ((key === 'r' || key === 'R') && game.over) startLevel(game.level);
    return;
  }
  if (key === 'h' || key === 'H') useHint();
  if (key === 'r' || key === 'R') startLevel(game.level);
  const step = event.shiftKey ? 5 : 18;
  if (key.startsWith('Arrow')) {
    game.cursor.shown = true;
    if (key === 'ArrowLeft') game.cursor.x -= step;
    if (key === 'ArrowRight') game.cursor.x += step;
    if (key === 'ArrowUp') game.cursor.y -= step;
    if (key === 'ArrowDown') game.cursor.y += step;
    game.cursor.x = Math.max(8, Math.min(SCENE_SIZE - 8, game.cursor.x));
    game.cursor.y = Math.max(8, Math.min(SCENE_SIZE - 8, game.cursor.y));
  }
  if (key === 'Enter' || key === ' ') {
    game.cursor.shown = true;
    guess(0, game.cursor.x, game.cursor.y);
  }
});

function toggleMute() {
  sfx.muted = !sfx.muted;
  progress.muted = sfx.muted;
  saveProgress();
  say(sfx.muted ? 'Sound off.' : 'Sound on.', 1.6);
}

// ------------------------------------------------------------- rendering ---

function rr(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(str, x, y, { size = 20, colour = INK, font = 'Georgia, serif', weight = '', align = 'left', spacing = 0 } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

const SANS = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b2438');
  g.addColorStop(0.55, '#141c2e');
  g.addColorStop(1, '#101623');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Gallery wall: faint damask dots and a warm pool of light up top.
  ctx.fillStyle = 'rgba(244,234,216,0.045)';
  for (let y = 26; y < H; y += 52) {
    for (let x = (y % 104 === 26 ? 26 : 52); x < W; x += 52) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const pool = ctx.createRadialGradient(W / 2, -120, 60, W / 2, -120, 780);
  pool.addColorStop(0, 'rgba(233,196,106,0.16)');
  pool.addColorStop(1, 'rgba(233,196,106,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);
}

function drawButton(x, y, w, h, label, action, { primary = false, disabled = false, size = 19 } = {}) {
  const hover = !disabled
    && game.mouse.x >= x && game.mouse.x <= x + w
    && game.mouse.y >= y && game.mouse.y <= y + h;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = hover ? 16 : 9;
  ctx.shadowOffsetY = hover ? 5 : 3;
  rr(x, y, w, h, h / 2);
  ctx.fillStyle = disabled ? 'rgba(120,128,145,0.35)'
    : primary ? (hover ? '#f2d492' : GOLD)
      : (hover ? 'rgba(244,234,216,0.22)' : 'rgba(244,234,216,0.12)');
  ctx.fill();
  ctx.restore();
  rr(x, y, w, h, h / 2);
  ctx.strokeStyle = primary ? 'rgba(122,90,20,0.7)' : 'rgba(244,234,216,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, {
    size,
    colour: disabled ? 'rgba(244,234,216,0.45)' : primary ? '#3a2c10' : INK,
    font: SANS,
    weight: '600',
    align: 'center',
  });
  game.buttons.push({ x, y, w, h, action, disabled });
}

function drawHeart(x, y, s, filled) {
  ctx.beginPath();
  ctx.moveTo(x, y + 9 * s);
  ctx.bezierCurveTo(x - 13 * s, y - 3 * s, x - 8 * s, y - 13 * s, x, y - 6 * s);
  ctx.bezierCurveTo(x + 8 * s, y - 13 * s, x + 13 * s, y - 3 * s, x, y + 9 * s);
  ctx.closePath();
  ctx.fillStyle = filled ? '#e4572e' : 'rgba(244,234,216,0.18)';
  ctx.fill();
  if (filled) {
    ctx.beginPath();
    ctx.ellipse(x - 4.6 * s, y - 5 * s, 3 * s, 2 * s, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }
}

function drawStar(x, y, r, filled, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rad = i % 2 ? r * 0.47 : r;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? GOLD : 'rgba(244,234,216,0.16)';
  ctx.fill();
  if (filled) {
    ctx.strokeStyle = 'rgba(160,115,30,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw one framed painting at (x, y) with on-screen size `size`.
 * `mutated` switches the level's differences on (the right-hand twin).
 * `markers` lists difference ids to circle, or null for a bare painting.
 */
function drawPainting(x, y, size, sceneDef, mutated, markers, shake = 0) {
  const frame = Math.max(7, size * 0.022);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  rr(x - frame, y - frame, size + frame * 2, size + frame * 2, 12);
  const wood = ctx.createLinearGradient(x, y - frame, x, y + size + frame);
  wood.addColorStop(0, '#8a5f3d');
  wood.addColorStop(0.5, '#6e4630');
  wood.addColorStop(1, '#54341f');
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.restore();
  rr(x - frame, y - frame, size + frame * 2, size + frame * 2, 12);
  ctx.strokeStyle = 'rgba(233,196,106,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Cream mat.
  const mat = Math.max(4, size * 0.012);
  rr(x - mat, y - mat, size + mat * 2, size + mat * 2, 7);
  ctx.fillStyle = '#f4ead8';
  ctx.fill();

  ctx.save();
  rr(x, y, size, size, 5);
  ctx.clip();
  if (shake) ctx.translate(shake, 0);
  ctx.translate(x, y);
  ctx.scale(size / SCENE_SIZE, size / SCENE_SIZE);
  const active = new Set(sceneDef.diffs.slice(0, sceneDef.count).map((d) => d.id));
  sceneDef.draw(ctx, (id) => mutated && active.has(id));
  ctx.restore();
  // A whisper of varnish: darker corners, like an old painting under glass.
  ctx.save();
  rr(x, y, size, size, 5);
  ctx.clip();
  const varnish = ctx.createRadialGradient(
    x + size / 2, y + size / 2, size * 0.42,
    x + size / 2, y + size / 2, size * 0.78,
  );
  varnish.addColorStop(0, 'rgba(30,20,10,0)');
  varnish.addColorStop(1, 'rgba(30,20,10,0.16)');
  ctx.fillStyle = varnish;
  ctx.fillRect(x, y, size, size);
  ctx.restore();

  if (markers) {
    const k = size / SCENE_SIZE;
    for (const diff of sceneDef.diffs.slice(0, sceneDef.count)) {
      if (!markers.has(diff.id)) continue;
      const cx = x + diff.x * k + shake;
      const cy = y + diff.y * k;
      const foundAt = game.foundAt.get(diff.id) ?? -10;
      const age = now - foundAt;
      const pop = age < 0.45 ? 0.6 + 0.4 * (1 - Math.pow(1 - age / 0.45, 3)) : 1;
      const pulse = 1 + Math.sin(now * 2.6 + diff.x) * 0.025;
      const radius = Math.max(24, diff.r * 0.74) * k * pop * pulse;
      if (age < 0.7) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + age * 64 * k, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(47,191,113,${0.55 * (1 - age / 0.7)})`;
        ctx.lineWidth = 3.4;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,252,240,0.95)';
      ctx.lineWidth = 6.4 * k + 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 3.6 * k + 1;
      ctx.stroke();
      // Check badge on the ring's shoulder.
      const bx = cx + radius * 0.72;
      const by = cy - radius * 0.72;
      ctx.beginPath();
      ctx.arc(bx, by, 13 * k + 3, 0, Math.PI * 2);
      ctx.fillStyle = GREEN;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 6 * k - 1, by);
      ctx.lineTo(bx - 2 * k, by + 5 * k + 1);
      ctx.lineTo(bx + 7 * k + 1, by - 5 * k - 1);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * k + 1;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }
}

function drawHintRing() {
  if (!game.hintId || now > game.hintUntil) return;
  const diff = activeDiffs().find((d) => d.id === game.hintId);
  if (!diff) return;
  const fade = Math.min(1, (game.hintUntil - now) / 0.5);
  for (const px of PANEL_X) {
    const cx = px + diff.x * SCALE;
    const cy = PANEL_Y + diff.y * SCALE;
    const radius = Math.max(30, diff.r * 0.85) * SCALE * (1 + Math.sin(now * 6) * 0.07);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -now * 34;
    ctx.strokeStyle = `rgba(242,165,65,${0.95 * fade})`;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawWrongMarks() {
  game.wrongMarks = game.wrongMarks.filter((m) => now - m.born < 0.9);
  for (const mark of game.wrongMarks) {
    const age = now - mark.born;
    const alpha = 1 - age / 0.9;
    const cx = PANEL_X[mark.panel] + mark.x * SCALE;
    const cy = PANEL_Y + mark.y * SCALE;
    const r = 17 + age * 8;
    ctx.strokeStyle = `rgba(228,87,46,${alpha})`;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.6, cy - r * 0.6);
    ctx.lineTo(cx + r * 0.6, cy + r * 0.6);
    ctx.moveTo(cx + r * 0.6, cy - r * 0.6);
    ctx.lineTo(cx - r * 0.6, cy + r * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(228,87,46,${alpha * 0.6})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
}

function drawMagnifier() {
  if (game.screen !== 'play' || game.paused || game.over || SHOT) return;
  let sceneX = null;
  let sceneY = null;
  if (game.cursor.shown) {
    sceneX = game.cursor.x;
    sceneY = game.cursor.y;
  } else if (game.mouse.inside) {
    for (const px of PANEL_X) {
      const lx = game.mouse.x - px;
      const ly = game.mouse.y - PANEL_Y;
      if (lx >= 0 && lx <= PANEL && ly >= 0 && ly <= PANEL) {
        sceneX = lx / SCALE;
        sceneY = ly / SCALE;
      }
    }
  }
  if (sceneX === null) return;
  for (const px of PANEL_X) {
    const cx = px + sceneX * SCALE;
    const cy = PANEL_Y + sceneY * SCALE;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,252,240,0.85)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(20,28,46,0.35)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,252,240,0.9)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,252,240,0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticlesAndFloaters(dt) {
  game.particles = game.particles.filter((p) => now - p.born < p.life);
  for (const p of game.particles) {
    const age = now - p.born;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 - age / p.life * 0.5), 0, Math.PI * 2);
    ctx.globalAlpha = 1 - age / p.life;
    ctx.fillStyle = p.colour;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  game.floaters = game.floaters.filter((f) => now - f.born < 1.25);
  for (const f of game.floaters) {
    const age = now - f.born;
    ctx.globalAlpha = Math.min(1, (1.25 - age) / 0.4);
    text(f.text, f.x, f.y - age * 44, {
      size: 24, colour: f.colour, font: SANS, weight: '700', align: 'center',
    });
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- screens --

function drawTitle() {
  const harbour = SCENES[0];
  // The twin paintings, hung on the right.
  const size = 296;
  const markers = new Set(['sun-moon', 'sail', 'beam']);
  const savedFoundAt = game.foundAt;
  game.foundAt = new Map([...markers].map((id) => [id, -10]));
  drawPainting(596, 196, size, harbour, false, markers);
  drawPainting(928, 196, size, harbour, true, markers);
  game.foundAt = savedFoundAt;
  // Counter chip under the pair.
  const chipW = 330;
  rr(910 - chipW / 2, 540, chipW, 52, 26);
  ctx.fillStyle = 'rgba(16,22,35,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(233,196,106,0.65)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  text('3 of 5 found', 862, 567, { size: 24, colour: GOLD, font: SANS, weight: '700', align: 'center' });
  text('·  2 still hiding', 992, 567, { size: 21, colour: INK, font: SANS, align: 'center' });
  text('Harbor at Dusk — the first room', 910, 630, { size: 18, colour: INK_DIM, align: 'center' });

  // Title block, left.
  text('A SPOT-THE-DIFFERENCE GALLERY', 72, 148, {
    size: 17, colour: GOLD, font: SANS, weight: '700', spacing: 3.4,
  });
  text('Second', 68, 228, { size: 104, weight: 'bold' });
  text('Look', 68, 330, { size: 104, weight: 'bold', colour: GOLD });
  ctx.fillStyle = GOLD;
  ctx.fillRect(74, 386, 120, 4);
  text('Six paintings hang here, each in two versions', 72, 428, { size: 22, colour: INK });
  text('that almost agree. Circle every place where the', 72, 460, { size: 22, colour: INK });
  text('twins disagree — before your hearts run out.', 72, 492, { size: 22, colour: INK });

  const nextLevel = Math.min(progress.unlocked, SCENES.length) - 1;
  const started = progress.unlocked > 1 || Object.keys(progress.stars).length > 0;
  drawButton(72, 548, 252, 60, started ? `Continue · Room ${nextLevel + 1}` : 'Enter the gallery',
    () => startLevel(nextLevel), { primary: true, size: 21 });
  drawButton(344, 548, 196, 60, 'All rooms', () => { game.screen = 'levels'; }, { size: 21 });
  drawButton(72, 632, 196, 50, sfx.muted ? 'Sound: off' : 'Sound: on', toggleMute, { size: 18 });
  const totalStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  if (totalStars > 0) {
    drawStar(320, 657, 15, true);
    text(`${totalStars} of ${SCENES.length * 3} stars earned`, 346, 658, { size: 19, colour: INK_DIM, font: SANS });
  }
  text('Click a difference · Arrows + Enter work too · H for a hint', 72, 736, {
    size: 17, colour: INK_DIM, font: SANS,
  });
}

function drawLevels() {
  text('The Gallery', W / 2, 74, { size: 52, weight: 'bold', align: 'center' });
  text('Six rooms, six pairs of paintings. Earn stars to open the next door.', W / 2, 122, {
    size: 20, colour: INK_DIM, align: 'center',
  });
  const cardW = 376;
  const cardH = 272;
  const gapX = 32;
  const gapY = 28;
  const x0 = (W - cardW * 3 - gapX * 2) / 2;
  const y0 = 158;
  SCENES.forEach((sceneDef, i) => {
    const x = x0 + (i % 3) * (cardW + gapX);
    const y = y0 + Math.floor(i / 3) * (cardH + gapY);
    const locked = i + 1 > progress.unlocked;
    const hover = !locked && game.mouse.x >= x && game.mouse.x <= x + cardW
      && game.mouse.y >= y && game.mouse.y <= y + cardH;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = hover ? 24 : 14;
    ctx.shadowOffsetY = hover ? 8 : 5;
    rr(x, y, cardW, cardH, 16);
    ctx.fillStyle = hover ? '#232f49' : '#1d2740';
    ctx.fill();
    ctx.restore();
    rr(x, y, cardW, cardH, 16);
    ctx.strokeStyle = hover ? 'rgba(233,196,106,0.8)' : 'rgba(244,234,216,0.18)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Thumbnail: the painting itself, small.
    ctx.save();
    rr(x + 16, y + 16, 168, 168, 9);
    ctx.clip();
    ctx.translate(x + 16, y + 16);
    ctx.scale(168 / SCENE_SIZE, 168 / SCENE_SIZE);
    sceneDef.draw(ctx, () => false);
    ctx.restore();
    rr(x + 16, y + 16, 168, 168, 9);
    ctx.strokeStyle = 'rgba(138,95,61,0.9)';
    ctx.lineWidth = 5;
    ctx.stroke();
    text(`ROOM ${i + 1}`, x + 204, y + 38, {
      size: 14, colour: GOLD, font: SANS, weight: '700', spacing: 2.4,
    });
    text(sceneDef.name, x + 204, y + 70, { size: 24, weight: 'bold' });
    // Subtitle wrapped to the card's text column.
    ctx.font = `16px ${SANS}`;
    const words = sceneDef.subtitle.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > 156 && line) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, li) => {
      text(l, x + 204, y + 100 + li * 21, { size: 16, colour: INK_DIM, font: SANS });
    });
    text(`${sceneDef.count} differences`, x + 204, y + 100 + Math.min(lines.length, 3) * 21 + 8, {
      size: 17, colour: INK, font: SANS,
    });
    const stars = progress.stars[sceneDef.id] || 0;
    for (let s = 0; s < 3; s++) drawStar(x + 220 + s * 40, y + 218, 15, s < stars);
    if (progress.best[sceneDef.id]) {
      text(`Best ${progress.best[sceneDef.id].toLocaleString('en-US')}`, x + 204, y + 248, {
        size: 15, colour: INK_DIM, font: SANS,
      });
    }
    if (locked) {
      rr(x, y, cardW, cardH, 16);
      ctx.fillStyle = 'rgba(13,18,30,0.72)';
      ctx.fill();
      // Padlock.
      const lx = x + cardW / 2;
      const ly = y + cardH / 2;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(lx, ly - 14, 17, Math.PI, Math.PI * 2);
      ctx.stroke();
      rr(lx - 26, ly - 14, 52, 42, 8);
      ctx.fillStyle = GOLD;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx, ly + 4, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#3a2c10';
      ctx.fill();
      text('Finish the room before to open this door', lx, ly + 58, {
        size: 16, colour: INK_DIM, font: SANS, align: 'center',
      });
    } else {
      game.buttons.push({ x, y, w: cardW, h: cardH, action: () => startLevel(i) });
    }
  });
  drawButton(W / 2 - 110, 742, 220, 46, 'Back to title', () => { game.screen = 'title'; }, { size: 18 });
}

function drawPlay(dt) {
  const sceneDef = scene();
  const total = activeDiffs().length;
  const found = game.found.size;
  const left = total - found;

  // HUD, top.
  text(`ROOM ${game.level + 1} OF ${SCENES.length}`, 44, 34, {
    size: 14, colour: GOLD, font: SANS, weight: '700', spacing: 2.6,
  });
  text(sceneDef.name, 42, 72, { size: 36, weight: 'bold' });
  // The counter, front and centre.
  const pillW = 430;
  rr(W / 2 - pillW / 2, 20, pillW, 72, 36);
  ctx.fillStyle = 'rgba(16,22,35,0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(233,196,106,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(`${found} / ${total} found`, W / 2 - 86, 57, {
    size: 34, colour: GOLD, font: SANS, weight: '800', align: 'center',
  });
  ctx.fillStyle = 'rgba(244,234,216,0.3)';
  ctx.fillRect(W / 2 + 22, 36, 2, 40);
  text(left === 0 ? 'all found!' : `${left} remaining`, W / 2 + 122, 57, {
    size: 25, colour: INK, font: SANS, weight: '600', align: 'center',
  });
  // Timer, score, hearts, right.
  text(formatTime(game.elapsed), 1052, 44, { size: 30, font: SANS, weight: '700', align: 'center' });
  text('TIME', 1052, 76, { size: 12.5, colour: INK_DIM, font: SANS, weight: '700', spacing: 2, align: 'center' });
  text(game.score.toLocaleString('en-US'), 1176, 44, { size: 30, font: SANS, weight: '700', align: 'center' });
  text('SCORE', 1176, 76, { size: 12.5, colour: INK_DIM, font: SANS, weight: '700', spacing: 2, align: 'center' });
  for (let i = 0; i < 3; i++) drawHeart(916 + i * 34, 56, 1.35, i < game.hearts);

  // The twins.
  const shake = now < game.shakeUntil
    ? Math.sin(now * 70) * 5 * ((game.shakeUntil - now) / 0.4)
    : 0;
  drawPainting(PANEL_X[0], PANEL_Y, PANEL, sceneDef, false, game.found, shake);
  drawPainting(PANEL_X[1], PANEL_Y, PANEL, sceneDef, true, game.found, shake);
  drawHintRing();
  drawWrongMarks();
  drawMagnifier();
  // "Original" / "Twin" plaques screwed onto the bottom rail of each frame.
  for (const [i, label] of [[0, 'THE ORIGINAL'], [1, 'THE TWIN']]) {
    const cx = PANEL_X[i] + PANEL / 2;
    rr(cx - 92, PANEL_Y + PANEL + 2, 184, 28, 8);
    ctx.fillStyle = 'rgba(138,95,61,0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,196,106,0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(label, cx, PANEL_Y + PANEL + 17, {
      size: 15, colour: '#fdf0d8', font: SANS, weight: '700', spacing: 2.2, align: 'center',
    });
  }

  // Bottom strip: message, progress dots, controls.
  if (now < game.messageUntil && game.message) {
    text(game.message, W / 2, 742, { size: 21, colour: INK, font: SANS, align: 'center' });
  }
  const dotY = 776;
  const dotGap = 34;
  const dotsX = W / 2 - ((total - 1) * dotGap) / 2;
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(dotsX + i * dotGap, dotY, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < found ? GREEN : 'rgba(244,234,216,0.18)';
    ctx.fill();
    if (i < found) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dotsX + i * dotGap - 4, dotY);
      ctx.lineTo(dotsX + i * dotGap - 1, dotY + 3.4);
      ctx.lineTo(dotsX + i * dotGap + 4.6, dotY - 3.6);
      ctx.stroke();
    }
  }
  if (now < game.messageUntil && game.message) {
    // (message drawn above the dots, clear of the frame plaques)
  }
  drawButton(44, 724, 168, 50, `Hint · ${game.hintsLeft} left`, useHint,
    { disabled: game.hintsLeft <= 0 || !!game.over, size: 18 });
  drawButton(226, 724, 128, 50, game.paused ? 'Resume' : 'Pause',
    () => { if (!game.over) game.paused = !game.paused; }, { size: 18 });
  drawButton(926, 724, 140, 50, 'Restart', () => startLevel(game.level), { size: 18 });
  drawButton(1080, 724, 156, 50, 'Gallery', () => { game.screen = 'levels'; }, { size: 18 });

  drawParticlesAndFloaters(dt);
  if (game.paused && !game.over) drawPauseOverlay();
  if (game.over === 'win') drawWinOverlay();
  if (game.over === 'fail') drawFailOverlay();
}

function overlayPanel(w, h) {
  ctx.fillStyle = 'rgba(10,14,24,0.62)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - w / 2;
  const y = H / 2 - h / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  rr(x, y, w, h, 22);
  ctx.fillStyle = '#1e2942';
  ctx.fill();
  ctx.restore();
  rr(x, y, w, h, 22);
  ctx.strokeStyle = 'rgba(233,196,106,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

function drawPauseOverlay() {
  const { y } = overlayPanel(520, 340);
  text('Paused', W / 2, y + 74, { size: 46, weight: 'bold', align: 'center' });
  text('The twins wait patiently. The clock is stopped.', W / 2, y + 124, {
    size: 19, colour: INK_DIM, font: SANS, align: 'center',
  });
  drawButton(W / 2 - 130, y + 164, 260, 56, 'Keep looking', () => { game.paused = false; },
    { primary: true, size: 20 });
  drawButton(W / 2 - 130, y + 238, 260, 52, 'Back to the gallery', () => { game.screen = 'levels'; },
    { size: 19 });
}

function drawWinOverlay() {
  const stats = game.winStats;
  const { y } = overlayPanel(620, 556);
  text('Painting restored!', W / 2, y + 58, { size: 44, weight: 'bold', align: 'center' });
  text(`${scene().name} — every difference found`, W / 2, y + 100, {
    size: 20, colour: INK_DIM, font: SANS, align: 'center',
  });
  const age = now - game.overAt;
  for (let s = 0; s < 3; s++) {
    const pop = SHOT ? 1 : Math.max(0, Math.min(1, (age - 0.25 - s * 0.28) / 0.3));
    const scale = pop === 0 ? 0.001 : 0.6 + 0.4 * (1 - Math.pow(1 - pop, 3)) + Math.sin(pop * Math.PI) * 0.18;
    drawStar(W / 2 + (s - 1) * 92, y + 162, s === 1 ? 40 : 32, s < stats.stars, scale);
  }
  const rows = [
    ['Time', formatTime(stats.time)],
    ['Mistakes', String(stats.mistakes)],
    ['Hints used', String(stats.hints)],
    ['Speed bonus', `+${stats.timeBonus.toLocaleString('en-US')}`],
    ['Hearts kept', `+${stats.heartBonus.toLocaleString('en-US')}`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 224 + i * 33;
    text(label, W / 2 - 190, ry, { size: 20, colour: INK_DIM, font: SANS });
    text(value, W / 2 + 190, ry, { size: 20, font: SANS, weight: '700', align: 'right' });
  });
  ctx.fillStyle = 'rgba(244,234,216,0.25)';
  ctx.fillRect(W / 2 - 190, y + 392, 380, 2);
  text('Score', W / 2 - 190, y + 420, { size: 23, font: SANS, weight: '700' });
  text(stats.total.toLocaleString('en-US'), W / 2 + 190, y + 420, {
    size: 27, colour: GOLD, font: SANS, weight: '800', align: 'right',
  });
  const hasNext = game.level + 1 < SCENES.length;
  if (hasNext) {
    drawButton(W / 2 - 272, y + 452, 256, 56, `Next room · ${SCENES[game.level + 1].name}`,
      () => startLevel(game.level + 1), { primary: true, size: 19 });
  } else {
    drawButton(W / 2 - 272, y + 452, 256, 56, 'The gallery is yours!',
      () => { game.screen = 'levels'; }, { primary: true, size: 19 });
  }
  drawButton(W / 2 + 16, y + 452, 256, 56, 'Replay this room',
    () => startLevel(game.level), { size: 19 });
}

function drawFailOverlay() {
  const { y } = overlayPanel(580, 400);
  text('Out of hearts', W / 2, y + 72, { size: 46, weight: 'bold', align: 'center' });
  const left = remaining();
  text(`The twins of ${scene().name} still hide ${left} ${left === 1 ? 'difference' : 'differences'}.`,
    W / 2, y + 128, { size: 20, colour: INK_DIM, font: SANS, align: 'center' });
  text('Wrong clicks cost a heart and five seconds —', W / 2, y + 166, {
    size: 19, colour: INK_DIM, font: SANS, align: 'center',
  });
  text('compare slowly, corner by corner.', W / 2, y + 194, {
    size: 19, colour: INK_DIM, font: SANS, align: 'center',
  });
  drawButton(W / 2 - 252, y + 244, 240, 56, 'Try again', () => startLevel(game.level),
    { primary: true, size: 20 });
  drawButton(W / 2 + 12, y + 244, 240, 56, 'Back to the gallery', () => { game.screen = 'levels'; },
    { size: 19 });
  drawButton(W / 2 - 120, y + 318, 240, 50, sfx.muted ? 'Sound: off' : 'Sound: on', toggleMute, { size: 18 });
}

// ------------------------------------------------------- screenshot staging --

// ?shot=title|play|play2|win stages a fixed, honest frame of the real game:
// real state, real rules, just with the clock held still so the same URL
// always renders the same picture.
function stageShot(name) {
  now = 40; // a calm pulse phase for the markers
  progress = { unlocked: 1, stars: {}, best: {}, muted: false };
  // No user gesture in a screenshot, so no audio can start; leave the
  // sound toggle showing its fresh-install state.
  sfx.muted = false;
  const stage = (level, foundIds, elapsed, score, hearts, hintsLeft, message) => {
    startLevel(level);
    for (const id of foundIds) {
      game.found.add(id);
      game.foundAt.set(id, now - 5);
    }
    game.elapsed = elapsed;
    game.score = score;
    game.hearts = hearts;
    game.hintsLeft = hintsLeft;
    say(message, 60);
  };
  if (name === 'play') {
    stage(0, ['sun-moon', 'sail', 'beam'], 47, 3400, 3, 3,
      'Found — the lighthouse beam went dark! 2 still hiding.');
  } else if (name === 'play2') {
    stage(4, ['turtle', 'chest', 'jelly'], 92, 3650, 2, 2,
      'Found — the jellyfish changed colour! 4 still hiding.');
  } else if (name === 'win') {
    stage(2, ['lantern', 'moon', 'awning', 'cat', 'fruit', 'sign'], 83, 0, 3, 3, '');
    game.score = 6000;
    game.elapsed = 83;
    finishLevel();
    game.overAt = now - 5;
  } else if (name === 'levels') {
    progress = { unlocked: 4, stars: { harbor: 3, garden: 2, market: 3 }, best: { harbor: 8450, garden: 7120, market: 9670 }, muted: true };
    game.screen = 'levels';
  } else {
    game.screen = 'title';
  }
}

// ------------------------------------------------------------------- loop --

function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastFrame) / 1000);
  lastFrame = timestamp;
  if (!SHOT) {
    now += dt;
    if (game.screen === 'play' && !game.paused && !game.over) game.elapsed += dt;
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== W * dpr) {
    canvas.width = W * dpr;
    canvas.height = H * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game.buttons = [];
  drawBackground();
  if (game.screen === 'title') drawTitle();
  else if (game.screen === 'levels') drawLevels();
  else drawPlay(SHOT ? 0 : dt);
  requestAnimationFrame(frame);
}

if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);
