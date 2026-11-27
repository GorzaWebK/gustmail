#!/usr/bin/env node
/* Gustmail · tools/check-levels.js
 * Flies every level with the wind-painting bot and prints how it did, so you can check
 * that all 24 levels can be finished and that the postmark times and breath lines are fair.
 *
 *   node tools/check-levels.js            all levels + a week of Daily Routes
 *   node tools/check-levels.js h3 m2      just those levels
 *
 * Exits with code 1 if any level can't be flown.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const vm = require('vm');

globalThis.GM = {};
for (const f of ['util.js', 'physics.js', 'bot.js', 'levels.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
}
const { LEVELS, daily } = GM.Levels;
const only = process.argv.slice(2);
let bad = 0;

const pad = (s, n) => String(s).padEnd(n);
console.log(pad('level', 6) + pad('name', 24) + pad('ok', 4) + pad('time', 8) + pad('par', 6) + pad('breath', 8) + pad('par', 6) + 'crashes');
for (const lvl of LEVELS) {
  if (only.length && !only.includes(lvl.id)) continue;
  const r = GM.Bot.simulate(lvl, 150);
  if (!r.ok) bad++;
  const warn = r.ok && (r.time > lvl.par.time || r.breath > lvl.par.breath) ? '  (bot misses a stamp)' : '';
  console.log(pad(lvl.id, 6) + pad(lvl.name, 24) + pad(r.ok ? 'yes' : 'NO', 4) + pad(r.time.toFixed(1), 8) + pad(lvl.par.time, 6) +
    pad(r.breath.toFixed(0), 8) + pad(lvl.par.breath, 6) + r.crumples + warn);
}

if (!only.length) {
  console.log('\nDaily Routes:');
  const d0 = new Date('2026-11-27T12:00:00');
  for (let i = 0; i < 7; i++) {
    const d = new Date(d0.getTime() + i * 86400000);
    const key = GM.U.todayKey(d);
    const t = Date.now();
    const lvl = daily(key, true);
    const r = GM.Bot.simulate(lvl, 120);
    if (!r.ok) bad++;
    console.log('  ' + key + '  district ' + lvl.district + '  ' + (r.ok ? 'ok' : 'NO') + '  ' + r.time.toFixed(1) + 's  par ' + (lvl.par && lvl.par.time) + '  built in ' + (Date.now() - t) + 'ms' + (lvl.id === 'daily' && lvl.solids.length && lvl.num === 0 ? '' : ''));
  }
}
process.exit(bad ? 1 : 0);
