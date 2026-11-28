<div align="center">

<img src="thumbnail.png" width="640" alt="Gustmail: a paper plane rides a painted breeze from the post office to a letterbox in a papercraft seaside town">

# Gustmail

### Paint the wind. Deliver the post.

**▶ Play: <https://gorzawebk.github.io/gustmail/>**

</div>

You are a gust of wind in a sleepy papercraft seaside town. A folded paper aeroplane carrying a letter
pops out of the post office roof, and you guide it to the right letterbox by **drawing wind currents**
with your mouse or finger. Streaks of wind fade after a few seconds, and painting them uses up your
**breath**, so plan your breezes.

- **24 deliveries** in 4 districts, each with its own time of day and a new idea to learn.
- **Free Fly**: a calm mode with no timer, no crumpled planes and endless breath.
- **Daily Route**: a new seeded route every day, the same for everyone.
- **Postcard album**: a postcard is hidden in every delivery, each a thank-you note from the town.
- Plays on Chromebooks, laptops, desktops and tablets, with mouse, touch, pen or keyboard.
- Everything you see and hear is made in code: no image or sound files are loaded.
- School-safe: no chat, no adverts, no outside links, no tracking and no personal data.

## How to play

1. Open **Deliveries** and pick an envelope from the sorting cabinet. Level 1 has a short tutorial.
2. **Click and drag** (or drag a finger) to paint a streak of wind. The plane rides any wind it touches.
3. Steer the plane to the letterbox shown on the stamp in the top-left corner. The waiting letterbox has
   its flag up and a dashed ring around it. Each letter has a symbol (★ ♥ ◆) that matches its letterbox.
4. Painting uses **breath** (the cloud, top right). Rest for a moment and it fills up again.
5. If the plane hits a building, the ground or the sea it gets crumpled and a fresh one is sent out.
   Five crumpled planes and you'll need to try that delivery again.

Each delivery can earn three **postage stamps**:

| Stamp | How to earn it |
| --- | --- |
| Delivered | Deliver every letter |
| Swift | Finish within the postmark time |
| Light Breath | Use less breath than the breath line |

The postmark time and breath line show on the delivery's intro card and on the results letter.
Harbour is open from the start. Each later district opens once you've delivered 4 of the 6 letters in the
one before, and every delivery in an open district can be played in any order, so nobody gets stuck.

### The districts

| District | Time of day | New things |
| --- | --- | --- |
| Harbour | Morning | Painting wind, **kites** (bounce off them for speed), **seagulls** (bumping them knocks you off course) |
| Market Street | Noon | **Washing lines** (a peg grabs the plane for a moment), **bunting** (land on it and slide), **chimney smoke** (bumpy air) |
| Clocktower Hill | Golden hour | **Warm vents** (lift and dry the plane), **windmills** (sails swat the plane), **open windows** (they suck the plane inside) |
| Lighthouse Point | Blue evening | **Rain clouds** (soggy paper is heavy and harder to steer), **sea breeze** gusts (watch the windsock) |

## Controls

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Paint wind | Click and drag / drag a finger | Arrow keys or WASD move the breeze cursor; hold **Space** (or Enter) while moving to blow |
| Pause | ⏸ button | **Esc** or **P** |
| Restart | ↺ button | **R** |
| Sound on/off | 🔈 button | **M** |
| Menus | Tap or click | **Tab** / arrow keys to move, **Enter** to choose, **Esc** to go back |

## Settings

Settings are parcel tags you flip: sound, sea & music, **calm motion** (less bobbing, confetti and
parallax; it starts switched on if the computer asks for reduced motion), **colour-blind friendly**
(Okabe-Ito colours, letters A B C on letterboxes, hatched rain clouds and "!" in open windows),
bigger text, letterbox name tags, and volume.

## Accounts and account codes

Gustmail uses the same account system as the other Gorza games:

- The first time you play you pick a **postal name**. The screen says clearly: **"Don't use your real name."**
  Names are letters, numbers, spaces and `_ . ' -`, up to 16 characters, and they never leave the computer.
