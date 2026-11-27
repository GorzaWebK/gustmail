/* Gustmail · input.js
 * Drawing wind with mouse, pen, finger or keyboard.
 *   Mouse / touch / pen   press and drag on the scene to paint a streak of wind.
 *   Keyboard              arrow keys or WASD move a breeze cursor; hold Space (or Enter)
 *                         while moving to blow. Esc or P pauses, R restarts, M mutes.
 * Input only reports strokes; game.js decides what they do.
 */
(function () {
  'use strict';
  const I = {};
  let canvas, h = {};
  let active = null;               // the pointer currently drawing
  const keys = new Set();
  const cursor = { x: 800, y: 450, show: false, blowing: false };
  I.cursor = cursor;

  I.init = function (cv, handlers) {
    canvas = cv; h = handlers;
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('lostpointercapture', up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'Space' || e.code === 'Enter') endKeyStroke(); });
    window.addEventListener('blur', () => { keys.clear(); endKeyStroke(); if (active) up({ pointerId: active.id }); });
  };

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return GM.Render.toWorld(e.clientX - r.left, e.clientY - r.top);
  }

  function down(e) {
    if (!h.enabled || !h.enabled()) return;
    if (active) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
    const p = pos(e);
    active = { id: e.pointerId, x: p.x, y: p.y, t: performance.now() };
    cursor.show = false;
    h.start && h.start(p.x, p.y);
  }

  function move(e) {
    if (!active || e.pointerId !== active.id) return;
    e.preventDefault();
    // use every coalesced sample for smooth strokes on fast touch screens
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (list.length ? list : [e])) {
      const p = pos(ev);
      const now = performance.now();
      const d = Math.hypot(p.x - active.x, p.y - active.y);
      if (d < 3) continue;
      h.paint && h.paint(active.x, active.y, p.x, p.y, d / Math.max(1, now - active.t));
      active.x = p.x; active.y = p.y; active.t = now;
    }
  }

  function up(e) {
    if (!active || (e.pointerId !== undefined && e.pointerId !== active.id)) return;
    active = null;
    h.end && h.end();
  }

  // ---- Keyboard ---------------------------------------------------------------------------
  function keydown(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (h.key && h.key(e)) { e.preventDefault(); return; }
    if (!h.enabled || !h.enabled()) return;
    const moveKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
    if (moveKeys.includes(e.code) || e.code === 'Space' || (e.code === 'Enter' && cursor.show)) {
      e.preventDefault();
      keys.add(e.code);
      if (!cursor.show) { cursor.show = true; const pl = h.planePos && h.planePos(); if (pl) { cursor.x = pl.x + 40; cursor.y = pl.y; } }
      if ((e.code === 'Space' || e.code === 'Enter') && !cursor.blowing) { cursor.blowing = true; h.start && h.start(cursor.x, cursor.y); }
    }
  }
  function endKeyStroke() { if (cursor.blowing) { cursor.blowing = false; h.end && h.end(); } }

  /** Called every frame: moves the keyboard cursor and paints while Space is held. */
  I.update = function (dt) {
    let dx = 0, dy = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
    if (!dx && !dy) return;
    const len = Math.hypot(dx, dy), sp = 560 * dt;
    const nx = Math.max(10, Math.min(GM.W - 10, cursor.x + (dx / len) * sp));
    const ny = Math.max(10, Math.min(GM.H - 10, cursor.y + (dy / len) * sp));
    if (cursor.blowing && h.paint) h.paint(cursor.x, cursor.y, nx, ny, 0.6);
    cursor.x = nx; cursor.y = ny;
  };

  I.cancel = function () { if (active) { active = null; h.end && h.end(); } endKeyStroke(); keys.clear(); };
  I.drawing = () => !!active || cursor.blowing;

  GM.Input = I;
})();
