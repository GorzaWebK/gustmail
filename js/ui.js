/* Gustmail · ui.js
 * The postal-desk menus: title, postal name, post office front (main menu), the pigeonhole
 * cabinet (level select), Free Fly, Daily Route, the postcard album, parcel-tag settings,
 * the PO Box (account codes), and the in-game HUD, pause, results and coach notes.
 * Every control is a real <button> or <input>, so Tab / Enter / Space work everywhere;
 * arrow keys move between items in grids and Esc goes back.
 */
(function () {
  'use strict';
  const UI = {};
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const L = () => GM.Levels;
  const S = () => GM.Save;
  const BANDS = ['#a7c5ee', '#f7c59f', '#d9c4ec', '#8fa2dc'];
  let current = 'title';
  let history = [];

  // ---- Screens ---------------------------------------------------------------------------
  UI.show = function (name, opts) {
    opts = opts || {};
    $$('.screen').forEach((el) => { el.hidden = el.id !== 'screen-' + name; });
    if (!opts.back && current && current !== name && current !== 'play') history.push(current);
    current = name;
    document.body.classList.toggle('playing', name === 'play');
    const fill = RENDERERS[name];
    if (fill) fill();
    const scr = $('#screen-' + name);
    if (scr) {
      const first = opts.focus ? $(opts.focus) : scr.querySelector('[data-autofocus], .slot:not(:disabled), .arch, .btn:not(.back), input, .btn');
      if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
    }
  };
  UI.current = () => current;
  UI.back = function () {
    const prev = history.pop() || 'menu';
    UI.show(prev, { back: true });
  };

  // ---- Title -------------------------------------------------------------------------------
  function buildTitle() {
    const word = 'Gustmail';
    const cols = ['#e8836f', '#5fa88d', '#7d93d1', '#e2ad3d', '#9a8fd0', '#e8836f', '#5fa88d', '#7d93d1'];
    $('#titleWord').innerHTML = word.split('').map((ch, i) =>
      `<span aria-hidden="true" style="--c:${cols[i]};--rot:${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg;--y:${(i % 3) * -3}px;--d:${i * -0.4}s">${ch}</span>`).join('');
  }

  // ---- Main menu ---------------------------------------------------------------------------
  function fillMenu() {
    const d = S().data();
    $$('.player-name').forEach((el) => { el.textContent = d.name || 'Gust'; });
    $('#menuStamps').textContent = S().totalStamps() + ' of 72 stamps';
    $('#menuCards').textContent = S().postcardCount() + ' of 24 found';
    const today = d.daily[GM.U.todayKey()];
    $('#menuDaily').textContent = today && today.done ? 'Done today' : 'New route today';
    const hour = new Date().getHours();
    $('.office-hello').firstChild.textContent = (hour < 12 ? 'Morning, ' : hour < 18 ? 'Afternoon, ' : 'Evening, ');
  }

  // ---- Level select: pigeonhole cabinet ------------------------------------------------------
  function fillLevels() {
    const box = $('#cabinet');
    box.innerHTML = '';
    L().DISTRICTS.forEach((dist, d) => {
      const row = document.createElement('div');
      row.className = 'row';
      const open = S().districtOpen(d);
      const label = document.createElement('div');
      label.className = 'row-label';
      label.style.setProperty('--band', BANDS[d]);
      const need = d > 0 && !open ? 'Deliver 4 in ' + L().DISTRICTS[d - 1].name + ' to open' : dist.time + ' · ' + S().deliveredIn(d) + '/6';
      label.innerHTML = `<b>${dist.name}</b><span>${need}</span>`;
      row.appendChild(label);
      L().LEVELS.filter((l) => l.district === d).forEach((lvl, i) => {
        const info = S().levelInfo(lvl.id);
        const hole = document.createElement('div');
        hole.className = 'hole';
        const b = document.createElement('button');
        b.className = 'slot';
        const ok = S().levelOpen(lvl);
        b.disabled = !ok;
        b.style.setProperty('--tilt', ((i * 37) % 5 - 2) + 'deg');
        b.style.setProperty('--env', ['#fbf1e6', '#fde4d8', '#e6f3ee', '#e8eefb', '#fbf0d0', '#efe7fa'][(i + d) % 6]);
        const stamps = info.stamps.map((s) => `<i class="${s ? 'on' : ''}"></i>`).join('');
        b.innerHTML = `<span class="slot-no">${lvl.num}</span>${S().data().postcards[lvl.id] ? '<span class="slot-card" title="Postcard found"></span>' : ''}<span class="slot-name">${esc(lvl.name)}</span><span class="slot-stamps">${stamps}</span>`;
        b.setAttribute('aria-label', `Delivery ${lvl.num}, ${lvl.name}. ${ok ? info.stamps.reduce((a, c) => a + c, 0) + ' of 3 stamps' : 'Closed'}${S().data().postcards[lvl.id] ? ', postcard found' : ''}`);
        b.addEventListener('click', () => UI.playLevel(lvl, 'level'));
        hole.appendChild(b);
        row.appendChild(hole);
      });
      box.appendChild(row);
    });
    $('#cabinetCount').textContent = S().totalStamps() + ' / 72 stamps';
  }

  // ---- Free Fly ---------------------------------------------------------------------------------
  function fillFree() {
    const box = $('#freeScenes');
    box.innerHTML = '';
    L().FREEFLY.forEach((lvl, d) => {
      const b = document.createElement('button');
      b.className = 'scene-btn';
      const open = d === 0 || S().districtOpen(d);
      b.disabled = !open;
      const cv = document.createElement('canvas');
      cv.width = 320; cv.height = 180;
      miniScene(cv, d, d + 3);
      b.appendChild(cv);
      const sp = document.createElement('span');
      sp.textContent = open ? lvl.name : lvl.name + ' (closed)';
      b.appendChild(sp);
      b.addEventListener('click', () => UI.playLevel(lvl, 'free'));
      box.appendChild(b);
    });
  }

  /** Tiny cut-paper town drawing for menus and postcards. */
  function miniScene(cv, d, seed) {
    const c = cv.getContext('2d');
    const pal = GM.Render.PALETTES[d];
    const W = cv.width, H = cv.height;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.skyTop); g.addColorStop(1, pal.skyBot);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = pal.sun; c.beginPath(); c.arc(W * 0.78, H * 0.25, H * 0.12, 0, Math.PI * 2); c.fill();
    const r = GM.U.rng(seed * 97 + d);
    c.fillStyle = pal.far[0];
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) c.lineTo(x, H * 0.62 - Math.sin(x * 0.03 + seed) * 10);
    c.lineTo(W, H); c.fill();
    let x = 6;
    c.shadowColor = 'rgba(52,53,95,0.25)'; c.shadowBlur = 5; c.shadowOffsetY = 3;
    while (x < W) {
      const w = 26 + r() * 30, h = 30 + r() * 60;
      c.fillStyle = pal.houses[Math.floor(r() * pal.houses.length)];
      c.fillRect(x, H * 0.86 - h, w, h);
      c.fillStyle = pal.roofs[Math.floor(r() * pal.roofs.length)];
      c.beginPath(); c.moveTo(x - 3, H * 0.86 - h); c.lineTo(x + w / 2, H * 0.86 - h - w * 0.45); c.lineTo(x + w + 3, H * 0.86 - h); c.fill();
      x += w + 6 + r() * 20;
    }
    c.shadowColor = 'transparent';
    c.fillStyle = (d === 0 || d === 3) ? pal.sea[0] : pal.ground;
    c.fillRect(0, H * 0.86, W, H);
    GM.Render.miniPlane(c, W * (0.3 + r() * 0.3), H * (0.25 + r() * 0.2), 1.1, -0.2);
  }

  // ---- Daily Route --------------------------------------------------------------------------------
  function fillDaily() {
    const key = GM.U.todayKey();
    const d = new Date();
    $('#dailyDate').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    const district = GM.U.hash(key) % 4;
    const rec = S().data().daily[key];
    const streak = S().dailyStreak();
    $('#dailyInfo').innerHTML = `Today's route is in <b>${L().DISTRICTS[district].name}</b>: two letters to deliver.` +
      (rec && rec.done ? ` Your best time: <b>${GM.U.fmtTime(rec.time)}</b>.` : '') +
      (streak > 1 ? ` You're on a <b>${streak}-day</b> streak!` : '');
    $('#dailyStamps').innerHTML = rec ? stampsHtml(rec.stamps, null, null, false) : '';
  }

  // ---- Album ----------------------------------------------------------------------------------
  function fillAlbum() {
    const box = $('#album');
    box.innerHTML = '';
    const found = S().data().postcards;
    L().LEVELS.forEach((lvl, i) => {
      const card = document.createElement('div');
      card.style.setProperty('--tilt', ((i * 53) % 5 - 2) * 0.7 + 'deg');
      if (found[lvl.id]) {
        card.className = 'pc';
        const cv = document.createElement('canvas');
        cv.width = 320; cv.height = 180;
        miniScene(cv, lvl.district, i + 11);
        card.appendChild(cv);
        const p = document.createElement('p');
        p.textContent = L().POSTCARDS[i];
        card.appendChild(p);
      } else {
        card.className = 'pc missing';
        card.innerHTML = `<div class="blank">?</div><p>Hidden in delivery ${lvl.num}${S().levelOpen(lvl) ? ', ' + esc(lvl.name) : ''}</p>`;
      }
      box.appendChild(card);
    });
    $('#albumCount').textContent = S().postcardCount() + ' / 24';
  }

  // ---- Settings: parcel tags ---------------------------------------------------------------------
  const TAGS = [
    { key: 'sound', label: 'Sound', desc: 'Rustles, whooshes and the delivery bell' },
    { key: 'music', label: 'Sea & music', desc: 'A gentle ambient loop' },
    { key: 'reducedMotion', label: 'Calm motion', desc: 'Less bobbing, confetti and parallax' },
    { key: 'colourBlind', label: 'Colour-blind friendly', desc: 'Safer colours, letters A B C and patterns' },
    { key: 'bigText', label: 'Bigger text', desc: 'Larger writing in menus' },
    { key: 'showNames', label: 'Name tags', desc: 'Show every letterbox name, not just the next one' },
  ];
  function fillSettings() {
    const box = $('#tags');
    box.innerHTML = '';
    const st = S().data().settings;
    TAGS.forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'tag' + (st[t.key] ? ' on' : '');
      b.style.setProperty('--d', (i * -0.7) + 's');
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', st[t.key] ? 'true' : 'false');
      b.innerHTML = `<span class="tag-face tag-front"><span class="tag-label">${t.label}</span><span class="tag-state">Off</span><span class="tag-desc">${t.desc}</span></span>` +
        `<span class="tag-face tag-back"><span class="tag-label">${t.label}</span><span class="tag-state">On</span><span class="tag-desc">${t.desc}</span></span>`;
      b.addEventListener('click', () => {
        st[t.key] = !st[t.key];
        b.classList.toggle('on', st[t.key]);
        b.setAttribute('aria-checked', st[t.key] ? 'true' : 'false');
        GM.Audio.play('paper');
        UI.applySettings();
        S().save();
      });
      box.appendChild(b);
    });
    $('#volume').value = Math.round(st.volume * 100);
  }

  UI.applySettings = function () {
    const st = S().data().settings;
    GM.Audio.set({ sound: st.sound, music: st.music, volume: st.volume });
    GM.Render.settings.reducedMotion = st.reducedMotion;
    GM.Render.settings.colourBlind = st.colourBlind;
    document.documentElement.classList.toggle('reduce-motion', st.reducedMotion);
    document.documentElement.classList.toggle('big-text', st.bigText);
    $('#btnSound').classList.toggle('muted', !st.sound);
    $('#btnSound').setAttribute('aria-pressed', st.sound ? 'false' : 'true');
  };

  // ---- PO Box: account codes ------------------------------------------------------------------
  async function fillAccount() {
    const d = S().data();
    $('#acctId').textContent = 'PO Box ' + d.id;
    $('#acctName').value = d.name;
    $('#acctStats').textContent = `${S().totalStamps()} stamps · ${S().postcardCount()} postcards · ${d.freeFly} Free Fly letters`;
    $('#acctMsg').textContent = ''; $('#acctMsg').className = 'msg';
    $('#acctCode').value = 'Sorting your code…';
    $('#acctCode').value = await S().exportCode();
    if (!S().storageOk()) acctMsg('This browser isn\'t saving progress here. Copy your account code before you close the page!', 'bad');
  }
  function acctMsg(text, kind) { const m = $('#acctMsg'); m.textContent = text; m.className = 'msg ' + (kind || ''); }

  async function copyCode() {
    const code = await S().exportCode();
    $('#acctCode').value = code;
    let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { /* not allowed in this frame */ }
    if (!ok) {
      const ta = $('#acctCode');
      ta.focus(); ta.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    }
    acctMsg(ok ? 'Copied! Paste it somewhere safe.' : 'Select the code above and copy it (Ctrl+C).', ok ? 'good' : '');
  }
  async function downloadCode() {
    const code = await S().exportCode();
    const d = S().data();
    const blob = new Blob(['Gustmail account code for ' + (d.name || 'Gust') + ' (' + d.id + ')\r\nPaste this into the PO Box screen to load your progress.\r\n\r\n' + code + '\r\n'], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gustmail-' + (d.name || 'account').replace(/[^A-Za-z0-9_-]+/g, '-').toLowerCase() + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    acctMsg('Downloaded your code file.', 'good');
  }
  async function loadCode(text) {
    const m = /GM1\.[zj][A-Za-z0-9_-]+\.[0-9a-f]{8}/.exec(String(text || '').replace(/\s+/g, ''));
    try {
      const parsed = await S().parseCode(m ? m[0] : text);
      UI.confirm('Load this account?', `This replaces the progress on this computer with ${parsed.name || 'this account'}'s (PO Box ${parsed.id}).`, async () => {
        await S().importCode(m ? m[0] : text);
        UI.applySettings();
        acctMsg('Welcome back, ' + (S().data().name || 'Gust') + '! Your progress is loaded.', 'good');
        fillAccount();
        setTimeout(() => { $('#acctMsg').textContent = 'Welcome back, ' + (S().data().name || 'Gust') + '! Your progress is loaded.'; $('#acctMsg').className = 'msg good'; }, 50);
      });
    } catch (e) { acctMsg(e.message, 'bad'); }
  }

  // ---- Confirm dialog ------------------------------------------------------------------------------
  let confirmYes = null, confirmReturn = null;
  UI.confirm = function (title, text, yes) {
    $('#confirmTitle').textContent = title; $('#confirmText').textContent = text;
    confirmYes = yes; confirmReturn = document.activeElement;
    $('#confirm').hidden = false;
    setTimeout(() => $('#btnConfirmNo').focus(), 20);
  };
  function closeConfirm(ok) {
    $('#confirm').hidden = true;
    const f = confirmYes; confirmYes = null;
    if (confirmReturn) confirmReturn.focus();
    if (ok && f) f();
  }

  // ---- Playing ----------------------------------------------------------------------------------
  let pendingLevel = null, pendingMode = null;
  UI.playLevel = function (lvl, mode) {
    GM.Audio.play('paper');
    pendingLevel = lvl; pendingMode = mode;
    if (mode === 'level' && lvl.intro) {
      $('#introKicker').textContent = 'Delivery ' + lvl.num + ' · ' + L().DISTRICTS[lvl.district].name;
      $('#introTitle').textContent = lvl.intro.title;
      $('#introText').textContent = lvl.intro.text;
      $('#introPar').textContent = parLine(lvl);
      $$('.screen').forEach((el) => { el.hidden = true; });
      startPlay(lvl, mode, true);
      $('#intro').hidden = false;
      setTimeout(() => $('#btnIntroGo').focus(), 30);
      return;
    }
    startPlay(lvl, mode);
  };
  function parLine(lvl) {
    return `Stamps: deliver ${lvl.letters.length > 1 ? 'all ' + lvl.letters.length + ' letters' : 'the letter'}, beat ${GM.U.fmtTime(lvl.par.time)}, use under ${lvl.par.breath} breath.`;
  }
  function startPlay(lvl, mode, paused) {
    $$('.screen').forEach((el) => { el.hidden = true; });
    if (current !== 'play') history.push(current);
    current = 'play';
    document.body.classList.add('playing');
    GM.Game.start(lvl, mode);
    if (paused) GM.Game.session().paused = true;
  }
  UI.leavePlay = function (to) {
    GM.Game.quit();
    $$('.modal').forEach((m) => { m.hidden = true; });
    document.body.classList.remove('playing');
    current = null;
    UI.show(to || history.pop() || 'menu', { back: true });
  };

  // ---- HUD ---------------------------------------------------------------------------------------
  const hud = {};
  let lastCrumples = 0;
  hud.show = function (s) {
    $('#hud').hidden = false;
    const lvl = s.level;
    $('.hud-stamp').style.setProperty('--band', BANDS[lvl.district]);
    $('.hud-no').textContent = s.mode === 'free' ? 'Free Fly' : s.mode === 'daily' ? 'Daily' : 'No. ' + lvl.num;
    $('.hud-name').textContent = s.mode === 'free' ? '· ' + lvl.name : lvl.name;
    $('.hud-crumples').innerHTML = s.free ? '' : '<i></i><i></i><i></i><i></i><i></i>';
    lastCrumples = 0;
    hud.lastTo = '';
    hud.update(s);
  };
  hud.hide = function () { $('#hud').hidden = true; };
  hud.update = function (s) {
    const w = s.world;
    // who the current letter is for
    const box = w.currentBox();
    const cb = GM.Render.settings.colourBlind;
    const to = box ? box.id + (box.who || '') + cb + w.letterIdx : '';
    if (to !== hud.lastTo) {
      hud.lastTo = to;
      const total = (s.level.letters || []).length;
      const n = s.free ? '' : (total > 1 ? 'Letter ' + Math.min(w.letterIdx + 1, total) + ' of ' + total + ': ' : '');
      $('.hud-to').innerHTML = box ? `${n}to <b>${esc(box.who || 'someone')}</b> <span class="sym" style="background:${GM.Render.boxColour(box.id, cb)}">${cb ? box.id : GM.Render.boxSymbol(box.id)}</span>` : '';
    }
    const tEl = $('.hud-time');
    if (s.free) tEl.textContent = w.delivered + ' delivered';
    else {
      tEl.textContent = GM.U.fmtTime(w.t);
      tEl.classList.toggle('late', w.t > s.level.par.time);
      tEl.title = 'Swift stamp: under ' + GM.U.fmtTime(s.level.par.time);
    }
    if (!s.free && w.crumples !== lastCrumples) {
      const items = $$('.hud-crumples i');
      items.forEach((it, i) => it.classList.toggle('used', i >= items.length - w.crumples));
      lastCrumples = w.crumples;
    }
    const frac = w.breath / GM.Physics.T.BREATH_MAX;
    const r = $('#breathRect');
    r.setAttribute('y', String(70 - frac * 62 - 4));
    $('.breath').classList.toggle('low', frac < 0.25);
  };
  hud.breathless = function () { const b = $('.breath'); b.classList.remove('puff'); void b.offsetWidth; b.classList.add('puff'); };
  hud.crumple = function () { const it = $$('.hud-crumples i:not(.used)'); if (it.length) { it[0].classList.add('bump'); setTimeout(() => it[0].classList.remove('bump'), 450); } };
  UI.hud = hud;

  UI.coach = function (html) {
    const c = $('#coach');
    if (!html) { c.hidden = true; return; }
    c.querySelector('p').innerHTML = html;
    c.hidden = false;
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
  };

  UI.showPause = function () { $('#pause').hidden = false; setTimeout(() => $('#btnResume').focus(), 30); };
  UI.hidePause = function () { $('#pause').hidden = true; $('#scene').focus && $('#scene').blur(); };

  UI.showFailed = function () { $('#failed').hidden = false; setTimeout(() => $('#btnFailRetry').focus(), 30); };

  function stampsHtml(stamps, s, result, animate) {
    const lvl = s && s.level;
    const info = [
      { cls: 'pic-plane', name: 'Delivered', sub: lvl ? (lvl.letters.length > 1 ? 'All ' + lvl.letters.length + ' letters' : 'Letter arrived') : '', col: 'var(--coral)' },
      { cls: 'pic-clock', name: 'Swift', sub: result ? GM.U.fmtTime(result.time) + ' (under ' + GM.U.fmtTime(lvl.par.time) + ')' : '', col: '#e2ad3d' },
      { cls: 'pic-cloud', name: 'Light Breath', sub: result ? result.breath + ' breath (under ' + lvl.par.breath + ')' : '', col: 'var(--peri-d)' },
    ];
    return info.map((it, i) => `<div class="pstamp perf ${stamps[i] ? '' : 'off'} ${animate && stamps[i] ? 'stick' : ''}" style="--sc:${it.col};animation-delay:${0.8 + i * 0.35}s">` +
      `<div class="in"><span class="pic ${it.cls}"></span><b>${it.name}</b><small>${it.sub}${result && result.fresh && result.fresh[i] ? ' · new!' : ''}</small></div></div>`).join('');
  }

  UI.showResults = function (s, result) {
    const lvl = s.level, w = s.world;
    const lastBox = w.boxes.find((b) => b.id === lvl.letters[lvl.letters.length - 1]);
    const who = lastBox ? lastBox.who : 'the town';
    const n = result.stamps.reduce((a, b) => a + b, 0);
    $('#resultsTitle').textContent = n === 3 ? 'First-class delivery!' : n === 2 ? 'Lovely delivery!' : 'Delivered!';
    const lines = ['Thank you, Gust! It arrived crisp and on time.', 'What a breeze! Thank you for my letter.', 'My letter! You are the kindest wind in town.', 'Thank you! Do stop by for a cup of tea.'];
    $('#resultsThanks').textContent = '“' + lines[(lvl.index + 4) % lines.length] + '” — ' + who;
    $('#stampRow').innerHTML = stampsHtml(result.stamps, s, result, !GM.Render.settings.reducedMotion);
    const cardEl = $('#resultsCard');
    if (s.mode === 'daily') cardEl.textContent = 'Daily Route done! Come back tomorrow for a new one.';
    else if (result.postcard) cardEl.textContent = result.newCard ? 'You found the hidden postcard! It\'s in your album.' : 'You found the postcard again.';
    else cardEl.textContent = 'A postcard is hidden somewhere in this delivery…';
    const next = s.mode === 'level' ? L().LEVELS[lvl.index + 1] : null;
    const btnNext = $('#btnNext');
    btnNext.hidden = !(next && S().levelOpen(next));
    btnNext.onclick = () => { $('#results').hidden = true; GM.Game.quit(); UI.playLevel(next, 'level'); };
    $('#btnToCabinet').textContent = s.mode === 'daily' ? 'Post office' : 'Cabinet';
    $('#results').hidden = false;
    // re-trigger animations
    const env = $('#results .envelope');
    env.style.display = 'none'; void env.offsetWidth; env.style.display = '';
    if (!GM.Render.settings.reducedMotion) [0, 1, 2].forEach((i) => { if (result.stamps[i]) setTimeout(() => GM.Audio.play('stamp'), 800 + i * 350); });
    setTimeout(() => (btnNext.hidden ? $('#btnAgain') : btnNext).focus(), 60);
  };

  UI.toast = function (text) {
    const t = $('#toast');
    t.textContent = text; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600);
  };

  // ---- Keyboard: arrow keys move between items in a grid ------------------------------------------
  function gridNav(e) {
    const grid = e.target.closest && e.target.closest('[data-grid]');
    if (!grid || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return false;
    const items = $$('button:not(:disabled)', grid).filter((b) => b.offsetParent);
    const cur = e.target.getBoundingClientRect();
    const cx = cur.left + cur.width / 2, cy = cur.top + cur.height / 2;
    let best = null, bestScore = Infinity;
    for (const it of items) {
      if (it === e.target) continue;
      const r = it.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dx = x - cx, dy = y - cy;
      const along = { ArrowLeft: -dx, ArrowRight: dx, ArrowUp: -dy, ArrowDown: dy }[e.key];
      const across = e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 4) continue;
      const score = along + across * 2.5;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    if (best) { best.focus(); e.preventDefault(); }
    return true;
  }

  /** Keys that the menus handle. Returns true when handled (input.js then ignores them). */
  UI.key = function (e) {
    if (!$('#confirm').hidden) { if (e.key === 'Escape') { closeConfirm(false); return true; } return false; }
    if (gridNav(e)) return true;
    const playing = current === 'play';
    if (playing) {
      const s = GM.Game.session();
      if (!$('#intro').hidden) { if (e.key === 'Escape') { $('#intro').hidden = true; UI.leavePlay(); return true; } return false; }
      if (!$('#results').hidden || !$('#failed').hidden) { if (e.key === 'Escape') { UI.leavePlay(); return true; } return false; }
      if (e.key === 'Escape' || e.code === 'KeyP') { if (s && s.paused) GM.Game.resume(); else GM.Game.pause(); return true; }
      if (s && s.paused) return false;
      if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) { GM.Game.restart(); return true; }
      if (e.code === 'KeyM') { toggleSound(); return true; }
      return false;
    }
    if (e.key === 'Escape') {
      if (current === 'title' || current === 'menu' || current === 'name') return false;
      UI.back(); return true;
    }
    if (current === 'title' && (e.key === 'Enter' || e.key === ' ') && e.target === document.body) { $('#btnStart').click(); return true; }
    return false;
  };

  function toggleSound() {
    const st = S().data().settings;
    st.sound = !st.sound;
    S().save(); UI.applySettings();
    UI.toast(st.sound ? 'Sound on' : 'Sound off');
  }

  function esc(t) { return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  const RENDERERS = { menu: fillMenu, levels: fillLevels, free: fillFree, daily: fillDaily, album: fillAlbum, settings: fillSettings, account: fillAccount };

  // ---- Wiring ---------------------------------------------------------------------------------------
  UI.init = function () {
    buildTitle();
    $('#btnStart').addEventListener('click', () => {
      GM.Audio.unlock(); GM.Audio.play('paper');
      UI.show(S().data().name ? 'menu' : 'name');
    });
    // name screen
    $('#btnRandomName').addEventListener('click', () => { $('#nameInput').value = S().randomName(); GM.Audio.play('tap'); });
    $('#btnNameGo').addEventListener('click', () => {
      const n = S().cleanName($('#nameInput').value) || S().randomName();
      S().setName(n);
      UI.show('menu');
      if (!S().data().levels.h1) UI.toast('Welcome, ' + n + '! Start with Deliveries.');
    });
    $('#nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btnNameGo').click(); });
    $('#btnHaveCode').addEventListener('click', () => UI.show('account', { focus: '#acctPaste' }));
    // menu
    $$('.arch').forEach((b) => b.addEventListener('click', () => { GM.Audio.play('paper'); UI.show(b.dataset.go); }));
    $$('[data-back]').forEach((b) => b.addEventListener('click', () => { GM.Audio.play('tap'); UI.back(); }));
    // daily
    $('#btnDailyGo').addEventListener('click', () => {
      const b = $('#btnDailyGo');
      b.disabled = true; b.textContent = 'Sorting today\'s route…';
      setTimeout(() => {
        const lvl = GM.Levels.daily(GM.U.todayKey(), true);
        b.disabled = false; b.textContent = 'Fly today\'s route';
        UI.playLevel(lvl, 'daily');
      }, 40);
    });
    // settings
    $('#volume').addEventListener('input', (e) => { S().data().settings.volume = e.target.value / 100; UI.applySettings(); });
    $('#volume').addEventListener('change', () => { S().save(); GM.Audio.play('tap'); });
    // account
    $('#acctName').addEventListener('change', (e) => { S().setName(e.target.value); e.target.value = S().data().name; fillAccount(); });
    $('#btnCopyCode').addEventListener('click', copyCode);
    $('#btnDownloadCode').addEventListener('click', downloadCode);
    $('#btnLoadCode').addEventListener('click', () => loadCode($('#acctPaste').value));
    $('#acctFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (f.size > 200000) { acctMsg('That file is too big to be an account code.', 'bad'); return; }
      const rd = new FileReader();
      rd.onload = () => loadCode(String(rd.result));
      rd.readAsText(f);
      e.target.value = '';
    });
    $('#btnNewAccount').addEventListener('click', () => UI.confirm('Start a new account?', 'Everything on this computer will be cleared. Copy your account code first if you want to keep it.', () => {
      S().newAccount('');
      UI.applySettings();
      history = [];
      UI.show('name');
    }));
    $('#btnConfirmNo').addEventListener('click', () => closeConfirm(false));
    $('#btnConfirmYes').addEventListener('click', () => closeConfirm(true));
    // HUD + modals
    $('#btnPause').addEventListener('click', () => GM.Game.pause());
    $('#btnRestart').addEventListener('click', () => { GM.Game.restart(); });
    $('#btnSound').addEventListener('click', toggleSound);
    $('#btnIntroGo').addEventListener('click', () => { $('#intro').hidden = true; GM.Game.resume(); GM.Audio.play('paper'); });
    $('#btnResume').addEventListener('click', () => GM.Game.resume());
    $('#btnPauseRestart').addEventListener('click', () => { GM.Game.resume(); GM.Game.restart(); });
    $('#btnPauseSettings').addEventListener('click', () => {
      // settings over the paused game; Back returns to the pause card
      $('#pause').hidden = true;
      $('#screen-settings').hidden = false; fillSettings();
      const back = $('#screen-settings [data-back]');
      const once = (ev) => { ev.stopImmediatePropagation(); back.removeEventListener('click', once, true); $('#screen-settings').hidden = true; UI.showPause(); };
      back.addEventListener('click', once, true);
      setTimeout(() => $('#tags .tag').focus(), 30);
    });
    $('#btnPauseQuit').addEventListener('click', () => UI.leavePlay());
    $('#btnAgain').addEventListener('click', () => { $('#results').hidden = true; GM.Game.restart(); });
    $('#btnToCabinet').addEventListener('click', () => UI.leavePlay());
    $('#btnFailRetry').addEventListener('click', () => { $('#failed').hidden = true; GM.Game.restart(); });
    $('#btnFailQuit').addEventListener('click', () => UI.leavePlay());
    // any click or key unlocks audio (browsers need a gesture first)
    window.addEventListener('pointerdown', () => GM.Audio.unlock(), { once: true });
    window.addEventListener('keydown', () => GM.Audio.unlock(), { once: true });
  };

  GM.UI = UI;
})();