- Progress saves automatically in the browser (`localStorage`). If the browser blocks saving (for example
  a private window), the game still works; the PO Box screen warns you to copy your code.
- In the **PO Box** you can **Copy code** or **Download code file**. An account code looks like
  `GM1.z…….1a2b3c4d`. It holds your stamps, unlocked deliveries, postcards, Daily Route results and settings.
- On any computer, paste the code (or load the file) in the PO Box to carry on. There's no server: the code
  *is* the save.
- Format: `GM1.` + payload + `.` + checksum. The payload is `z` + base64url(deflate-raw(JSON)), or `j` +
  base64url(JSON) on browsers that can't compress, and the checksum is an 8-hex FNV-1a of the payload, so a
  half-copied code is caught. Loading a code only accepts known fields with the right types.

## Run it locally

There is no build step. Any static web server works:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

or `npx serve .`. Opening `index.html` straight from disk also works, because the game uses plain
`<script>` tags rather than modules.

The fonts, Playpen Sans and Lexend, are served from the `fonts/` folder, so nothing loads from a font
CDN and school networks that block Google make no difference. Both are under the SIL Open Font License
(the licence texts are in `fonts/`). They're variable fonts trimmed to basic Latin and to the weights the
game uses, 148 KB together; `css/fonts.css` has the details.

### Checking the levels

```bash
node tools/check-levels.js     # flies every level (and a week of Daily Routes) with a bot
node tools/suggest-pars.js     # re-measures postmark times and breath lines after you edit a level
```

The bot plans a route on a grid and paints wind ahead of the plane, just like a player, using the same
physics code as the game. `check-levels.js` exits with an error if any level can't be flown.

### The cover image

`thumbnail.png` (640×360) is drawn by the game's own renderer. Open `tools/cover.html` in a browser
(from a local server or GitHub Pages) to download a 1280×720 PNG or the 640×360 WebP that Brain Break
Lab's thumbnails use.

## Code layout

```
index.html          page structure: canvas, HUD and menu screens
css/fonts.css       @font-face rules for the self-hosted fonts
css/style.css       postal-desk menus, HUD, parcel tags, stamps
fonts/              Playpen Sans and Lexend (WOFF2) with their OFL licences
js/util.js          GM namespace, maths, seeded random numbers
js/physics.js       plane, wind streaks, breath, every obstacle and helper
js/levels.js        the 24 levels, Free Fly scenes, Daily Route generator, postcards
js/bot.js           route-planning wind painter (title demo, Daily Route checks, tools)
js/render.js        layered cut-paper drawing, wind swirls, particles
js/audio.js         Web Audio sound effects and ambient loop
js/input.js         mouse, touch, pen and keyboard drawing
js/save.js          autosave and account codes
js/game.js          one play session: stepping, events, stamps, tutorial
js/ui.js            menus, HUD, pause, results
js/main.js          start-up and the animation loop
tools/              level checker, par tool, cover page
DESIGN.md           research on the other Gorza games and how Gustmail differs
```

## Brain Break Lab entry

A suggested `activities.json` entry (make the WebP with `tools/cover.html`):

```json
{
  "id": "gustmail",
  "title": "Gustmail",
  "description": "Be the wind: paint breezes to fly paper-plane letters to the right letterbox.",
  "category": "Physics",
  "url": "https://gorzawebk.github.io/gustmail/",
  "thumbnail": "assets/thumbs/gustmail.webp",
  "devices": ["computer", "tablet", "phone"],
  "inputs": ["mouse", "keyboard", "touch"],
  "controls": [
    { "action": "Paint wind", "how": "Click and drag, or drag a finger. Keyboard: arrows to move, hold Space to blow" },
    { "action": "Pause", "how": "Esc" },
    { "action": "Restart", "how": "R" }
  ],
  "noTimer": false,
  "needsSound": false,
  "pcOnly": false,
  "hasOnline": false,
  "onlineNote": "",
  "enabled": true
}
```

Gustmail runs happily inside an iframe. It makes no requests to any other website, so the only
address IT needs to allow is `gorzawebk.github.io`.
