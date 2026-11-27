/* Gustmail · render.js
 * Everything you see on the game canvas, drawn in code as layered cut paper:
 * wobbly hand-cut edges, soft shadows between layers, paper grain and gentle parallax.
 * No image files are loaded.
 *
 * Static parts of a level (sky, far hills, background houses, the solid buildings and the
 * ground) are "baked" once into offscreen canvases when a level loads or the window
 * resizes. Moving parts (plane, wind, kites, gulls...) are drawn fresh every frame.
 */
(function () {
  'use strict';
  const U = GM.U;
  const R = {};
  const DISPLAY = "'Playpen Sans', 'Segoe Print', 'Comic Sans MS', cursive";
  const BODY = "'Lexend', 'Segoe UI', system-ui, sans-serif";
  const INK = '#34355f';

  // ---- Palettes: one per district (time of day) ------------------------------------------
  const PALETTES = [
    { // Harbour · morning
      skyTop: '#c9d9f5', skyBot: '#fbe8dc', sun: '#fff3d6', far: ['#c7dcef', '#b6d1ea'], back: ['#e6d9ec', '#dfe7f3', '#f1dcd6'],
      houses: ['#f4b9a0', '#a8d5c2', '#f6dc9b', '#fbf1e6', '#cfc1ea'], roofs: ['#e48f7b', '#8e9bd6', '#7fbfa6', '#f0a98f'],
      ground: '#e9d8c4', ground2: '#dcc6ae', sea: ['#a7c5ee', '#93b6e6', '#bcd4f4'], foam: '#fbf1e6', accent: '#e8836f', rock: '#cbbfd8', grass: '#a8d5c2',
    },
    { // Market Street · noon
      skyTop: '#b7dcf2', skyBot: '#fff4e2', sun: '#fff7da', far: ['#cbe5df', '#bcdcd3'], back: ['#efdccf', '#e2ecdc', '#f4e4c4'],
      houses: ['#f7c59f', '#b9e3c6', '#f3c1c6', '#f8e3a3', '#d6cbef'], roofs: ['#e6927e', '#7fa8d9', '#9a8fd0', '#e8a76e'],
      ground: '#ead9c6', ground2: '#dfc8b2', sea: ['#a7c5ee', '#93b6e6', '#bcd4f4'], foam: '#fbf1e6', accent: '#e8836f', rock: '#cbbfd8', grass: '#b9e3c6',
    },
    { // Clocktower Hill · golden hour
      skyTop: '#d9c4ec', skyBot: '#fde2c2', sun: '#ffe1a8', far: ['#e7c9cf', '#d8c0d9'], back: ['#f1d2c0', '#e9d6e3', '#f5dfc0'],
      houses: ['#f6b98f', '#cfe3b4', '#f2c6d3', '#f8dc9a', '#c9c3ec'], roofs: ['#d9806f', '#8d86c9', '#c98a63', '#a693d4'],
      ground: '#e8d2b9', ground2: '#d9bfa2', sea: ['#a7c5ee', '#93b6e6', '#bcd4f4'], foam: '#fbf1e6', accent: '#e07e6a', rock: '#d7c2b6', grass: '#bfdcae',
    },
    { // Lighthouse Point · blue evening
      skyTop: '#8fa2dc', skyBot: '#efcbd9', sun: '#fff1cf', far: ['#a7b3e2', '#9aa6d9'], back: ['#b9b9e3', '#c9bfe2', '#d7c4e0'],
      houses: ['#e9b3a8', '#a3cfc6', '#efd49d', '#ece3f2', '#b8b4e6'], roofs: ['#c7786f', '#6f7cc4', '#6aa99a', '#8b7fc6'],
      ground: '#d9c7d2', ground2: '#c9b4c6', sea: ['#7f95d4', '#7086cc', '#93a7de'], foam: '#e9e3f5', accent: '#f0a07f', rock: '#b9adcf', grass: '#a3cfc6',
    },
  ];

  const BOX_COLOURS = { normal: ['#e8836f', '#4fae94', '#e2ad3d'], cb: ['#E69F00', '#56B4E9', '#CC79A7'] };
  const BOX_SYMBOLS = ['★', '♥', '◆'];
  R.BOX_SYMBOLS = BOX_SYMBOLS;
  R.boxColour = (id, cb) => (cb ? BOX_COLOURS.cb : BOX_COLOURS.normal)['ABC'.indexOf(id) < 0 ? 0 : 'ABC'.indexOf(id)];
  R.boxSymbol = (id) => BOX_SYMBOLS[Math.max(0, 'ABC'.indexOf(id))];
  R.PALETTES = PALETTES;

  // ---- Canvas setup ----------------------------------------------------------------------
  let cv, ctx, dpr = 1, cw = 0, ch = 0, scale = 1, ox = 0, oy = 0;
  let grain = null, grainPattern = null, fibreCanvas = null;
  let bakedBg = null, bakedPlay = null, bakedKey = '';
  const PAD = 48; // extra width on the background layer for parallax
  R.settings = { reducedMotion: false, colourBlind: false };

  R.init = function (canvas) {
    cv = canvas;
    ctx = cv.getContext('2d', { alpha: false });
    makeGrain();
    R.resize();
  };

  R.resize = function () {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = cv.clientWidth; ch = cv.clientHeight;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    scale = Math.min(cw / GM.W, ch / GM.H);
    ox = (cw - GM.W * scale) / 2; oy = (ch - GM.H * scale) / 2;
    bakedKey = '';
  };

  /** Screen (CSS px relative to the canvas) → world units. */
  R.toWorld = function (x, y) { return { x: (x - ox) / scale, y: (y - oy) / scale }; };
  R.toScreen = function (x, y) { return { x: x * scale + ox, y: y * scale + oy }; };
  R.scale = () => scale;

  // ---- Paper grain -------------------------------------------------------------------------
  function makeGrain() {
    grain = document.createElement('canvas');
    grain.width = grain.height = 256;
    const g = grain.getContext('2d');
    const r = U.rng(7);
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = r();
      // soft speckle, mostly transparent
      const dark = v < 0.5;
      img.data[i] = dark ? 70 : 255; img.data[i + 1] = dark ? 60 : 250; img.data[i + 2] = dark ? 90 : 240;
      img.data[i + 3] = Math.floor(Math.abs(v - 0.5) * 2 * 26);
    }
    g.putImageData(img, 0, 0);
    // fibres
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(80,70,100,0.08)';
      g.lineWidth = 0.6 + r() * 0.6;
      const x = r() * 256, y = r() * 256, a = r() * Math.PI, l = 4 + r() * 14;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 3, y + Math.sin(a) * l * 0.5 + r() * 3, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    fibreCanvas = grain;
  }

  // ---- Cut-paper primitives -------------------------------------------------------------------
  /** Trace a polygon with slightly wobbly, hand-cut edges. pts = [x0,y0,x1,y1,...] (world units). */
  function cutPoly(c, pts, seed, wob) {
    const r = U.rng(seed || 1);
    wob = wob === undefined ? 1.6 : wob;
    c.beginPath();
    const n = pts.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = pts[i * 2], ay = pts[i * 2 + 1];
      const bx = pts[((i + 1) % n) * 2], by = pts[((i + 1) % n) * 2 + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.floor(len / 16));
      const nx = -(by - ay) / (len || 1), ny = (bx - ax) / (len || 1);
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const j = s === 0 ? 0 : (r() - 0.5) * 2 * wob;
        const x = ax + (bx - ax) * t + nx * j, y = ay + (by - ay) * t + ny * j;
        if (i === 0 && s === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
    }
    c.closePath();
  }

  function rectPts(x, y, w, h) { return [x, y, x + w, y, x + w, y + h, x, y + h]; }

  /** Fill a cut-paper piece with its drop shadow and grain. */
  function paper(c, pts, colour, seed, opts) {
    opts = opts || {};
    c.save();
    cutPoly(c, pts, seed, opts.wob);
    if (opts.shadow !== false) {
      c.shadowColor = opts.shadowColour || 'rgba(52, 53, 95, 0.22)';
      c.shadowBlur = opts.blur === undefined ? 10 : opts.blur;
      c.shadowOffsetX = opts.sx === undefined ? 2 : opts.sx;
      c.shadowOffsetY = opts.sy === undefined ? 5 : opts.sy;
    }
    c.fillStyle = colour;
    c.fill();
    c.shadowColor = 'transparent';
    if (opts.grain !== false && grainPattern) {
      c.clip();
      c.globalAlpha = 0.9;
      c.fillStyle = grainPattern;
      c.fill();
    }
    c.restore();
  }

  function circlePts(cx, cy, r, n) {
    const p = [];
    n = n || 18;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    return p;
  }

  /** Puffy paper cloud: a polygon traced around a row of overlapping bumps. */
  function cloudPts(cx, cy, w, h, seed) {
    const r = U.rng(seed);
    const pts = [];
    const n = 5;
    const left = cx - w / 2, base = cy + h * 0.35;
    pts.push(left + w * 0.06, base);
    for (let i = 0; i < n; i++) {
      const bx = left + w * (0.1 + 0.8 * (i + 0.5) / n);
      const rad = (w / n) * (0.62 + r() * 0.25) * (1 + 0.5 * Math.sin(((i + 0.5) / n) * Math.PI));
      const by = base - rad * 0.55;
      for (let k = 0; k <= 6; k++) {
        const a = Math.PI + (k / 6) * Math.PI;
        pts.push(bx + Math.cos(a) * rad * 0.62, by + Math.sin(a) * Math.min(rad, h * 0.8) * 0.9);
      }
    }
    pts.push(left + w * 0.94, base);
    return pts;
  }

  // ---- Baking a level ------------------------------------------------------------------------
  function bake(level, world) {
    const pal = PALETTES[level.district || 0];
    const s = scale * dpr;
    const gctx = document.createElement('canvas').getContext('2d');
    grainPattern = gctx.createPattern(fibreCanvas, 'repeat');
    if (grainPattern.setTransform && window.DOMMatrix) grainPattern.setTransform(new DOMMatrix().scale(1 / scale, 1 / scale));

    // Background: sky, sun, far hills, back houses (wider than the screen, for parallax)
    bakedBg = document.createElement('canvas');
    bakedBg.width = Math.ceil((GM.W + PAD * 2) * s); bakedBg.height = Math.ceil(GM.H * s);
    let c = bakedBg.getContext('2d');
    c.setTransform(s, 0, 0, s, PAD * s, 0);
    const sky = c.createLinearGradient(0, 0, 0, GM.H);
    sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.75, pal.skyBot); sky.addColorStop(1, pal.skyBot);
    c.fillStyle = sky; c.fillRect(-PAD, 0, GM.W + PAD * 2, GM.H);
    // sun / moon as a cut disc with a halo
    const sunX = [1300, 1240, 1180, 1320][level.district || 0], sunY = [170, 120, 260, 150][level.district || 0];
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.beginPath(); c.arc(sunX, sunY, 120, 0, Math.PI * 2); c.fill();
    paper(c, circlePts(sunX, sunY, 62, 28), pal.sun, 11, { blur: 18, sy: 3, shadowColour: 'rgba(255,240,220,0.7)' });
    if (level.district === 3) { // a crescent: overlap a sky-coloured disc
      c.fillStyle = pal.skyTop; c.globalAlpha = 0.85;
      c.beginPath(); c.arc(sunX + 26, sunY - 14, 52, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      // stars as tiny paper flecks
      const rs = U.rng(99);
      c.fillStyle = '#fff6e3';
      for (let i = 0; i < 40; i++) { const x = rs() * GM.W, y = rs() * 380; c.fillRect(x, y, 3, 3); }
    }
    // far hills
    const rr = U.rng(U.hash(level.id));
    for (let layer = 0; layer < 2; layer++) {
      const pts = [-PAD, GM.H];
      const base = 560 + layer * 70;
      for (let x = -PAD; x <= GM.W + PAD; x += 80) pts.push(x, base - Math.sin(x * 0.004 + layer * 2 + rr()) * 50 - rr() * 30);
      pts.push(GM.W + PAD, GM.H);
      paper(c, pts, pal.far[layer], 20 + layer, { blur: 14, sy: -2 });
    }
    // back houses: a faded skyline row
    let x = -PAD + rr() * 40;
    c.globalAlpha = 0.8;
    while (x < GM.W + PAD) {
      const w = 60 + rr() * 80, h = 70 + rr() * 120;
      const col = pal.back[Math.floor(rr() * pal.back.length)];
      const y = 790 - h;
      const roofH = rr() < 0.6 ? w * 0.4 : 0;
      const pts = roofH ? [x, 830, x, y, x + w / 2, y - roofH, x + w, y, x + w, 830] : rectPts(x, y, w, 830 - y);
      paper(c, pts, col, Math.floor(x), { blur: 8, sy: 3 });
      c.fillStyle = 'rgba(255,255,255,0.35)';
      for (let wy = y + 22; wy < 770; wy += 40) for (let wx = x + 14; wx < x + w - 18; wx += 28) c.fillRect(wx, wy, 10, 14);
      x += w + 10 + rr() * 60;
    }
    c.globalAlpha = 1;

    // Play layer: solids, office, ground (exactly where physics thinks they are)
    bakedPlay = document.createElement('canvas');
    bakedPlay.width = Math.ceil(GM.W * s); bakedPlay.height = Math.ceil(GM.H * s);
    c = bakedPlay.getContext('2d');
    c.setTransform(s, 0, 0, s, 0, 0);
    // ground strip (behind the sea, which is drawn live)
    const G = world.ground;
    paper(c, [0, G - 6, GM.W, G - 2, GM.W, GM.H, 0, GM.H], pal.ground, 5, { blur: 12, sy: -3 });
    c.fillStyle = pal.ground2;
    const rg = U.rng(3);
    for (let i = 0; i < 70; i++) { // cobbles / pebbles
      const px = rg() * GM.W, py = G + 14 + rg() * 50;
      c.beginPath(); c.ellipse(px, py, 8 + rg() * 8, 4 + rg() * 3, 0, 0, Math.PI * 2); c.fill();
    }
    if (level.district === 2 || level.district === 3) {
      paper(c, [0, G - 2, GM.W, G - 2, GM.W, G + 12, 0, G + 14], pal.grass, 6, { blur: 4, sy: 2 });
    }
    // letterbox posts go behind the buildings' front faces but in front of the ground
    world.boxes.forEach((b) => { b.postBottom = findBelow(world, b.x, b.y + 26); });
    for (const b of world.boxes) {
      paper(c, rectPts(b.x - 4, b.y + 14, 8, b.postBottom - b.y - 14), '#b89b86', U.hash(b.id), { blur: 4, sy: 2, wob: 0.6 });
    }
    // vents (grates) are part of the ground
    for (const v of world.vents) {
      paper(c, rectPts(v.x - v.w / 2 + 6, v.y - 14, v.w - 12, 16), '#9d8fb5', 41, { blur: 4, sy: 2 });
      c.fillStyle = 'rgba(52,53,95,0.35)';
      for (let gx = v.x - v.w / 2 + 14; gx < v.x + v.w / 2 - 12; gx += 10) c.fillRect(gx, v.y - 11, 4, 10);
    }
    world.solids.forEach((sd, i) => drawSolid(c, sd, pal, i, world));
    bakedKey = level.id + '|' + cw + 'x' + ch + '|' + dpr + '|' + (R.settings.colourBlind ? 1 : 0);
  }

  /** Find the first surface below (x, y): a solid's top, or the ground. */
  function findBelow(world, x, y) {
    for (let yy = y; yy < world.ground; yy += 4) {
      for (const s of world.solids) if (U.inPoly(x, yy, s.poly)) return yy;
    }
    return world.ground;
  }

  function drawSolid(c, s, pal, i, world) {
    const r = U.rng(U.hash(s.kind + i));
    const col = s.colour || pal.houses[i % pal.houses.length];
    const roof = pal.roofs[i % pal.roofs.length];
    const seed = 100 + i * 7;
    switch (s.kind) {
      case 'rock': case 'cliff': case 'hill': {
        paper(c, s.poly, s.kind === 'hill' ? pal.grass : pal.rock, seed, { blur: 14, wob: 3 });
        // strata strips
        c.save(); cutPoly(c, s.poly, seed, 3); c.clip();
        c.fillStyle = 'rgba(255,255,255,0.12)';
        for (let y = s.bb.y0 + 30; y < s.bb.y1; y += 46) c.fillRect(s.bb.x0, y + Math.sin(y) * 6, s.bb.x1 - s.bb.x0, 10);
        if (s.kind === 'hill' || s.kind === 'cliff') { c.fillStyle = pal.grass; c.globalAlpha = s.kind === 'cliff' ? 0.9 : 0; c.fillRect(s.bb.x0, s.bb.y0 - 4, s.bb.x1 - s.bb.x0, 18); }
        c.restore();
        return;
      }
      case 'boat': {
        paper(c, s.poly, i % 2 ? '#e48f7b' : '#8e9bd6', seed, { blur: 8 });
        c.fillStyle = '#fbf1e6'; c.fillRect(s.x + 10, s.y + 8, s.w - 20, 5);
        // little cabin
        paper(c, rectPts(s.x + s.w * 0.35, s.y - 26, s.w * 0.3, 26), '#fbf1e6', seed + 1, { blur: 5, sy: 2 });
        return;
      }
      case 'quay': case 'wall': {
        paper(c, s.poly, '#d8cbe0', seed, { blur: 12 });
        c.strokeStyle = 'rgba(52,53,95,0.12)'; c.lineWidth = 2;
        for (let y = s.y + 24; y < s.y + s.h; y += 26) {
          c.beginPath(); c.moveTo(s.x + 3, y); c.lineTo(s.x + s.w - 3, y); c.stroke();
          for (let x = s.x + ((y / 26) % 2 ? 20 : 40); x < s.x + s.w - 6; x += 40) { c.beginPath(); c.moveTo(x, y - 26); c.lineTo(x, y); c.stroke(); }
        }
        return;
      }
      case 'warehouse': {
        paper(c, s.poly, col, seed, { blur: 12 });
        // scalloped roof edge
        const pts = [s.x - 8, s.y + 16];
        for (let x = s.x - 8; x <= s.x + s.w + 8; x += 16) pts.push(x, s.y - 4 + ((x / 16) % 2 ? 0 : 6));
        pts.push(s.x + s.w + 8, s.y + 16);
        paper(c, pts, roof, seed + 1, { blur: 6, sy: 3 });
        paper(c, rectPts(s.x + s.w * 0.3, s.y + s.h - 110, s.w * 0.4, 110), shade(col, -0.12), seed + 2, { blur: 4, sy: 2 });
        windowsRow(c, s.x + 16, s.y + 40, s.w - 32, s.h - 170, seed);
        return;
      }
      case 'stall': {
        paper(c, s.poly, col, seed, { blur: 10 });
        // striped awning
        const aw = [];
        aw.push(s.x - 14, s.y + 30, s.x - 6, s.y - 4, s.x + s.w + 6, s.y - 4, s.x + s.w + 14, s.y + 30);
        paper(c, aw, '#fbf1e6', seed + 1, { blur: 6, sy: 3 });
        c.save(); cutPoly(c, aw, seed + 1); c.clip();
        c.fillStyle = pal.accent;
        for (let x = s.x - 14; x < s.x + s.w + 14; x += 36) c.fillRect(x, s.y - 6, 18, 40);
        c.restore();
        // fruit crates
        for (let k = 0; k < 3; k++) {
          const bx = s.x + 20 + k * (s.w - 40) / 3;
          paper(c, rectPts(bx, s.y + s.h - 50, (s.w - 60) / 3, 50), '#d9b48f', seed + 5 + k, { blur: 4, sy: 2 });
          c.fillStyle = ['#f08a7a', '#f6d36b', '#9dd39b'][k];
          for (let f = 0; f < 4; f++) { c.beginPath(); c.arc(bx + 12 + f * 14, s.y + s.h - 54, 7, 0, Math.PI * 2); c.fill(); }
        }
        return;
      }
      case 'mill': {
        // tapered tower + dome cap
        const t = [s.x - 8, s.y + s.h, s.x + 10, s.y, s.x + s.w - 10, s.y, s.x + s.w + 8, s.y + s.h];
        paper(c, t, '#fbf1e6', seed, { blur: 12 });
        const dome = [];
        for (let k = 0; k <= 10; k++) { const a = Math.PI + (k / 10) * Math.PI; dome.push(s.x + s.w / 2 + Math.cos(a) * s.w / 2, s.y + 4 + Math.sin(a) * s.w * 0.42); }
        paper(c, dome, roof, seed + 1, { blur: 6, sy: 3 });
        paper(c, rectPts(s.x + s.w / 2 - 14, s.y + s.h - 50, 28, 50), shade(roof, -0.1), seed + 2, { blur: 3, sy: 2 });
        paper(c, rectPts(s.x + s.w / 2 - 10, s.y + 60, 20, 26), '#cdd8f3', seed + 3, { blur: 3, sy: 2 });
        return;
      }
      case 'lighthouse': {
        paper(c, s.poly, '#fbf1e6', seed, { blur: 14 });
        c.save(); cutPoly(c, s.poly, seed); c.clip();
        c.fillStyle = pal.accent;
        for (let y = s.y + 50; y < s.y + s.h; y += 120) c.fillRect(s.x - 10, y, s.w + 20, 50);
        c.restore();
        // lamp room glow
        c.fillStyle = 'rgba(255,236,170,0.55)';
        c.beginPath(); c.arc(s.x + s.w / 2, s.y + 6, 60, 0, Math.PI * 2); c.fill();
        paper(c, rectPts(s.x + 14, s.y - 10, s.w - 28, 34), '#ffe7a6', seed + 2, { blur: 10, sy: 2, shadowColour: 'rgba(255,220,140,0.9)' });
        return;
      }
      case 'clock': {
        paper(c, s.poly, col, seed, { blur: 14 });
        const roofPts = [s.x - 10, s.y + 6, s.x + s.w / 2, s.y - (s.rh || s.w * 1.1), s.x + s.w + 10, s.y + 6];
        paper(c, roofPts, roof, seed + 1, { blur: 6, sy: 3 });
        const cx = s.x + s.w / 2, cy = s.y + 80;
        paper(c, circlePts(cx, cy, 46, 26), '#fbf1e6', seed + 2, { blur: 6, sy: 3 });
        c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - 32); c.moveTo(cx, cy); c.lineTo(cx + 20, cy + 6); c.stroke();
        c.fillStyle = INK;
        for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; c.fillRect(cx + Math.cos(a) * 37 - 2, cy + Math.sin(a) * 37 - 2, 4, 4); }
        windowsRow(c, s.x + 22, s.y + 170, s.w - 44, s.h - 260, seed);
        return;
      }
      case 'flats': {
        paper(c, s.poly, col, seed, { blur: 14 });
        paper(c, rectPts(s.x - 8, s.y - 12, s.w + 16, 20), roof, seed + 1, { blur: 6, sy: 3 });
        windowsRow(c, s.x + 20, s.y + 40, s.w - 40, s.h - 120, seed, world.windows);
        paper(c, rectPts(s.x + s.w / 2 - 22, s.y + s.h - 70, 44, 70), shade(roof, -0.1), seed + 3, { blur: 3, sy: 2 });
        return;
      }
      default: { // house, bakery, office
        const isOffice = s.kind === 'office';
        const body = isOffice ? '#f4b9a0' : col;
        paper(c, rectPts(s.x, s.y, s.w, s.h), body, seed, { blur: 14 });
        if (s.roof === 'gable' || s.roof === 'spire') {
          const rh = s.rh || (s.roof === 'gable' ? s.w * 0.45 : s.w * 1.1);
          paper(c, [s.x - 10, s.y + 8, s.x + s.w / 2, s.y - rh - 4, s.x + s.w + 10, s.y + 8], isOffice ? '#8e9bd6' : roof, seed + 1, { blur: 8, sy: 4 });
        } else if (s.roof === 'flat') {
          paper(c, rectPts(s.x - 8, s.y - 10, s.w + 16, 18), roof, seed + 1, { blur: 6, sy: 3 });
        } else if (s.roof === 'dome') {
          const d = [];
          for (let k = 0; k <= 10; k++) { const a = Math.PI + (k / 10) * Math.PI; d.push(s.x + s.w / 2 + Math.cos(a) * s.w / 2, s.y + 4 + Math.sin(a) * s.w * 0.42); }
          paper(c, d, roof, seed + 1, { blur: 6, sy: 3 });
        }
        // chimney stacks for chimneys standing on this house
        for (const chm of world.chimneys) {
          if (chm.x > s.x && chm.x < s.x + s.w) {
            const top = chm.y - 6, bottom = chm.y + 50;
            paper(c, rectPts(chm.x - 14, top, 28, bottom - top), '#c98a7a', seed + 9, { blur: 5, sy: 2 });
            paper(c, rectPts(chm.x - 18, top - 8, 36, 12), '#b5776a', seed + 10, { blur: 3, sy: 2 });
          }
        }
        // door
        const dw = Math.min(46, s.w * 0.28);
        paper(c, [s.x + s.w / 2 - dw / 2, s.y + s.h, s.x + s.w / 2 - dw / 2, s.y + s.h - 70, s.x + s.w / 2, s.y + s.h - 86, s.x + s.w / 2 + dw / 2, s.y + s.h - 70, s.x + s.w / 2 + dw / 2, s.y + s.h],
          shade(isOffice ? '#8e9bd6' : roof, -0.05), seed + 2, { blur: 4, sy: 2 });
        if (s.h > 150) windowsRow(c, s.x + 16, s.y + 26, s.w - 32, s.h - 120, seed);
        if (isOffice) {
          // sign board
          paper(c, rectPts(s.x + 14, s.y + 18, s.w - 28, 42), '#fbf1e6', seed + 4, { blur: 5, sy: 3 });
          c.fillStyle = INK; c.font = '700 22px ' + DISPLAY; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('Post Office', s.x + s.w / 2, s.y + 40);
          // roof hatch the plane flies out of
          const hx = s.x + s.w * 0.5 + 12, hy = s.y - 22;
          paper(c, rectPts(hx, hy, 34, 22), '#fbf1e6', seed + 5, { blur: 3, sy: 2 });
          c.fillStyle = 'rgba(52,53,95,0.45)'; c.fillRect(hx + 5, hy + 5, 24, 13);
        }
        if (s.kind === 'bakery') {
          paper(c, rectPts(s.x + 16, s.y + 16, s.w - 32, 36), '#fbf1e6', seed + 4, { blur: 5, sy: 3 });
          c.fillStyle = INK; c.font = '700 20px ' + DISPLAY; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('Bakery', s.x + s.w / 2, s.y + 35);
        }
      }
    }
    void r;
  }

  function windowsRow(c, x, y, w, h, seed, skip) {
    if (h < 30 || w < 30) return;
    const cols = Math.max(1, Math.floor(w / 52)), rows = Math.max(1, Math.floor(h / 80));
    const gx = w / cols, gy = h / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const wx = x + i * gx + gx / 2 - 15, wy = y + j * gy + gy / 2 - 20;
        if (skip && skip.some((win) => Math.abs(win.x - (wx + 15)) < 40 && Math.abs(win.y - (wy + 20)) < 50)) continue;
        paper(c, rectPts(wx, wy, 30, 40), '#cdd8f3', seed + i * 13 + j, { blur: 3, sy: 2, wob: 0.8 });
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(wx + 4, wy + 4, 8, 14);
      }
    }
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (v) => Math.round(U.clamp(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt, 0, 255));
    r = f(r); g = f(g); b = f(b);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  R.shade = shade;

  // ---- Effects (particles) ----------------------------------------------------------------------
  const fx = [];          // confetti, sparkles, crumple bits...
  const puffs = [];       // chimney smoke
  const drops = [];       // rain
  const skyClouds = [];   // drifting decorative clouds
  R.clearFx = function () { fx.length = 0; puffs.length = 0; drops.length = 0; };

  const CONFETTI = ['#f4b9a0', '#a8d5c2', '#b8cbef', '#f6dc9b', '#cfc1ea', '#fbf1e6'];
  R.burst = function (x, y, n, kind) {
    const lim = R.settings.reducedMotion ? Math.ceil(n / 3) : n;
    for (let i = 0; i < lim; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 220;
      fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 1 + Math.random() * 0.8, age: 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        size: kind === 'crumple' ? 7 + Math.random() * 6 : 4 + Math.random() * 5, col: kind === 'crumple' ? '#fbf1e6' : CONFETTI[i % CONFETTI.length], g: 220, kind: kind || 'confetti' });
    }
  };
  R.sparkle = function (x, y, n) {
    const lim = R.settings.reducedMotion ? 4 : n;
    for (let i = 0; i < lim; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 140;
      fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7 + Math.random() * 0.5, age: 0, rot: 0, vr: 0, size: 3 + Math.random() * 4, col: '#fff6d8', g: 0, kind: 'star' });
    }
  };
  /** A word that floats up and fades ("Delivered!", "Pegged!") */
  R.say = function (x, y, text, colour) {
    fx.push({ x, y, vx: 0, vy: -40, life: 1.6, age: 0, text, col: colour || INK, kind: 'text', g: 0, rot: 0, vr: 0 });
  };

  function updateFx(world, dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.age += dt;
      if (p.age > p.life) { fx.splice(i, 1); continue; }
      if (p.kind === 'confetti' && world) {
        const w = GM.Physics.windAt(world, p.x, p.y);
        p.vx += (w.x - p.vx) * w.weight * 2 * dt; p.vy += (w.y - p.vy) * w.weight * 2 * dt;
      }
      p.vy += p.g * dt; p.vx *= Math.exp(-1.2 * dt); p.vy *= Math.exp(-0.6 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }

  // ---- Per-frame drawing -----------------------------------------------------------------------
  let lastConfettiT = 0;

  /**
   * Draw a frame. state: { level, world, clock, dt, cursor, hidePlane }
   */
  R.draw = function (state) {
    const level = state.level, world = state.world, dt = state.dt || 0;
    const pal = PALETTES[level.district || 0];
    if (cw !== cv.clientWidth || ch !== cv.clientHeight) R.resize();
    if (!cw || !ch) return; // hidden or not laid out yet
    const key = level.id + '|' + cw + 'x' + ch + '|' + dpr + '|' + (R.settings.colourBlind ? 1 : 0);
    if (bakedKey !== key || state.rebake) bake(level, world);

    const t = world.clock;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // letterbox margins: extend sky and ground
    ctx.fillStyle = pal.skyTop; ctx.fillRect(0, 0, cw, ch * 0.6);
    ctx.fillStyle = pal.skyBot; ctx.fillRect(0, ch * 0.3, cw, ch);
    ctx.fillStyle = pal.ground; ctx.fillRect(0, oy + world.ground * scale, cw, ch);

    // parallax from the plane position (or the cursor), gentle and slow
    const focus = world.plane && !world.plane.dead ? world.plane : (state.cursor || { x: GM.W / 2, y: GM.H / 2 });
    const mot = R.settings.reducedMotion ? 0 : 1;
    R._px = U.lerp(R._px || 0, ((focus.x - GM.W / 2) / (GM.W / 2)) * mot, Math.min(1, dt * 1.5));
    const par = R._px;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(bakedBg, 0, 0, bakedBg.width, bakedBg.height, ox - (PAD + par * -PAD * 0.6) * scale, oy, (GM.W + PAD * 2) * scale, GM.H * scale);

    // world transform
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    drawSkyClouds(pal, t, par, dt);
    if (level.sea) drawSea(level, world, pal, t);
    ctx.drawImage(bakedPlay, 0, 0, GM.W, GM.H);
    if (level.sea) drawSeaFront(level, world, pal, t);

    drawVents(world, t);
    drawGusts(world, t);
    drawWindows(world, t);
    drawLines(world, t);
    drawBunting(world, t, pal);
    drawMills(world, t);
    if (state.guide) drawGuide(world, t);
    drawBoxes(world, t, state);
    drawPostcard(world, t);
    drawKites(world, t);
    drawGulls(world, t);
    drawSmoke(world, dt, t);
    drawWind(world, t, dt);
    if (!state.hidePlane) drawPlane(world, t, state);
    drawClouds(world, dt, t);
    updateFx(world, dt);
    drawFx();
    if (state.cursor && state.cursor.show) drawCursor(state.cursor, world, t);

    // gentle paper grain over the whole scene
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!grain.pat) grain.pat = ctx.createPattern(grain, 'repeat');
    ctx.globalAlpha = 0.55; ctx.fillStyle = grain.pat; ctx.fillRect(0, 0, cw, ch); ctx.globalAlpha = 1;
  };

  function drawSkyClouds(pal, t, par, dt) {
    if (!skyClouds.length) {
      for (let i = 0; i < 5; i++) skyClouds.push({ x: i * 360 + Math.random() * 100, y: 80 + Math.random() * 200, w: 140 + Math.random() * 120, sp: 6 + Math.random() * 8, seed: i + 1 });
    }
    for (const c of skyClouds) {
      if (!R.settings.reducedMotion) c.x += c.sp * dt;
      if (c.x - c.w > GM.W + 60) c.x = -c.w - 40;
      ctx.save(); ctx.translate(par * -18, 0);
      cutPoly(ctx, cloudPts(c.x, c.y, c.w, c.w * 0.38, c.seed), c.seed, 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fill();
      ctx.restore();
    }
  }

  function drawSea(level, world, pal, t) {
    const x0 = level.seaFrom || 0, x1 = level.seaTo || GM.W, G = world.ground;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(x0, GM.H);
      const base = G - 26 + k * 16, amp = 6;
      for (let x = x0; x <= x1; x += 20) ctx.lineTo(x, base + Math.sin(x * 0.03 + t * (1.2 + k * 0.4) + k) * amp);
      ctx.lineTo(x1, GM.H); ctx.closePath();
      ctx.fillStyle = pal.sea[k]; ctx.fill();
    }
  }
  function drawSeaFront(level, world, pal, t) {
    const x0 = level.seaFrom || 0, x1 = level.seaTo || GM.W, G = world.ground;
    ctx.save();
    ctx.shadowColor = 'rgba(52,53,95,0.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = -3;
    ctx.beginPath(); ctx.moveTo(x0, GM.H);
    for (let x = x0; x <= x1; x += 16) ctx.lineTo(x, G + 6 + Math.sin(x * 0.045 - t * 1.6) * 5);
    ctx.lineTo(x1, GM.H); ctx.closePath();
    ctx.fillStyle = pal.sea[2]; ctx.fill();
    ctx.restore();
    ctx.fillStyle = pal.foam;
    for (let x = x0 + 20; x < x1; x += 70) {
      const y = G + 4 + Math.sin(x * 0.045 - t * 1.6) * 5;
      ctx.beginPath(); ctx.ellipse(x + Math.sin(t + x) * 6, y, 14, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawVents(world, t) {
    for (const v of world.vents) {
      ctx.save();
      const g = ctx.createLinearGradient(0, v.y, 0, v.y - v.h);
      g.addColorStop(0, 'rgba(255, 214, 170, 0.45)'); g.addColorStop(1, 'rgba(255, 214, 170, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(v.x - v.w / 2, v.y - v.h, v.w, v.h);
      ctx.strokeStyle = 'rgba(255, 246, 228, 0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      const n = 4;
      for (let i = 0; i < n; i++) {
        const ph = ((t * 0.5 + i / n) % 1);
        const y = v.y - 20 - ph * (v.h - 40);
        const x = v.x - v.w / 3 + (i % 2) * (v.w / 3) + 8;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) ctx.lineTo(x + Math.sin(k * 1.4 + t * 3) * 6, y - k * 10);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawGusts(world, t) {
    for (const g of world.gusts) {
      ctx.save();
      // a windsock on the zone's upwind edge shows when it's blowing
      const sx = g.dx > 0 ? g.x + 10 : g.x + g.w - 10, sy = g.y + 10;
      ctx.strokeStyle = '#8c7fb0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + 70); ctx.stroke();
      const len = 26 + g.pulse * 40, droop = (1 - g.pulse) * 26;
      ctx.fillStyle = '#f4b9a0';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + g.dx * len, sy + 6 + droop); ctx.lineTo(sx + g.dx * len, sy + 12 + droop); ctx.lineTo(sx, sy + 20); ctx.closePath(); ctx.fill();
      // streamers
      if (g.pulse > 0.02) {
        ctx.globalAlpha = g.pulse * 0.7;
        ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const y = g.y + 20 + (i / 7) * (g.h - 40);
          const ph = ((t * 0.6 + i * 0.37) % 1);
          const x = g.dx > 0 ? g.x + ph * g.w : g.x + g.w - ph * g.w;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) ctx.lineTo(x - g.dx * k * 12, y + Math.sin(k * 0.8 + t * 4 + i) * 4 + g.dy * k * 12);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawWindows(world, t) {
    for (const w of world.windows) {
      const a = w.amount;
      ctx.save();
      // frame
      ctx.fillStyle = '#fbf1e6';
      ctx.shadowColor = 'rgba(52,53,95,0.25)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
      ctx.fillRect(w.x - 30, w.y - 36, 60, 72);
      ctx.shadowColor = 'transparent';
      // inside (dark when open)
      ctx.fillStyle = a > 0.05 ? '#5a5b8a' : '#cdd8f3';
      ctx.fillRect(w.x - 24, w.y - 30, 48, 60);
      if (a > 0.05) {
        // a flappy curtain and swirls being sucked in
        ctx.fillStyle = '#f3c1c6';
        ctx.beginPath(); ctx.moveTo(w.x - 24, w.y - 30);
        ctx.quadraticCurveTo(w.x - 6 + Math.sin(t * 6) * 6, w.y, w.x - 18, w.y + 30); ctx.lineTo(w.x - 24, w.y + 30); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.5;
        for (let k = 0; k < 3; k++) {
          const ph = ((t * 0.8 + k / 3) % 1), rad = (1 - ph) * w.r * 0.6 + 26;
          ctx.globalAlpha = a * ph * 0.8;
          ctx.beginPath(); ctx.arc(w.x, w.y, rad, t * 2 + k * 2, t * 2 + k * 2 + 1.2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (R.settings.colourBlind) { ctx.fillStyle = '#fff'; ctx.font = '700 26px ' + BODY; ctx.textAlign = 'center'; ctx.fillText('!', w.x, w.y + 10); }
      }
      // shutters swing open (scale on x)
      const sw = 24 * (1 - a * 0.85);
      ctx.fillStyle = '#7fbfa6';
      ctx.fillRect(w.x - 24 - (24 - sw) * 0.9, w.y - 30, sw, 60);
      ctx.fillRect(w.x + 24 - sw + (24 - sw) * 0.9, w.y - 30, sw, 60);
      ctx.restore();
    }
  }

  const CLOTHES = ['#f4b9a0', '#b8cbef', '#f6dc9b', '#a8d5c2', '#cfc1ea'];
  function drawLines(world, t) {
    for (const l of world.lines) {
      const wob = l.wobble || 0;
      ctx.save();
      ctx.strokeStyle = '#7a6f99'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      l.pts.forEach((p, i) => { const y = p.y + Math.sin(i / l.pts.length * Math.PI) * Math.sin(t * 18) * wob * 8; i ? ctx.lineTo(p.x, y) : ctx.moveTo(p.x, y); });
      ctx.stroke();
      // clothes hanging on pegs
      for (let i = 2; i < l.pts.length - 2; i += 4) {
        const p = l.pts[i], sway = Math.sin(t * 2 + i) * 4 + Math.sin(t * 18) * wob * 6;
        const col = CLOTHES[(i + Math.floor(l.x1)) % CLOTHES.length];
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(sway * 0.02);
        ctx.shadowColor = 'rgba(52,53,95,0.2)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 3;
        ctx.fillStyle = col;
        const kind = (i / 4) % 3;
        if (kind < 1) { ctx.fillRect(-12, 0, 24, 30); ctx.fillRect(-18, 0, 36, 10); }          // shirt
        else if (kind < 2) { ctx.fillRect(-5, 0, 10, 22); ctx.fillRect(-5, 16, 16, 8); }        // sock
        else { ctx.fillRect(-14, 0, 28, 24); }                                                   // towel
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#d9b48f'; ctx.fillRect(-2, -5, 4, 9);                                   // peg
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function drawBunting(world, t, pal) {
    const cols = ['#f4b9a0', '#a8d5c2', '#f6dc9b', '#b8cbef', '#f3c1c6'];
    for (const l of world.bunting) {
      ctx.save();
      ctx.strokeStyle = '#7a6f99'; ctx.lineWidth = 2.5;
      ctx.beginPath(); l.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      for (let i = 0; i < l.pts.length - 1; i++) {
        const a = l.pts[i], b = l.pts[i + 1];
        const mx = (a.x + b.x) / 2, flap = Math.sin(t * 4 + i) * 3;
        ctx.fillStyle = cols[i % cols.length];
        ctx.shadowColor = 'rgba(52,53,95,0.18)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2;
        ctx.beginPath(); ctx.moveTo(a.x + 2, a.y); ctx.lineTo(b.x - 2, b.y); ctx.lineTo(mx + flap, (a.y + b.y) / 2 + 22); ctx.closePath(); ctx.fill();
      }
      // a little arrow shows the slide direction when it only goes one way
      if (l.dir) {
        const e = l.dir > 0 ? l.pts[l.pts.length - 1] : l.pts[0];
        ctx.fillStyle = '#fbf1e6'; ctx.font = '700 20px ' + BODY; ctx.textAlign = 'center';
        ctx.fillText(l.dir > 0 ? '➜' : '⬅', e.x - l.dir * 20, e.y - 12);
      }
      ctx.restore();
    }
    void pal;
  }

  function drawMills(world, t) {
    for (const m of world.mills) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rot);
      for (let b = 0; b < 4; b++) {
        ctx.save(); ctx.rotate((b * Math.PI) / 2);
        ctx.shadowColor = 'rgba(52,53,95,0.22)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#b39b86'; ctx.fillRect(0, -4, m.r, 8);
        ctx.fillStyle = 'rgba(251, 241, 230, 0.95)'; ctx.fillRect(m.r * 0.22, 4, m.r * 0.76, 26);
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(122,111,153,0.6)'; ctx.lineWidth = 1.5;
        for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(m.r * 0.22 + (k * m.r * 0.76) / 5, 4); ctx.lineTo(m.r * 0.22 + (k * m.r * 0.76) / 5, 30); ctx.stroke(); }
        ctx.restore();
      }
      ctx.fillStyle = '#8e9bd6'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      void t;
    }
  }

  /** Tutorial: a dotted chalk hint from the roof hatch to the letterbox. */
  function drawGuide(world, t) {
    const s = world.level.spawn, b = world.currentBox();
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.setLineDash([2, 18]); ctx.lineDashOffset = R.settings.reducedMotion ? 0 : -t * 40;
    ctx.beginPath(); ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo((s.x + b.x) / 2, Math.min(s.y, b.y) - 160, b.x - 30, b.y - 10);
    ctx.stroke();
    ctx.restore();
  }

  function drawBoxes(world, t, state) {
    const cur = world.currentBox();
    const cb = R.settings.colourBlind;
    for (const b of world.boxes) {
      const isCur = b === cur && !world.done;
      const col = R.boxColour(b.id, cb);
      const bob = isCur && !R.settings.reducedMotion ? Math.sin(t * 3) * 2 : 0;
      ctx.save();
      ctx.translate(b.x, b.y + bob);
      // glow ring for the current target
      if (isCur) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4; ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t * 20;
        ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      // box body: a rounded paper box with a dark slot
      ctx.shadowColor = 'rgba(52,53,95,0.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
      ctx.fillStyle = col;
      roundRect(ctx, -26, -18, 52, 38, 10); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = shade(col, 0.25); roundRect(ctx, -26, -18, 52, 10, 8); ctx.fill();
      ctx.fillStyle = INK; roundRect(ctx, -15, -4, 30, 6, 3); ctx.fill();
      // flag: up and waving when this box is waiting for the current letter
      ctx.save(); ctx.translate(26, -6);
      ctx.rotate(isCur ? -Math.PI / 2 + Math.sin(t * 5) * 0.1 : 0);
      ctx.fillStyle = '#fbf1e6'; ctx.fillRect(0, -2, 26, 4); ctx.fillRect(18, -2, 10, 12);
      ctx.restore();
      // symbol
      ctx.fillStyle = '#fff'; ctx.font = (cb ? '700 22px ' : '700 16px ') + BODY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(R.boxSymbol(b.id), 0, 12);
      // name tag
      if (isCur || state.showNames) {
        ctx.font = '600 17px ' + DISPLAY;
        const label = (cb ? b.id + ' · ' : '') + (b.who || '');
        const tw = ctx.measureText(label).width + 18;
        ctx.fillStyle = 'rgba(251,241,230,0.95)'; roundRect(ctx, -tw / 2, -54, tw, 26, 8); ctx.fill();
        ctx.fillStyle = INK; ctx.fillText(label, 0, -40);
      }
      if (b.flag > 0) { ctx.globalAlpha = b.flag; ctx.font = '700 26px ' + BODY; ctx.fillStyle = INK; ctx.fillText('?', 34, -30); }
      ctx.restore();
    }
  }

  function drawPostcard(world, t) {
    const pc = world.postcard;
    if (!pc || pc.got) return;
    ctx.save();
    ctx.translate(pc.x, pc.y + Math.sin(t * 2) * 3);
    ctx.rotate(Math.sin(t * 1.5) * 0.12);
    ctx.shadowColor = 'rgba(52,53,95,0.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#fbf1e6'; ctx.fillRect(-20, -14, 40, 28);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#f4b9a0'; ctx.fillRect(6, -10, 10, 12);
    ctx.strokeStyle = 'rgba(52,53,95,0.4)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-15, -4 + k * 6); ctx.lineTo(2, -4 + k * 6); ctx.stroke(); }
    ctx.restore();
    if (!R.settings.reducedMotion && Math.random() < 0.03) R.sparkle(pc.x + (Math.random() - 0.5) * 30, pc.y + (Math.random() - 0.5) * 20, 1);
  }

  const KITE_COLS = [['#f4b9a0', '#f6dc9b'], ['#a8d5c2', '#b8cbef'], ['#cfc1ea', '#f3c1c6']];
  function drawKites(world, t) {
    world.kites.forEach((k, i) => {
      const [c1, c2] = KITE_COLS[i % KITE_COLS.length];
      const squash = k.hit > 0 ? 1 + Math.sin(k.hit * 30) * 0.15 : 1;
      // string down to the ground
      ctx.strokeStyle = 'rgba(122,111,153,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(k.x, k.y + 34); ctx.quadraticCurveTo(k.x - 40, (k.y + world.ground) / 2, k.cx - 60, world.ground); ctx.stroke();
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(Math.sin(t * 1.3 + i) * 0.12); ctx.scale(squash, 1 / squash);
      ctx.shadowColor = 'rgba(52,53,95,0.25)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 5;
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(30, -4); ctx.lineTo(0, 40); ctx.lineTo(-30, -4); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(30, -4); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(-30, -4); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(122,111,153,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(0, 40); ctx.moveTo(-30, -4); ctx.lineTo(30, -4); ctx.stroke();
      // tail with bows
      ctx.strokeStyle = 'rgba(122,111,153,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 40);
      for (let s = 1; s <= 5; s++) ctx.lineTo(Math.sin(t * 3 + s) * 10, 40 + s * 14);
      ctx.stroke();
      for (let s = 1; s <= 4; s++) {
        const bx = Math.sin(t * 3 + s) * 10, by = 40 + s * 14;
        ctx.fillStyle = s % 2 ? c2 : c1;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 8, by - 5); ctx.lineTo(bx - 8, by + 5); ctx.closePath();
        ctx.moveTo(bx, by); ctx.lineTo(bx + 8, by - 5); ctx.lineTo(bx + 8, by + 5); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawGulls(world, t) {
    world.gulls.forEach((g, i) => {
      const flap = Math.sin(t * (g.hit > 0 ? 22 : 7) + i);
      ctx.save(); ctx.translate(g.x, g.yy); ctx.scale(g.dir, 1);
      ctx.shadowColor = 'rgba(52,53,95,0.25)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#fbfaf6';
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(20, -6, 9, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = 'transparent';
      // wings
      ctx.fillStyle = '#d8dcef';
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-20, -4 - flap * 26); ctx.lineTo(8, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c4c9e4';
      ctx.beginPath(); ctx.moveTo(-2, -2); ctx.lineTo(-12, -2 - flap * 20 + 8); ctx.lineTo(10, -4); ctx.closePath(); ctx.fill();
      // beak and eye
      ctx.fillStyle = '#f6c56b'; ctx.beginPath(); ctx.moveTo(28, -6); ctx.lineTo(38, -3); ctx.lineTo(28, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(22, -8, 2, 0, Math.PI * 2); ctx.fill();
      if (g.hit > 0.5) { ctx.font = '700 18px ' + BODY; ctx.fillText('!', 18, -24); }
      ctx.restore();
    });
  }

  function drawSmoke(world, dt, t) {
    for (const c of world.chimneys) {
      c._acc = (c._acc || 0) + dt * (c.active ? 7 : 0.6);
      while (c._acc > 1) {
        c._acc -= 1;
        puffs.push({ x: c.x + (Math.random() - 0.5) * 10, y: c.y - 8, r: 10 + Math.random() * 8, age: 0, life: 2.4, vx: (Math.random() - 0.5) * 30, vy: -100 - Math.random() * 40 });
      }
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age > p.life) { puffs.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(t * 3 + p.y * 0.03) * 30) * dt; p.y += p.vy * dt; p.r += 14 * dt;
      ctx.globalAlpha = 0.65 * (1 - p.age / p.life);
      ctx.fillStyle = '#e8e3ef';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbf8f4';
      ctx.beginPath(); ctx.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawClouds(world, dt, t) {
    world.clouds.forEach((c, i) => {
      // rain first, behind the cloud
      if (!R.settings.reducedMotion || Math.random() < 0.3) {
        for (let k = 0; k < 3; k++) drops.push({ x: c.x + (Math.random() - 0.5) * (c.w - 40), y: c.y + 20, vy: 520 + Math.random() * 120 });
      }
      ctx.save();
      cutPoly(ctx, cloudPts(c.x, c.y, c.w, c.w * 0.45, 7 + i), 7 + i, 1.5);
      ctx.shadowColor = 'rgba(52,53,95,0.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#b3b1cf'; ctx.fill();
      ctx.shadowColor = 'transparent';
      if (R.settings.colourBlind) {
        ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
        for (let x = c.x - c.w; x < c.x + c.w; x += 14) { ctx.beginPath(); ctx.moveTo(x, c.y + 40); ctx.lineTo(x + 50, c.y - 60); ctx.stroke(); }
      }
      ctx.restore();
      ctx.save();
      cutPoly(ctx, cloudPts(c.x - 10, c.y - 10, c.w * 0.75, c.w * 0.3, 17 + i), 17 + i, 1.2);
      ctx.fillStyle = '#c9c7df'; ctx.fill();
      ctx.restore();
    });
    ctx.strokeStyle = 'rgba(96, 110, 190, 0.55)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.y += d.vy * dt;
      if (d.y > world.ground) { drops.splice(i, 1); continue; }
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 2, d.y + 12);
    }
    ctx.stroke();
    void t;
  }

  // ---- Wind: soft chalky swirls with drifting paper confetti -------------------------------------
  const WIND_TINTS = ['#fffaf2', '#fde9e0', '#e6f3ee', '#e8eefb'];
  function drawWind(world, t, dt) {
    const segs = world.segs;
    if (!segs.length) return;
    const P = GM.Physics;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // three passes: a wide soft haze, a chalky body, and a flowing dashed core
    const passes = [
      { w: 34, a: 0.16, col: '#ffffff' },
      { w: 12, a: 0.55, col: null },
      { w: 4, a: 0.85, col: '#ffffff', dash: true },
    ];
    for (const pass of passes) {
      if (pass.dash && !R.settings.reducedMotion) { ctx.setLineDash([16, 22]); ctx.lineDashOffset = -t * 120; } else ctx.setLineDash([]);
      ctx.lineWidth = pass.w;
      let prev = null;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const age = world.clock - s.born;
        const f = age > P.T.STREAK_LIFE - P.T.STREAK_FADE ? Math.max(0, (P.T.STREAK_LIFE - age) / P.T.STREAK_FADE) : 1;
        const grow = Math.min(1, age * 6); // fresh wind blooms out
        ctx.globalAlpha = pass.a * f;
        ctx.strokeStyle = pass.col || WIND_TINTS[Math.floor(s.born * 3) % WIND_TINTS.length];
        ctx.lineWidth = pass.w * (0.6 + 0.4 * grow);
        ctx.beginPath();
        if (prev && Math.abs(prev.bx - s.ax) < 0.5 && Math.abs(prev.by - s.ay) < 0.5) ctx.moveTo(prev.ax, prev.ay), ctx.lineTo(s.ax, s.ay);
        else ctx.moveTo(s.ax, s.ay);
        ctx.lineTo(s.bx, s.by);
        ctx.stroke();
        prev = s;
      }
    }
    ctx.setLineDash([]);
    // chalky swirls curling off the streak every so often
    ctx.lineWidth = 3;
    for (let i = 0; i < segs.length; i += 6) {
      const s = segs[i];
      const age = world.clock - s.born;
      const f = age > P.T.STREAK_LIFE - P.T.STREAK_FADE ? Math.max(0, (P.T.STREAK_LIFE - age) / P.T.STREAK_FADE) : 1;
      const side = (i / 6) % 2 ? 1 : -1;
      const cx = s.ax - s.uy * 20 * side, cy = s.ay + s.ux * 20 * side;
      const a0 = Math.atan2(s.uy, s.ux) + (R.settings.reducedMotion ? 0 : t * 2 * side);
      ctx.globalAlpha = 0.7 * f;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      for (let k = 0; k < 14; k++) {
        const a = a0 + k * 0.42 * side, rad = 13 - k * 0.8;
        ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      ctx.stroke();
    }
    ctx.restore();
    // confetti from fresh wind
    if (!R.settings.reducedMotion && world.drawing && world.clock - lastConfettiT > 0.05) {
      lastConfettiT = world.clock;
      const s = segs[segs.length - 1];
      fx.push({ x: s.bx, y: s.by, vx: s.ux * 200, vy: s.uy * 200, life: 2.2, age: 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10,
        size: 4 + Math.random() * 4, col: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], g: 30, kind: 'confetti' });
    }
    void dt;
  }

  // ---- The paper plane ------------------------------------------------------------------------------
  function drawPlane(world, t, state) {
    const p = world.plane;
    if (!p) { drawWaitingPlane(world, t); return; }
    if (p.dead) {
      if (p.delivered) return;
      // a crumpled ball of paper bouncing down
      if (p.deadT < 1.1) {
        ctx.save(); ctx.translate(p.x, p.y + Math.min(p.deadT * 60, 30)); ctx.rotate(p.deadT * 6);
        ctx.fillStyle = '#fbf1e6'; ctx.shadowColor = 'rgba(52,53,95,0.3)'; ctx.shadowBlur = 5;
        cutPoly(ctx, circlePts(0, 0, 12, 9), 5, 3); ctx.fill();
        ctx.restore();
      }
      return;
    }
    // chalky trail
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.setLineDash([4, 10]);
    ctx.beginPath(); p.trail.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.restore();

    const letterId = GM.Physics.currentLetter(world);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const flip = Math.cos(p.angle) < 0 ? -1 : 1;
    ctx.scale(1.15, 1.15 * flip);
    const wet = p.soggy;
    const top = mix('#fffdf8', '#b9c4e6', wet), under = mix('#e9e1f0', '#9aa6d4', wet);
    ctx.shadowColor = 'rgba(52,53,95,0.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 6;
    // lower wing
    ctx.fillStyle = under;
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-20, 4); ctx.lineTo(-14, 12); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent';
    // the letter tucked under the plane
    ctx.fillStyle = R.boxColour(letterId, R.settings.colourBlind);
    ctx.fillRect(-10, 4, 18, 11);
    ctx.fillStyle = '#fff'; ctx.font = '700 9px ' + BODY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(R.boxSymbol(letterId), -1, 10);
    // upper wing
    ctx.fillStyle = top;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-22, -14); ctx.lineTo(-12, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(122,111,153,0.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-12, 2); ctx.stroke();
    ctx.restore();
    // drips when soggy
    if (wet > 0.15 && Math.random() < wet * 0.4) fx.push({ x: p.x, y: p.y + 6, vx: 0, vy: 60, life: 0.6, age: 0, rot: 0, vr: 0, size: 3, col: '#9fb2e6', g: 500, kind: 'drop' });
    if (p.snag) { ctx.fillStyle = '#d9b48f'; ctx.fillRect(p.x - 3, p.y - 12, 6, 12); }
    void t; void state;
  }

  function drawWaitingPlane(world, t) {
    // before launch the plane peeks out of the post office's roof hatch
    const s = world.level.spawn;
    ctx.save(); ctx.translate(s.x - 20, s.y + 60 + Math.sin(t * 3) * 3); ctx.rotate(-0.5);
    ctx.fillStyle = '#fffdf8'; ctx.shadowColor = 'rgba(52,53,95,0.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 4;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-22, -14); ctx.lineTo(-12, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(U.lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
    const g = Math.round(U.lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
    const bl = Math.round(U.lerp(pa & 255, pb & 255, t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function drawFx() {
    for (const p of fx) {
      const a = 1 - p.age / p.life;
      ctx.globalAlpha = Math.min(1, a * 1.5);
      if (p.kind === 'text') {
        ctx.font = '700 28px ' + DISPLAY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(251,241,230,0.9)'; ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.col; ctx.fillText(p.text, p.x, p.y);
        continue;
      }
      ctx.fillStyle = p.col;
      if (p.kind === 'star') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.age * 3);
        ctx.fillRect(-p.size / 2, -1, p.size, 2); ctx.fillRect(-1, -p.size / 2, 2, p.size); ctx.restore();
      } else if (p.kind === 'drop') {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.rot * 1.7));
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** The keyboard breeze cursor (and a soft ring under a finger or mouse while drawing). */
  function drawCursor(c, world, t) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 8]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.arc(0, 0, c.blowing ? 26 : 20, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    void world;
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // ---- Small standalone drawings used by the menus -----------------------------------------------
  /** Draw a mini paper plane into any 2D context (for menu decoration). */
  R.miniPlane = function (c, x, y, sizeScale, angle) {
    c.save(); c.translate(x, y); c.rotate(angle || 0); c.scale(sizeScale, sizeScale);
    c.shadowColor = 'rgba(52,53,95,0.3)'; c.shadowBlur = 6; c.shadowOffsetY = 4;
    c.fillStyle = '#e9e1f0'; c.beginPath(); c.moveTo(24, 0); c.lineTo(-20, 4); c.lineTo(-14, 12); c.closePath(); c.fill();
    c.fillStyle = '#fffdf8'; c.beginPath(); c.moveTo(26, 0); c.lineTo(-22, -14); c.lineTo(-12, 2); c.closePath(); c.fill();
    c.restore();
  };
  R.paper = paper; R.cutPoly = cutPoly; R.cloudPts = cloudPts; R.circlePts = circlePts; R.rectPts = rectPts;
  R.makeGrainPattern = function (c) { return c.createPattern(grain, 'repeat'); };
  R.FONTS = { DISPLAY, BODY, INK };

  GM.Render = R;
})();
