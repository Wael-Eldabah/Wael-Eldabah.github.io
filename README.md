# Wael El-Dabah — Living Obsidian

Personal offensive-security portfolio at https://wael-eldabah.github.io/.
The main page is V9.0. `_preview-v8/` preserves the earlier V8.1 study.

## Design

- Reference-led **DM Serif Display** headings and **DM Sans** copy, with DM Mono labels and Allura signature. Fonts and their OFL licenses are hosted locally. The original angular W monogram is retained.
- Obsidian, mint glass and violet light connect the chapters. Project stages and CV perspectives have coordinated accents. Important text remains separate from decorative artwork.
- The mobile hero uses content-driven grid placement: copy, full-width sculpture, controls and portrait occupy separate rows. Controls have larger touch targets and readable small text. The display face was selected by comparing rendered letter shapes against the supplied design image, not by claiming an exact font identification.
- EyeGuard workflow buttons switch between four illustrated stages and synchronize with the research tabs. The hero’s Split sculpture control separates the stone into three faces. Paused and reduced-motion views show the selected state immediately. The CV section shows Industry and Academic & Research side by side on desktop and stacked on mobile. Both PDFs can be opened or downloaded without JavaScript.
- Silver-white display type and mint/lilac section accents preserve hierarchy against the obsidian background. The compact credential desk features eJPT with Wael’s personal INE verification link, eight training programs in a provider-icon grid, and a recognition ribbon. Eleven supplied certificate/event images open in an accessible document viewer. HCIA and HCCDA are described as training/course completion, based on the supplied evidence, not vendor examination credentials. Education remains available through a compact B.Sc. entry. Sources are recorded in `assets/SOURCES.md`.

## Motion

`src/cinematic.js` builds to `dist/cinematic.js`. The renderer composites transparent video, textured artwork, independently moving fragments, particles and light on Canvas 2D. This is a layered cinematic effect, not a real-time 3D mesh or a physical 4D simulation.

| Source | Desktop | Mobile (up to 800 CSS px) |
| --- | --- | --- |
| Obsidian | 1080 × 1080; 3.30 MB | 640 × 640; 1.64 MB |
| Research prism | 960 × 960; 6.69 MB | 640 × 640; 2.81 MB |

Videos are approximately 10 seconds long and use VP9 alpha. Each scene streams one native WebM source in the appropriate size when visible and playing. Static textured artwork remains available while loading, when alpha decoding is unsupported, or when data saving or a 2G connection is detected. Section artwork loads as its scene approaches the viewport.

The EyeGuard feature uses a Canvas geographic globe with filled, shaded Natural Earth geography, D3 horizon clipping, atmospheric lighting, decorative city clusters, a faceted glass perimeter and illustrative signal routes. Workflow changes update its accent; it is not live telemetry.

Default motion runs at **1.15×** real time: sculptures, video playback, atmosphere and continuous CSS ambience. The sculpture speed control spans 0.5–4× and Reset restores 1.15×. Finite UI entrances keep their original timing.

Canvas animation follows the display refresh, clamps simulation steps at 50 ms, pauses outside the viewport and when the page is hidden, and obeys the site's pause controls and reduced-motion preference. Decorative CSS animations also pause outside the viewport. On small screens the full-page particle canvas is disabled while the interactive artwork stays available. Pointer effects are limited to a mouse and stop with global pause. These are implementation behaviors, not a measured device-performance guarantee.

## Development

```sh
npm ci
npm run build
node scripts/verify.mjs
node scripts/check-motion.mjs
npm run serve
```

Use Node.js 20.11+ and Python for the simple static server. GitHub Pages serves the committed files; it does not run the Node build. Commit `dist/cinematic.js` whenever its source changes. Opening the sculpture dialog imports the standalone Three.js bundle in `dist/scene.js`. It releases its renderer, materials and render targets on close. Browsers without WebGL2 retain the layered Canvas view. Commit both renderer bundles after rebuilding.

`scripts/verify.mjs` checks local assets and anchors, unique IDs, font-family wiring, native WebM assets and CV file signatures. Verification scope and remaining limits are in `docs/verification/v8.4.md`; the Cisco course addition is recorded in `docs/verification/v8.4.1.md`.

The four CSS cascade layers are maintained in `styles.css`. Ctrl/Cmd+K opens a searchable list of sections and actions. The stage monitor illustrates EyeGuard with a scrolling trace and packets. Kraken’s project summary is drawn from the published Industry CV.
