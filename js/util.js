/* Gustmail · util.js
 * Small shared helpers: the GM namespace, maths, seeded randomness and geometry.
 * Every file in /js adds itself to the global GM object, so the game runs from
 * plain <script> tags (and from file://) with no build step or modules.
 * This file also works in Node, which the level checker in /tools uses.
 */
var GM = (typeof globalThis !== 'undefined' ? globalThis : window).GM ||
  ((typeof globalThis !== 'undefined' ? globalThis : window).GM = {});

(function () {
  'use strict';

  // The playfield is always 1600 × 900 world units; render.js scales it to fit.
  GM.W = 1600;
  GM.H = 900;

  const U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (t) => t * t * (3 - 2 * t);
  U.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

  /** Mulberry32: small, fast, seeded PRNG. Returns a function giving [0, 1). */
  U.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /** Hash a string to a 32-bit seed (FNV-1a). */
  U.hash = function (str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  };

  /** Closest point on segment AB to P, plus distance and t along the segment. */
  U.closestOnSeg = function (px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    let t = ((px - ax) * dx + (py - ay) * dy) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + dx * t, cy = ay + dy * t;
    return { x: cx, y: cy, t, d: Math.hypot(px - cx, py - cy) };
  };

  /** Point-in-polygon (even-odd). poly = [x0,y0,x1,y1,...] */
  U.inPoly = function (x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
      const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };

  /** Sample a sagging line (catenary-ish parabola) between two points into n+1 points. */
  U.sagPoints = function (x1, y1, x2, y2, sag, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push({ x: U.lerp(x1, x2, t), y: U.lerp(y1, y2, t) + sag * 4 * t * (1 - t) });
    }
    return pts;
  };

  /** Format seconds as m:ss. */
  U.fmtTime = function (s) {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  /** Today's date as YYYY-MM-DD in the player's own time zone (for the Daily Route). */
  U.todayKey = function (d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  GM.U = U;
})();
