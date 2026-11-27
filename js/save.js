/* Gustmail · save.js
 * Saving progress, settings and account codes.
 *
 * Autosave: everything lives in one localStorage key. Every read and write is wrapped in
 * try/catch, so the game still works (just without saving) in a private window, inside a
 * locked-down iframe, or when site data is blocked.
 *
 * Account codes use the same format as the other Gorza games (Foundry Arena, Fossil Fixers,
 * Wobbleworks), with Gustmail's own prefix:
 *   GM1.<payload>.<8 hex checksum>
 *   payload  = "z" + base64url(deflate-raw(JSON)) when the browser can compress,
 *              "j" + base64url(JSON) when it can't
 *   checksum = FNV-1a of the payload, so a half-copied code is caught
 * There is no server: the code itself is the whole save.
 */
(function () {
  'use strict';
  const S = {};
  const KEY = 'gustmail.save.v1';
  const PREFIX = 'GM1';
  const ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I

  function blank() {
    const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return {
      v: 1,
      id: newId(),
      name: '',
      created: new Date().toISOString(),
      levels: {},     // id -> { done, stamps: [delivered, swift, light], bestTime, bestBreath }
      postcards: {},  // level id -> true
      daily: {},      // date key -> { done, stamps, time }
      freeFly: 0,     // letters delivered in Free Fly, for fun
      tutorialDone: false,
      settings: { sound: true, music: true, volume: 0.8, reducedMotion: !!reduce, colourBlind: false, bigText: false, showNames: false },
    };
  }

  function newId() {
    let s = 'GM-';
    const r = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(8)) : Array.from({ length: 8 }, () => Math.floor(Math.random() * 256));
    for (let i = 0; i < 8; i++) { s += ID_ALPHABET[r[i] % 32]; if (i === 3) s += '-'; }
    return s;
  }

  let data = blank();
  let storageOk = true;

  /** Keep only fields we know about, with the right types (used for loads and imports). */
  function clean(raw) {
    const d = blank();
    if (!raw || typeof raw !== 'object') return d;
    if (typeof raw.id === 'string' && /^GM-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(raw.id)) d.id = raw.id;
    if (typeof raw.name === 'string') d.name = S.cleanName(raw.name);
    if (typeof raw.created === 'string') d.created = raw.created.slice(0, 40);
    d.tutorialDone = !!raw.tutorialDone;
    d.freeFly = Math.max(0, Math.min(1e6, Number(raw.freeFly) || 0));
    const ids = new Set(GM.Levels.LEVELS.map((l) => l.id));
    if (raw.levels && typeof raw.levels === 'object') {
      for (const k of Object.keys(raw.levels)) {
        if (!ids.has(k)) continue;
        const v = raw.levels[k] || {};
        const st = Array.isArray(v.stamps) ? v.stamps.slice(0, 3).map((x) => (x ? 1 : 0)) : [0, 0, 0];
        while (st.length < 3) st.push(0);
        d.levels[k] = { done: !!v.done, stamps: st, bestTime: Number(v.bestTime) || null, bestBreath: Number(v.bestBreath) || null };
      }
    }
    if (raw.postcards && typeof raw.postcards === 'object') for (const k of Object.keys(raw.postcards)) if (ids.has(k) && raw.postcards[k]) d.postcards[k] = true;
    if (raw.daily && typeof raw.daily === 'object') {
      const keys = Object.keys(raw.daily).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-60);
      for (const k of keys) {
        const v = raw.daily[k] || {};
        d.daily[k] = { done: !!v.done, stamps: Array.isArray(v.stamps) ? v.stamps.slice(0, 3).map((x) => (x ? 1 : 0)) : [0, 0, 0], time: Number(v.time) || null };
      }
    }
    if (raw.settings && typeof raw.settings === 'object') {
      const s = raw.settings;
      for (const k of ['sound', 'music', 'reducedMotion', 'colourBlind', 'bigText', 'showNames']) if (k in s) d.settings[k] = !!s[k];
      if ('volume' in s) d.settings.volume = Math.max(0, Math.min(1, Number(s.volume) || 0));
    }
    return d;
  }

  S.load = function () {
    try {
      const txt = localStorage.getItem(KEY);
      data = txt ? clean(JSON.parse(txt)) : blank();
    } catch (e) { storageOk = false; data = blank(); }
    return data;
  };

  S.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(data)); storageOk = true; } catch (e) { storageOk = false; }
  };
  S.storageOk = () => storageOk;
  S.data = () => data;

  /** Names: letters, numbers, spaces and _ . ' - , up to 16 characters. */
  S.cleanName = function (n) {
    return String(n || '').replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  };
  const NAME_A = ['Breezy', 'Puffy', 'Swirly', 'Gusty', 'Drifty', 'Zippy', 'Fluttery', 'Whirly', 'Sunny', 'Misty'];
  const NAME_B = ['Puffin', 'Kite', 'Pigeon', 'Otter', 'Seal', 'Teapot', 'Biscuit', 'Pebble', 'Wren', 'Comet'];
  S.randomName = () => NAME_A[Math.floor(Math.random() * NAME_A.length)] + ' ' + NAME_B[Math.floor(Math.random() * NAME_B.length)] + ' ' + (10 + Math.floor(Math.random() * 90));

  S.setName = function (n) { data.name = S.cleanName(n); S.save(); };
  S.newAccount = function (name) { data = blank(); data.name = S.cleanName(name); S.save(); return data; };

  // ---- Progress ---------------------------------------------------------------------------
  S.levelInfo = (id) => data.levels[id] || { done: false, stamps: [0, 0, 0] };
  S.totalStamps = () => Object.values(data.levels).reduce((n, l) => n + l.stamps.reduce((a, b) => a + b, 0), 0);
  S.postcardCount = () => Object.keys(data.postcards).length;

  /** Record a finished level. Returns which stamps are new this time. */
  S.recordLevel = function (id, stamps, time, breath, postcard) {
    const cur = S.levelInfo(id);
    const next = { done: true, stamps: cur.stamps.map((s, i) => (s || stamps[i] ? 1 : 0)),
      bestTime: cur.bestTime ? Math.min(cur.bestTime, time) : time, bestBreath: cur.bestBreath ? Math.min(cur.bestBreath, breath) : breath };
    const fresh = stamps.map((s, i) => !!s && !cur.stamps[i]);
    data.levels[id] = next;
    let newCard = false;
    if (postcard && !data.postcards[id]) { data.postcards[id] = true; newCard = true; }
    S.save();
    return { fresh, newCard };
  };

  /** Districts: Harbour is open from the start (level 1 first); each later district opens once
   *  4 of the 6 levels before it are delivered. Inside an open district every level is open,
   *  so nobody gets stuck on one tricky route. */
  S.districtOpen = function (d) {
    if (d === 0) return true;
    const prev = GM.Levels.LEVELS.filter((l) => l.district === d - 1);
    return S.districtOpen(d - 1) && prev.filter((l) => S.levelInfo(l.id).done).length >= 4;
  };
  S.levelOpen = function (lvl) {
    if (!S.districtOpen(lvl.district)) return false;
    if (lvl.district === 0 && lvl.index > 0) return S.levelInfo('h1').done;
    return true;
  };
  S.deliveredIn = (d) => GM.Levels.LEVELS.filter((l) => l.district === d && S.levelInfo(l.id).done).length;

  S.recordDaily = function (key, stamps, time) {
    const cur = data.daily[key] || { done: false, stamps: [0, 0, 0], time: null };
    data.daily[key] = { done: true, stamps: cur.stamps.map((s, i) => (s || stamps[i] ? 1 : 0)), time: cur.time ? Math.min(cur.time, time) : time };
    S.save();
  };
  S.dailyStreak = function () {
    let n = 0;
    const d = new Date();
    for (;;) {
      const k = GM.U.todayKey(d);
      if (data.daily[k] && data.daily[k].done) { n++; d.setDate(d.getDate() - 1); } else break;
    }
    return n;
  };

  // ---- Account codes ---------------------------------------------------------------------
  function fnv(str) { return GM.U.hash(str).toString(16).padStart(8, '0'); }
  function toB64url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromB64url(s) {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function pipe(bytes, stream) {
    const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await res.arrayBuffer());
  }
  const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

  S.exportCode = async function () {
    const json = JSON.stringify({ v: 1, game: 'gustmail', saved: new Date().toISOString(), save: data });
    const raw = new TextEncoder().encode(json);
    let body = null;
    if (canZip()) { try { body = 'z' + toB64url(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) { body = null; } }
    if (!body) body = 'j' + toB64url(raw);
    return PREFIX + '.' + body + '.' + fnv(body);
  };

  /** Read a code; throws an Error with a friendly message if it's no good. */
  S.parseCode = async function (text) {
    const code = String(text || '').replace(/\s+/g, '');
    if (!code) throw new Error('Paste your account code first.');
    const m = /^GM1\.([zj][A-Za-z0-9_-]+)\.([0-9a-f]{8})$/.exec(code);
    if (!m) throw new Error("That isn't a Gustmail account code. It starts with GM1. Copy all of it.");
    if (fnv(m[1]) !== m[2]) throw new Error('That code is damaged or incomplete. Copy the whole code again.');
    let bytes;
    try { bytes = fromB64url(m[1].slice(1)); } catch (e) { throw new Error('That code is damaged. Copy the whole code again.'); }
    if (m[1][0] === 'z') {
      if (!canZip()) throw new Error('This browser is too old to open that code. Try a newer browser.');
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    }
    let obj;
    try { obj = JSON.parse(new TextDecoder().decode(bytes)); } catch (e) { throw new Error('That code is damaged. Copy the whole code again.'); }
    if (!obj || obj.game !== 'gustmail' || !obj.save) throw new Error("That isn't a Gustmail account code.");
    return clean(obj.save);
  };

  S.importCode = async function (text) {
    data = await S.parseCode(text);
    S.save();
    return data;
  };

  GM.Save = S;
})();
