/* Gustmail · bot.js
 * A small "wind painter" bot. It plans a route on a coarse grid from the plane to the
 * letterbox, then paints wind along it a little ahead of the plane, just like a player.
 *
 * Used for: the title screen's demo flight, the Daily Route generator (to make sure each
 * day's route can be flown) and tools/check-levels.js (to prove every level can be done and
 * to suggest postmark times and breath lines).
 */
(function () {
  'use strict';
  const U = GM.U, P = GM.Physics;
  const CELL = 20, GW = Math.ceil(GM.W / CELL), GH = Math.ceil(GM.H / CELL);

  /** Build a cost grid for a world. Infinity = blocked. */
  function buildGrid(w) {
    const g = new Float32Array(GW * GH).fill(1);
    const block = (cx, cy, v) => {
      if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return;
      const i = cy * GW + cx;
      if (v === Infinity) g[i] = Infinity; else if (g[i] !== Infinity) g[i] = Math.max(g[i], v);
    };
    for (let cy = 0; cy < GH; cy++) {
      for (let cx = 0; cx < GW; cx++) {
        const x = cx * CELL + CELL / 2, y = cy * CELL + CELL / 2;
        if (y > w.ground - 50 || x < 24 || x > GM.W - 24 || y < 24) { block(cx, cy, Infinity); continue; }
        for (const s of w.solids) {
          if (x < s.bb.x0 - 60 || x > s.bb.x1 + 60 || y < s.bb.y0 - 60 || y > s.bb.y1 + 60) continue;
          const n = P.polyNearest(x, y, s.poly);
          if (U.inPoly(x, y, s.poly) || n.d < 36) { block(cx, cy, Infinity); break; }
          if (n.d < 60) block(cx, cy, 4);
        }
        for (const win of w.windows) {
          const d = U.dist(x, y, win.x, win.y);
          if (d < 95) block(cx, cy, Infinity); else if (d < win.r + 20) block(cx, cy, 6);
        }
        for (const m of w.mills) if (U.dist(x, y, m.x, m.y) < m.r + 30) block(cx, cy, Infinity);
        for (const k of w.kites) if (U.dist(x, y, k.cx, k.cy) < k.r + k.amp + 26) block(cx, cy, 12);
        for (const gl of w.gulls) if (x > gl.x1 - 40 && x < gl.x2 + 40 && Math.abs(y - gl.y) < gl.amp + 50) block(cx, cy, 14);
        for (const ch of w.chimneys) if (Math.abs(x - ch.x) < 70 && y < ch.y + 10 && y > ch.y - ch.height) block(cx, cy, 30);
        for (const cl of w.clouds) {
          const x1 = cl.x1 !== undefined ? cl.x1 : cl.x, x2 = cl.x2 !== undefined ? cl.x2 : cl.x;
          if (x > x1 - cl.w / 2 - 10 && x < x2 + cl.w / 2 + 10 && y > cl.y - 60) block(cx, cy, 10);
        }
        for (const l of w.lines.concat(w.bunting)) {
          for (const pt of l.pts) if (U.dist(x, y, pt.x, pt.y) < 30) { block(cx, cy, Infinity); break; }
        }
      }
    }
    return g;
  }

  /** A* from (sx,sy) to (tx,ty) in world units. Returns an array of points or null. */
  function plan(w, grid, sx, sy, tx, ty) {
    const toC = (v, n) => U.clamp(Math.floor(v / CELL), 0, n - 1);
    const s = toC(sy, GH) * GW + toC(sx, GW);
    const t = toC(ty, GH) * GW + toC(tx, GW);
    const came = new Int32Array(GW * GH).fill(-1);
    const gs = new Float32Array(GW * GH).fill(Infinity);
    const closed = new Uint8Array(GW * GH);
    const h = (i) => Math.hypot((i % GW) - (t % GW), Math.floor(i / GW) - Math.floor(t / GW));
    // a small binary heap of [f, cell]
    const heap = [];
    const push = (f, c) => {
      heap.push([f, c]);
      let i = heap.length - 1;
      while (i > 0) { const pi = (i - 1) >> 1; if (heap[pi][0] <= heap[i][0]) break; [heap[pi], heap[i]] = [heap[i], heap[pi]]; i = pi; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
        }
      }
      return top[1];
    };
    gs[s] = 0;
    push(h(s), s);
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    const sx0 = s % GW, sy0 = Math.floor(s / GW);
    while (heap.length) {
      const cur = pop();
      if (closed[cur]) continue;
      if (cur === t) break;
      closed[cur] = 1;
      const cx = cur % GW, cy = Math.floor(cur / GW);
      for (const [dx, dy, dc] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const ni = ny * GW + nx;
        if (closed[ni]) continue;
        let c = grid[ni];
        if (ni === t) c = 1;
        // let the route escape when it starts right next to a roof or wall
        if (c === Infinity && Math.abs(nx - sx0) <= 3 && Math.abs(ny - sy0) <= 3) c = 6;
        if (c === Infinity) continue;
        const ng = gs[cur] + dc * c;
        if (ng < gs[ni]) { gs[ni] = ng; came[ni] = cur; push(ng + h(ni), ni); }
      }
    }
    if (came[t] === -1 && s !== t) return null;
    const path = [];
    for (let c = t; c !== -1; c = came[c]) {
      path.push({ x: (c % GW) * CELL + CELL / 2, y: Math.floor(c / GW) * CELL + CELL / 2 });
      if (c === s) break;
    }
    path.reverse();
    path[path.length - 1] = { x: tx, y: ty };
    // light smoothing so the painted wind isn't stair-stepped
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < path.length - 1; i++) {
        path[i] = { x: (path[i - 1].x + path[i].x * 2 + path[i + 1].x) / 4, y: (path[i - 1].y + path[i].y * 2 + path[i + 1].y) / 4 };
      }
    }
    return path;
  }

  /** Create a bot driving a world. Call bot.update(dt) once per physics step. */
  function create(w) {
    const bot = { grid: buildGrid(w), path: null, replanT: 0, paintT: 0, lastPlane: null, idle: 0 };
    bot.update = function (dt) {
      const p = w.plane;
      if (!p || p.dead || w.done) { bot.path = null; return; }
      if (p.snag || p.slide) return;
      bot.replanT -= dt; bot.paintT -= dt;
      if (bot.lastPlane !== p || bot.replanT <= 0) {
        const box = w.currentBox();
        // aim a little in front of the box so the plane flies into the slot
        bot.path = plan(w, bot.grid, p.x + p.vx * 0.12, p.y + p.vy * 0.12, box.x, box.y);
        bot.lastPlane = p; bot.replanT = 0.9; bot.paintT = 0;
      }
      if (!bot.path || bot.paintT > 0) return;
      // paint from the plane along the next stretch of route
      let k = 0, bd = Infinity;
      for (let i = 0; i < bot.path.length; i++) {
        const d = U.dist(p.x, p.y, bot.path[i].x, bot.path[i].y);
        if (d < bd) { bd = d; k = i; }
      }
      let px = p.x, py = p.y, len = 0;
      w.drawing = true;
      for (let i = k + 1; i < bot.path.length && len < 300; i++) {
        const q = bot.path[i];
        len += U.dist(px, py, q.x, q.y);
        if (!P.paint(w, px, py, q.x, q.y)) break;
        px = q.x; py = q.y;
      }
      w.drawing = false;
      bot.paintT = 0.55;
    };
    return bot;
  }

  /** Fly a level headlessly. Returns { ok, time, breath, crumples }. */
  function simulate(level, maxTime, stopOnCrash) {
    const w = P.createWorld(level, {});
    const bot = create(w);
    const dt = P.T.STEP;
    let t = 0;
    maxTime = maxTime || 150;
    while (!w.done && !w.failed && t < maxTime && !(stopOnCrash && w.crumples)) {
      bot.update(dt);
      P.step(w, dt);
      w.events.length = 0;
      t += dt;
    }
    return { ok: w.done, time: w.t, breath: w.breathUsed, crumples: w.crumples, failed: w.failed };
  }

  GM.Bot = { create, simulate, buildGrid, plan };
})();
