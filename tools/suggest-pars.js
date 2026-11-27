#!/usr/bin/env node
/* Gustmail · tools/suggest-pars.js
 * Flies every level with the bot and rewrites each level's `par:` line in js/levels.js
 * from what it measured. Human players are slower than the bot but draw less, so:
 *   postmark time = bot time × 2 + 6 s per letter
 *   breath line   = bot breath × 0.8 + 8
 * Run it after changing a level layout:  node tools/suggest-pars.js
 */
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm');
const file = path.join(__dirname, '..', 'js', 'levels.js');
globalThis.GM = {};
for (const f of ['util.js', 'physics.js', 'bot.js', 'levels.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'));
let src = fs.readFileSync(file, 'utf8');
for (const lvl of GM.Levels.LEVELS) {
  if (lvl.tutorial) { console.log(lvl.id, 'tutorial: par left alone'); continue; }
  const r = GM.Bot.simulate(lvl, 150);
  if (!r.ok) { console.log(lvl.id, 'could not be flown: par left alone'); continue; }
  const time = Math.round(r.time * 2 + 6 * lvl.letters.length);
  const breath = Math.round((r.breath * 0.8 + 8) / 5) * 5;
  const re = new RegExp("(id: '" + lvl.id + "'[\s\S]*?par: \{ time: )\d+(, breath: )\d+");
  src = src.replace(re, '$1' + time + '$2' + breath);
  console.log(lvl.id.padEnd(4), 'time', String(time).padStart(3), ' breath', breath);
}
fs.writeFileSync(file, src);
