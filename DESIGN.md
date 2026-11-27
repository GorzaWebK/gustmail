# Gustmail: design notes

## 1. What the other Gorza games already use

I cloned every public repo on **GorzaWebK** and **GorzaWebA** (18 projects: the ten you listed, plus
Felt Links, Paper Tides, Needle Drop, Overprint, Wobbleworks, Fossil Fixers, Stuntrun and the Brain
Break Lab site) and read their READMEs, CSS variables, fonts and menu code.

| Game | Look | Main palette | Fonts | Menus / HUD | Controls |
| --- | --- | --- | --- | --- | --- |
| Skyhook | 3D sky city, sunsets | night navy, orange, cyan | Segoe UI, mono | stacked button column, full-screen HUD | mouse look, WASD |
| Foundry Arena | 3D steel yards, hazard stripes | steel, safety orange, hazard yellow | Barlow, Saira Stencil | dark steel panels, corner health bar | WASD + mouse |
| Redline | 3D night-city racing | near-black, racing red | Barlow Condensed | dark left-aligned menu, speedo | WASD / arrows |
| Orb Dash | neon synthwave void | black-violet, neon pink, cyan | Orbitron | top HUD strip | lanes, swipe |
| Hop Across | voxel 3D | sky blue, yellow, white | Arial Rounded | 3-column top HUD | arrows, tap |
| Leadlight | stained glass at dusk | indigo stone, gilt | Cormorant Garamond, Spectral | Gothic arch panels | flippers |
| Blueprint Heist | cyanotype blueprint | Prussian blue, white line, amber, stamp red | Architects Daughter, IBM Plex Condensed | taped tracing sheets, title-block HUD, APPROVED stamps | click to move |
| Idle Island | low-poly 3D island | grey-green, sea teal, coin gold | Grenze, Barlow | card panels, build tray | click, drag |
| Borderfall | antique parchment map | umber, parchment, brass | Alegreya SC/Sans | resource bar + side panel | click, keys |
| Gravity.io | deep space glow | space ink, ember | Manrope | mass bar + leaderboard | mouse steer |
| Stuntrun | low-poly desert stunt show | aubergine, marquee yellow | Alfa Slab One, Barlow Condensed | marquee sign menus | keys, touch |
| Felt Links | **felt diorama, side-on**, craft table | oatmeal, mustard, rust, **sage `#93a67f`**, rose, denim | **Fredoka**, Gochi Hand | sewing-pattern envelope menu, **corkboard + push-pin level select**, cross-stitch scorecard | drag to aim |
| Paper Tides | ink + watercolour **coastal village** | **cream `#f4ecd8`**, ink, **sea `#7fa7b5`**, meadow, terracotta | Fraunces, Caveat | field-journal pages, **ink-stamp buttons**, run ends on a **postcard** | click hexes |
| Needle Drop | risograph poster, record | fluoro pink, navy, lemon | Bungee, Rubik | record crate, price stickers | keys, touch |
| Overprint | risograph zine | paper, pink, teal, key black | Courier New | paper sheets, sticky-note pause, **"Stamp Club" rubber stamps** | platformer keys |
| Wobbleworks | sketchbook workshop | paper, blue, lime, tangerine | Permanent Marker, Patrick Hand | clipboard, sketchbook level select, till-receipt HUD; **Windy Cliffs world with wind + updrafts**; **3 stars = goal / thrifty / hidden sock** | drag to place parts |
| Fossil Fixers | field kit, kraft + leather | kraft, rust, olive, navy `#1c2740` | Kalam, Courier Prime | journal cover, **map with pinned notes**, clipboard HUD, **CATALOGUED rubber stamp** | dig, drag |
| Brain Break Lab | calm card grid | cream, violet, ink | system-ui | card grid + iframe player | n/a |

## 2. Where the original plan was too close, and what changed

| Plan item | Too close to | What Gustmail does instead |
| --- | --- | --- |
| Levels are envelopes on a **corkboard** | Felt Links' level select is literally a corkboard with push pins; Fossil Fixers pins notes to a map | Levels are envelopes in a **wooden pigeonhole sorting cabinet**: 4 rows (one per district) × 6 slots = 24 levels. |
| Settings is a **rubber-stamp panel** | Rubber stamps are already in Blueprint Heist (APPROVED), Paper Tides (ink-stamp buttons), Overprint (Stamp Club) and Fossil Fixers (CATALOGUED) | Settings are **brown-paper parcel tags tied on string**. Each tag flips over to show its other side when toggled. Gustmail has no ink-stamp slams anywhere: rewards are lick-and-stick **postage stamps**. |
| 3 stamps for time / breath / **hidden postcard** | Wobbleworks' 3 stars are goal / thrifty / **hidden sock**; Paper Tides ends every run on a postcard | The three stamps are **Delivered**, **Swift** (beat the postmark time) and **Light Breath** (under the breath line). The hidden postcard is **not** a star: it goes into a separate **Postcard Album**, each card a little thank-you note from a townsperson. There is no postcard results screen; results are a thank-you letter sliding out of an opened envelope. |
| Rounded friendly display font | Fredoka is Felt Links' display font; Caveat, Kalam, Gochi Hand, Patrick Hand, Architects Daughter and Permanent Marker are all taken | **Playpen Sans** (rounded handwriting made for young readers) for display and **Lexend** (designed for reading fluency) for body. Neither is used anywhere else. |
| Cream / sage / sky blue / ink navy on a seaside town | Paper Tides is a cream-paper coastal village with sea blue and ink; Felt Links owns that grey-green sage; Fossil Fixers and Needle Drop use navy | The palette is **high-key pastel cut paper with no ink outlines** (shapes are separated only by soft shadows). Cream shifts pink (`#fbf1e6` shell), sage shifts to a minty **seafoam** (`#a8d5c2`), sky goes **powder periwinkle** (`#b8cbef`), peach stays dusty (`#f4b9a0`), and the ink is a **violet-navy** (`#34355f`), never used as a background. Each district also re-tints the set by time of day (morning, noon, golden hour, blue night). |
| Side-on diorama | Felt Links' holes are side-on felt dioramas on a craft table | No table or frame: the diorama fills the screen, with parallax depth layers and a moving sky. Cut paper, not cloth, and no stitching motifs. |
| Wind and updrafts | Wobbleworks' Windy Cliffs world | In Wobbleworks wind is a fixed level hazard. In Gustmail **you are the wind**: you paint it. Warm vents are only a helper. |

## 3. Gustmail's own identity

- **Art:** layered cut paper, wobbly hand-cut polygon edges, soft drop shadows between layers, a
  subtle paper-fibre grain, gentle parallax, no outlines. Wind is chalky pastel swirls with paper
  confetti.
- **Menus:** the title is the live town with the paper plane looping on its own breeze. The main
  menu is the **post office front**, with arched counter windows as buttons. Level select is the
  **pigeonhole cabinet**, settings are **parcel tags**, the account screen is a **PO Box** with its
  key card, pause is a **"Back in five minutes" card** on a string.
- **HUD:** a perforated **postage stamp** in the top-left corner (level, letters to go, timer) and a
  **paper cloud** that shrinks as you use breath, in the top-right.
- **Controls:** draw wind with mouse or finger. Keyboard: arrow keys / WASD move a breeze cursor,
  hold Space to blow. No aiming, no flicking, no steering the plane directly.
- **Sound:** filtered-noise paper rustles, a soft whoosh, a two-tone bicycle-bell chime on delivery,
  and an optional ambient loop of sea wash and slow glockenspiel notes.
