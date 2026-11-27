/* Gustmail · levels.js
 * All 24 hand-made levels (4 districts × 6), the Free Fly scenes, the title-screen demo
 * and the seeded Daily Route generator.
 *
 * Coordinates are world units on the 1600 × 900 playfield; y grows downwards and the
 * ground is at y = 830 unless a level says otherwise.
 *
 * A level:
 *   id, name, district (0-3), letters: ['A', 'B'...] in delivery order
 *   spawn: where the plane leaves the post office {x, y, vx, vy}
 *   office: the post office building {x, w, h}; it is solid
 *   solids: buildings, walls, rocks (see physics.js solidPoly for roof shapes)
 *   boxes: letterboxes {id, x, y, who} (the slot centre). Drawn on a post down to whatever is below.
 *   kites, gulls, lines (washing), bunting, chimneys, windows, windmills, vents, clouds, gusts
 *   postcard: hidden bonus {x, y}
 *   par: { time, breath } for the Swift and Light Breath stamps
 *   intro: a short card shown before the level when it brings in something new
 */
(function () {
  'use strict';
  const G = 830;

  // ---- Little builders to keep the level list readable ------------------------------
  const house = (x, w, h, roof, more) => Object.assign({ x, y: G - h, w, h, roof: roof || 'gable', kind: 'house' }, more);
  const tower = (x, w, h, roof, more) => Object.assign({ x, y: G - h, w, h, roof: roof || 'spire', kind: 'tower' }, more);
  const wall = (x, w, h, more) => Object.assign({ x, y: G - h, w, h, roof: 'flat', kind: 'wall' }, more);
  const boat = (x, w, more) => Object.assign({ x, y: G - 34, w, h: 34, roof: 'hull', kind: 'boat' }, more);
  const rock = (poly, more) => Object.assign({ poly, kind: 'rock' }, more);
  const office = (x, h) => ({ x, w: 170, h: h || 250 });
  // The plane pops out of the post office's roof hatch, heading up and to the right.
  const spawnFrom = (o) => ({ x: o.x + o.w * 0.5 + 50, y: G - o.h - 100, vx: 210, vy: -150 });

  const DISTRICTS = [
    { name: 'Harbour', blurb: 'Boats, kites and nosy seagulls.', time: 'Morning' },
    { name: 'Market Street', blurb: 'Washing lines, bunting and chimney smoke.', time: 'Noon' },
    { name: 'Clocktower Hill', blurb: 'Windmills, warm bakery vents and open windows.', time: 'Golden hour' },
    { name: 'Lighthouse Point', blurb: 'Rain clouds and the salty sea breeze.', time: 'Blue evening' },
  ];

  /** Put the office into a level and work out the spawn point. */
  function L(def) {
    const o = def.office || office(40);
    def.office = o;
    def.solids = [Object.assign({ x: o.x, y: G - o.h, w: o.w, h: o.h, roof: 'gable', kind: 'office' })].concat(def.solids || []);
    def.spawn = def.spawn || spawnFrom(o);
    def.ground = def.ground || G;
    def.letters = def.letters || ['A'];
    return def;
  }

  // ---- HARBOUR: draw wind, kites, seagulls -----------------------------------------------
  const harbour = [
    L({
      id: 'h1', name: 'First Post', district: 0, tutorial: true,
      sea: true, seaFrom: 620, seaTo: 1600,
      solids: [wall(560, 120, 70, { kind: 'quay' }), boat(820, 190), boat(1360, 150)],
      boxes: [{ id: 'A', x: 1180, y: 690, who: 'Mo' }],
      postcard: { x: 760, y: 300 },
      par: { time: 20, breath: 80 },
    }),
    L({
      id: 'h2', name: 'Over the Harbour Wall', district: 0,
      sea: true, seaFrom: 1000, seaTo: 1600,
      solids: [wall(640, 90, 330, { kind: 'quay' }), house(860, 150, 210, 'gable'), boat(1180, 200)],
      boxes: [{ id: 'A', x: 1430, y: 640, who: 'Captain Pip' }],
      postcard: { x: 700, y: 610, hide: 'behind' },
      par: { time: 14, breath: 40 },
      intro: { title: 'Up and over', text: 'Paint your wind upwards to lift the plane over the wall. Breath comes back when you rest.' },
    }),
    L({
      id: 'h3', name: 'Kite Day', district: 0,
      sea: true, seaFrom: 1100, seaTo: 1600,
      solids: [house(520, 160, 170, 'gable'), wall(1180, 260, 470, { kind: 'warehouse' })],
      kites: [{ x: 820, y: 640 }, { x: 1020, y: 430 }],
      boxes: [{ id: 'A', x: 1310, y: 300, who: 'Nell' }],
      postcard: { x: 1520, y: 160 },
      par: { time: 15, breath: 45 },
      intro: { title: 'Kites!', text: 'Bump into a kite and it bounces the plane away, fast. Use them like springboards.' },
    }),
    L({
      id: 'h4', name: 'Gull Patrol', district: 0,
      sea: true, seaFrom: 760, seaTo: 1600,
      solids: [boat(860, 220), boat(1240, 180), wall(1420, 140, 300, { kind: 'quay' })],
      gulls: [{ x1: 560, x2: 1100, y: 520, speed: 90 }, { x1: 700, x2: 1300, y: 330, speed: 70 }],
      boxes: [{ id: 'A', x: 1490, y: 440, who: 'Old Wren' }],
      postcard: { x: 1060, y: 160 },
      par: { time: 15, breath: 45 },
      intro: { title: 'Seagulls', text: 'Gulls flap in surprise if you bump them and knock the plane off course. Fly round them.' },
    }),
    L({
      id: 'h5', name: 'Two for the Quay', district: 0, letters: ['A', 'B'],
      sea: true, seaFrom: 900, seaTo: 1600,
      solids: [house(420, 150, 190, 'gable'), house(600, 130, 260, 'gable'), boat(1000, 200), wall(1340, 200, 380, { kind: 'warehouse' })],
      kites: [{ x: 1160, y: 560 }],
      gulls: [{ x1: 820, x2: 1300, y: 300, speed: 80 }],
      boxes: [{ id: 'A', x: 820, y: 660, who: 'Mo' }, { id: 'B', x: 1440, y: 390, who: 'Captain Pip' }],
      postcard: { x: 300, y: 200 },
      par: { time: 34, breath: 90 },
      intro: { title: 'Two letters', text: 'Each letter shows its letterbox. Deliver them in order: a new plane leaves the post office after each one.' },
    }),
    L({
      id: 'h6', name: 'Fish Market Roofs', district: 0, letters: ['A', 'B'],
      sea: true, seaFrom: 1250, seaTo: 1600,
      solids: [house(440, 160, 300, 'gable'), wall(640, 220, 200, { kind: 'warehouse' }), house(920, 160, 380, 'gable'), house(1110, 150, 240, 'gable'), boat(1340, 200)],
      kites: [{ x: 790, y: 480 }, { x: 1400, y: 560 }],
      gulls: [{ x1: 480, x2: 1000, y: 250, speed: 100 }, { x1: 1000, x2: 1500, y: 420, speed: 80 }],
      boxes: [{ id: 'A', x: 740, y: 580, who: 'Fishmonger Ada' }, { id: 'B', x: 1185, y: 440, who: 'Nell' }],
      postcard: { x: 1530, y: 700 },
      par: { time: 36, breath: 100 },
    }),
  ];

  // ---- MARKET STREET: washing lines, bunting, chimney smoke --------------------------------
  const market = [
    L({
      id: 'm1', name: 'Washing Day', district: 1,
      solids: [house(400, 170, 430, 'gable'), house(760, 170, 470, 'gable'), house(1120, 170, 400, 'gable')],
      lines: [{ x1: 570, y1: 470, x2: 760, y2: 470, sag: 40 }, { x1: 930, y1: 430, x2: 1120, y2: 470, sag: 36 }, { x1: 570, y1: 620, x2: 760, y2: 620, sag: 30 }],
      boxes: [{ id: 'A', x: 1430, y: 700, who: 'Mrs Bramble' }],
      postcard: { x: 665, y: 760 },
      par: { time: 16, breath: 50 },
      intro: { title: 'Washing lines', text: 'Touch a washing line and a clothes peg grabs the plane for a moment, then drops it. Go over or under.' },
    }),
    L({
      id: 'm2', name: 'Bunting Run', district: 1,
      solids: [house(430, 150, 470, 'gable'), house(1300, 180, 330, 'gable'), wall(700, 260, 300, { kind: 'stall' })],
      bunting: [{ x1: 600, y1: 320, x2: 1290, y2: 450, sag: 90 }],
      boxes: [{ id: 'A', x: 1530, y: 600, who: 'Mr Okafor' }],
      postcard: { x: 840, y: 120 },
      par: { time: 12, breath: 40 },
      intro: { title: 'Bunting', text: 'Bunting is a slide! Land on it and the plane zips along to the end and flies off. Breath-free speed.' },
    }),
    L({
      id: 'm3', name: 'Chimney Pots', district: 1,
      solids: [house(420, 200, 380, 'gable'), house(660, 200, 330, 'gable'), house(900, 200, 400, 'gable'), house(1140, 200, 350, 'gable')],
      chimneys: [{ x: 560, y: 380 }, { x: 790, y: 420 }, { x: 1040, y: 350, phase: 1.3 }, { x: 1280, y: 400, phase: 0.4 }],
      boxes: [{ id: 'A', x: 1480, y: 680, who: 'Baker Lou' }],
      postcard: { x: 1260, y: 150 },
      par: { time: 15, breath: 50 },
      intro: { title: 'Chimney smoke', text: 'Puffs of smoke make the air bumpy and push the plane about. Wait for a gap, or go round.' },
    }),
    L({
      id: 'm4', name: 'Market Awnings', district: 1, letters: ['A', 'B'],
      solids: [house(440, 150, 360, 'gable'), wall(640, 200, 180, { kind: 'stall' }), house(930, 150, 440, 'gable'), house(1180, 170, 300, 'gable')],
      chimneys: [{ x: 1040, y: 330 }],
      lines: [{ x1: 1080, y1: 560, x2: 1180, y2: 560, sag: 24 }, { x1: 590, y1: 520, x2: 640, y2: 650, sag: 10 }],
      boxes: [{ id: 'A', x: 760, y: 560, who: 'Fruit stall' }, { id: 'B', x: 1470, y: 640, who: 'Mrs Bramble' }],
      postcard: { x: 1240, y: 690, hide: 'behind' },
      par: { time: 32, breath: 100 },
    }),
    L({
      id: 'm5', name: 'Parade Day', district: 1, letters: ['A', 'B'],
      solids: [house(440, 150, 360, 'gable'), house(820, 160, 260, 'gable'), house(1260, 170, 420, 'gable')],
      bunting: [{ x1: 590, y1: 360, x2: 1000, y2: 430, sag: 60, dir: 1 }, { x1: 1060, y1: 250, x2: 1340, y2: 230, sag: 60 }],
      gulls: [{ x1: 700, x2: 1200, y: 170, speed: 90 }],
      boxes: [{ id: 'A', x: 1110, y: 700, who: 'Bandstand' }, { id: 'B', x: 1520, y: 560, who: 'Mr Okafor' }],
      postcard: { x: 560, y: 160 },
      par: { time: 30, breath: 90 },
    }),
    L({
      id: 'm6', name: 'Rooftop Round', district: 1, letters: ['A', 'B', 'C'],
      solids: [house(400, 150, 300, 'gable'), house(580, 160, 450, 'gable'), house(800, 160, 300, 'gable'), house(1020, 180, 470, 'gable'), house(1260, 170, 330, 'gable')],
      chimneys: [{ x: 640, y: 380 }, { x: 1100, y: 360, phase: 1 }],
      lines: [{ x1: 740, y1: 580, x2: 800, y2: 580, sag: 16 }, { x1: 960, y1: 600, x2: 1020, y2: 600, sag: 18 }],
      gulls: [{ x1: 1150, x2: 1500, y: 220, speed: 70 }],
      boxes: [{ id: 'A', x: 880, y: 380, who: 'Tailor Sim' }, { id: 'B', x: 1345, y: 360, who: 'Baker Lou' }, { id: 'C', x: 1500, y: 700, who: 'Mrs Bramble' }],
      postcard: { x: 470, y: 170 },
      par: { time: 50, breath: 150 },
    }),
  ];

  // ---- CLOCKTOWER HILL: warm vents, windmills, open windows -----------------------------
  const hill = [
    L({
      id: 'c1', name: 'Warm Bakery', district: 2,
      solids: [house(560, 220, 220, 'gable', { kind: 'bakery' }), tower(1240, 200, 520, 'flat')],
      vents: [{ x: 880, y: G, w: 110, h: 620 }],
      boxes: [{ id: 'A', x: 1340, y: 220, who: 'Clockkeeper Ivo' }],
      postcard: { x: 1520, y: 760 },
      par: { time: 14, breath: 40 },
      intro: { title: 'Warm air', text: 'Warm air from the bakery vent lifts the plane high, and dries it out too.' },
    }),
    L({
      id: 'c2', name: 'Windmill Lane', district: 2,
      solids: [tower(770, 90, 360, 'dome', { kind: 'mill' }), house(1100, 180, 220, 'gable')],
      windmills: [{ x: 815, y: 470, r: 150, speed: 0.9 }],
      boxes: [{ id: 'A', x: 1440, y: 620, who: 'Miller Rosa' }],
      postcard: { x: 815, y: 180 },
      par: { time: 14, breath: 45 },
      intro: { title: 'Windmills', text: 'Spinning sails swat the plane away. Slip past between the sails, or go round.' },
    }),
    L({
      id: 'c3', name: 'Open Windows', district: 2,
      solids: [house(440, 220, 500, 'flat', { kind: 'flats' }), house(860, 220, 560, 'flat', { kind: 'flats' })],
      windows: [{ x: 550, y: 430, open: 2.2, shut: 2.2 }, { x: 970, y: 380, open: 2.4, shut: 2.0, phase: 1.2 }, { x: 970, y: 560, open: 2.0, shut: 2.6 }],
      boxes: [{ id: 'A', x: 1380, y: 520, who: 'Grandad Teo' }],
      postcard: { x: 750, y: 760 },
      par: { time: 16, breath: 55 },
      intro: { title: 'Open windows', text: 'Open windows suck the plane inside! They open and close in turn, so time your wind.' },
    }),
    L({
      id: 'c4', name: 'Up the Hill', district: 2, letters: ['A', 'B'],
      solids: [rock([300, G, 1600, G, 1600, 520, 1150, 560, 700, 700], { kind: 'hill' }), house(1250, 160, 200, 'gable', { y: 360 }), tower(1470, 80, 300, 'dome', { kind: 'mill', y: 250 })],
      windmills: [{ x: 1510, y: 345, r: 95, speed: 1.2 }],
      vents: [{ x: 620, y: 740, w: 100, h: 500 }],
      boxes: [{ id: 'A', x: 960, y: 520, who: 'Miller Rosa' }, { id: 'B', x: 1330, y: 175, who: 'Clockkeeper Ivo' }],
      postcard: { x: 1560, y: 120 },
      par: { time: 30, breath: 90 },
    }),
    L({
      id: 'c5', name: 'Clockwork', district: 2, letters: ['A', 'B'],
      solids: [tower(420, 90, 330, 'dome', { kind: 'mill' }), house(760, 240, 500, 'flat', { kind: 'flats' }), tower(1200, 90, 380, 'dome', { kind: 'mill' })],
      windmills: [{ x: 465, y: 440, r: 120, speed: 1.0 }, { x: 1245, y: 390, r: 130, speed: -1.1 }],
      windows: [{ x: 880, y: 420, open: 2.0, shut: 2.4 }],
      vents: [{ x: 1030, y: G, w: 90, h: 520 }],
      boxes: [{ id: 'A', x: 880, y: 250, who: 'Grandad Teo' }, { id: 'B', x: 1470, y: 650, who: 'Miller Rosa' }],
      postcard: { x: 620, y: 770 },
      par: { time: 32, breath: 100 },
    }),
    L({
      id: 'c6', name: 'Twelve O\'Clock', district: 2, letters: ['A', 'B', 'C'],
      solids: [house(400, 160, 260, 'gable', { kind: 'bakery' }), tower(700, 160, 620, 'spire', { kind: 'clock', rh: 120 }), house(1000, 220, 420, 'flat', { kind: 'flats' }), tower(1290, 90, 330, 'dome', { kind: 'mill' })],
      windmills: [{ x: 1335, y: 440, r: 110, speed: 1.1 }],
      windows: [{ x: 1110, y: 520, open: 2.3, shut: 2.3 }],
      vents: [{ x: 600, y: G, w: 100, h: 640 }],
      boxes: [{ id: 'A', x: 600, y: 230, who: 'Clockkeeper Ivo' }, { id: 'B', x: 1110, y: 330, who: 'Grandad Teo' }, { id: 'C', x: 1540, y: 700, who: 'Miller Rosa' }],
      postcard: { x: 940, y: 120 },
      par: { time: 50, breath: 150 },
    }),
  ];

  // ---- LIGHTHOUSE POINT: rain clouds and sea-breeze gusts --------------------------------
  const point = [
    L({
      id: 'l1', name: 'Drizzle', district: 3,
      sea: true, seaFrom: 1320, seaTo: 1600,
      solids: [house(620, 160, 200, 'gable')],
      clouds: [{ x: 900, y: 300, w: 300 }],
      vents: [{ x: 1150, y: G, w: 90, h: 420 }],
      boxes: [{ id: 'A', x: 1400, y: 300, who: 'Keeper June' }],
      postcard: { x: 900, y: 150 },
      par: { time: 14, breath: 45 },
      intro: { title: 'Rain clouds', text: 'Rain makes the paper soggy and heavy, so wind moves it less. Warm vents dry it out.' },
    }),
    L({
      id: 'l2', name: 'Sea Breeze', district: 3,
      sea: true, seaFrom: 700, seaTo: 1600,
      solids: [rock([700, G, 700, 640, 820, 600, 900, 660, 900, G], { kind: 'rock' }), rock([1200, G, 1220, 520, 1320, 470, 1420, 540, 1440, G], { kind: 'rock' })],
      gusts: [{ x: 600, y: 120, w: 900, h: 300, dx: 1, dy: 0.15, period: 5, power: 420 }],
      boxes: [{ id: 'A', x: 1330, y: 380, who: 'Keeper June' }],
      postcard: { x: 560, y: 740 },
      par: { time: 14, breath: 40 },
      intro: { title: 'Sea breeze', text: 'Gusts of sea breeze blow in pulses (watch the streamers). Ride them for free speed.' },
    }),
    L({
      id: 'l3', name: 'Cliff Path', district: 3,
      sea: true, seaFrom: 1150, seaTo: 1600,
      solids: [rock([300, G, 300, 560, 520, 520, 760, 560, 900, 640, 1100, 700, 1150, G], { kind: 'cliff' }), house(500, 150, 160, 'gable', { y: 360 })],
      gulls: [{ x1: 700, x2: 1250, y: 420, speed: 90 }],
      clouds: [{ x: 1000, y: 200, w: 260, x1: 850, x2: 1200, speed: 50 }],
      boxes: [{ id: 'A', x: 1450, y: 560, who: 'Fisher Bo' }],
      postcard: { x: 1560, y: 760 },
      par: { time: 15, breath: 50 },
      office: { x: 40, w: 170, h: 340 },
    }),
    L({
      id: 'l4', name: 'Storm Lantern', district: 3, letters: ['A', 'B'],
      sea: true, seaFrom: 900, seaTo: 1600,
      solids: [house(400, 180, 260, 'gable'), house(640, 160, 360, 'gable'), rock([1300, G, 1320, 560, 1460, 520, 1560, 600, 1600, G], { kind: 'rock' })],
      clouds: [{ x: 900, y: 260, w: 260, x1: 760, x2: 1150, speed: 60 }, { x: 1200, y: 160, w: 220, x1: 1050, x2: 1400, speed: 45, phase: 2 }],
      gusts: [{ x: 850, y: 420, w: 500, h: 260, dx: -1, dy: -0.2, period: 6, power: 380 }],
      vents: [{ x: 880, y: G, w: 90, h: 400 }],
      boxes: [{ id: 'A', x: 1080, y: 640, who: 'Fisher Bo' }, { id: 'B', x: 1440, y: 420, who: 'Keeper June' }],
      postcard: { x: 540, y: 140 },
      par: { time: 32, breath: 100 },
    }),
    L({
      id: 'l5', name: 'Lighthouse Keeper', district: 3, letters: ['A', 'B'],
      sea: true, seaFrom: 760, seaTo: 1600,
      solids: [rock([1040, G, 1060, 640, 1200, 600, 1380, 640, 1400, G], { kind: 'rock' }), tower(1160, 110, 560, 'dome', { kind: 'lighthouse', y: 180 })],
      gusts: [{ x: 300, y: 160, w: 700, h: 260, dx: 1, dy: -0.1, period: 5.5, power: 420 }],
      clouds: [{ x: 700, y: 520, w: 240, x1: 560, x2: 880, speed: 40 }],
      gulls: [{ x1: 1250, x2: 1560, y: 300, speed: 70 }],
      boxes: [{ id: 'A', x: 900, y: 700, who: 'Fisher Bo' }, { id: 'B', x: 1215, y: 75, who: 'Keeper June' }],
      postcard: { x: 1520, y: 760 },
      par: { time: 34, breath: 100 },
    }),
    L({
      id: 'l6', name: 'Last Post', district: 3, letters: ['A', 'B', 'C'],
      sea: true, seaFrom: 1200, seaTo: 1600,
      solids: [house(390, 140, 260, 'gable'), tower(560, 90, 300, 'dome', { kind: 'mill' }), house(880, 200, 380, 'gable'), rock([1220, G, 1240, 600, 1380, 560, 1460, 620, 1480, G], { kind: 'rock' })],
      windmills: [{ x: 605, y: 410, r: 110, speed: 1.0 }],
      clouds: [{ x: 1000, y: 230, w: 240, x1: 820, x2: 1180, speed: 50 }],
      gusts: [{ x: 1100, y: 280, w: 480, h: 220, dx: -1, dy: 0, period: 5, power: 360 }],
      vents: [{ x: 780, y: G, w: 90, h: 520 }],
      bunting: [{ x1: 1080, y1: 480, x2: 1240, y2: 560, sag: 30, dir: 1 }],
      boxes: [{ id: 'A', x: 450, y: 420, who: 'Keeper June' }, { id: 'B', x: 980, y: 290, who: 'Fisher Bo' }, { id: 'C', x: 1530, y: 480, who: 'Gust\'s own letterbox' }],
      postcard: { x: 1540, y: 180 },
      par: { time: 52, breath: 160 },
    }),
  ];

  const LEVELS = harbour.concat(market, hill, point);
  LEVELS.forEach((l, i) => { l.index = i; l.num = i + 1; });

  // ---- Postcards: one hidden in each level, each a thank-you note from the town -----------
  const POSTCARDS = [
    'Dear Gust, the tide brought me a shell shaped like a heart. Thank you for the breeze! — Mo',
    'Gust! My hat blew off and landed on a boat. Best day ever. — Captain Pip',
    'Our kite went higher than the warehouse today. Was that you? — Nell',
    'The gulls say hello. Well, they say "squawk". — Old Wren',
    'Thanks for drying my socks on the line. — Mo',
    'Fresh fish, fresh air, fresh letters. Lovely. — Ada',
    'Every sheet on my line flapped like a flag. — Mrs Bramble',
    'I slid down the bunting too. Don\'t tell anyone. — Mr Okafor',
    'The bread smells extra good when you blow. — Baker Lou',
    'Three apples rolled off my stall. All caught! — Fruit stall',
    'The band played louder with you about. — Bandstand',
    'Your letters always arrive crisp. — Tailor Sim',
    'Warm buns for the wind, any time. — Baker Lou',
    'You turned my sails all night. Flour for everyone! — Miller Rosa',
    'Please close my window on your way out. — Grandad Teo',
    'I can see the whole bay from up here. — Rosa',
    'The clock chimed twelve just as you flew by. — Ivo',
    'Tick, tock, whoosh. — Clockkeeper Ivo',
    'I left my umbrella at home. Oops. — Keeper June',
    'The sea breeze smells of salt and seaweed. — June',
    'A puffin landed on my porch! — Fisher Bo',
    'The storm lantern is lit. Safe flying. — Bo',
    'From the top of the lighthouse, the town looks like paper. — June',
    'Dear Gust, this one\'s for you. Thank you for every letter. — The whole town',
  ];

  // ---- Free Fly scenes: calm sandboxes, one per district ------------------------------------
  const FREEFLY = [
    L({ id: 'f0', name: 'Harbour', district: 0, sea: true, seaFrom: 700, seaTo: 1600,
      solids: [house(380, 150, 200, 'gable'), boat(900, 200), boat(1300, 160)],
      kites: [{ x: 700, y: 400 }, { x: 1150, y: 300 }], gulls: [{ x1: 600, x2: 1400, y: 200, speed: 60 }],
      boxes: [{ id: 'A', x: 600, y: 600, who: 'Mo' }, { id: 'B', x: 1100, y: 640, who: 'Pip' }, { id: 'C', x: 1500, y: 300, who: 'Nell' }] }),
    L({ id: 'f1', name: 'Market Street', district: 1,
      solids: [house(360, 170, 380, 'gable'), house(760, 170, 300, 'gable'), house(1160, 170, 420, 'gable')],
      bunting: [{ x1: 530, y1: 330, x2: 760, y2: 420, sag: 40 }, { x1: 930, y1: 420, x2: 1160, y2: 330, sag: 40 }],
      chimneys: [{ x: 1240, y: 410 }],
      boxes: [{ id: 'A', x: 640, y: 700, who: 'Bramble' }, { id: 'B', x: 1040, y: 700, who: 'Okafor' }, { id: 'C', x: 1480, y: 560, who: 'Lou' }] }),
    L({ id: 'f2', name: 'Clocktower Hill', district: 2,
      solids: [tower(700, 160, 560, 'spire', { kind: 'clock', rh: 110 }), tower(1200, 90, 330, 'dome', { kind: 'mill' })],
      windmills: [{ x: 1245, y: 440, r: 120, speed: 0.6 }], vents: [{ x: 500, y: G, w: 100, h: 600 }],
      boxes: [{ id: 'A', x: 600, y: 240, who: 'Ivo' }, { id: 'B', x: 1000, y: 650, who: 'Teo' }, { id: 'C', x: 1500, y: 640, who: 'Rosa' }] }),
    L({ id: 'f3', name: 'Lighthouse Point', district: 3, sea: true, seaFrom: 600, seaTo: 1600,
      solids: [rock([1040, G, 1060, 640, 1200, 600, 1380, 640, 1400, G], { kind: 'rock' }), tower(1160, 110, 560, 'dome', { kind: 'lighthouse', y: 180 })],
      gusts: [{ x: 300, y: 160, w: 700, h: 260, dx: 1, dy: -0.1, period: 6, power: 300 }],
      boxes: [{ id: 'A', x: 600, y: 640, who: 'Bo' }, { id: 'B', x: 1215, y: 75, who: 'June' }, { id: 'C', x: 1520, y: 500, who: 'June' }] }),
  ];

  // The title screen flies a quiet loop over a plain harbour.
  const DEMO = L({ id: 'demo', name: 'Demo', district: 0, sea: true, seaFrom: 760, seaTo: 1600,
    solids: [house(520, 160, 200, 'gable'), boat(980, 200)],
    boxes: [{ id: 'A', x: 1380, y: 380, who: 'Mo' }, { id: 'B', x: 760, y: 360, who: 'Pip' }] });

  // ---- Daily Route ----------------------------------------------------------------------------
  /**
   * Build a level from a date key like "2026-11-27". Everyone gets the same route that day.
   * The generator tries a few layouts and keeps the first one the bot can fly.
   */
  function daily(key, check) {
    const U = GM.U;
    for (let attempt = 0; attempt < 14; attempt++) {
      const r = U.rng(U.hash('gustmail-' + key + '-' + attempt));
      const pick = (a) => a[Math.floor(r() * a.length)];
      const between = (a, b) => a + r() * (b - a);
      const district = U.hash(key) % 4;
      const def = { id: 'daily', name: 'Daily Route', district, letters: ['A', 'B'], solids: [], daily: key };
      if (district === 0 || district === 3) { def.sea = true; def.seaFrom = 1100; def.seaTo = 1600; }
      // a row of buildings with gaps
      let x = 330;
      const tops = [];
      while (x < 1380) {
        const w = between(130, 200), h = between(140, 460);
        const roof = district === 2 && r() < 0.3 ? 'flat' : pick(['gable', 'gable', 'flat']);
        def.solids.push(house(x, w, h, roof, roof === 'flat' && district === 2 ? { kind: 'flats' } : null));
        tops.push({ x: x + w / 2, top: G - h - (roof === 'gable' ? w * 0.45 : 0), w, h });
        x += w + between(110, 220);
      }
      // two letterboxes: one hovering above a rooftop, one at street level near the end
      const t1 = tops[1 + Math.floor(r() * Math.max(1, tops.length - 2))];
      const boxes = [{ id: 'A', x: t1.x, y: Math.max(90, t1.top - 70), who: 'A neighbour' }];
      boxes.push({ id: 'B', x: between(1440, 1540), y: between(380, 700), who: 'A friend' });
      if (r() < 0.5) boxes.reverse(), boxes[0].id = 'A', boxes[1].id = 'B';
      def.boxes = boxes;
      // a couple of the district's obstacles in the gaps
      const gapX = () => between(420, 1320);
      const add = (kind) => {
        if (kind === 'kite') (def.kites = def.kites || []).push({ x: gapX(), y: between(300, 620) });
        if (kind === 'gull') { const a = between(400, 900); (def.gulls = def.gulls || []).push({ x1: a, x2: a + between(250, 500), y: between(200, 480), speed: between(60, 100) }); }
        if (kind === 'chimney') { const t = pick(tops); (def.chimneys = def.chimneys || []).push({ x: t.x, y: t.top + 10, phase: r() * 2 }); }
        if (kind === 'line') { const i = Math.floor(r() * (tops.length - 1)); const a = tops[i], b = tops[i + 1]; const y = Math.max(G - Math.min(a.h, b.h) + 60, 450); (def.lines = def.lines || []).push({ x1: a.x + a.w / 2, y1: y, x2: b.x - b.w / 2, y2: y, sag: 30 }); }
        if (kind === 'vent') (def.vents = def.vents || []).push({ x: gapX(), y: G, w: 90, h: between(380, 560) });
        if (kind === 'cloud') { const c = between(600, 1200); (def.clouds = def.clouds || []).push({ x: c, y: between(160, 300), w: 230, x1: c - 120, x2: c + 120, speed: 40 }); }
        if (kind === 'gust') (def.gusts = def.gusts || []).push({ x: between(300, 700), y: 140, w: 700, h: 220, dx: 1, dy: 0, period: 5, power: 360 });
        if (kind === 'bunting') { const i = Math.floor(r() * (tops.length - 1)); const a = tops[i], b = tops[i + 1]; (def.bunting = def.bunting || []).push({ x1: a.x, y1: a.top - 30, x2: b.x, y2: b.top - 30, sag: 50 }); }
      };
      const pool = [['kite', 'gull', 'gull', 'kite'], ['chimney', 'line', 'bunting', 'chimney'], ['vent', 'chimney', 'vent', 'kite'], ['cloud', 'gust', 'vent', 'gull']][district];
      const n = 2 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) add(pick(pool));
      def.postcard = { x: between(400, 1500), y: between(110, 200) };
      const lvl = L(def);
      lvl.index = -1; lvl.num = 0;
      if (!check) return lvl;
      const res = GM.Bot.simulate(lvl, 25, true);
      if (res.ok && res.crumples === 0) {
        lvl.par = { time: Math.ceil(res.time * 1.6 + 4), breath: Math.ceil(res.breath * 1.5 + 15) };
        return lvl;
      }
    }
    // a safe fallback that is always flyable
    const safe = JSON.parse(JSON.stringify(LEVELS[4]));
    safe.id = 'daily'; safe.name = 'Daily Route'; safe.daily = key; safe.index = -1; safe.num = 0;
    return safe;
  }

  GM.Levels = { LEVELS, DISTRICTS, POSTCARDS, FREEFLY, DEMO, daily, GROUND: G };
})();
