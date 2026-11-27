/* Gustmail · main.js
 * Boots the game: loads the save, sets up drawing, input and menus, then runs one
 * requestAnimationFrame loop. While you're in the menus, the town behind them plays a
 * quiet demo flight painted by the bot.
 */
(function () {
  'use strict';
  const canvas = document.getElementById('scene');
  let demo = null, last = performance.now();

  function makeDemo() {
    const w = GM.Physics.createWorld(GM.Levels.DEMO, { freeFly: true });
    demo = { world: w, bot: GM.Bot.create(w), acc: 0 };
  }

  function boot() {
    GM.Save.load();
    GM.Render.init(canvas);
    GM.UI.init();
    GM.UI.applySettings();
    GM.Input.init(canvas, {
      enabled: () => GM.Game.active(),
      start: GM.Game.strokeStart,
      paint: GM.Game.strokePaint,
      end: GM.Game.strokeEnd,
      planePos: GM.Game.planePos,
      key: GM.UI.key,
    });
    makeDemo();
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(GM.Render.resize, 120); });
    // re-bake the paper once the web fonts arrive, so signs use the right lettering
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => GM.Render.resize());
    // pause automatically if the tab is hidden mid-flight
    document.addEventListener('visibilitychange', () => { if (document.hidden && GM.Game.active()) GM.Game.pause(); });
    GM.UI.show('title');
    requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try {
      if (GM.Game.session()) {
        GM.Game.update(dt);
        GM.Game.draw(dt);
      } else {
        stepDemo(dt);
      }
    } catch (e) {
      // keep the loop alive even if one frame goes wrong
      if (window.console) console.error(e);
    }
    requestAnimationFrame(frame);
  }

  function stepDemo(dt) {
    const d = demo, w = d.world, P = GM.Physics;
    d.acc += dt;
    while (d.acc >= P.T.STEP) {
      d.bot.update(P.T.STEP);
      P.step(w, P.T.STEP);
      for (const e of w.events) if (e.type === 'deliver') { GM.Render.burst(e.x, e.y, 18); GM.Render.sparkle(e.x, e.y, 8); }
      w.events.length = 0;
      d.acc -= P.T.STEP;
    }
    // start afresh now and then so the segment list never grows forever
    if (w.clock > 240) makeDemo();
    GM.Render.draw({ level: GM.Levels.DEMO, world: w, dt, cursor: null });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
