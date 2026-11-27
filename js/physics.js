/* Gustmail · physics.js
 * The world simulation: the paper plane, the wind streaks you paint, and every
 * obstacle and helper in a level. Pure logic with no drawing, so it can also run
 * in Node (tools/check-levels.js flies every level with a bot to prove it can be done).
 *
 * World units: the playfield is 1600 × 900. Time is in seconds. The world steps at a
 * fixed 120 Hz; render.js interpolates nothing, it just draws the latest state.
 *
 * The world reports things that happened (deliveries, bumps, crashes...) as events
 * in world.events, which game.js drains each frame for sound, particles and the HUD.
 */
(function () {
  'use strict';
  const U = GM.U;

  // ---- Tuning -------------------------------------------------------------------
  const T = {
    STEP: 1 / 120,
    GRAVITY: 175,          // downward pull on a dry plane
    LIFT: 0.72,            // fraction of gravity cancelled by gliding at speed
    LIFT_SPEED: 260,       // speed at which lift is full
    DRAG: 0.3,             // gentle air drag (per second)
    MAX_SPEED: 720,
    WIND_SPEED: 430,       // how fast a fresh wind streak carries the plane
    WIND_GRIP: 3.4,        // how quickly the plane takes on the wind's velocity
    WIND_RADIUS: 66,       // how wide a streak's influence is, either side
    STREAK_LIFE: 4.2,      // seconds a streak lasts
    STREAK_FADE: 1.5,      // last seconds of that, spent fading out
    SEG_MAX: 22,           // longest single streak segment
    BREATH_MAX: 100,
    BREATH_PER_PX: 1 / 24, // so a full cloud paints about 2400 px of wind
    BREATH_REGEN: 7,       // per second, after a short rest
    BREATH_REST: 0.7,
    PLANE_R: 9,
    BOX_R: 44,
    CRUMPLES: 5,           // crashes allowed before "out of envelopes"
  };

  // ---- Solids: build collision polygons from simple level shapes ------------------
  function solidPoly(s) {
    if (s.poly) return s.poly.slice();
    const x = s.x, y = s.y, w = s.w, h = s.h; // x,y = top-left of the wall block
    const p = [];
    switch (s.roof) {
      case 'gable': {
        const rh = s.rh || w * 0.45;
        p.push(x, y + h, x, y, x + w / 2, y - rh, x + w, y, x + w, y + h);
        break;
      }
      case 'spire': {
        const rh = s.rh || w * 1.1;
        p.push(x, y + h, x, y, x + w / 2, y - rh, x + w, y, x + w, y + h);
        break;
      }
      case 'dome': {
        p.push(x, y + h);
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI + (i / 8) * Math.PI;
          p.push(x + w / 2 + Math.cos(a) * w / 2, y + Math.sin(a) * w * 0.42);
        }
        p.push(x + w, y + h);
        break;
      }
      case 'hull': {
        p.push(x + w * 0.12, y + h, x, y, x + w, y, x + w * 0.88, y + h);
        break;
      }
      case 'slope': { // a hillside rising to the right (or left when s.flip)
        if (s.flip) p.push(x, y + h, x, y, x + w, y + h);
        else p.push(x, y + h, x + w, y, x + w, y + h);
        break;
      }
      default:
        p.push(x, y + h, x, y, x + w, y, x + w, y + h);
    }
    return p;
  }

  /** Nearest point on a polygon's edges to (px,py), with the outward normal there. */
  function polyNearest(px, py, poly) {
    let best = null;
    for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
      const c = U.closestOnSeg(px, py, poly[j], poly[j + 1], poly[i], poly[i + 1]);
      if (!best || c.d < best.d) best = c;
    }
    let nx = px - best.x, ny = py - best.y;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    if (U.inPoly(px, py, poly)) { nx = -nx; ny = -ny; }
    best.nx = nx; best.ny = ny;
    return best;
  }

  function bbox(poly) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < poly.length; i += 2) {
      x0 = Math.min(x0, poly[i]); x1 = Math.max(x1, poly[i]);
      y0 = Math.min(y0, poly[i + 1]); y1 = Math.max(y1, poly[i + 1]);
    }
    return { x0, y0, x1, y1 };
  }

  // ---- World ------------------------------------------------------------------------
  /**
   * Create a running world for a level.
   * opts.freeFly: no crashes, endless breath, endless letters.
   */
  function createWorld(level, opts) {
    opts = opts || {};
    const w = {
      level, opts, T,
      t: 0,                 // time since the first launch
      clock: 0,             // time since the world was made (drives animation)
      started: false,
      holdLaunch: !!opts.holdLaunch,
      plane: null,
      relaunchIn: 0.8,
      letterIdx: 0,
      delivered: 0,
      crumples: 0,
      breath: T.BREATH_MAX,
      breathUsed: 0,
      restTimer: 0,
      drawing: false,
      segs: [],
      postcard: level.postcard ? { x: level.postcard.x, y: level.postcard.y, got: false } : null,
      done: false,
      failed: false,
      events: [],
      ground: level.ground || 830,
    };

    w.solids = (level.solids || []).map((s) => {
      const poly = solidPoly(s);
      return Object.assign({}, s, { poly, bb: bbox(poly) });
    });
    w.boxes = (level.boxes || []).map((b) => Object.assign({ flag: 0 }, b));
    w.kites = (level.kites || []).map((k, i) => Object.assign({ r: 34, amp: 26, speed: 0.9, phase: i * 1.7, cx: k.x, cy: k.y, hit: 0 }, k));
    w.gulls = (level.gulls || []).map((g, i) => Object.assign({ r: 26, speed: 70, amp: 18, phase: i * 2.1, x: g.x1, y: g.y, dir: 1, hit: 0 }, g));
    w.lines = (level.lines || []).map((l) => Object.assign({ pts: U.sagPoints(l.x1, l.y1, l.x2, l.y2, l.sag || 30, 18), wobble: 0, ignore: 0 }, l));
    w.bunting = (level.bunting || []).map((l) => Object.assign({ pts: U.sagPoints(l.x1, l.y1, l.x2, l.y2, l.sag || 40, 22), ignore: 0 }, l));
    w.chimneys = (level.chimneys || []).map((c, i) => Object.assign({ period: 2.6, on: 1.6, phase: i * 0.9, height: 280, puff: 0 }, c));
    w.windows = (level.windows || []).map((c, i) => Object.assign({ open: 2.5, shut: 2.5, phase: i * 1.3, r: 150, isOpen: true, amount: 1 }, c));
    w.mills = (level.windmills || []).map((m) => Object.assign({ r: 120, speed: 1.1, rot: 0, hit: 0 }, m));
    w.vents = (level.vents || []).map((v) => Object.assign({ w: 90, h: 360, power: 980, inside: false }, v));
    w.clouds = (level.clouds || []).map((c, i) => Object.assign({ w: 220, speed: 30, x: c.x, cx: c.x, phase: i, inside: false }, c));
    w.gusts = (level.gusts || []).map((g, i) => Object.assign({ period: 5, phase: i * 1.6, power: 520, pulse: 0 }, g));

    w.currentBox = function () {
      const id = currentLetter(w);
      return w.boxes.find((b) => b.id === id) || w.boxes[0];
    };
    return w;
  }

  function currentLetter(w) {
    const L = w.level.letters || ['A'];
    if (w.opts.freeFly) return w.freeTarget || L[0];
    return L[Math.min(w.letterIdx, L.length - 1)];
  }

  function emit(w, type, x, y, extra) {
    w.events.push(Object.assign({ type, x, y }, extra || {}));
  }

  function launch(w) {
    const s = w.level.spawn;
    w.plane = {
      x: s.x, y: s.y, vx: s.vx, vy: s.vy, angle: Math.atan2(s.vy, s.vx),
      soggy: 0, tumble: 0, snag: null, slide: null, dead: false, deadT: 0, age: 0,
      cool: {}, trail: [],
    };
    w.started = true;
    emit(w, 'launch', s.x, s.y);
  }

  // ---- Wind ---------------------------------------------------------------------
  /** Add one painted point to the current streak. Returns false if out of breath. */
  function paint(w, x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 0.5) return true;
    if (!w.opts.freeFly) {
      const cost = len * T.BREATH_PER_PX;
      if (w.breath <= 0.01) return false;
      const used = Math.min(cost, w.breath);
      w.breath -= used;
      w.breathUsed += used;
    }
    w.restTimer = 0;
    const n = Math.max(1, Math.ceil(len / T.SEG_MAX));
    for (let i = 0; i < n; i++) {
      const ax = U.lerp(x0, x1, i / n), ay = U.lerp(y0, y1, i / n);
      const bx = U.lerp(x0, x1, (i + 1) / n), by = U.lerp(y0, y1, (i + 1) / n);
      const l = Math.hypot(bx - ax, by - ay) || 1;
      w.segs.push({ ax, ay, bx, by, ux: (bx - ax) / l, uy: (by - ay) / l, born: w.clock });
    }
    return true;
  }

  function segFade(w, s) {
    const age = w.clock - s.born;
    const life = T.STREAK_LIFE;
    if (age >= life) return 0;
    if (age > life - T.STREAK_FADE) return (life - age) / T.STREAK_FADE;
    return 1;
  }

  /** Wind at a point: {x, y, weight}. x,y is a velocity in px/s. */
  function windAt(w, px, py) {
    const R = T.WIND_RADIUS;
    let sx = 0, sy = 0, sw = 0, best = 0, pullX = 0, pullY = 0;
    for (let i = 0; i < w.segs.length; i++) {
      const s = w.segs[i];
      // quick reject
      if (px < Math.min(s.ax, s.bx) - R || px > Math.max(s.ax, s.bx) + R ||
          py < Math.min(s.ay, s.by) - R || py > Math.max(s.ay, s.by) + R) continue;
      const c = U.closestOnSeg(px, py, s.ax, s.ay, s.bx, s.by);
      if (c.d >= R) continue;
      const f = segFade(w, s);
      if (f <= 0) continue;
      const k = (1 - c.d / R) * f;
      sx += s.ux * k; sy += s.uy * k; sw += k;
      if (k > best) {
        best = k;
        const d = c.d || 1;
        pullX = ((c.x - px) / d) * (c.d / R);
        pullY = ((c.y - py) / d) * (c.d / R);
      }
    }
    if (sw <= 0) return { x: 0, y: 0, weight: 0 };
    const len = Math.hypot(sx, sy) || 1;
    const weight = Math.min(1, sw * 1.6);
    return {
      x: (sx / len) * T.WIND_SPEED + pullX * T.WIND_SPEED * 0.35,
      y: (sy / len) * T.WIND_SPEED + pullY * T.WIND_SPEED * 0.35,
      weight,
    };
  }

  // ---- Step -----------------------------------------------------------------------
  function step(w, dt) {
    w.clock += dt;
    if (w.started && !w.done && !w.failed) w.t += dt;

    // Old streak segments drop off.
    if (w.segs.length && w.clock - w.segs[0].born > T.STREAK_LIFE) {
      let k = 0;
      while (k < w.segs.length && w.clock - w.segs[k].born > T.STREAK_LIFE) k++;
      w.segs.splice(0, k);
    }

    // Breath comes back after a short rest.
    if (!w.drawing) {
      w.restTimer += dt;
      if (w.restTimer > T.BREATH_REST) w.breath = Math.min(T.BREATH_MAX, w.breath + T.BREATH_REGEN * dt);
    }
    if (w.opts.freeFly) w.breath = T.BREATH_MAX;

    updateObstacles(w, dt);

    if (w.done || w.failed) return;

    if (!w.plane || w.plane.dead) {
      if (w.holdLaunch) return;
      if (w.plane && w.plane.dead) {
        w.plane.deadT += dt;
        if (w.plane.deadT < 1.1) return;
      } else {
        w.relaunchIn -= dt;
        if (w.relaunchIn > 0) return;
      }
      if (w.failed) return;
      launch(w);
      return;
    }
    updatePlane(w, dt);
  }

  function updateObstacles(w, dt) {
    const c = w.clock;
    for (const k of w.kites) {
      k.x = k.cx + Math.sin(c * k.speed + k.phase) * k.amp * 0.6;
      k.y = k.cy + Math.cos(c * k.speed * 1.3 + k.phase) * k.amp;
      k.hit = Math.max(0, k.hit - dt);
    }
    for (const g of w.gulls) {
      g.x += g.dir * g.speed * dt;
      if (g.x > g.x2) { g.x = g.x2; g.dir = -1; }
      if (g.x < g.x1) { g.x = g.x1; g.dir = 1; }
      g.yy = g.y + Math.sin(c * 2 + g.phase) * g.amp;
      g.hit = Math.max(0, g.hit - dt);
    }
    for (const l of w.lines) { l.wobble *= Math.exp(-3 * dt); l.ignore = Math.max(0, l.ignore - dt); }
    for (const b of w.bunting) b.ignore = Math.max(0, b.ignore - dt);
    for (const ch of w.chimneys) {
      const ph = ((c + ch.phase) % ch.period);
      ch.active = ph < ch.on;
      ch.puff = ch.active ? Math.min(1, ch.puff + dt * 3) : Math.max(0, ch.puff - dt * 1.5);
    }
    for (const win of w.windows) {
      const cyc = win.open + win.shut;
      const ph = (c + win.phase) % cyc;
      win.isOpen = ph < win.open;
      win.amount = win.isOpen ? Math.min(1, win.amount + dt * 3) : Math.max(0, win.amount - dt * 3);
    }
    for (const m of w.mills) { m.rot += m.speed * dt; m.hit = Math.max(0, m.hit - dt); }
    for (const cl of w.clouds) {
      if (cl.x1 !== undefined) {
        const span = (cl.x2 - cl.x1) / 2, mid = (cl.x1 + cl.x2) / 2;
        cl.x = mid + Math.sin(c * cl.speed / Math.max(span, 1) + cl.phase) * span;
      }
    }
    for (const g of w.gusts) {
      const s = Math.sin((c / g.period) * Math.PI * 2 + g.phase);
      g.pulse = s > 0 ? s : 0;
    }
    for (const b of w.boxes) b.flag = Math.max(0, b.flag - dt);
  }

  function crash(w, kind) {
    const p = w.plane;
    if (w.opts.freeFly) return;
    p.dead = true; p.deadT = 0;
    w.crumples++;
    emit(w, 'crash', p.x, p.y, { kind });
    if (w.crumples >= T.CRUMPLES) { w.failed = true; emit(w, 'failed', p.x, p.y); }
  }

  function updatePlane(w, dt) {
    const p = w.plane;
    p.age += dt;
    for (const k in p.cool) p.cool[k] = Math.max(0, p.cool[k] - dt);

    // --- Pegged on a washing line: hang there, then drop.
    if (p.snag) {
      p.snag.t -= dt;
      p.vx = 0; p.vy = 0;
      if (p.snag.t <= 0) {
        p.snag.line.ignore = 1.0;
        p.y += 16; p.vy = 70; p.vx = 20 * Math.sign(Math.cos(p.angle) || 1);
        p.snag = null;
        emit(w, 'unsnag', p.x, p.y);
      }
      return;
    }

    // --- Sliding along bunting.
    if (p.slide) {
      const sl = p.slide, pts = sl.line.pts;
      sl.speed = Math.min(560, sl.speed + 260 * dt);
      sl.s += sl.dir * sl.speed * dt;
      // walk along the polyline by arc length
      let s = sl.s, i = 0, seg = 0;
      for (i = 0; i < pts.length - 1; i++) {
        seg = U.dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (s <= seg) break;
        s -= seg;
      }
      if (sl.s < 0 || i >= pts.length - 1) {
        // fly off the end
        const a = sl.dir > 0 ? pts[pts.length - 2] : pts[1];
        const b = sl.dir > 0 ? pts[pts.length - 1] : pts[0];
        const l = U.dist(a.x, a.y, b.x, b.y) || 1;
        p.x = b.x; p.y = b.y - 4;
        p.vx = ((b.x - a.x) / l) * sl.speed;
        p.vy = ((b.y - a.y) / l) * sl.speed - 90;
        sl.line.ignore = 0.6;
        p.slide = null;
        emit(w, 'slideoff', p.x, p.y);
      } else {
        const a = pts[i], b = pts[i + 1], t = s / (seg || 1);
        const nx = U.lerp(a.x, b.x, t), ny = U.lerp(a.y, b.y, t) - 7;
        p.vx = (nx - p.x) / dt; p.vy = (ny - p.y) / dt;
        p.x = nx; p.y = ny;
        p.angle = Math.atan2(p.vy, p.vx);
        return;
      }
    }

    // --- Forces
    let ax = 0, ay = 0;
    const speed = Math.hypot(p.vx, p.vy);
    const lift = T.LIFT * U.clamp(speed / T.LIFT_SPEED, 0, 1) * (1 - p.soggy * 0.75);
    ay += T.GRAVITY * (1 + p.soggy * 1.1) * (1 - lift);

    const wind = windAt(w, p.x, p.y);
    if (wind.weight > 0) {
      const grip = T.WIND_GRIP * (1 - p.soggy * 0.35) * (p.tumble > 0 ? 0.45 : 1) * wind.weight;
      ax += (wind.x - p.vx) * grip;
      ay += (wind.y - p.vy) * grip;
      // the wind holds the plane up against most of gravity while riding it
      ay -= T.GRAVITY * (1 + p.soggy * 1.1) * (1 - lift) * 0.8 * wind.weight;
    }
    p.inWind = wind.weight;
    p.tumble = Math.max(0, p.tumble - dt);

    // Warm vents: lift and dry.
    for (const v of w.vents) {
      const inside = p.x > v.x - v.w / 2 && p.x < v.x + v.w / 2 && p.y < v.y && p.y > v.y - v.h;
      if (inside) {
        const prof = 1 - Math.abs(p.x - v.x) / (v.w / 2) * 0.5;
        ay -= v.power * prof;
        ax += (v.x - p.x) * 0.8;
        p.soggy = Math.max(0, p.soggy - 0.7 * dt);
        if (!v.inside) emit(w, 'warm', p.x, p.y);
      }
      v.inside = inside;
    }

    // Chimney smoke: bumpy, rising, swirly air.
    for (const ch of w.chimneys) {
      if (ch.puff <= 0.05) continue;
      const dx = p.x - ch.x;
      if (Math.abs(dx) < 46 && p.y < ch.y && p.y > ch.y - ch.height) {
        const k = ch.puff;
        ax += Math.sin(w.clock * 7.3 + p.y * 0.05) * 900 * k;
        ay -= 380 * k + Math.cos(w.clock * 5.1) * 300 * k;
        if (!p.cool.smoke) { emit(w, 'smoke', p.x, p.y); p.cool.smoke = 1.2; }
      }
    }

    // Sea-breeze gusts.
    for (const g of w.gusts) {
      if (g.pulse <= 0) continue;
      if (p.x > g.x && p.x < g.x + g.w && p.y > g.y && p.y < g.y + g.h) {
        ax += g.dx * g.power * g.pulse;
        ay += g.dy * g.power * g.pulse;
      }
    }

    // Open windows pull the plane in.
    for (const win of w.windows) {
      if (win.amount < 0.2) continue;
      const d = U.dist(p.x, p.y, win.x, win.y);
      if (d < win.r) {
        const k = (1 - d / win.r) * win.amount;
        ax += ((win.x - p.x) / (d || 1)) * 1100 * k;
        ay += ((win.y - p.y) / (d || 1)) * 1100 * k;
        if (d < 24 && win.amount > 0.6) {
          if (w.opts.freeFly) {
            p.vx = (p.x - win.x) * 12 + 1; p.vy = -260; p.x += p.vx * 0.05; p.y -= 20;
            emit(w, 'pop', p.x, p.y);
          } else { emit(w, 'window', win.x, win.y); crash(w, 'window'); return; }
        }
      }
    }

    // Rain: soggy paper.
    for (const cl of w.clouds) {
      const half = cl.w / 2 - 16;
      const inside = Math.abs(p.x - cl.x) < half && p.y > cl.y - 40;
      if (inside) {
        p.soggy = Math.min(1, p.soggy + 0.55 * dt);
        if (!cl.inside) emit(w, 'drip', p.x, p.y);
      }
      cl.inside = inside;
    }
    p.soggy = Math.max(0, p.soggy - 0.04 * dt);

    // Integrate
    p.vx += ax * dt; p.vy += ay * dt;
    const drag = Math.exp(-T.DRAG * dt);
    p.vx *= drag; p.vy *= drag;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > T.MAX_SPEED) { p.vx *= T.MAX_SPEED / sp; p.vy *= T.MAX_SPEED / sp; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const target = Math.atan2(p.vy, p.vx);
    let da = target - p.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    p.angle += da * Math.min(1, dt * 10) + (p.tumble > 0 ? Math.sin(w.clock * 30) * 0.08 : 0);

    // Trail for drawing
    if (!p.trailT || w.clock - p.trailT > 0.03) {
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 18) p.trail.shift();
      p.trailT = w.clock;
    }

    // --- Playfield edges: the diorama has soft sides and top.
    if (p.x < 12) { p.x = 12; p.vx = Math.abs(p.vx) * 0.5; emit(w, 'edge', p.x, p.y); }
    if (p.x > GM.W - 12) { p.x = GM.W - 12; p.vx = -Math.abs(p.vx) * 0.5; emit(w, 'edge', p.x, p.y); }
    if (p.y < 12) { p.y = 12; p.vy = Math.abs(p.vy) * 0.4; }
    if (p.y > w.ground - 4) {
      if (w.opts.freeFly) { p.y = w.ground - 6; p.vy = -Math.abs(p.vy) * 0.6 - 120; emit(w, 'bounce', p.x, p.y); }
      else { crash(w, w.level.sea && p.x > (w.level.seaFrom || 0) && p.x < (w.level.seaTo || GM.W) ? 'splash' : 'ground'); return; }
    }

    // --- Solids
    for (const s of w.solids) {
      if (p.x < s.bb.x0 - 12 || p.x > s.bb.x1 + 12 || p.y < s.bb.y0 - 12 || p.y > s.bb.y1 + 12) continue;
      const inside = U.inPoly(p.x, p.y, s.poly);
      if (inside || polyNearest(p.x, p.y, s.poly).d < T.PLANE_R * 0.6) {
        if (w.opts.freeFly) {
          const n = polyNearest(p.x, p.y, s.poly);
          p.x = n.x + n.nx * (T.PLANE_R + 2); p.y = n.y + n.ny * (T.PLANE_R + 2);
          const vn = p.vx * n.nx + p.vy * n.ny;
          if (vn < 0) { p.vx -= 1.6 * vn * n.nx; p.vy -= 1.6 * vn * n.ny; }
          emit(w, 'bounce', p.x, p.y);
        } else { crash(w, 'wall'); return; }
      }
    }

    // --- Kites: springy bounce.
    for (const k of w.kites) {
      const d = U.dist(p.x, p.y, k.x, k.y);
      if (d < k.r + T.PLANE_R && !p.cool['k' + k.cx]) {
        const nx = (p.x - k.x) / (d || 1), ny = (p.y - k.y) / (d || 1);
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) { p.vx -= 2.1 * vn * nx; p.vy -= 2.1 * vn * ny; }
        const sp2 = Math.hypot(p.vx, p.vy);
        const want = Math.max(sp2, 400);
        p.vx = (p.vx / (sp2 || 1)) * want; p.vy = (p.vy / (sp2 || 1)) * want;
        p.x = k.x + nx * (k.r + T.PLANE_R + 1); p.y = k.y + ny * (k.r + T.PLANE_R + 1);
        k.hit = 0.4; p.cool['k' + k.cx] = 0.15;
        emit(w, 'kite', p.x, p.y);
      }
    }

    // --- Seagulls: a startled flap knocks the plane aside (nobody is hurt).
    for (const g of w.gulls) {
      const d = U.dist(p.x, p.y, g.x, g.yy);
      if (d < g.r + T.PLANE_R && g.hit <= 0) {
        const nx = (p.x - g.x) / (d || 1), ny = (p.y - g.yy) / (d || 1);
        p.vx = nx * 300 + g.dir * g.speed; p.vy = ny * 300 - 40;
        p.tumble = 0.7; g.hit = 1.0;
        emit(w, 'gull', g.x, g.yy);
      }
    }

    // --- Windmill blades.
    for (const m of w.mills) {
      if (m.hit > 0) continue;
      if (U.dist(p.x, p.y, m.x, m.y) > m.r + 14) continue;
      for (let b = 0; b < 4; b++) {
        const a = m.rot + (b * Math.PI) / 2;
        const ex = m.x + Math.cos(a) * m.r, ey = m.y + Math.sin(a) * m.r;
        const c = U.closestOnSeg(p.x, p.y, m.x, m.y, ex, ey);
        if (c.d < 13) {
          const along = c.t * m.r;
          const tx = -Math.sin(a) * m.speed * along, ty = Math.cos(a) * m.speed * along; // blade velocity
          const nx = (p.x - c.x) / (c.d || 1), ny = (p.y - c.y) / (c.d || 1);
          p.vx = nx * 240 + tx * 1.4; p.vy = ny * 240 + ty * 1.4;
          p.tumble = 0.5; m.hit = 0.35;
          emit(w, 'mill', p.x, p.y);
          break;
        }
      }
    }

    // --- Washing lines snag the plane with a peg.
    for (const l of w.lines) {
      if (l.ignore > 0) continue;
      for (let i = 0; i < l.pts.length - 1; i++) {
        const a = l.pts[i], b = l.pts[i + 1];
        const c = U.closestOnSeg(p.x, p.y, a.x, a.y, b.x, b.y);
        if (c.d < 8) {
          if (w.opts.freeFly) { p.vy = -Math.abs(p.vy) - 200; l.ignore = 0.5; emit(w, 'bounce', p.x, p.y); break; }
          p.snag = { line: l, t: 1.3 }; p.x = c.x; p.y = c.y + 4; l.wobble = 1;
          emit(w, 'snag', p.x, p.y);
          return;
        }
      }
    }

    // --- Bunting: hop on and slide.
    for (const l of w.bunting) {
      if (l.ignore > 0) continue;
      const pts = l.pts;
      let acc = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const seg = U.dist(a.x, a.y, b.x, b.y);
        const c = U.closestOnSeg(p.x, p.y, a.x, a.y, b.x, b.y);
        // only hop on from above: flying up through bunting just ruffles the flags
        if (c.d < 12 && p.y <= c.y + 2 && p.vy > -60) {
          const tx = (b.x - a.x) / (seg || 1), ty = (b.y - a.y) / (seg || 1);
          const vt = p.vx * tx + p.vy * ty;
          const dir = l.dir || (vt >= 0 ? 1 : -1);
          p.slide = { line: l, s: acc + c.t * seg, dir, speed: Math.max(Math.abs(vt), 280) };
          emit(w, 'slide', p.x, p.y);
          return;
        }
        acc += seg;
      }
    }

    // --- Postcard
    if (w.postcard && !w.postcard.got && U.dist(p.x, p.y, w.postcard.x, w.postcard.y) < 32) {
      w.postcard.got = true;
      emit(w, 'postcard', w.postcard.x, w.postcard.y);
    }

    // --- Letterboxes
    const box = w.currentBox();
    for (const b of w.boxes) {
      const d = U.dist(p.x, p.y, b.x, b.y);
      if (d >= T.BOX_R) continue;
      if (b === box) {
        deliver(w, b);
        return;
      } else if (b.flag <= 0) {
        b.flag = 1.2;
        emit(w, 'wrongbox', b.x, b.y, { box: b.id });
      }
    }
  }

  function deliver(w, b) {
    const p = w.plane;
    emit(w, 'deliver', b.x, b.y, { box: b.id });
    w.delivered++;
    p.dead = true; p.deadT = 0.25; p.delivered = true;
    if (w.opts.freeFly) {
      const others = w.boxes.filter((x) => x.id !== b.id);
      w.freeTarget = (others.length ? others[Math.floor(Math.random() * others.length)] : b).id;
      return;
    }
    w.letterIdx++;
    const total = (w.level.letters || ['A']).length;
    if (w.letterIdx >= total) {
      w.done = true;
      emit(w, 'complete', b.x, b.y);
    }
  }

  GM.Physics = { T, createWorld, step, paint, windAt, launch, solidPoly, polyNearest, currentLetter };
})();
