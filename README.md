# portfolio-landing

Alex Yamaoka's landing page. A hand-drawn Japanese study, layered in Three.js: Alex sits at the desk with a sable-and-white sheltie beside the mug, and the room sits in front of a rainy Tokyo window. The two planes slide against each other as the pointer moves. The monitor shows a code editor beside a live service log, and the laptop shows a dark code editor, both seen through cutouts in the drawing so the sheltie's ears sit in front of the screens. Through the window are pitched-roof houses, a corner konbini, and an illuminated Tokyo Tower. The light starts rainy, and the mood button steps through sunny, sunset, rainy, and night. The audience is recruiters. The name is in the HTML, so it paints before the scene loads.

## Run

```bash
npm install
npm run dev
npm run build
npm run preview
```

`npm run preview` serves the production build at `http://127.0.0.1:4173`. `vite.config.ts` sets `base: './'`, so `dist/` can be published to GitHub Pages on a project site. There are no analytics, trackers, third-party scripts, or web fonts.

## Looking around

- Move the pointer and the window glides over the city. On a narrow phone, drag sideways from the desk to the tower.
- Hover the monitor, the laptop, the mug, the sheltie, the konbini, or Tokyo Tower to read its name. The sheltie's label is her name, Alice. Hovering the sheltie smiles and wags for about a second after the pointer leaves. The opening frame sits low enough that her tail is in view. Click the konbini, or tap it on a phone, and a short door chime plays. The clip is `src/assets/konbini-chime.mp3` (about six seconds, stereo), imported as a Vite asset URL (`?url&no-inline`) so the built file keeps `base: './'` and is never inlined into JavaScript. The page creates the audio element on that click, at volume 0.3, and a repeat click restarts it from the beginning. The MP3 is not requested until then. Click or tap the sheltie and a short bark plays from `src/assets/sheltie-bark.mp3` (10,223 bytes), imported the same way. The page creates that audio element on the click, at volume 0.7, and a repeat click restarts it from the beginning. The bark is not requested until then. Click the desk lamp to turn it off; the bulb eases into the shade's amber, and the lamp comes back on when the light becomes night.
- About and Projects, under the name or from Alex and the screens, open a translucent panel. The address hash is `#about` or `#projects`, and it clears when the panel closes. Copy for both lives in `src/content.ts`. About Me ends with a card for Alice, the sheltie, with her photo (`src/assets/alice-320.webp` and `alice-640.webp`, lazy-loaded; the browser picks one size). Projects has five cards, each with a screenshot (`src/assets/project-*-480.webp` and `-800.webp`) and a link to its GitHub repo. Four of those repos hold only write-ups and images, so their links read "Write-up (code private)". LogStream's code is public, so its link reads "Write-up (GitHub)". The link preview image is `public/og.jpg` (1200×630). The Projects panel is `display: none` until shown, and Chrome fetches lazy images there anyway, so `loadShots` in `src/drawer.ts` gives the screenshots their URLs only when Projects first opens.
- Click one of those and the page receives that id. The click also appends a line to the log. The sheltie appends `[desk] pet sheltie 200 1ms`. Opening the panel appends `[nav] open -> about` or `[nav] open -> projects`.
- The light opens on rainy, then moves to sunny, sunset, and night, about five seconds each, with a short crossfade (`MOOD_HOLD_MS` in `src/moods.ts`). The mood button shows the current light and the seconds left before the next one. Clicking it steps to the next light immediately and starts that five seconds over.
- Add `?mood=sunny`, `sunset`, `rainy`, or `night` to hold that light. Reduced motion also holds the starting light. The countdown is hidden while a light is held.

## Where a later section plugs in

- `onSelect` in `src/main.ts` receives `monitor`, `laptop`, `mug`, `sheltie`, `konbini`, or `tower`. A konbini click plays the door chime from `src/assets/konbini-chime.mp3`. A sheltie click plays the bark from `src/assets/sheltie-bark.mp3`. Reveal `#sections` and a link in `#site-nav` from here.
- `#site-nav` and `#sections` in `index.html` are in the page and `hidden`.

## Screens and weather

The room and the city are two drawings, `room-fg.webp` and `window-bg.webp`. The page stacks those same files in the first HTML, framed like the opening camera, so the painted room is what you see before WebGL and if WebGL cannot start. The worker draws them on planes. The city plane sits at `z = -0.85`, lined up with the window. A glass plane at `z = -0.18` draws rain, sunbeams, or a sunset wash. The room plane, with a clear window, sits at `z = 0`, so the frame slides over the tower.

The monitor and the laptop are small canvases, mapped onto the screen corners from `coords.json` and parented to the room at `z = -0.004`, so they move with the desk and show through the cutouts. The laptop is a dusty-slate editor with syntax-colored TypeScript, line numbers, and a cursor that blinks and types. Its plane follows the MacBook glass, including the part under the sheltie's ear, so the lines stay straight. It repaints a few times a second. The monitor is split: `desk.ts` on the left, and `api.log` on the right. Each log line has a `HH:MM:SS.mmm` stamp and a level, `INFO` in cyan, `OK` in green, `WARN` in amber. A new line arrives about every half second, and the cursor blinks at the bottom. Hovering or clicking the monitor, the laptop, the mug, the konbini, or the tower appends a `[desk]` line. Clicking the sheltie appends `[desk] pet sheltie 200 1ms`. The mood button appends `[sky] mood -> … (200 2ms)`. The texture is uploaded only when a line arrives or the cursor ticks, at most a few times a second, and the stream pauses when the tab is hidden or the canvas is off screen. Reduced motion keeps one filled frame and does not scroll.

