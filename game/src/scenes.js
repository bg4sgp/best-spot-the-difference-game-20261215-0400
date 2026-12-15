// Second Look — scene painters.
//
// Every level is one painting drawn twice. A painter receives `has(id)`, which
// answers whether a given difference is "switched on" for the panel being
// drawn: the left panel is always drawn with every difference off, the right
// panel with the level's differences on. Both panels therefore come from the
// exact same scene graph, and a difference is a small, deliberate mutation —
// a colour swapped, an object gone, a lamp dark — never a redrawn picture.
//
// Painters work in a 600x600 space. Decorative scatter (stars, speckles,
// waves) comes from a seeded generator that is re-created on every draw, so
// the two panels scatter identically; difference elements use fixed
// coordinates and never consume from that stream.

export const SCENE_SIZE = 600;

/** Deterministic little generator (mulberry32) for identical scatter. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function circ(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

function fill(ctx, colour) {
  ctx.fillStyle = colour;
  ctx.fill();
}

/** Soft drop shadow ellipse under a standing object. */
function groundShadow(ctx, x, y, rx) {
  ell(ctx, x, y, rx, rx * 0.22);
  fill(ctx, 'rgba(20,16,40,0.18)');
}

function cloud(ctx, x, y, s, colour) {
  ctx.fillStyle = colour;
  ell(ctx, x, y, 46 * s, 17 * s); ctx.fill();
  ell(ctx, x - 30 * s, y + 6 * s, 32 * s, 13 * s); ctx.fill();
  ell(ctx, x + 32 * s, y + 6 * s, 34 * s, 14 * s); ctx.fill();
  ell(ctx, x + 4 * s, y - 12 * s, 30 * s, 15 * s); ctx.fill();
}

function bird(ctx, x, y, s, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 11 * s, y);
  ctx.quadraticCurveTo(x - 4 * s, y - 7 * s, x, y);
  ctx.quadraticCurveTo(x + 4 * s, y - 7 * s, x + 11 * s, y);
  ctx.stroke();
}

function pine(ctx, x, y, s, dark, light) {
  ctx.fillStyle = '#5d4030';
  ctx.fillRect(x - 4 * s, y - 26 * s, 8 * s, 28 * s);
  for (let i = 0; i < 3; i++) {
    const w = (52 - i * 13) * s;
    const top = y - (58 + i * 34) * s;
    poly(ctx, [[x - w / 2, top + 52 * s], [x + w / 2, top + 52 * s], [x, top]]);
    fill(ctx, i % 2 ? light : dark);
  }
}

function lampPost(ctx, x, y, s, lit) {
  ctx.strokeStyle = '#26303c';
  ctx.lineWidth = 5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 92 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 14 * s, y);
  ctx.lineTo(x + 14 * s, y);
  ctx.stroke();
  if (lit) {
    const glow = ctx.createRadialGradient(x, y - 104 * s, 2, x, y - 104 * s, 44 * s);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    circ(ctx, x, y - 104 * s, 44 * s);
    fill(ctx, glow);
  }
  rr(ctx, x - 11 * s, y - 118 * s, 22 * s, 28 * s, 5 * s);
  fill(ctx, lit ? '#ffd97a' : '#8fa3b0');
  ctx.strokeStyle = '#26303c';
  ctx.lineWidth = 3 * s;
  ctx.stroke();
  poly(ctx, [[x - 15 * s, y - 118 * s], [x + 15 * s, y - 118 * s], [x, y - 132 * s]]);
  fill(ctx, '#26303c');
}

