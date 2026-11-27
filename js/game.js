/* Gustmail · game.js
 * Runs one play session: a level, a Daily Route or Free Fly.
 * It steps the physics at a fixed rate, turns world events into sound, sparkles and HUD
 * updates, runs the level 1 tutorial, and hands the result to ui.js when you finish.
 */
(function () {
  'use strict';
  const P = GM.Physics;
  const Game = {};
  let s = null; // the current session

  Game.session = () => s;
  Game.active = () => !!s && !s.paused && !s.over;

  /** mode: 'level' | 'daily' | 'free' */
  Game.start = function (level, mode) {
    GM.Render.clearFx();
    GM.Input.cancel();
    const free = mode === 'free';
    const tutorial = mode === 'level' && level.tutorial;
    s = {
      level, mode, free,
      world: P.createWorld(level, { freeFly: free, holdLaunch: tutorial }),
      acc: 0, paused: false, over: false, endT: 0,
      tut: tutorial ? { step: 0, stroke: 0, ride: 0, shown: -1 } : null,
      strokeLen: 0, windSpeed: 0, breathlessT: 0, rebake: true,
    };
    GM.UI.hud.show(s);
    if (s.tut) tutorialStep();
    else GM.UI.coach(null);
  };

  Game.restart = function () { if (s) Game.start(s.level, s.mode); };
  Game.quit = function () { GM.Input.cancel(); GM.Audio.wind(0); s = null; GM.UI.coach(null); GM.UI.hud.hide(); };
  Game.pause = function () { if (!s || s.over) return; s.paused = true; GM.Input.cancel(); GM.Audio.wind(0); GM.UI.showPause(); };
  Game.resume = function () { if (!s) return; s.paused = false; GM.UI.hidePause(); };

  // ---- Input hooks (wired up in main.js) ------------------------------------------------------
  Game.strokeStart = function () {
    if (!Game.active()) return;
    s.world.drawing = true; s.strokeLen = 0;
    GM.Audio.play('paper');
  };
  Game.strokePaint = function (x0, y0, x1, y1, speed) {
    if (!Game.active()) return;
    const ok = P.paint(s.world, x0, y0, x1, y1);
    if (!ok) {
      if (s.breathlessT <= 0) { GM.Audio.play('breathless'); GM.UI.hud.breathless(); s.breathlessT = 1; }
      return;
    }
    const len = Math.hypot(x1 - x0, y1 - y0);
    s.strokeLen += len;
    s.windSpeed = Math.max(s.windSpeed, Math.min(1, speed * 0.9 + 0.25));
    if (s.tut) s.tut.stroke += len;
  };
  Game.strokeEnd = function () { if (s) s.world.drawing = false; };
  Game.planePos = () => (s && s.world.plane && !s.world.plane.dead ? s.world.plane : s ? s.level.spawn : null);

  // ---- Main update ----------------------------------------------------------------------------
  Game.update = function (dt) {
    if (!s) return;
    if (s.paused) { GM.Audio.wind(0); return; }
    GM.Input.update(dt);
    const w = s.world;
    s.acc += Math.min(dt, 0.1);
    while (s.acc >= P.T.STEP) {
      P.step(w, P.T.STEP);
      s.acc -= P.T.STEP;
    }
    s.breathlessT -= dt;
    // the whoosh follows how fast you're drawing
    s.windSpeed *= Math.exp(-6 * dt);
    GM.Audio.wind(w.drawing ? s.windSpeed : 0);
    for (const e of w.events) onEvent(e);
    w.events.length = 0;
    if (s.tut) tutorialTick(dt);
    GM.UI.hud.update(s);

    if ((w.done || w.failed) && !s.over) {
      s.endT += dt;
      if (s.endT > (w.done ? 1.1 : 1.3)) finish();
    }
  };

  Game.draw = function (dt) {
    if (!s) return;
    GM.Render.draw({ level: s.level, world: s.world, dt: s.paused ? 0 : dt, cursor: GM.Input.cursor, rebake: s.rebake, showNames: GM.Save.data().settings.showNames, guide: !!(s.tut && s.tut.step === 1) });
    s.rebake = false;
  };

  function onEvent(e) {
    const R = GM.Render, A = GM.Audio;
    switch (e.type) {
      case 'launch': A.play('launch'); break;
      case 'deliver':
        A.play('deliver'); R.burst(e.x, e.y - 10, 26); R.sparkle(e.x, e.y, 14);
        R.say(e.x, e.y - 70, s.free ? 'Delivered!' : 'Delivered!', R.FONTS.INK);
        if (s.free) { GM.Save.data().freeFly++; GM.Save.save(); }
        break;
      case 'complete': A.play('complete'); break;
      case 'wrongbox': A.play('wrongbox'); R.say(e.x, e.y - 60, 'Not this one'); break;
      case 'kite': A.play('kite'); R.burst(e.x, e.y, 6); break;
      case 'gull': A.play('gull'); R.say(e.x, e.y - 40, 'Squawk!'); break;
      case 'snag': A.play('snag'); R.say(e.x, e.y - 30, 'Pegged!'); break;
      case 'unsnag': A.play('unsnag'); break;
      case 'slide': A.play('slide'); break;
      case 'slideoff': A.play('slideoff'); R.burst(e.x, e.y, 8); break;
      case 'smoke': A.play('smoke'); break;
      case 'drip': A.play('drip'); R.say(e.x, e.y - 30, 'Soggy!'); break;
      case 'warm': A.play('warm'); break;
      case 'mill': A.play('mill'); break;
      case 'window': A.play('window'); R.say(e.x, e.y - 50, 'Whoops, indoors!'); break;
      case 'postcard': A.play('postcard'); R.sparkle(e.x, e.y, 20); R.say(e.x, e.y - 40, 'A postcard!'); break;
      case 'bounce': A.play('bounce'); break;
      case 'pop': A.play('pop'); break;
      case 'crash':
        A.play(e.kind === 'splash' ? 'splash' : 'crash');
        R.burst(e.x, e.y, 12, 'crumple');
        R.say(e.x, Math.min(e.y, 780) - 40, e.kind === 'splash' ? 'Splash!' : 'Crumpled!');
        GM.UI.hud.crumple();
        break;
      case 'failed': A.play('failed'); break;
    }
    if (s.tut) tutorialEvent(e);
  }

  function finish() {
    s.over = true;
    GM.Input.cancel(); GM.Audio.wind(0);
    const w = s.world, lvl = s.level;
    if (w.failed) { GM.UI.showFailed(s); return; }
    const stamps = [1, w.t <= lvl.par.time ? 1 : 0, w.breathUsed <= lvl.par.breath ? 1 : 0];
    const result = { stamps, time: w.t, breath: Math.round(w.breathUsed), postcard: !!(w.postcard && w.postcard.got) };
    if (s.mode === 'level') {
      const rec = GM.Save.recordLevel(lvl.id, stamps, w.t, result.breath, result.postcard);
      result.fresh = rec.fresh; result.newCard = rec.newCard;
      if (lvl.tutorial) { GM.Save.data().tutorialDone = true; GM.Save.save(); }
    } else if (s.mode === 'daily') {
      GM.Save.recordDaily(lvl.daily, stamps, w.t);
    }
    GM.UI.coach(null);
    GM.UI.showResults(s, result);
  }

  // ---- Level 1 tutorial ----------------------------------------------------------------------------
  const TUT = [
    'Hello, Gust! You are the wind. <b>Click and drag</b> (or drag a finger) anywhere to paint a gust. Try a big swoosh!',
    'Lovely breeze! Your letter is ready. Paint wind from the <b>post office roof</b> towards Mo\'s letterbox <span class="sym">★</span>.',
    'It\'s riding your wind! Streaks fade after a few seconds, so keep painting just ahead of the plane.',
    'Painting uses <b>breath</b>: watch the cloud in the corner. Rest a moment and it fills up again.',
  ];
  function tutorialStep() {
    const t = s.tut;
    if (t.shown === t.step) return;
    t.shown = t.step;
    GM.UI.coach(TUT[t.step], t.step === 1 ? { guide: true } : null);
  }
  function tutorialTick(dt) {
    const t = s.tut, w = s.world;
    if (t.step === 0 && t.stroke > 220) {
      t.step = 1; w.holdLaunch = false; w.relaunchIn = 1.4; w.segs.length = 0; tutorialStep();
    } else if (t.step === 1 && w.plane && !w.plane.dead && w.plane.inWind > 0.3) {
      t.ride += dt;
      if (t.ride > 0.4) { t.step = 2; tutorialStep(); }
    } else if (t.step === 2 && w.breath < 70) {
      t.step = 3; tutorialStep();
    }
  }
  function tutorialEvent(e) {
    if (e.type === 'crash') GM.UI.coach('Crumpled! No worries: a fresh plane is on its way. Paint wind <b>under</b> the plane to keep it up.');
    if (e.type === 'launch' && s.tut.step >= 1 && s.world.crumples) s.tut.shown = -1, tutorialStep();
  }

  GM.Game = Game;
})();