The room texture is straight alpha. The shader drops anything under half coverage and adds no extra light on the cut, so the window, the chair, and the fairy bulbs do not pick up a bright rim.

A shared film grade lifts the black ink into a dusty warm matte, eases the amber, and opens the mids toward cream. It is the same shader on the room, the sheltie's face, and her tail. Sunny is a bright morning, rainy the default honey dusk, and night a step deeper, all on that grade. Sunset keeps the same lifted toe and turns the mids and highlights honey-gold, with sunbeams on the glass. The city keeps its indigo sky in the other moods. At sunset the sky is a honey-and-apricot horizon that rises through peach into lavender, and the roofs and the tower sit in a warm haze. Warm halos sit on the lamp and the string lights, and a faint ring of haze sits on the window. About 190 golden sparkles, from crisp specks to soft circles, drift around the lights, the window, and the upper room. A small screen uses about 100. The pointer stirs the ones it passes, and they spring back. They hold still when motion is reduced. Rain stays on the glass. A red beacon blinks on the tower tip. Steam rises from the mug. The sheltie's tail is its own sprite, pivoted where it meets her hip, and only that mesh rotates. It wags gently, and faster for a moment when the pointer pets her. A blink patch and a smile patch take turns over her painted face. They are opaque cutouts on the same pixels as the painting: a short blink every few seconds, or one closed smile and a happy eye when the timer comes around or the pointer pets her. The room drawing stays still.

## How it stays small

`three` is imported from the worker only. The worker loads after first paint (two frames, then `requestIdleCallback`), and it fetches the two drawings. The procedural room mesh is gone.

- `devicePixelRatio` is capped at 2. Small screens and software renderers use a lower cap and no antialiasing. If the first frames are slow, the cap drops to 1.
- The loop stops when the tab is hidden or the canvas leaves the viewport.
- `prefers-reduced-motion`: one still frame, no scrolling log, no rain motion, no sheltie motion, no drifting or stirred sparkles, no mood cycle, and no parallax spring. A drag still moves the phone view, and a click still changes the mood.
- Without WebGL, the painted room stays on screen and the hint says the interactive desk cannot start.
- The konbini chime and the sheltie bark are separate `.mp3` files in `dist/assets/`. Nothing creates an audio element or requests either file until that object is clicked or tapped, so both stay out of the first-load transfer.

## Production build

`npm run build` (Vite 8, three 0.187). Gzip is `gzip -9` of each file. Transfer is what Chrome reported from `vite preview`. Script and CSS numbers are `transferSize` (body plus headers). The drawings are already WebP, so gzip does not shrink them; their transfer figure is Chrome's encoded length plus headers.

| File | Raw | Gzip | Transferred |
| --- | ---: | ---: | ---: |
| `index.html` | 5,446 | 1,927 | 2,225 |
| `assets/style-2LsEFKMJ.css` | 8,425 | 2,484 | 2,785 |
| `assets/index-Dc8rOOLR.js` | 12,165 | 4,344 | 4,644 |
| `assets/worker-DNTW3rWD.js` | 583,915 | 151,600 | 153,459 |
| `assets/room-fg-I4CYfyXi.webp` | 77,252 | 77,283 | 77,552 |
| `assets/window-bg-Dj8MzsNe.webp` | 47,182 | 47,215 | 47,482 |
| `robots.txt` | 23 | — | not on first paint |

Initial JS is the boot script plus the worker: **152.3 KB gzipped** (4,344 bytes for the boot script, 151,600 bytes for the worker). The tail and face sprites are inlined in the worker. The boot script stays on the first paint path. The two drawings are in the first HTML, and the worker reuses those files. First-load transfer of HTML, CSS, both scripts, and both drawings is **288,147 bytes**. The chime and the bark are not in that figure. Both are inside the budget (initial JS under 200 KB gzipped, first load under 500 KB). The monitor texture is uploaded when a log line arrives or the cursor blinks, and the laptop editor uploads a few times a second. Neither canvas uploads on every frame.

The door chime is its own file, `assets/konbini-chime-8kV6Vv_U.mp3`, 146,121 bytes, served as `audio/mpeg`. Vite keeps it out of the JavaScript. The first load does not request it. The click creates the audio element, and that is the first request. Chrome's `transferSize` for that response is 146,421 bytes. A repeat click restarts the same element from the start and does not download it again.

The sheltie bark is its own file, `assets/sheltie-bark-BqPTq3AE.mp3`, 10,223 bytes, served as `audio/mpeg`. It is imported with `?url&no-inline`, so Vite emits it as a separate asset and does not inline it into JavaScript. The first load does not request it. The click creates the audio element, and that is the first request. Chrome's `transferSize` for that response is 10,523 bytes. A repeat click restarts the same element from the start and does not download it again.

## Lighthouse

Default Lighthouse 13.9 profiles against `vite preview` on this machine. Mobile is simulated slow 4G and a 4× CPU slowdown. Desktop is the desktop preset.

| | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 100 | 100 | 100 | 100 | 1.6 s | 0 ms | 0 |
| Desktop | 100 | 100 | 100 | 100 | 0.4 s | 0 ms | 0 |

Mobile FCP 0.8 s, speed index 0.8 s, time to interactive 1.6 s. Desktop FCP 0.2 s, speed index 0.3 s, time to interactive 0.4 s. Mobile LCP is 1.6 s. Desktop LCP is 0.4 s. The chime and the bark were not requested during either run.

Frame rate on this machine is software WebGL (SwiftShader), so it is not a 60 fps desktop measurement. The loop runs off the main thread. A desktop GPU is what the 60 fps target assumes. The pixel-ratio cap is there for weaker devices.