function cat(ctx, x, y, s, body, belly) {
  // Sitting cat, side profile facing left, tail curled round its feet.
  ell(ctx, x, y - 16 * s, 17 * s, 20 * s); fill(ctx, body);
  ell(ctx, x - 4 * s, y - 12 * s, 10 * s, 14 * s); fill(ctx, belly);
  circ(ctx, x - 6 * s, y - 42 * s, 13 * s); fill(ctx, body);
  poly(ctx, [[x - 17 * s, y - 50 * s], [x - 14 * s, y - 64 * s], [x - 6 * s, y - 53 * s]]); fill(ctx, body);
  poly(ctx, [[x - 2 * s, y - 54 * s], [x + 3 * s, y - 66 * s], [x + 7 * s, y - 52 * s]]); fill(ctx, body);
  ctx.strokeStyle = body;
  ctx.lineWidth = 6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 14 * s, y - 8 * s);
  ctx.quadraticCurveTo(x + 30 * s, y - 2 * s, x + 16 * s, y + 2 * s);
  ctx.stroke();
  circ(ctx, x - 11 * s, y - 44 * s, 2.2 * s); fill(ctx, '#26303c');
  ctx.strokeStyle = 'rgba(38,48,60,0.55)';
  ctx.lineWidth = 1.4 * s;
  for (const dy of [-38, -35]) {
    ctx.beginPath();
    ctx.moveTo(x - 17 * s, y + dy * s);
    ctx.lineTo(x - 27 * s, y + (dy - 2) * s);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- harbor ---

function drawHarbor(ctx, has) {
  const R = rng(1101);
  // Dusk sky.
  ctx.fillStyle = vgrad(ctx, 0, 360, [[0, '#3b3a6e'], [0.45, '#8a4f7d'], [0.78, '#e07a5f'], [1, '#f4a261']]);
  ctx.fillRect(0, 0, 600, 368);
  // Early stars up top.
  for (let i = 0; i < 46; i++) {
    const x = R() * 600, y = R() * 150, r = 0.8 + R() * 1.6;
    circ(ctx, x, y, r);
    fill(ctx, `rgba(255,244,214,${0.25 + R() * 0.55})`);
  }
  cloud(ctx, 96, 84, 0.9, 'rgba(90,62,110,0.75)');
  cloud(ctx, 452, 62, 1.15, 'rgba(90,62,110,0.65)');
  cloud(ctx, 300, 128, 0.7, 'rgba(214,120,110,0.55)');
  cloud(ctx, 540, 150, 0.62, 'rgba(214,120,110,0.5)');

  // Difference 1: the low sun is a crescent moon in the twin.
  if (has('sun-moon')) {
    const glow = ctx.createRadialGradient(150, 238, 6, 150, 238, 92);
    glow.addColorStop(0, 'rgba(240,240,210,0.5)');
    glow.addColorStop(1, 'rgba(240,240,210,0)');
    circ(ctx, 150, 238, 92); fill(ctx, glow);
    circ(ctx, 150, 238, 44); fill(ctx, '#f2ecd8');
    circ(ctx, 172, 224, 38); fill(ctx, '#c96a72');
    circ(ctx, 132, 252, 6); fill(ctx, 'rgba(190,180,150,0.7)');
    circ(ctx, 124, 232, 4); fill(ctx, 'rgba(190,180,150,0.7)');
  } else {
    const glow = ctx.createRadialGradient(150, 238, 8, 150, 238, 120);
    glow.addColorStop(0, 'rgba(255,190,90,0.75)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    circ(ctx, 150, 238, 120); fill(ctx, glow);
    circ(ctx, 150, 238, 46); fill(ctx, '#ffd166');
    circ(ctx, 150, 238, 38); fill(ctx, '#ffe29a');
  }

  bird(ctx, 238, 96, 1, 'rgba(38,32,64,0.8)');
  bird(ctx, 282, 118, 0.8, 'rgba(38,32,64,0.7)');
  bird(ctx, 392, 84, 0.9, 'rgba(38,32,64,0.75)');

  // Far headland.
  poly(ctx, [[0, 368], [0, 322], [120, 300], [238, 330], [330, 368]]);
  fill(ctx, '#4a3a63');
  poly(ctx, [[600, 368], [600, 316], [512, 296], [438, 336], [402, 368]]);
  fill(ctx, '#43355c');

  // Sea.
  ctx.fillStyle = vgrad(ctx, 360, 600, [[0, '#7a4a72'], [0.25, '#4f4470'], [1, '#2b3358']]);
  ctx.fillRect(0, 360, 600, 240);
  // Sun glitter path.
  for (let i = 0; i < 60; i++) {
    const y = 372 + R() * 200;
    const spread = 16 + (y - 360) * 0.55;
    const x = 150 + (R() - 0.5) * 2 * spread;
    const w = 8 + R() * 30;
    ctx.strokeStyle = `rgba(255,${170 + (R() * 50) | 0},90,${0.25 + R() * 0.5})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.stroke();
  }
  // General wave flecks.
  for (let i = 0; i < 90; i++) {
    const x = R() * 600, y = 372 + R() * 218, w = 6 + R() * 18;
    ctx.strokeStyle = `rgba(190,200,235,${0.12 + R() * 0.3})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.stroke();
  }

  // Harbour houses on the left shore.
  const houses = [
    { x: 18, w: 62, h: 74, wall: '#e8b4a0', roof: '#8a4f5f' },
    { x: 84, w: 54, h: 96, wall: '#f2d5a7', roof: '#a85751' },
    { x: 142, w: 58, h: 66, wall: '#c9d6c5', roof: '#5f7161' },
  ];
  houses.forEach((h, i) => {
    const base = 392;
    ctx.fillStyle = h.wall;
    ctx.fillRect(h.x, base - h.h, h.w, h.h);
    // Difference 5: the middle house roof turns green in the twin.
    const roof = i === 1 && has('roof') ? '#3f7d5c' : h.roof;
    poly(ctx, [[h.x - 6, base - h.h], [h.x + h.w + 6, base - h.h], [h.x + h.w / 2, base - h.h - 30]]);
    fill(ctx, roof);
    for (let wy = 0; wy < 2; wy++) {
      for (let wx = 0; wx < 2; wx++) {
        const lit = (wx + wy + i) % 2 === 0;
        rr(ctx, h.x + 10 + wx * (h.w - 28), base - h.h + 14 + wy * 30, 13, 17, 2);
        fill(ctx, lit ? '#ffd97a' : '#4a4668');
      }
    }
    rr(ctx, h.x + h.w / 2 - 8, base - 26, 16, 26, 3);
    fill(ctx, '#5d4030');
  });
  ctx.fillStyle = '#3c3157';
  ctx.fillRect(0, 392, 224, 14);

  // Lighthouse on its rock, right.
  poly(ctx, [[452, 430], [486, 372], [548, 368], [584, 430], [600, 452], [430, 452]]);
  fill(ctx, '#3a3050');
  poly(ctx, [[486, 372], [548, 368], [566, 402], [470, 406]]);
  fill(ctx, '#4a3d63');
  // Difference 3: the beam is lit in one twin, dark in the other.
  if (!has('beam')) {
    const beam = ctx.createLinearGradient(517, 196, 300, 150);
    beam.addColorStop(0, 'rgba(255,232,150,0.5)');
    beam.addColorStop(1, 'rgba(255,232,150,0)');
    poly(ctx, [[517, 188], [286, 118], [292, 196], [517, 208]]);
    fill(ctx, beam);
  }
  for (let i = 0; i < 4; i++) {
    const y = 368 - i * 40;
    const wBot = 46 - i * 5, wTop = 41 - i * 5;
    poly(ctx, [[517 - wBot / 2, y], [517 + wBot / 2, y], [517 + wTop / 2, y - 40], [517 - wTop / 2, y - 40]]);
    fill(ctx, i % 2 ? '#e4572e' : '#f4ead8');
  }
  rr(ctx, 508, 330, 18, 26, 4); fill(ctx, '#3b3355');
  ctx.fillStyle = '#2e2a45';
  ctx.fillRect(494, 196, 46, 12);
  rr(ctx, 500, 172, 34, 26, 3);
  fill(ctx, has('beam') ? '#5a6480' : '#ffe9a3');
  ctx.strokeStyle = '#2e2a45'; ctx.lineWidth = 3; ctx.stroke();
  poly(ctx, [[494, 172], [540, 172], [517, 146]]);
  fill(ctx, '#2e2a45');
  circ(ctx, 517, 142, 5); fill(ctx, '#2e2a45');

  // Sailboat centre.
  groundShadow(ctx, 336, 478, 74);
  ctx.strokeStyle = '#3a2c28'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(336, 452); ctx.lineTo(336, 318); ctx.stroke();
  // Difference 2: the big sail changes colour.
  poly(ctx, [[342, 326], [342, 446], [404, 446]]);
  fill(ctx, has('sail') ? '#2a9d8f' : '#e4572e');
  poly(ctx, [[342, 326], [342, 446], [404, 446]]);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2; ctx.stroke();
  poly(ctx, [[330, 340], [330, 446], [282, 446]]);
  fill(ctx, '#f4ead8');
  ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.stroke();
  // Pennant.
  poly(ctx, [[336, 318], [336, 332], [358, 325]]);
  fill(ctx, '#ffd166');
  // Hull.
  poly(ctx, [[268, 452], [410, 452], [388, 484], [292, 484]]);
  fill(ctx, '#7a4a35');
  ctx.fillStyle = '#96603f';
  ctx.fillRect(268, 452, 142, 9);
  circ(ctx, 316, 468, 7); fill(ctx, '#f4ead8');
  circ(ctx, 348, 468, 7); fill(ctx, '#f4ead8');
  // Wake.
  ctx.strokeStyle = 'rgba(220,225,250,0.5)'; ctx.lineWidth = 2.4;
  for (const [wx, wy, ww] of [[300, 494, 60], [330, 506, 84], [318, 518, 52]]) {
    ctx.beginPath(); ctx.moveTo(wx - ww / 2, wy); ctx.lineTo(wx + ww / 2, wy); ctx.stroke();
  }

  // Little rowboat, left.
  poly(ctx, [[96, 486], [196, 486], [178, 510], [114, 510]]);
  fill(ctx, '#38618c');
  ctx.fillStyle = '#4d7ca8';
  ctx.fillRect(96, 486, 100, 8);
  ctx.strokeStyle = '#c9a876'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(150, 484); ctx.lineTo(196, 462); ctx.stroke();

  // Difference 7: the buoy changes colour.
  ell(ctx, 238, 534, 26, 7); fill(ctx, 'rgba(190,200,235,0.35)');
  poly(ctx, [[222, 534], [254, 534], [246, 508], [230, 508]]);
  fill(ctx, has('buoy') ? '#9b5de5' : '#f4842c');
  ctx.fillStyle = '#f4ead8';
  ctx.fillRect(227, 518, 22, 7);
  circ(ctx, 238, 502, 6); fill(ctx, has('buoy') ? '#c9a7f5' : '#ffd166');

  // Foreground pier across the bottom.
  ctx.fillStyle = '#4c3a33';
  ctx.fillRect(0, 548, 600, 52);
  ctx.fillStyle = '#5f493e';
  ctx.fillRect(0, 548, 600, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
  for (let x = 24; x < 600; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 550); ctx.lineTo(x, 598); ctx.stroke();
  }
  for (const px of [40, 210, 392, 556]) {
    ctx.fillStyle = '#3c2d28';
    ctx.fillRect(px, 540, 14, 60);
    circ(ctx, px + 7, 540, 8); fill(ctx, '#54403a');
  }
  // Rope between posts.
  ctx.strokeStyle = '#c9a876'; ctx.lineWidth = 3;
  for (const [x0, x1] of [[54, 210], [224, 392], [406, 556]]) {
    ctx.beginPath();
    ctx.moveTo(x0, 546);
    ctx.quadraticCurveTo((x0 + x1) / 2, 566, x1, 546);
    ctx.stroke();
  }
  lampPost(ctx, 128, 552, 0.82, true);

  // Crates and barrels right of the pier.
  // Difference 6: one barrel goes missing.
  const barrel = (x, y) => {
    rr(ctx, x - 17, y - 44, 34, 44, 9); fill(ctx, '#8a5a3b');
    ctx.strokeStyle = 'rgba(60,36,20,0.7)'; ctx.lineWidth = 3;
    for (const dy of [-36, -22, -8]) {
      ctx.beginPath(); ctx.moveTo(x - 17, y + dy); ctx.lineTo(x + 17, y + dy); ctx.stroke();
    }
    ell(ctx, x, y - 44, 17, 6); fill(ctx, '#a9714a');
  };
  barrel(452, 556);
  if (!has('barrel')) barrel(492, 556);
  rr(ctx, 516, 512, 46, 44, 4); fill(ctx, '#a9714a');
  ctx.strokeStyle = 'rgba(60,36,20,0.65)'; ctx.lineWidth = 3;
  ctx.strokeRect(516, 512, 46, 44);
  ctx.beginPath(); ctx.moveTo(516, 512); ctx.lineTo(562, 556); ctx.moveTo(562, 512); ctx.lineTo(516, 556); ctx.stroke();

  // Difference 4: a gull perched on the post, present in one twin only.
  if (!has('gull')) {
    ell(ctx, 399, 516, 20, 13, -0.25); fill(ctx, '#f2f2ee');
    ell(ctx, 394, 512, 13, 8, -0.4); fill(ctx, '#c9d2dc');
    circ(ctx, 416, 502, 9); fill(ctx, '#f2f2ee');
    poly(ctx, [[424, 500], [438, 504], [424, 508]]); fill(ctx, '#f4842c');
    circ(ctx, 418, 500, 2); fill(ctx, '#26303c');
    ctx.strokeStyle = '#f4842c'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(400, 528); ctx.lineTo(400, 538); ctx.moveTo(408, 528); ctx.lineTo(408, 538); ctx.stroke();
  }
  cat(ctx, 300, 560, 0.9, '#33313f', '#4a4763');
}

// ---------------------------------------------------------------- garden ---

function drawGarden(ctx, has) {
  const R = rng(2202);
  ctx.fillStyle = vgrad(ctx, 0, 600, [[0, '#bfe3dd'], [0.5, '#dff0d8'], [1, '#a8cf9b']]);
  ctx.fillRect(0, 0, 600, 600);
  // Glasshouse arch behind everything.
  ctx.strokeStyle = 'rgba(90,140,140,0.55)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(300, 430, 150 + i * 52, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(300 + Math.cos(a) * 150, 430 + Math.sin(a) * 150);
    ctx.lineTo(300 + Math.cos(a) * 358, 430 + Math.sin(a) * 358);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(300, 430, 358, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  cloud(ctx, 110, 70, 0.8, 'rgba(255,255,255,0.8)');
  cloud(ctx, 490, 56, 0.95, 'rgba(255,255,255,0.75)');
  circ(ctx, 532, 96, 30); fill(ctx, '#ffe29a');

  // Hanging baskets from the arch.
  const basket = (x, y, flowers) => {
    ctx.strokeStyle = 'rgba(70,90,70,0.8)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, y - 66); ctx.lineTo(x, y - 12); ctx.stroke();
    ell(ctx, x, y, 34, 15); fill(ctx, '#7a4a35');
    ell(ctx, x, y - 8, 36, 16); fill(ctx, '#4e7d4a');
    if (flowers) {
      for (const [dx, dy, c] of [[-22, -14, '#ef6f9c'], [-6, -20, '#ffd166'], [12, -16, '#ef6f9c'], [24, -10, '#f4842c'], [2, -8, '#ffffff']]) {
        circ(ctx, x + dx, y + dy, 7); fill(ctx, c);
        circ(ctx, x + dx, y + dy, 2.6); fill(ctx, '#fff3c9');
      }
    }
  };
  basket(150, 150, true);
  // Difference 6: the centre basket loses its flowers.
  basket(300, 118, !has('basket'));
  basket(450, 150, true);

  // Difference 3: a butterfly, here in one twin only.
  if (!has('butterfly')) {
    const bx = 452, by = 252;
    ell(ctx, bx - 15, by - 8, 17, 11, -0.6); fill(ctx, '#9b5de5');
    ell(ctx, bx + 15, by - 8, 17, 11, 0.6); fill(ctx, '#9b5de5');
    ell(ctx, bx - 12, by + 9, 13, 9, 0.5); fill(ctx, '#c77dff');
    ell(ctx, bx + 12, by + 9, 13, 9, -0.5); fill(ctx, '#c77dff');
    circ(ctx, bx - 16, by - 10, 4); fill(ctx, '#ffd166');
    circ(ctx, bx + 16, by - 10, 4); fill(ctx, '#ffd166');
    ell(ctx, bx, by, 4, 15); fill(ctx, '#33313f');
    ctx.strokeStyle = '#33313f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.quadraticCurveTo(bx - 10, by - 26, bx - 16, by - 27); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.quadraticCurveTo(bx + 10, by - 26, bx + 16, by - 27); ctx.stroke();
  }
  bird(ctx, 120, 210, 0.9, 'rgba(60,90,80,0.7)');
  bird(ctx, 168, 232, 0.7, 'rgba(60,90,80,0.6)');

  // Lawns and path.
  ctx.fillStyle = vgrad(ctx, 400, 600, [[0, '#8fbf7f'], [1, '#5f9e57']]);
  ctx.fillRect(0, 404, 600, 196);
  poly(ctx, [[262, 600], [338, 600], [318, 428], [282, 428]]);
  fill(ctx, '#e6d7b8');
  ctx.strokeStyle = 'rgba(160,140,100,0.6)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = 452 + i * 34;
    const w = 22 + i * 5;
    ctx.beginPath(); ctx.moveTo(300 - w, y); ctx.lineTo(300 + w, y); ctx.stroke();
  }
  // Grass speckles.
  for (let i = 0; i < 130; i++) {
    const x = R() * 600, y = 414 + R() * 180;
    ctx.strokeStyle = `rgba(46,110,52,${0.25 + R() * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 6 - R() * 5); ctx.stroke();
  }

  // Flower beds left and right.
  const bed = (x0, bigColour) => {
    ell(ctx, x0 + 80, 512, 92, 40); fill(ctx, '#6b4a35');
    ell(ctx, x0 + 80, 504, 92, 38); fill(ctx, '#4e7d4a');
    const cols = ['#ef6f9c', '#ffd166', '#ffffff', '#f4842c', '#c77dff'];
    for (let i = 0; i < 26; i++) {
      const x = x0 + 8 + R() * 146;
      const y = 478 + R() * 52;
      circ(ctx, x, y, 5 + R() * 4);
      fill(ctx, cols[(R() * cols.length) | 0]);
    }
    // One hero bloom, big enough to spot across the room.
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      ell(ctx, x0 + 80 + Math.cos(a) * 15, 486 + Math.sin(a) * 13, 13, 9, a);
      fill(ctx, bigColour);
    }
    circ(ctx, x0 + 80, 486, 9); fill(ctx, '#fff3c9');
  };
  // Difference 2: the hero bloom in the left bed changes colour.
  bed(6, has('bloom') ? '#ffd166' : '#ef6f9c');
  bed(434, '#c77dff');

  // Topiary cones flanking the fountain.
  const topiary = (x, cone) => {
    groundShadow(ctx, x, 470, 44);
    poly(ctx, [[x - 26, 470], [x + 26, 470], [x + 19, 428], [x - 19, 428]]);
    fill(ctx, '#b56545');
    ctx.fillStyle = '#9c5138';
    ctx.fillRect(x - 28, 420, 56, 12);
    if (cone) {
      poly(ctx, [[x - 34, 422], [x + 34, 422], [x, 318]]);
      fill(ctx, '#3e7a44');
      poly(ctx, [[x - 20, 380], [x + 6, 380], [x, 318]]);
      fill(ctx, '#4e9155');
    } else {
      circ(ctx, x, 372, 46); fill(ctx, '#3e7a44');
      circ(ctx, x - 16, 354, 26); fill(ctx, '#4e9155');
      circ(ctx, x + 18, 386, 22); fill(ctx, '#356b3b');
    }
  };
  topiary(196, false);
  // Difference 4: the right topiary is clipped to a cone in the twin.
  topiary(404, has('topiary'));

  // Fountain centre.
  groundShadow(ctx, 300, 452, 86);
  ell(ctx, 300, 438, 84, 24); fill(ctx, '#9db8c4');
  ell(ctx, 300, 430, 84, 24); fill(ctx, '#c7dde8');
  ell(ctx, 300, 430, 70, 18); fill(ctx, '#7fc4d8');
  ctx.fillStyle = '#a9c3cf';
  ctx.fillRect(288, 356, 24, 74);
  ell(ctx, 300, 356, 44, 13); fill(ctx, '#c7dde8');
  ell(ctx, 300, 352, 36, 10); fill(ctx, '#7fc4d8');
  ctx.fillRect(294, 306, 12, 48);
  circ(ctx, 300, 298, 13); fill(ctx, '#a9c3cf');
  // Difference 1: the fountain runs in one twin, stands dry in the other.
  if (!has('fountain')) {
    ctx.strokeStyle = 'rgba(190,235,250,0.9)';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(300, 292);
      ctx.quadraticCurveTo(300 + dir * 34, 306, 300 + dir * 40, 350);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(300 + dir * 40, 356);
      ctx.quadraticCurveTo(300 + dir * 66, 388, 300 + dir * 68, 428);
      ctx.stroke();
    }
    for (const [dx, dy] of [[-52, 424], [52, 424], [-30, 434], [34, 434], [0, 428]]) {
      circ(ctx, 300 + dx, dy, 3.4); fill(ctx, 'rgba(255,255,255,0.9)');
    }
  }

  // Bench bottom-left.
  groundShadow(ctx, 128, 566, 76);
  // Difference 5: the bench is repainted in the twin.
  const bench = has('bench') ? '#c75146' : '#2a7f7f';
  ctx.fillStyle = bench;
  for (let i = 0; i < 3; i++) ctx.fillRect(58, 496 + i * 15, 140, 9);
  ctx.fillRect(58, 544, 140, 10);
  ctx.fillStyle = '#33313f';
  ctx.fillRect(66, 554, 9, 26);
  ctx.fillRect(181, 554, 9, 26);
  ctx.fillRect(58, 496, 8, 58);
  ctx.fillRect(190, 496, 8, 58);
  cat(ctx, 150, 548, 0.8, '#e8e2d4', '#ffffff');

  // Watering can bottom-right.
  // Difference 7: the can changes colour.
  const can = has('can') ? '#e4572e' : '#38618c';
  groundShadow(ctx, 478, 572, 46);
  rr(ctx, 448, 522, 58, 46, 10); fill(ctx, can);
  poly(ctx, [[506, 532], [544, 508], [550, 520], [510, 550]]);
  fill(ctx, can);
  circ(ctx, 548, 512, 10); fill(ctx, can);
  ctx.strokeStyle = can; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(477, 520, 24, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(448, 536); ctx.quadraticCurveTo(428, 544, 446, 560); ctx.stroke();
  ell(ctx, 477, 522, 26, 7); fill(ctx, 'rgba(0,0,0,0.2)');

  // Signpost.
  ctx.fillStyle = '#6b4a35';
  ctx.fillRect(352, 500, 8, 64);
  rr(ctx, 322, 478, 68, 26, 5); fill(ctx, '#8a5a3b');
  ctx.fillStyle = '#fff3c9';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROSES →', 356, 496);
}

// ------------------------------------------------------------ night market ---

function lantern(ctx, x, y, s, colour, glowColour) {
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 52 * s);
  glow.addColorStop(0, glowColour);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  circ(ctx, x, y, 52 * s); fill(ctx, glow);
  ell(ctx, x, y, 21 * s, 25 * s); fill(ctx, colour);
  ctx.strokeStyle = 'rgba(90,30,20,0.45)';
  ctx.lineWidth = 1.8 * s;
  for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(k) * 21 * s + 2, 25 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(x - 8 * s, y - 29 * s, 16 * s, 6 * s);
  ctx.fillRect(x - 8 * s, y + 23 * s, 16 * s, 6 * s);
  ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 2.4 * s;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 3.4 * s, y + 29 * s);
    ctx.lineTo(x + i * 3.4 * s, y + 42 * s);
    ctx.stroke();
  }
}

function drawMarket(ctx, has) {
  const R = rng(3303);
  ctx.fillStyle = vgrad(ctx, 0, 600, [[0, '#141b3d'], [0.55, '#2b2a55'], [1, '#453a63']]);
  ctx.fillRect(0, 0, 600, 600);
  for (let i = 0; i < 110; i++) {
    circ(ctx, R() * 600, R() * 300, 0.7 + R() * 1.7);
    fill(ctx, `rgba(255,246,220,${0.3 + R() * 0.7})`);
  }
  // Difference 2: crescent moon in one twin, full moon in the other.
  if (has('moon')) {
    const glow = ctx.createRadialGradient(88, 84, 4, 88, 84, 74);
    glow.addColorStop(0, 'rgba(250,240,200,0.55)');
    glow.addColorStop(1, 'rgba(250,240,200,0)');
    circ(ctx, 88, 84, 74); fill(ctx, glow);
    circ(ctx, 88, 84, 34); fill(ctx, '#f6ecd2');
    circ(ctx, 76, 74, 7); fill(ctx, 'rgba(205,190,155,0.8)');
    circ(ctx, 98, 96, 5); fill(ctx, 'rgba(205,190,155,0.8)');
    circ(ctx, 94, 68, 4); fill(ctx, 'rgba(205,190,155,0.8)');
  } else {
    const glow = ctx.createRadialGradient(88, 84, 4, 88, 84, 74);
    glow.addColorStop(0, 'rgba(250,240,200,0.5)');
    glow.addColorStop(1, 'rgba(250,240,200,0)');
    circ(ctx, 88, 84, 74); fill(ctx, glow);
    circ(ctx, 88, 84, 34); fill(ctx, '#f6ecd2');
    circ(ctx, 106, 72, 29); fill(ctx, '#1b2148');
  }
  // Rooftop silhouette.
  ctx.fillStyle = '#1d1c3a';
  poly(ctx, [[0, 300], [0, 238], [70, 206], [140, 238], [140, 300]]);
  ctx.fill();
  poly(ctx, [[452, 300], [452, 230], [528, 196], [600, 232], [600, 300]]);
  ctx.fill();
  ctx.fillRect(196, 252, 208, 48);
  poly(ctx, [[186, 252], [300, 214], [414, 252]]);
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    const x = 16 + R() * 568, y = 238 + R() * 44;
    rr(ctx, x, y, 11, 14, 2);
    fill(ctx, R() > 0.35 ? 'rgba(255,205,110,0.9)' : 'rgba(120,130,180,0.5)');
  }

  // Lantern strings swooping across the street.
  const string = (x0, y0, x1, y1, sag, count, bigAt) => {
    ctx.strokeStyle = 'rgba(20,16,40,0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1);
    ctx.stroke();
    const cols = ['#e4572e', '#f2a541', '#d64560', '#f6d365', '#e4572e', '#f2a541'];
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (Math.max(y0, y1) + sag) + t * t * y1;
      if (i === bigAt) continue; // the hero lantern is drawn separately
      ctx.strokeStyle = 'rgba(20,16,40,0.85)';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 12); ctx.stroke();
      lantern(ctx, x, y + 34, 0.72, cols[i % cols.length], 'rgba(255,180,90,0.35)');
    }
  };
  string(-10, 128, 610, 108, 92, 7, -1);
  string(-10, 212, 610, 196, 76, 6, 2);
  // Difference 1: the big centre lantern changes colour.
  ctx.strokeStyle = 'rgba(20,16,40,0.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(300, 232); ctx.lineTo(300, 246); ctx.stroke();
  lantern(ctx, 300, 282, 1.35, has('lantern') ? '#f6d365' : '#d64560', 'rgba(255,170,90,0.5)');

  // Street.
  ctx.fillStyle = vgrad(ctx, 452, 600, [[0, '#4a3d5e'], [1, '#322a47']]);
  ctx.fillRect(0, 452, 600, 148);
  for (let i = 0; i < 60; i++) {
    ell(ctx, R() * 600, 466 + R() * 126, 12 + R() * 22, 4 + R() * 4);
    fill(ctx, `rgba(255,205,130,${0.04 + R() * 0.09})`);
  }

  // Left stall.
  const stall = (x, awningA, awningB, signColour) => {
    ctx.fillStyle = '#5d4030';
    ctx.fillRect(x, 356, 10, 150);
    ctx.fillRect(x + 168, 356, 10, 150);
    // Counter.
    rr(ctx, x - 8, 442, 194, 66, 5); fill(ctx, '#7a4a35');
    ctx.fillStyle = '#96603f';
    ctx.fillRect(x - 8, 442, 194, 12);
    // Striped awning with scalloped edge.
    for (let i = 0; i < 7; i++) {
      poly(ctx, [[x - 16 + i * 30, 356], [x + 14 + i * 30, 356], [x + 6 + i * 30, 308], [x - 8 + i * 30, 308]]);
      fill(ctx, i % 2 ? awningB : awningA);
    }
    for (let i = 0; i < 7; i++) {
      circ(ctx, x - 1 + i * 30, 358, 15);
      fill(ctx, i % 2 ? awningB : awningA);
    }
    // Hanging sign.
    rr(ctx, x + 58, 366, 62, 34, 5); fill(ctx, signColour);
    ctx.strokeStyle = '#f6ecd2'; ctx.lineWidth = 2.4; ctx.stroke();
  };
  // Difference 3: the left awning is re-striped in the twin.
  stall(26, has('awning') ? '#2a9d8f' : '#d64560', '#f6ecd2', '#8a3324');
  stall(396, '#38618c', '#f6ecd2', '#274156');
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('麺 NOODLE', 115, 390);
  ctx.fillText('茶 TEA', 485, 390);

  // Steam over the noodle pots.
  ctx.strokeStyle = 'rgba(240,240,250,0.75)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const dx of [52, 92, 132]) {
    ctx.beginPath();
    ctx.moveTo(dx, 428);
    ctx.bezierCurveTo(dx - 10, 410, dx + 10, 398, dx, 380);
    ctx.stroke();
  }
  for (const dx of [52, 92, 132]) {
    ell(ctx, dx, 436, 24, 9); fill(ctx, '#3a3f52');
    ell(ctx, dx, 433, 20, 7); fill(ctx, '#f2c078');
  }
  // Teapots and cups on the right counter.
  for (const dx of [438, 492, 540]) {
    ell(ctx, dx, 430, 19, 15); fill(ctx, '#c75146');
    circ(ctx, dx, 414, 6); fill(ctx, '#a03d34');
    poly(ctx, [[dx + 15, 424], [dx + 30, 416], [dx + 17, 434]]); fill(ctx, '#c75146');
    ctx.strokeStyle = '#a03d34'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(dx - 19, 428, 9, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  }

  // Fruit crates in front of the left stall.
  // Difference 5: oranges become green apples in the twin.
  const crate = (x, y, fruit, leaf) => {
    rr(ctx, x, y, 92, 42, 4); fill(ctx, '#8a5a3b');
    ctx.strokeStyle = 'rgba(60,36,20,0.7)'; ctx.lineWidth = 3;
    ctx.strokeRect(x, y, 92, 42);
    ctx.beginPath(); ctx.moveTo(x, y + 21); ctx.lineTo(x + 92, y + 21); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const fx = x + 14 + (i % 4) * 22;
      const fy = y - 6 - Math.floor(i / 4) * 17 + (i % 2) * 3;
      circ(ctx, fx, fy, 12); fill(ctx, fruit);
      ell(ctx, fx + 5, fy - 12, 6, 3.4, 0.6); fill(ctx, leaf);
    }
  };
  crate(44, 522, has('fruit') ? '#9bc53d' : '#f4842c', '#4e7d4a');
  crate(150, 522, '#d64560', '#4e7d4a');

  // Difference 4: the market cat, present in one twin only.
  if (!has('cat')) cat(ctx, 486, 540, 1.15, '#e8e2d4', '#ffffff');
  rr(ctx, 428, 540, 104, 40, 4); fill(ctx, '#7a4a35');
  ctx.strokeStyle = 'rgba(60,36,20,0.7)'; ctx.lineWidth = 3;
  ctx.strokeRect(428, 540, 104, 40);

  // Difference 7: a balloon bunch tied to the right stall.
  if (!has('balloons')) {
    ctx.strokeStyle = 'rgba(240,240,250,0.8)'; ctx.lineWidth = 1.8;
    for (const [bx, by] of [[548, 150], [574, 176], [528, 182]]) {
      ctx.beginPath();
      ctx.moveTo(566, 300);
      ctx.quadraticCurveTo(bx, (by + 300) / 2, bx, by + 26);
      ctx.stroke();
    }
    const balloon = (x, y, c) => {
      ell(ctx, x, y, 21, 26); fill(ctx, c);
      ell(ctx, x - 7, y - 9, 6, 10, -0.4); fill(ctx, 'rgba(255,255,255,0.45)');
      poly(ctx, [[x - 4, y + 25], [x + 4, y + 25], [x, y + 32]]); fill(ctx, c);
    };
    balloon(548, 150, '#d64560');
    balloon(574, 176, '#f6d365');
    balloon(528, 182, '#2a9d8f');
  }

  // Difference 6: the painted sign over the street changes its emblem.
  rr(ctx, 252, 420, 96, 40, 6); fill(ctx, '#274156');
  ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 2.6; ctx.stroke();
  if (has('sign')) {
    // Star emblem.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rad = i % 2 ? 8 : 17;
      const px = 300 + Math.cos(a) * rad, py = 440 + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  } else {
    // Fish emblem.
    ell(ctx, 296, 440, 24, 12); fill(ctx, '#7fc4d8');
    poly(ctx, [[316, 440], [334, 428], [334, 452]]); fill(ctx, '#5aa7c4');
    circ(ctx, 284, 436, 3); fill(ctx, '#1d1c3a');
    ctx.strokeStyle = '#5aa7c4'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(296, 440, 13, -0.9, 0.9); ctx.stroke();
  }
}

// ----------------------------------------------------------------- cabin ---

function drawCabin(ctx, has) {
  const R = rng(4404);
  ctx.fillStyle = vgrad(ctx, 0, 420, [[0, '#a8c8e8'], [0.6, '#d8e8f2'], [1, '#f6e3c8']]);
  ctx.fillRect(0, 0, 600, 430);
  circ(ctx, 512, 82, 34); fill(ctx, '#fff3c9');
  const sunGlow = ctx.createRadialGradient(512, 82, 6, 512, 82, 90);
  sunGlow.addColorStop(0, 'rgba(255,240,190,0.8)');
  sunGlow.addColorStop(1, 'rgba(255,240,190,0)');
  circ(ctx, 512, 82, 90); fill(ctx, sunGlow);
  cloud(ctx, 130, 74, 0.9, 'rgba(255,255,255,0.9)');
  cloud(ctx, 356, 52, 0.7, 'rgba(255,255,255,0.85)');

  // Peaks.
  const peak = (x, w, h, tone) => {
    poly(ctx, [[x - w / 2, 400], [x + w / 2, 400], [x, 400 - h]]);
    fill(ctx, tone);
    poly(ctx, [[x - w * 0.17, 400 - h * 0.66], [x + w * 0.17, 400 - h * 0.66], [x, 400 - h]]);
    fill(ctx, '#ffffff');
    poly(ctx, [[x, 400 - h], [x + w / 2, 400], [x + w * 0.1, 400]]);
    fill(ctx, 'rgba(70,90,130,0.22)');
  };
  peak(96, 300, 268, '#7d94b8');
  peak(310, 360, 322, '#8ba3c4');
  peak(512, 300, 248, '#7d94b8');

  // Snowfield.
  ctx.fillStyle = vgrad(ctx, 396, 600, [[0, '#ffffff'], [1, '#dbe9f6']]);
  ctx.fillRect(0, 396, 600, 204);
  ell(ctx, 120, 470, 190, 34); fill(ctx, 'rgba(190,212,238,0.5)');
  ell(ctx, 480, 540, 220, 40); fill(ctx, 'rgba(190,212,238,0.45)');
  for (let i = 0; i < 90; i++) {
    circ(ctx, R() * 600, 410 + R() * 182, 1 + R() * 2);
    fill(ctx, `rgba(255,255,255,${0.5 + R() * 0.5})`);
  }

  // Pine forest edges.
  pine(ctx, 36, 452, 1.15, '#2e5d4b', '#3a7260');
  // Difference 4: one big pine is gone in the twin.
  if (!has('pine')) pine(ctx, 92, 470, 1.45, '#2e5d4b', '#3a7260');
  pine(ctx, 556, 458, 1.25, '#2e5d4b', '#3a7260');
  pine(ctx, 508, 478, 0.95, '#356b57', '#427d68');
  pine(ctx, 148, 446, 0.8, '#356b57', '#427d68');
  // Snow caps on the pines.
  for (const [x, y, s] of [[36, 452, 1.15], [556, 458, 1.25], [508, 478, 0.95]]) {
    ell(ctx, x, y - 118 * s, 15 * s, 6 * s);
    fill(ctx, 'rgba(255,255,255,0.9)');
  }

  // The cabin.
  groundShadow(ctx, 300, 486, 132);
  // Difference 1: chimney smoke, here in one twin only.
  if (!has('smoke')) {
    for (let i = 0; i < 5; i++) {
      const x = 232 + i * 17, y = 238 - i * 26, r = 12 + i * 6;
      circ(ctx, x, y, r);
      fill(ctx, `rgba(255,255,255,${0.85 - i * 0.13})`);
    }
  }
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(222, 252, 26, 52);
  ctx.fillStyle = '#6e4630';
  ctx.fillRect(216, 244, 38, 12);
  ell(ctx, 235, 244, 20, 6); fill(ctx, '#ffffff');
  // Log walls.
  rr(ctx, 196, 344, 208, 140, 6); fill(ctx, '#9c6a44');
  ctx.strokeStyle = 'rgba(80,48,26,0.55)';
  ctx.lineWidth = 3;
  for (let y = 362; y < 484; y += 18) {
    ctx.beginPath(); ctx.moveTo(198, y); ctx.lineTo(402, y); ctx.stroke();
  }
  for (const cx of [196, 404]) {
    for (let y = 352; y < 484; y += 18) {
      circ(ctx, cx, y, 7); fill(ctx, '#b5855a');
      circ(ctx, cx, y, 3.4); fill(ctx, '#8a5a3b');
    }
  }
  // Roof with snow.
  poly(ctx, [[176, 350], [424, 350], [368, 272], [232, 272]]);
  fill(ctx, '#6e4630');
  poly(ctx, [[176, 350], [424, 350], [404, 322], [196, 322]]);
  fill(ctx, '#ffffff');
  poly(ctx, [[232, 272], [368, 272], [352, 252], [248, 252]]);
  fill(ctx, '#ffffff');
  // Icicles.
  ctx.fillStyle = 'rgba(210,235,250,0.95)';
  for (let x = 196; x <= 404; x += 26) {
    poly(ctx, [[x, 350], [x + 9, 350], [x + 4, 368 + ((x * 7) % 13)]]);
    ctx.fill();
  }
  // Difference 6: a flag on the roof peak, one twin only.
  if (!has('flag')) {
    ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(300, 256); ctx.lineTo(300, 206); ctx.stroke();
    poly(ctx, [[300, 206], [300, 228], [338, 217]]);
    fill(ctx, '#d64560');
  }
  // Door and windows.
  // Difference 3: the door is repainted in the twin.
  rr(ctx, 278, 404, 46, 80, 20); fill(ctx, has('door') ? '#2a7f7f' : '#c75146');
  circ(ctx, 314, 446, 4.4); fill(ctx, '#ffd166');
  rr(ctx, 292, 418, 18, 18, 4); fill(ctx, '#ffe9a3');
  const window_ = (x, y) => {
    rr(ctx, x, y, 44, 44, 5); fill(ctx, '#ffe9a3');
    ctx.strokeStyle = '#6e4630'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 22, y); ctx.lineTo(x + 22, y + 44);
    ctx.moveTo(x, y + 22); ctx.lineTo(x + 44, y + 22);
    ctx.stroke();
    ell(ctx, x + 22, y + 48, 26, 6); fill(ctx, '#ffffff');
  };
  window_(222, 392);
  window_(336, 392);
  // Wreath beside the door.
  circ(ctx, 346, 452, 13); fill(ctx, '#3e7a44');
  circ(ctx, 346, 452, 7); fill(ctx, '#9c6a44');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    circ(ctx, 346 + Math.cos(a) * 11, 452 + Math.sin(a) * 11, 3);
    fill(ctx, '#d64560');
  }
  lampPost(ctx, 252, 492, 0.78, true);

  // Woodpile.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4 - (row === 2 ? 1 : 0); i++) {
      const x = 428 + i * 24 + row * 8, y = 472 - row * 21;
      circ(ctx, x, y, 12); fill(ctx, '#b5855a');
      circ(ctx, x, y, 7); fill(ctx, '#d9b083');
      circ(ctx, x, y, 3); fill(ctx, '#b5855a');
    }
  }

  // Fence leading away.
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, 528); ctx.lineTo(196, 508); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, 550); ctx.lineTo(196, 530); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const x = 22 + i * 42, y = 526 - i * 4;
    ctx.fillStyle = '#9c7a55';
    ctx.fillRect(x, y - 16, 9, 52);
    ell(ctx, x + 4, y - 16, 8, 4); fill(ctx, '#ffffff');
  }

  // Difference 5: the sled is gone in the twin.
  if (!has('sled')) {
    groundShadow(ctx, 138, 574, 58);
    ctx.strokeStyle = '#8a3324'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(88, 566);
    ctx.lineTo(182, 566);
    ctx.quadraticCurveTo(200, 564, 198, 546);
    ctx.stroke();
    ctx.fillStyle = '#c75146';
    for (let i = 0; i < 4; i++) ctx.fillRect(94 + i * 24, 540, 17, 8);
    ctx.fillStyle = '#a03d34';
    ctx.fillRect(94, 548, 8, 16);
    ctx.fillRect(166, 548, 8, 16);
    ctx.strokeStyle = '#6e4630'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(196, 548); ctx.quadraticCurveTo(222, 540, 230, 556); ctx.stroke();
  }

  // Snowman.
  groundShadow(ctx, 470, 566, 52);
  circ(ctx, 470, 528, 38); fill(ctx, '#ffffff');
  circ(ctx, 470, 474, 27); fill(ctx, '#ffffff');
  circ(ctx, 470, 434, 19); fill(ctx, '#ffffff');
  ctx.strokeStyle = 'rgba(160,190,220,0.6)'; ctx.lineWidth = 2;
  circ(ctx, 470, 528, 38); ctx.stroke();
  circ(ctx, 470, 474, 27); ctx.stroke();
  // Difference 2: scarf and hat change colour.
  const scarf = has('scarf') ? '#38618c' : '#d64560';
  rr(ctx, 448, 448, 44, 13, 6); fill(ctx, scarf);
  rr(ctx, 478, 458, 13, 34, 5); fill(ctx, scarf);
  ctx.fillStyle = scarf;
  ctx.fillRect(446, 414, 48, 8);
  rr(ctx, 454, 384, 32, 32, 4); fill(ctx, scarf);
  circ(ctx, 463, 430, 3); fill(ctx, '#26303c');
  circ(ctx, 477, 430, 3); fill(ctx, '#26303c');
  poly(ctx, [[470, 434], [470, 440], [492, 438]]); fill(ctx, '#f4842c');
  circ(ctx, 470, 470, 3.6); fill(ctx, '#26303c');
  circ(ctx, 470, 488, 3.6); fill(ctx, '#26303c');
  ctx.strokeStyle = '#6e4630'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(446, 472); ctx.lineTo(408, 444); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(408, 444); ctx.lineTo(398, 430); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(494, 472); ctx.lineTo(532, 448); ctx.stroke();

  // Difference 7: a rabbit in the snow, one twin only.
  if (!has('rabbit')) {
    ell(ctx, 548, 556, 24, 17); fill(ctx, '#f2f2ee');
    circ(ctx, 528, 542, 13); fill(ctx, '#f2f2ee');
    ell(ctx, 522, 514, 6, 19, -0.18); fill(ctx, '#f2f2ee');
    ell(ctx, 536, 512, 6, 20, 0.14); fill(ctx, '#f2f2ee');
    ell(ctx, 522, 516, 3, 13, -0.18); fill(ctx, '#f2b8c6');
    ell(ctx, 536, 514, 3, 14, 0.14); fill(ctx, '#f2b8c6');
    circ(ctx, 523, 540, 2.6); fill(ctx, '#26303c');
    circ(ctx, 516, 546, 3); fill(ctx, '#f2b8c6');
    circ(ctx, 570, 548, 8); fill(ctx, '#ffffff');
  }
  // Footprints.
  ctx.fillStyle = 'rgba(170,200,230,0.65)';
  for (let i = 0; i < 6; i++) {
    ell(ctx, 306 + i * 22, 520 + (i % 2) * 12 + i * 6, 7, 4, 0.5);
    ctx.fill();
  }
}

// -------------------------------------------------------------- aquarium ---

function fish(ctx, x, y, s, body, fin, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip * s, s);
  ell(ctx, 0, 0, 26, 14); fill(ctx, body);
  poly(ctx, [[22, 0], [40, -14], [40, 14]]); fill(ctx, fin);
  poly(ctx, [[-2, -12], [10, -22], [14, -10]]); fill(ctx, fin);
  ell(ctx, -6, 4, 10, 6, 0.5); fill(ctx, fin);
  circ(ctx, -16, -3, 3.4); fill(ctx, '#ffffff');
  circ(ctx, -17, -3, 1.9); fill(ctx, '#16303c');
  ctx.restore();
}

function kelp(ctx, x, baseY, h, colour, sway) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x + sway, baseY - h * 0.35, x - sway, baseY - h * 0.7, x + sway * 0.6, baseY - h);
  ctx.stroke();
  ctx.lineWidth = 5;
  for (let i = 1; i <= 3; i++) {
    const y = baseY - (h / 4) * i;
    const dir = i % 2 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dir * 22, y - 8, x + dir * 30, y - 26);
    ctx.stroke();
  }
}

function drawAquarium(ctx, has) {
  const R = rng(5505);
  ctx.fillStyle = vgrad(ctx, 0, 600, [[0, '#1d6f8e'], [0.5, '#155e7d'], [1, '#0d3d5c']]);
  ctx.fillRect(0, 0, 600, 600);
  // Light rays from the surface.
  for (const [x, w, a] of [[70, 90, 0.13], [210, 130, 0.1], [380, 100, 0.12], [510, 80, 0.09]]) {
    poly(ctx, [[x, 0], [x + w, 0], [x + w + 130, 600], [x + 60, 600]]);
    fill(ctx, `rgba(190,240,250,${a})`);
  }
  // Surface shimmer.
  ctx.strokeStyle = 'rgba(220,250,255,0.65)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const x = R() * 600, y = 8 + R() * 26, w = 16 + R() * 44;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  }
  // Plankton motes.
  for (let i = 0; i < 90; i++) {
    circ(ctx, R() * 600, R() * 560, 0.8 + R() * 1.8);
    fill(ctx, `rgba(210,245,255,${0.15 + R() * 0.4})`);
  }
  // Distant rock silhouettes.
  poly(ctx, [[0, 600], [0, 420], [70, 380], [130, 452], [150, 600]]);
  fill(ctx, 'rgba(10,50,74,0.65)');
  poly(ctx, [[600, 600], [600, 400], [530, 372], [472, 458], [458, 600]]);
  fill(ctx, 'rgba(10,50,74,0.65)');

  // Sandy floor.
  ctx.fillStyle = vgrad(ctx, 512, 600, [[0, '#e6d3a3'], [1, '#c9ae76']]);
  ctx.beginPath();
  ctx.moveTo(0, 540);
  ctx.quadraticCurveTo(160, 512, 320, 536);
  ctx.quadraticCurveTo(470, 556, 600, 530);
  ctx.lineTo(600, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 70; i++) {
    circ(ctx, R() * 600, 540 + R() * 54, 1 + R() * 2.4);
    fill(ctx, `rgba(150,120,70,${0.3 + R() * 0.4})`);
  }

  kelp(ctx, 52, 560, 240, '#2e8b6e', 16);
  kelp(ctx, 92, 566, 180, '#35a07c', -12);
  kelp(ctx, 556, 562, 262, '#2e8b6e', -18);
  kelp(ctx, 518, 568, 170, '#35a07c', 12);

  // Coral garden right.
  // Difference 7: the big coral changes colour.
  const coral = has('coral') ? '#f4842c' : '#b565d8';
  const coralDark = has('coral') ? '#d96a1e' : '#9650b8';
  ctx.strokeStyle = coral;
  ctx.lineCap = 'round';
  const branch = (x, y, len, angle, w) => {
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
    circ(ctx, x2, y2, w * 0.62); fill(ctx, coralDark);
    if (len > 26) {
      branch(x2, y2, len * 0.68, angle - 0.55, w * 0.72);
      branch(x2, y2, len * 0.62, angle + 0.5, w * 0.72);
    }
  };
  branch(512, 556, 62, -Math.PI / 2, 15);
  branch(466, 560, 44, -Math.PI / 2 - 0.3, 11);
  // Anemone puffs.
  for (const [x, y, c] of [[438, 548, '#ef6f9c'], [150, 556, '#f2a541'], [330, 566, '#ef6f9c']]) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      ctx.strokeStyle = c;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16, x + Math.cos(a) * 24, y + Math.sin(a) * 24 - 4);
      ctx.stroke();
    }
    ell(ctx, x, y, 16, 8); fill(ctx, c);
  }

  // Treasure chest, left.
  // Difference 2: open and spilling gold in one twin, shut in the other.
  groundShadow(ctx, 140, 566, 62);
  rr(ctx, 88, 506, 104, 58, 7); fill(ctx, '#7a4a35');
  ctx.strokeStyle = 'rgba(50,28,16,0.7)'; ctx.lineWidth = 3;
  for (const dx of [112, 140, 168]) {
    ctx.beginPath(); ctx.moveTo(dx, 508); ctx.lineTo(dx, 562); ctx.stroke();
  }
  if (has('chest')) {
    // Lid flipped back behind the gold: a curved shell leaning away,
    // hinged along the chest's back edge.
    ctx.save();
    ctx.translate(140, 502);
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.arc(0, 0, 54, Math.PI, Math.PI * 2);
    ctx.closePath();
    fill(ctx, '#8a5a3b');
    ctx.strokeStyle = 'rgba(50,28,16,0.7)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 40, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(50,28,16,0.45)';
    ctx.stroke();
    ctx.restore();
    ell(ctx, 140, 506, 50, 16); fill(ctx, '#f6d365');
    for (const [dx, dy] of [[-32, -6], [-12, -13], [10, -14], [30, -7], [0, -4], [20, -2]]) {
      circ(ctx, 140 + dx, 506 + dy, 8); fill(ctx, '#ffd166');
      circ(ctx, 140 + dx, 506 + dy, 4.6); fill(ctx, '#f2b84b');
    }
    for (const [dx, dy] of [[-58, 44], [58, 48], [40, 56]]) {
      circ(ctx, 140 + dx, 506 + dy, 7); fill(ctx, '#ffd166');
    }
  } else {
    ctx.beginPath();
    ctx.arc(140, 508, 52, Math.PI, Math.PI * 2);
    ctx.closePath();
    fill(ctx, '#8a5a3b');
    ctx.strokeStyle = 'rgba(50,28,16,0.7)'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(88, 500, 104, 10);
  rr(ctx, 128, 502, 24, 30, 5); fill(ctx, '#e9c46a');
  circ(ctx, 140, 514, 5); fill(ctx, '#7a5a14');

  // Turtle centre-stage.
  // Difference 1: the shell pattern changes colour.
  const shell = has('turtle') ? '#8a6d3b' : '#3e7a5c';
  const shellSpot = has('turtle') ? '#f2c078' : '#7fc48f';
  ell(ctx, 316, 300, 34, 13, 0.7); fill(ctx, '#5da87e'); // back flipper
  ell(ctx, 252, 306, 36, 14, -0.6); fill(ctx, '#5da87e'); // front flipper
  ell(ctx, 288, 262, 86, 58); fill(ctx, shell);
  ell(ctx, 288, 252, 72, 46); fill(ctx, has('turtle') ? '#a5824a' : '#4e9155');
  for (const [dx, dy, r] of [[-38, -16, 17], [0, -26, 19], [38, -14, 16], [-20, 12, 15], [22, 12, 15], [0, -2, 14]]) {
    poly(ctx, Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      return [288 + dx + Math.cos(a) * r, 256 + dy + Math.sin(a) * r * 0.82];
    }));
    fill(ctx, shellSpot);
  }
  circ(ctx, 192, 252, 24); fill(ctx, '#6dbb8f');
  circ(ctx, 184, 246, 4); fill(ctx, '#16303c');
  circ(ctx, 182, 244, 1.6); fill(ctx, '#ffffff');
  ctx.strokeStyle = '#3e7a5c'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(180, 258, 8, 0.2, 1.5); ctx.stroke();
  ell(ctx, 206, 262, 7, 5); fill(ctx, 'rgba(242,160,140,0.8)');
  poly(ctx, [[368, 268], [392, 258], [390, 282]]); fill(ctx, '#5da87e');

  // Fish school top-left.
  // Difference 4: one extra orange fish joins the school.
  fish(ctx, 110, 140, 0.95, '#f4842c', '#d96a1e');
  fish(ctx, 178, 112, 0.8, '#f6d365', '#e0a83e');
  fish(ctx, 196, 168, 0.72, '#f4842c', '#d96a1e');
  fish(ctx, 84, 196, 0.66, '#7fc4d8', '#5aa7c4');
  if (has('fish')) fish(ctx, 140, 216, 0.9, '#e4572e', '#c23e1c');
  fish(ctx, 452, 300, 0.8, '#c77dff', '#9b5de5', -1);
  fish(ctx, 404, 344, 0.62, '#7fc4d8', '#5aa7c4', -1);

  // Jellyfish top-right.
  // Difference 3: it changes colour.
  const jelly = has('jelly') ? '#4cc9d8' : '#f28bb4';
  const jellyDark = has('jelly') ? '#2ea3b5' : '#d96a97';
  const glow = ctx.createRadialGradient(486, 138, 4, 486, 138, 84);
  glow.addColorStop(0, has('jelly') ? 'rgba(120,230,245,0.4)' : 'rgba(250,170,205,0.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  circ(ctx, 486, 138, 84); fill(ctx, glow);
  ctx.strokeStyle = jellyDark;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const x = 448 + i * 15;
    ctx.beginPath();
    ctx.moveTo(x, 156);
    ctx.bezierCurveTo(x - 9, 188, x + 9, 214, x - 4, 248);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(486, 150, 46, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(486, 172, 440, 150);
  ctx.closePath();
  fill(ctx, jelly);
  ell(ctx, 468, 122, 15, 9, -0.5); fill(ctx, 'rgba(255,255,255,0.5)');
  for (const dx of [-24, 0, 24]) {
    circ(ctx, 486 + dx, 138, 5); fill(ctx, jellyDark);
  }

  // Difference 6: a column of bubbles rises in one twin only.
  if (!has('bubbles')) {
    for (let i = 0; i < 9; i++) {
      const x = 96 + Math.sin(i * 1.7) * 13;
      const y = 452 - i * 34;
      const r = 5 + (i % 3) * 3.4;
      circ(ctx, x, y, r);
      fill(ctx, 'rgba(220,250,255,0.28)');
      ctx.strokeStyle = 'rgba(235,255,255,0.85)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      circ(ctx, x - r * 0.35, y - r * 0.35, r * 0.28);
      fill(ctx, 'rgba(255,255,255,0.9)');
    }
  }
  // A few stray bubbles elsewhere, same in both.
  for (const [x, y, r] of [[352, 150, 7], [368, 118, 5], [238, 96, 6], [540, 330, 6]]) {
    circ(ctx, x, y, r);
    fill(ctx, 'rgba(220,250,255,0.25)');
    ctx.strokeStyle = 'rgba(235,255,255,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  }

  // Starfish on the sand.
  // Difference 5: it changes colour.
  const star = (x, y, r, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rad = i % 2 ? r * 0.48 : r;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * 0.9;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    circ(ctx, x, y, r * 0.2); fill(ctx, 'rgba(255,255,255,0.55)');
  };
  star(392, 552, 30, has('starfish') ? '#9b5de5' : '#f4842c');
  star(250, 574, 19, '#ef6f9c');
  // Shells.
  for (const [x, y] of [[300, 560], [478, 578], [206, 548]]) {
    ctx.beginPath();
    ctx.arc(x, y, 13, Math.PI, Math.PI * 2);
    ctx.closePath();
    fill(ctx, '#f6e3d8');
    ctx.strokeStyle = 'rgba(190,140,120,0.8)'; ctx.lineWidth = 2;
    for (const a of [Math.PI * 1.2, Math.PI * 1.5, Math.PI * 1.8]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- bakery ---

function drawBakery(ctx, has) {
  const R = rng(6606);
  ctx.fillStyle = vgrad(ctx, 0, 430, [[0, '#aee1f2'], [0.7, '#e8f4e4'], [1, '#fdf0d0']]);
  ctx.fillRect(0, 0, 600, 440);
  circ(ctx, 74, 72, 32); fill(ctx, '#ffe29a');
  const glow = ctx.createRadialGradient(74, 72, 6, 74, 72, 88);
  glow.addColorStop(0, 'rgba(255,226,154,0.75)');
  glow.addColorStop(1, 'rgba(255,226,154,0)');
  circ(ctx, 74, 72, 88); fill(ctx, glow);
  cloud(ctx, 240, 66, 0.85, 'rgba(255,255,255,0.92)');
  cloud(ctx, 452, 96, 0.7, 'rgba(255,255,255,0.85)');
  bird(ctx, 330, 118, 0.85, 'rgba(70,90,110,0.75)');
  bird(ctx, 376, 140, 0.65, 'rgba(70,90,110,0.65)');

  // Clock tower behind the roofs, right.
  ctx.fillStyle = '#d9c2a3';
  ctx.fillRect(472, 150, 64, 240);
  poly(ctx, [[462, 152], [546, 152], [504, 92]]);
  fill(ctx, '#7a5a72');
  circ(ctx, 504, 86, 7); fill(ctx, '#7a5a72');
  circ(ctx, 504, 196, 30); fill(ctx, '#fdf6e0');
  ctx.strokeStyle = '#5d4a3a'; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circ(ctx, 504 + Math.cos(a) * 23, 196 + Math.sin(a) * 23, 2.2);
    fill(ctx, '#5d4a3a');
  }
  // Difference 2: the clock tells a different time.
  const hourAngle = has('clock') ? -Math.PI / 2 + (10.15 / 12) * Math.PI * 2 : -Math.PI / 2 + (8.05 / 12) * Math.PI * 2;
  const minAngle = has('clock') ? -Math.PI / 2 + (9 / 60) * Math.PI * 2 : -Math.PI / 2 + (3 / 60) * Math.PI * 2;
  ctx.strokeStyle = '#3a2c28'; ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(504, 196); ctx.lineTo(504 + Math.cos(hourAngle) * 15, 196 + Math.sin(hourAngle) * 15); ctx.stroke();
  ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(504, 196); ctx.lineTo(504 + Math.cos(minAngle) * 22, 196 + Math.sin(minAngle) * 22); ctx.stroke();
  circ(ctx, 504, 196, 3.6); fill(ctx, '#c75146');
  rr(ctx, 492, 262, 24, 38, 10); fill(ctx, '#8a6a4a');

  // Townhouses.
  const house = (x, w, top, wall, roof) => {
    ctx.fillStyle = wall;
    ctx.fillRect(x, top, w, 452 - top);
    poly(ctx, [[x - 8, top], [x + w + 8, top], [x + w / 2, top - 44]]);
    fill(ctx, roof);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x + w - 14, top, 14, 452 - top);
  };
  house(6, 128, 232, '#f2d5a7', '#a85751');
  house(466, 128, 248, '#c9d6c5', '#5f7161');
  // Windows with flower boxes on the side houses.
  const winBox = (x, y, flowers) => {
    rr(ctx, x, y, 40, 52, 5); fill(ctx, '#bfe3ee');
    ctx.strokeStyle = '#7a5a44'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 20, y); ctx.lineTo(x + 20, y + 52); ctx.stroke();
    rr(ctx, x - 4, y + 52, 48, 14, 4); fill(ctx, '#8a5a3b');
    for (let i = 0; i < 5; i++) {
      circ(ctx, x + 4 + i * 9, y + 50, 6);
      fill(ctx, flowers[i % flowers.length]);
    }
  };
  winBox(28, 268, ['#ef6f9c', '#ffd166', '#ffffff']);
  winBox(84, 268, ['#f4842c', '#ef6f9c', '#ffd166']);
  winBox(488, 284, ['#c77dff', '#ffffff', '#ef6f9c']);
  winBox(538, 284, ['#ffd166', '#f4842c', '#ffffff']);
  rr(ctx, 44, 384, 42, 68, 6); fill(ctx, '#38618c');
  circ(ctx, 78, 420, 4); fill(ctx, '#ffd166');
  rr(ctx, 510, 390, 42, 62, 6); fill(ctx, '#7a4a72');
  circ(ctx, 518, 422, 4); fill(ctx, '#ffd166');

  // Difference 4: a cat in the left upstairs window, one twin only.
  if (!has('window-cat')) {
    ell(ctx, 48, 306, 13, 15); fill(ctx, '#33313f');
    circ(ctx, 48, 286, 10); fill(ctx, '#33313f');
    poly(ctx, [[40, 280], [42, 268], [48, 278]]); fill(ctx, '#33313f');
    poly(ctx, [[50, 278], [56, 268], [57, 280]]); fill(ctx, '#33313f');
    circ(ctx, 44, 285, 1.8); fill(ctx, '#ffd166');
    circ(ctx, 52, 285, 1.8); fill(ctx, '#ffd166');
  }

  // The bakery itself, centre.
  ctx.fillStyle = '#fdf0d8';
  ctx.fillRect(150, 252, 300, 200);
  poly(ctx, [[138, 254], [462, 254], [404, 196], [196, 196]]);
  fill(ctx, '#c75146');
  poly(ctx, [[196, 196], [404, 196], [388, 178], [212, 178]]);
  fill(ctx, '#a03d34');
  // Chimney with a curl of smoke.
  ctx.fillStyle = '#b5855a';
  ctx.fillRect(378, 150, 26, 44);
  for (let i = 0; i < 3; i++) {
    circ(ctx, 394 + i * 12, 132 - i * 18, 9 + i * 4);
    fill(ctx, `rgba(255,255,255,${0.8 - i * 0.18})`);
  }
  // Sign board.
  rr(ctx, 196, 262, 208, 44, 9); fill(ctx, '#7a4a35');
  ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fdf0d8';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE GOLDEN CRUST', 300, 293);
  // Upstairs windows.
  winBox(178, 196 + 122, ['#ef6f9c', '#ffffff', '#ffd166']);
  winBox(382, 196 + 122, ['#ffd166', '#ef6f9c', '#ffffff']);

  // Difference 6: the hanging sign's emblem, loaf or croissant.
  ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(446, 318); ctx.lineTo(446, 344); ctx.stroke();
  circ(ctx, 446, 378, 36); fill(ctx, '#fdf0d8');
  ctx.strokeStyle = '#7a4a35'; ctx.lineWidth = 4; ctx.stroke();
  if (has('sign')) {
    // Croissant: a fat crescent with segment lines.
    ctx.beginPath();
    ctx.arc(446, 386, 24, Math.PI * 1.05, Math.PI * 1.95);
    ctx.arc(446, 372, 17, Math.PI * 1.9, Math.PI * 1.1, true);
    ctx.closePath();
    fill(ctx, '#e0a83e');
    ctx.strokeStyle = '#b57e24'; ctx.lineWidth = 3;
    for (const dx of [-13, 0, 13]) {
      ctx.beginPath();
      ctx.moveTo(446 + dx, 362);
      ctx.quadraticCurveTo(446 + dx * 1.25, 378, 446 + dx, 392);
      ctx.stroke();
    }
  } else {
    // Loaf with scored top.
    ell(ctx, 446, 382, 27, 17); fill(ctx, '#e0a83e');
    ell(ctx, 446, 376, 24, 13); fill(ctx, '#f2c078');
    ctx.strokeStyle = '#b57e24'; ctx.lineWidth = 3.4;
    for (const dx of [-13, 0, 13]) {
      ctx.beginPath();
      ctx.moveTo(446 + dx - 5, 368);
      ctx.lineTo(446 + dx + 5, 378);
      ctx.stroke();
    }
  }

  // Awning over the shopfront.
  // Difference 1: re-striped in the twin.
  const awnA = has('awning') ? '#2a9d8f' : '#c75146';
  for (let i = 0; i < 9; i++) {
    poly(ctx, [[162 + i * 31, 402], [193 + i * 31, 402], [187 + i * 31, 362], [168 + i * 31, 362]]);
    fill(ctx, i % 2 ? '#fdf0d8' : awnA);
  }
  for (let i = 0; i < 9; i++) {
    circ(ctx, 177 + i * 31, 404, 15.5);
    fill(ctx, i % 2 ? '#fdf0d8' : awnA);
  }
  // Shop windows full of bread.
  const shopWindow = (x) => {
    rr(ctx, x, 408, 104, 44, 6); fill(ctx, '#ffe9c4');
    ctx.strokeStyle = '#7a4a35'; ctx.lineWidth = 4; ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ell(ctx, x + 22 + i * 32, 436, 14, 9);
      fill(ctx, '#e0a83e');
      ctx.strokeStyle = '#b57e24'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x + 16 + i * 32, 430); ctx.lineTo(x + 26 + i * 32, 436); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    poly(ctx, [[x + 8, 452], [x + 34, 408], [x + 52, 408], [x + 26, 452]]);
    ctx.fill();
  };
  shopWindow(168);
  shopWindow(328);
  rr(ctx, 282, 404, 36, 48, 5); fill(ctx, '#7a4a35');
  rr(ctx, 288, 410, 24, 22, 4); fill(ctx, '#bfe3ee');
  circ(ctx, 312, 436, 3.4); fill(ctx, '#ffd166');

  // Bunting across the street.
  // Difference 5: one flag in the middle changes colour.
  const flagCols = ['#d64560', '#f6d365', '#2a9d8f', '#f4842c', '#38618c', '#d64560', '#f6d365', '#2a9d8f', '#f4842c'];
  ctx.strokeStyle = 'rgba(90,70,50,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(6, 150);
  ctx.quadraticCurveTo(300, 226, 594, 140);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 300 + t * t * 594;
    const y = (1 - t) * (1 - t) * 150 + 2 * (1 - t) * t * 226 + t * t * 140;
    const colour = i === 4 && has('bunting') ? '#9b5de5' : flagCols[i];
    poly(ctx, [[x - 15, y], [x + 15, y - 2], [x, y + 34]]);
    fill(ctx, colour);
  }

  // Street and pavement.
  ctx.fillStyle = '#d8c9a8';
  ctx.fillRect(0, 452, 600, 34);
  ctx.strokeStyle = 'rgba(150,130,95,0.7)'; ctx.lineWidth = 2;
  for (let x = 30; x < 600; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 454); ctx.lineTo(x, 484); ctx.stroke();
  }
  ctx.fillStyle = vgrad(ctx, 486, 600, [[0, '#8d8578'], [1, '#6e675c']]);
  ctx.fillRect(0, 486, 600, 114);
  ctx.fillStyle = 'rgba(253,240,216,0.75)';
  for (let x = 16; x < 600; x += 76) ctx.fillRect(x, 538, 42, 7);

  // Café table with parasol, right.
  groundShadow(ctx, 512, 540, 56);
  ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(512, 452); ctx.lineTo(512, 536); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a0 = Math.PI + (i / 6) * Math.PI;
    const a1 = Math.PI + ((i + 1) / 6) * Math.PI;
    poly(ctx, [[512, 452], [512 + Math.cos(a0) * 66, 452 + Math.sin(a0) * 40], [512 + Math.cos(a1) * 66, 452 + Math.sin(a1) * 40]]);
    fill(ctx, i % 2 ? '#fdf0d8' : '#2a9d8f');
  }
  ell(ctx, 512, 508, 40, 10); fill(ctx, '#fdf0d8');
  ctx.strokeStyle = '#b8a888'; ctx.lineWidth = 2.4; ctx.stroke();
  circ(ctx, 496, 500, 8); fill(ctx, '#ffffff');
  circ(ctx, 496, 500, 5); fill(ctx, '#7a4a35');
  ell(ctx, 528, 502, 11, 6); fill(ctx, '#e0a83e');
  for (const dx of [-52, 52]) {
    rr(ctx, 512 + dx - 13, 500, 26, 8, 3); fill(ctx, '#38618c');
    ctx.fillStyle = '#2c4a68';
    ctx.fillRect(512 + dx - 11, 508, 5, 28);
    ctx.fillRect(512 + dx + 6, 508, 5, 28);
    rr(ctx, 512 + dx - 13, 472, 26, 30, 4); fill(ctx, '#38618c');
  }

  // Bicycle leaning left.
  // Difference 3: its frame changes colour.
  const frame = has('bicycle') ? '#d64560' : '#2a7f7f';
  groundShadow(ctx, 122, 562, 72);
  const wheel = (x, y) => {
    circ(ctx, x, y, 30);
    ctx.strokeStyle = '#33313f'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,130,140,0.9)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 28, y + Math.sin(a) * 28); ctx.stroke();
    }
    circ(ctx, x, y, 5); fill(ctx, '#8a939c');
  };
  wheel(78, 532);
  wheel(170, 532);
  ctx.strokeStyle = frame; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(78, 532); ctx.lineTo(116, 486); ctx.lineTo(158, 490); ctx.lineTo(170, 532);
  ctx.moveTo(116, 486); ctx.lineTo(128, 532); ctx.lineTo(170, 532);
  ctx.moveTo(128, 532); ctx.lineTo(158, 490);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(110, 486); ctx.lineTo(106, 472); ctx.stroke();
  rr(ctx, 92, 464, 30, 9, 4); fill(ctx, '#7a4a35');
  ctx.beginPath(); ctx.moveTo(158, 490); ctx.lineTo(166, 468); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(152, 466); ctx.quadraticCurveTo(168, 458, 178, 468); ctx.stroke();
  // Basket of baguettes on the front.
  poly(ctx, [[168, 478], [204, 478], [198, 508], [174, 508]]);
  fill(ctx, '#b5855a');
  ctx.strokeStyle = 'rgba(110,70,40,0.8)'; ctx.lineWidth = 2.4;
  for (const dx of [178, 188, 198]) {
    ctx.beginPath(); ctx.moveTo(dx, 480); ctx.lineTo(dx - 3, 506); ctx.stroke();
  }
  for (const [dx, tilt] of [[178, -0.35], [192, 0.1]]) {
    ctx.save();
    ctx.translate(dx, 476);
    ctx.rotate(tilt);
    rr(ctx, -6, -40, 12, 42, 6); fill(ctx, '#e8b96a');
    ctx.strokeStyle = '#c08a3e'; ctx.lineWidth = 2.2;
    for (const dy of [-30, -18]) {
      ctx.beginPath(); ctx.moveTo(-4, dy); ctx.lineTo(4, dy + 5); ctx.stroke();
    }
    ctx.restore();
  }

  // Pigeons pecking at crumbs.
  // Difference 7: one more pigeon in the twin.
  const pigeon = (x, y, flip) => {
    ell(ctx, x, y, 17, 12, flip * 0.25); fill(ctx, '#9aa5b5');
    ell(ctx, x - flip * 4, y - 3, 11, 8, flip * 0.4); fill(ctx, '#7d8a9c');
    circ(ctx, x + flip * 15, y - 11, 8); fill(ctx, '#6e7d94');
    ell(ctx, x + flip * 12, y - 6, 6, 5); fill(ctx, '#4e9e8a');
    poly(ctx, [[x + flip * 22, y - 12], [x + flip * 30, y - 9], [x + flip * 22, y - 7]]);
    fill(ctx, '#f4842c');
    circ(ctx, x + flip * 17, y - 13, 1.9); fill(ctx, '#26303c');
    poly(ctx, [[x - flip * 15, y - 2], [x - flip * 30, y - 8], [x - flip * 28, y + 3]]);
    fill(ctx, '#7d8a9c');
    ctx.strokeStyle = '#d96a6a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - 3, y + 11); ctx.lineTo(x - 3, y + 18); ctx.moveTo(x + 5, y + 11); ctx.lineTo(x + 5, y + 18); ctx.stroke();
  };
  pigeon(300, 552, 1);
  pigeon(352, 566, -1);
  if (has('pigeon')) pigeon(406, 548, 1);
  ctx.fillStyle = '#e8b96a';
  for (let i = 0; i < 12; i++) {
    circ(ctx, 278 + R() * 130, 566 + R() * 16, 2);
    ctx.fill();
  }
  lampPost(ctx, 238, 492, 0.8, false);
}

// ---------------------------------------------------------------- levels ---

export const SCENES = [
  {
    id: 'harbor',
    name: 'Harbor at Dusk',
    subtitle: 'Boats, a lighthouse and one low sun',
    par: 75,
    draw: drawHarbor,
    diffs: [
      { id: 'sun-moon', x: 150, y: 238, r: 56, label: 'the sun became a moon' },
      { id: 'sail', x: 366, y: 392, r: 52, label: 'the big sail changed colour' },
      { id: 'beam', x: 508, y: 196, r: 52, label: 'the lighthouse beam went dark' },
      { id: 'gull', x: 406, y: 516, r: 42, label: 'the gull flew away' },
      { id: 'roof', x: 111, y: 322, r: 48, label: 'a roof turned green' },
      { id: 'barrel', x: 492, y: 534, r: 42, label: 'a barrel went missing' },
      { id: 'buoy', x: 238, y: 522, r: 40, label: 'the buoy changed colour' },
    ],
    count: 5,
  },
  {
    id: 'garden',
    name: 'The Glass Garden',
    subtitle: 'Fountains, topiary and one bold bloom',
    par: 90,
    draw: drawGarden,
    diffs: [
      { id: 'fountain', x: 300, y: 372, r: 58, label: 'the fountain stopped running' },
      { id: 'bloom', x: 86, y: 486, r: 46, label: 'the big bloom changed colour' },
      { id: 'butterfly', x: 452, y: 252, r: 42, label: 'the butterfly fluttered off' },
      { id: 'topiary', x: 404, y: 372, r: 52, label: 'the topiary was clipped to a cone' },
      { id: 'bench', x: 128, y: 522, r: 52, label: 'the bench was repainted' },
      { id: 'basket', x: 300, y: 112, r: 46, label: 'a hanging basket lost its flowers' },
      { id: 'can', x: 490, y: 540, r: 46, label: 'the watering can changed colour' },
    ],
    count: 6,
  },
  {
    id: 'market',
    name: 'Night Market',
    subtitle: 'Lanterns, noodles and a market cat',
    par: 90,
    draw: drawMarket,
    diffs: [
      { id: 'lantern', x: 300, y: 282, r: 56, label: 'the big lantern changed colour' },
      { id: 'moon', x: 88, y: 84, r: 48, label: 'the moon filled in' },
      { id: 'awning', x: 115, y: 332, r: 58, label: 'the awning was re-striped' },
      { id: 'cat', x: 486, y: 512, r: 48, label: 'the market cat slipped away' },
      { id: 'fruit', x: 90, y: 522, r: 50, label: 'oranges became green apples' },
      { id: 'sign', x: 300, y: 440, r: 46, label: 'the sign changed its emblem' },
      { id: 'balloons', x: 552, y: 168, r: 52, label: 'the balloons floated off' },
    ],
    count: 6,
  },
  {
    id: 'cabin',
    name: 'Mountain Cabin',
    subtitle: 'Snow, smoke and a very proud snowman',
    par: 105,
    draw: drawCabin,
    diffs: [
      { id: 'smoke', x: 262, y: 196, r: 52, label: 'the chimney smoke vanished' },
      { id: 'scarf', x: 470, y: 446, r: 52, label: 'the snowman changed his outfit' },
      { id: 'door', x: 301, y: 444, r: 46, label: 'the cabin door was repainted' },
      { id: 'pine', x: 92, y: 400, r: 56, label: 'a big pine disappeared' },
      { id: 'sled', x: 140, y: 552, r: 52, label: 'the sled was taken away' },
      { id: 'flag', x: 316, y: 218, r: 42, label: 'the roof flag came down' },
      { id: 'rabbit', x: 542, y: 540, r: 48, label: 'a rabbit hopped in' },
    ],
    count: 7,
  },
  {
    id: 'aquarium',
    name: 'The Quiet Reef',
    subtitle: 'A turtle, a chest and rising bubbles',
    par: 105,
    draw: drawAquarium,
    diffs: [
      { id: 'turtle', x: 288, y: 258, r: 66, label: "the turtle's shell changed pattern" },
      { id: 'chest', x: 140, y: 506, r: 56, label: 'the treasure chest opened' },
      { id: 'jelly', x: 486, y: 150, r: 56, label: 'the jellyfish changed colour' },
      { id: 'fish', x: 140, y: 216, r: 46, label: 'an extra fish joined the school' },
      { id: 'starfish', x: 392, y: 552, r: 42, label: 'the starfish changed colour' },
      { id: 'bubbles', x: 96, y: 380, r: 50, label: 'the bubble column stopped' },
      { id: 'coral', x: 500, y: 500, r: 56, label: 'the coral changed colour' },
    ],
    count: 7,
  },
  {
    id: 'bakery',
    name: 'Bakery Street',
    subtitle: 'Baguettes, bunting and pigeons',
    par: 105,
    draw: drawBakery,
    diffs: [
      { id: 'awning', x: 300, y: 384, r: 58, label: 'the bakery awning was re-striped' },
      { id: 'clock', x: 504, y: 196, r: 46, label: 'the clock tells a different time' },
      { id: 'bicycle', x: 124, y: 514, r: 56, label: 'the bicycle changed colour' },
      { id: 'window-cat', x: 48, y: 292, r: 42, label: 'the window cat wandered off' },
      { id: 'bunting', x: 300, y: 196, r: 46, label: 'one bunting flag changed colour' },
      { id: 'sign', x: 446, y: 378, r: 46, label: 'the sign swapped loaf for croissant' },
      { id: 'pigeon', x: 406, y: 548, r: 44, label: 'another pigeon joined the crumbs' },
    ],
    count: 7,
  },
];
