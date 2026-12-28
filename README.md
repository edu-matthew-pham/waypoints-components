# Waypoints Components

Host-independent educational components for Learning Waypoints. App Builder and Tutorials own their own adapters, configuration, learning content, and distribution. Components do not depend on either host.

## Design direction (19 Dec 2026)

The goal is portable building blocks for learning **and** for students creating their own applications, not a collection of complete educational apps. The wider ecosystem has three complementary layers:

- APIs supply reusable services/data; libraries supply reusable algorithms or logic; web components supply reusable interfaces and interactions. Platforms (Tutorials, App Builder or another website) compose these building blocks.
- Source candidates from three areas: existing Waypoints boards and tools with demonstrated reuse; educational community projects such as HAXTheWeb; and general-purpose community components/libraries for original student apps (media, data, visualisation, 3D, creative and practical tools). H5P, MathLive, PhET and JSXGraph are useful comparisons or possible dependencies, not blanket adoption decisions.
- HAX is an education-oriented content authoring ecosystem; its independent components are useful for teacher-authored content and student learning activities. Developers can adapt individual components without adopting the authoring platform. HAX is not the limit of what students should be able to create. Check the actual component API, upstream licence, maintenance, portability, footprint and accessibility. Reuse as-is when suitable; wrap only what is needed, and build a small native alternative when upstream behaviour is a poor fit.

### Component design defaults

- One clear responsibility; host-neutral naming and state. Keep curriculum examples, scoring policy, sequencing, persistence and app-specific decisions in host configuration or adapters where practical.
- Make the common path plug-and-play: sensible defaults, documented properties (including structured data when needed), public actions/methods and named events. Supply a standalone example. No reliance on private DOM, undocumented upstream internals or a particular host.
- Prefer configuration first (change content/range/appearance), then composition (connect events and actions to other widgets, application logic or extensions). Use documented styling hooks where useful. Fundamental changes to the component's semantics or internal behaviour may require source changes; extend or fork upstream only when warranted. Avoid speculative option overload.
- Native custom elements and small pure models are the default for simple interactions; Lit is appropriate when reactive state meaningfully simplifies a component. A library can sit beneath the component. Neither choice should require the consuming website to adopt that framework.
- Keep the direct web-component API independent of the host; an optional self-contained iframe distribution can provide a narrower, versioned primitive message contract for sandboxed App Builder extensions or Tutorials boards. These are related integration paths, not the same thing. Preserve source ownership, pin versions and verify assets; review upstream notices and licence compatibility.
- Load optional dependencies only when needed; prefer local/offline operation, independent instances, clean teardown, predictable sizing, keyboard/touch support, accessible labels/focus and privacy-preserving defaults. Test the standalone demo and representative host use, including export where relevant. Record limitations; passing automated tests is not a classroom trial or a full accessibility audit.
- Adopt or extract components to solve concrete needs, not to maximise the catalogue. Keep rich host-specific boards intact until a compatible replacement is justified.

The next broader review should consider general-purpose components for student-created apps, not just educational activities. Investigate candidates before committing to new dependencies, and use representative templates/lessons to demonstrate genuinely reusable behaviour.

### Discoverability for people and AI

`catalog.json` has a full interface for every component (see Component interfaces). A host can use it for an insert/configure picker and for its text format, prompt and checker, as App Builder does. Tutorials can use the same contracts through its board adapters. An agent should be able to select and compose a tested component without inventing HTML/JavaScript or undocumented messages, and a student should be able to do the equivalent visually.

Prefer optional Embed for specialised self-contained UIs, and dedicated native extensions only when deeper host integration warrants it. Keep the library host-independent, with no requirement to rewrite the host's working Core. App Builder's picker was the contract's first user. See [App Builder roadmap](https://github.com/edu-matthew-pham/waypoints-tools/blob/main/app-builder/ROADMAP.md).

A future Tutorials Web Components course is proposed in the [Code roadmap](https://github.com/edu-matthew-pham/waypoints-tutorials/blob/main/roadmap/code.md): use, configure, connect, author and then consider Lit. No course implementation is implied.

## Explore the components

After cloning the repository, run `npm ci`, `npm run build`, then serve the repository over HTTP (for example `python -m http.server 8000`). Open `http://localhost:8000/demo/` for all eleven independent demos (including prototypes). The lightweight `catalog.json` maps component IDs to demos, versioned assets and, once integrated, the corresponding App Builder templates and Tutorials lessons, without requiring either host at runtime. Tutorials integration links may not be live until the next whole-site publish.

## Component interfaces (0.10.0)

Every component has an `interface` in `catalog.json` (Number line, Timeline and Probability trials since 0.10.0, the rest since 0.11.0): everything a host needs to offer the component without its own code. App Builder's picker is the first user.

- `version` is the release where this component last changed. Hosts keep the file for each version they have used, so an app made with it stays the same. `file` and `marker` say which page to use and where its settings go.
- `settings`: `number` (`min`, `max`, `above`, `whole`, `moreThan` another setting), `text` (`maxLength`, `long`, `optional`), `yesno`, and `list` (`min` and `max` rows, each with `fields`; a field can be `unique`). Every setting has a `default`.
- `sends` and `actions`: the message names, each with its type and plain words. `atStart` means it is also sent once on loading. An action of type `true` wants the value true.
- `label` and `hint`: its name and a short line for a picker, in words for students.
- `size`, `objectName` and `example`: a good starting size, a name for the new object, and settings that make a working component.

`src/contract.js` (pure) reads an interface: `startingSettings`, `checkSettings` and `componentPage`. Vendor it with `catalog.json`; `manifest.json` lists both under `contract`. `test/interfaces.browser.mjs` runs each component against its own entry, so a name or a starting value that isn't true fails the tests.

New in this release: Number line and Probability trials send their values once at the start, as Timeline did. Probability trials also takes outcomes as `{ label, counts }` rows; the older `outcomes` and `target` lists still work.

## 3D viewer and the other interfaces (0.11.0)

**3D viewer** (`src/viewer-3d.js`, `dist/viewer-3d.html`, about 615 KB, so load it only when it's used). People turn a model, zoom, look from the front, side or top, and choose a part, with a pointer, touch or the keyboard.

- The model is made from up to 60 parts written as settings (box, ball, cylinder or cone, with a size, a place, a turn, a tilt, a colour and a few words about it), so a model can be made from text alone. Or it is a `.glb` file, whose parts are the objects its maker named.
- Sends `part` and `view`. Listens for `choose_part`, `set_view`, `colour_part` ("Seat = red"), `hide_part` and `show_part`, enough for a product people can configure or an assembly they take apart.
- Built on Three.js 0.183.0 (MIT) rather than model-viewer (see the probe below): its GLB loader needs no WebAssembly, so the page keeps a strict policy with only `data:` and `blob:` addresses. Files compressed with Draco, Meshopt or KTX2 are refused, with a message saying what to do. Animations in a file don't play.
- Without WebGL it says so, and parts can still be chosen from the list. It draws only when something changes, and doesn't spin for people who ask for less motion.
- Tested in headless Chromium with software graphics. Not tested: a real phone or tablet, Safari, Firefox, large files, a screen reader.

**The other seven** now have interfaces too, with flat settings a form or a line of text can hold (`src/from-settings.js` turns them into each component's own configuration, and the older configurations still work):

- New setting types: `choice` (`options`), `colour` (a hex colour or a common name), and `picture` and `model`, whose value is a name the host looks up. `filesIn` and `withFiles` in `src/contract.js` swap those names for base64 `data:` URLs just before `componentPage`. An empty picture shows the component's own example. A yes or no in a list can have `ticks: [least, most]`. A field marked `quiet` needn't be written out while it has its default.
- Spreadsheet: a row is `Paint | 3 | =B2*2`, or cells pasted from a spreadsheet. It sends one `answer` cell, and `set_cell` takes "B2 = 6".
- Text identification: `[[ ]]` goes around each part people can choose, and `[[ |right]]` around the right ones.
- Reading evidence: one sentence in each row. Image labelling and Image hotspots: a box for each place, in percent of the picture. Drawing the boxes on the picture would need an editor in the host.
- Slope explorer is Linear graph in a page of its own (`dist/linear-graph.html`, 7 KB). It draws with `src/plain-graph.js`, because JSXGraph would add about 1 MB. Hosts that have JSXGraph still pass it to `registerLinearGraph`.
- Settings that can't work show a message on the page instead of a blank one.

After a build, `node tools/manifest.mjs` refreshes the hashes in `manifest.json`.

## Version 0.5.0: native probability trials prototype

- `src/probability-trials.js`: dependency-free `wp-probability-trials`. Call `registerProbabilityTrials()` and configure the element with `{outcomes:["1","2","3","4","5","6"], target:["2","4","6"], locked:false, seed:null}`. Distinct 2–12 equally likely outcomes, target event A, optional locked selection, optional deterministic seed for clips/tests. Run 1/10/100/1000 trials; changing event A resets accumulated observations, so frequencies are never mixed across events.
- `state` returns outcomes, target, counts, trials, successes, probability and relativeFrequency (null before trials). `runTrials(n)` and `reset()` expose the same actions; `trial-change` reports the state after user or explicit programmatic actions. The pure `createTrials` model can be independently tested. No storage or network.
- See `demo/probability-trials.html`. The native controls support touch and keyboard. This is the fair single-stage subset of Tutorials' `events` board, adapting its seeded RNG; not a migration of two-stage sample spaces, trees, weighted outcomes or complements. The two hosts now use the component, including its 0.5.1 Embed distribution. Classroom and full accessibility tests outstanding.

## Version 0.4.0: HAX image labelling pilot

- `dist/image-dropzone.html`: optional sandboxed HAX Image Dropzone 26.12.0 (Apache-2.0). Build with `npm ci && npm run build` and replace `__WP_IMAGE_DROPZONE_CONFIG__` with escaped JSON. Use `title`, `question`, `alt`, `src` (local `data:image/...` only) and `labels`: `{label, zone, x, y, width, height}` (percent coordinates); omit zone and coordinates for a distractor. Sends `attempts`, `correct`, `result`; accepts `retry: true`. The sandbox blocks network and storage; only primitive results cross the bridge, not xAPI records or student selections.
- `examples/lever-labelling.json` and `.svg` form an original engineering schematic example. Encode the SVG as a data image for the `src` property. The pilot checks HAX's keyboard and touch placement, retry/feedback and isolation; it is integrated in both hosts as an optional activity, not a general authoring UI. English only; local fonts/icons are bundled. The generated asset is about 1.2 MB and should remain optional.
- Reviewed HAX Identify Hotspots at 26.12.0 as a later complement, not a duplicate of image labelling: learners identify regions instead of assigning labels. Both have upstream keyboard flows; image labelling was chosen first for reusable diagrams. No classroom or comprehensive accessibility testing yet.

## Version 0.3.0

- `dist/number-line.html`: optional self-contained sandboxed Embed distribution. Build with `npm ci && npm run build`; replace the `__WP_NUMBER_LINE_CONFIG__` marker with escaped JSON (`min`, `max`, `step`, `value`, `label`, `points`). Sends a numeric `value` on user movement; accepts `set_value` (number), clamps/snaps and reports the resulting value. Only accepts messages from its actual parent window. No network connections, storage or external assets. Use `sandbox="allow-scripts"`.
- A fresh checkout now creates `dist/` during the reading build. Graph, reading and native number-line assets are unchanged from 0.2.0.

## Native number-line component (from 0.2.0)

- `src/number-line.js`: native, dependency-free `wp-number-line`; call `registerNumberLine()`. Set `min`, `max`, `step`, `value`, and `label` as attributes/properties (label as an attribute). Set `points` to an array of `{label, value}` objects for up to eight fixed points. The movable point snaps from `min` by `step` and reports `value-change` (`detail.value`) only on user input. The native slider supports keyboard and touch. See `demo/number-line.html`.
- This is an independently tested prototype of the small common subset of Tutorials’ established board, not a replacement for its multi-point dragging, arithmetic jumps, BCE/CE dates or fraction formatting. The richer existing number-line board remains available in Tutorials.

## Existing components (from 0.1.0)

- `src/linear-graph.js`: register `wp-linear-graph` with `registerLinearGraph(JXG)`; give the element a nonzero height. Supply JSXGraph 1.14.0 and its CSS locally. Set `slope` and `intercept` as attributes/properties; call `evaluate(x)`; listen for `slope-change` (`detail.slope`).
- `src/reading-analysis/widget.js`: selected-sentence evidence question (HAX Reading Analysis 26.12.0). Build the sandboxable, self-contained `dist/reading-analysis.html` with `npm ci && npm run build`. Replace `__WP_READING_CONFIG__` with JSON (escape `<` as `\\u003c`): `question`, `sentences` (distinct single sentences), `answer` (zero-based). Sends `attempts`, `correct`, `result`; accepts `question` (string) and `retry` (true). Use an iframe with `sandbox="allow-scripts"`, without same-origin permission. No student selected text or xAPI record is forwarded. The bundle includes local fonts and icons and a restrictive CSP; it is optional, not included in every app.
- `src/component-adapter.js`: primitive-only named messages and component events. Hosts must check `event.source` against their actual iframe and allowlist message names.

## Distribution

Consumers vendor the required asset locally from a specific commit and record its SHA-256. This avoids runtime CDN/network dependencies and lets each host upgrade independently. Build from the committed lockfile, verify hashes in `manifest.json`, and run the consumer's own integration tests. Do not edit vendored files in a consumer. There is no automatic release or publishing workflow.

## Licence and provenance

Original Learning Waypoints code retains the PolyForm Noncommercial 1.0.0 licence and copyright notice from `waypoints-tools`. HAX Reading Analysis and its dependencies retain their upstream licences; the generated HTML includes the HAX Apache-2.0 and font OFL notices, and esbuild preserves inline legal notices. JSXGraph 1.14.0 is supplied by the host under its upstream licence. This migration does not relicense any existing code.

Initial source and known working artifact originate from `waypoints-tools` commit `c492af329f4ca84b82bb4507c717c996f0c4e0f2`. The reading adapter now implements its primitive-value contract locally, independent of App Builder.

`src/compat/embed-bridge.js` is a frozen copy of the original bridge module, retained as a private build input to reproduce the exact tested reading HTML byte for byte. Only its primitive validator is imported by the component; the unused App Builder-specific helpers are tree-shaken. It is not a public component API.

Browser test (with Playwright Chromium installed or `CHROMIUM_PATH` set): `npm run test:browser`. The graph and reading assets remain unchanged. Each host pins the chosen source commit and SHA-256.

The optional standalone `dist/probability-trials.html` distribution (0.5.1) uses the same native component and sandboxed Embed adapter. Replace `__WP_PROBABILITY_CONFIG__` with a JSON configuration (escape HTML-sensitive characters). It reports primitive `trials`, `successes`, `probability`, and `frequency` (−1 before any trials), and receives `run` (1–1000) and `reset` (true). No network or storage required.

### Spreadsheet grid (0.6.0)

`src/sheet-model.js` is extracted from Tutorials' tested formula engine (waypoints-tutorials b4c0151); `calc(cells,{c,r})` returns each cell's `{v}` or `{err}`. Inputs are strings, bounded to 256 characters; sheets have at most 12 columns and 30 rows. Formula evaluation is local and parsed, not JavaScript. `src/sheet-grid.js` exports `createSheet(config)` and `registerSheetGrid()`. Configure a `wp-sheet-grid` with `{cols,rows,cells,editable}` (cell-name array or null for all), then inspect its defensive-copy `state`, call `setCell(key, raw)` or `reset()`, and listen for `sheet-change`. Only editable cells can be changed. The demo is `demo/sheet-grid.html`. Selection and a formula bar support keyboard editing; wide grids scroll within the component. This is a limited educational spreadsheet, not a replacement for a full spreadsheet app. Sorting, filtering, charts, fill and copy-reference shifting are deliberately not ported.

`dist/sheet-grid.html` is the optional self-contained sandboxed distribution, with `__WP_SHEET_CONFIG__` replaced by escaped JSON. In addition to the grid configuration, provide explicit numeric input and output mappings, e.g. `inputs: {set_qty:"A1"}, outputs: {total:"B1"}`. The bridge accepts a finite bounded numeric value for a configured editable cell, or `reset: true`. It reports `errors` and for each mapped numeric output a name, `name_valid`, and `name_display` (number formatted as text or "Not available"). Invalid or nonnumeric output reports 0 with validity false; no arbitrary learner text or formula is sent. No external network or storage. See `test/sheet-model.test.mjs` for the 41 original formula cases and additional bounds/model tests.

### Image comparison (0.7.0)

`dist/compare-image.html` wraps HAX's Apache-2.0 `a11y-compare-image` at 26.12.0 without its authoring platform. Replace `__WP_COMPARE_CONFIG__` with escaped JSON: `{title,description,before:{src,alt},after:{src,alt},position:50,mode:"wipe"}`. Use aligned local data images with matching dimensions and meaningful alternative text. Set mode to "fade" for an opacity comparison. The only bridge output is numeric `position` (0 = before, 100 = after); the only input is `set_position` (finite number, clamped). No learner data or image bytes are sent to the host. The bundle uses system fonts, includes the upstream licence, and runs without network and storage in an iframe sandboxed with `allow-scripts`. The original fictional storm diagrams illustrate erosion and deposition, not measurements. Both host pilots use the pinned bundle: App Builder Image Comparison (3c998e9) and the optional wider Geography storm comparison (waypoints-tutorials 8cca949). Both passed browser integration tests; Tutorials requires a whole-site publish. Classroom and comprehensive accessibility tests remain outstanding.

### Chronological explorer (0.8.0)

`src/timeline.js` exports `createTimeline(config)` and `registerTimeline()`. Configure `wp-timeline` with `{events:[{date,heading,detail},...],index:0}` (2–12 events, already in chronological order). The date is a text label, not a numeric axis: use the existing number-line board for proportional intervals and BCE/CE arithmetic. Call `select(index)` with a valid zero-based integer; `timeline-change` reports a defensive copy of state. The demo uses explicitly fictional town records. Keyboard-accessible event buttons and previous/next controls expose the same selection.

The optional `dist/timeline.html` distribution accepts escaped JSON at `__WP_TIMELINE_CONFIG__`; reports numeric `event_index` and `event_count` initially and after selection; accepts `set_index` (valid zero-based integer). No external dependencies, network or storage. Both hosts now use the pinned 0.8.0 component: App Builder Chronological Explorer (b9bbe32) and optional wider History timeline task (waypoints-tutorials 28bc5ff). Browser tests passed in both hosts and in standalone App Builder export; Tutorials needs a whole-site quick publish. Classroom testing remains outstanding.

Evaluated HAX `@haxtheweb/lrndesign-timeline` 26.12.0 (Apache-2.0). It presents an ordered narrative and adapts its scrolling layout to screen size, but its selection is based on scroll/focus internals and does not provide a documented selected-event action/event contract. It remains a candidate for display-oriented lesson timelines. A small native component is a better fit for programmable selection in both hosts without coupling to upstream shadow DOM.

### Identification activities (0.9.1)

Two complementary selectable-target activities use the same host-facing results: `attempts` (number), `correct` (boolean) and `result` ("Correct" or "Try again"), emitted only on a finished attempt. Both accept `retry: true` to clear the current selection without resetting the attempt count. No learner selections, coordinates, text or xAPI statements cross the bridge. Each is optional and self-contained; neither requires the HAX authoring platform.

- **Image hotspots:** `dist/identify-hotspots.html` wraps Apache-2.0 `@haxtheweb/identify-hotspots` 26.12.0. Replace `__WP_IDENTIFY_HOTSPOTS_CONFIG__` with escaped JSON: `{title,question,alt,src,regions:[{label,correct,x,y,width,height}],maxMisses:3}`. The image must be a local data image, regions are ellipses inside percentage boxes, and 1–10 misses end an unsuccessful attempt. Use original/licensed images with equivalent descriptive text; the keyboard crosshair is supported, but a spatial activity may need an alternative nonvisual question. The example uses original switch-symbol drawings. Upstream automatically finishes once every target has been found, or the miss limit is reached; this is a locate-and-learn activity, not an exact-selection assessment. Keep the 1.2 MB bundle optional.
- **Text identification:** `src/text-identification.js` exports `registerTextIdentification()` and `createTextIdentification(config)`. Configure `wp-text-identification` with `{question,parts:[{text,selectable:true,correct:true},...],style:"code",hint,explain}`. Only selectable parts are buttons; unmarked alternatives default to incorrect, and plain parts preserve whitespace. The learner toggles targets and checks exact matches. Author explicit segments rather than trying to parse all programming languages, maths syntax or natural languages automatically. `identification-check` reports state; `retry()` clears selection and preserves attempts. Use `dist/text-identification.html` with marker `__WP_TEXT_IDENTIFICATION_CONFIG__` for the sandboxed distribution. The two demos identify all occurrences of a Python variable and the first incorrect algebra line, respectively. No code execution or AI evaluation.

The existing Tutorials `bug` check already supports one or several fault lines, multiple files and misconception-specific feedback. Keep this richer tool intact; the portable text identification prototype generalises its selection pattern to explicit words, tokens and lines without coupling to the lesson renderer. HAX Reading Analysis remains the more appropriate component for sentence/paragraph/figure evidence tasks. Both are now integrated: App Builder Image Hotspots and Text Identification templates (1478d57), and optional Tutorials activities in Engineering complete loop, Maths expanding brackets and Code Name a value (bd67cee). The Tutorials integration requires a whole-site quick publish; no existing checks were replaced. No classroom or comprehensive accessibility audit has been done.

0.9.1: bundle the HAX hotspot question and reveal icons locally so its own Retry and Show what I missed paths remain offline; test the built-in and parent-triggered reset paths. No API change or other asset changes.


## General-purpose community components: next candidates (19 Dec 2026)

Use the design direction above to prioritise distinctive capabilities for learner-created apps, with an educational example where useful. These are investigations, not adopted dependencies.

- [Google model-viewer](https://github.com/google/model-viewer) (Apache-2.0): interactive glTF/GLB models for product showcases, CAD/robotics galleries and visual explanations. Done another way in 0.11.0 (3D viewer, on Three.js). The original plan: local uncompressed GLB, camera controls, named annotations/hotspots and programmatic camera actions; no AR, remote model URLs or external decoders initially. Check WebGL, fallback and the actual bundle footprint before integrating.
- [Perspective](https://perspective-dev.github.io/): interactive data exploration and aggregation; compare value beyond the existing sheet and App Builder charts, particularly its worker/Wasm requirements and package footprint.
- [Media Chrome](https://github.com/muxinc/media-chrome): composable media controls; compare current upstream guidance and native audio/video controls before adopting.
- [html-midi-player](https://github.com/cifkao/html-midi-player): MIDI file playback and visualisation (not live Jam Pad performance); assess soundfont and runtime dependencies, offline footprint and browser audio permissions.

A small real use case, documented properties/events, accessibility, local operation, licence/provenance and independent host tests are adoption gates. Avoid importing a general-purpose suite just for its name or replacing a simpler existing capability.

### Model-viewer compatibility probe (19 Dec 2026)

The isolated [experiment](experiments/model-viewer/README.md) tests pinned model-viewer 4.3.1 and Three.js 0.183.0 with an original, local, uncompressed GLB and a small named camera/part contract in an opaque iframe. The approximately 1.07 MB self-contained probe passes its desktop/narrow headless Chromium controls, hotspot, parent-message, isolation and simulated missing-WebGL tests without external requests under the experimental policy.

The unmodified upstream bundle eagerly initialises a Wasm mesh decoder even without compressed geometry. Strict Embed CSP causes an error; the narrow sandbox-only `wasm-unsafe-eval` allowance resolves it in the experiment. Keep it **experimental, not adopted**, until a component-specific policy or limited build is reviewed, alongside real device, format, accessibility and export checks. Neither host's policy or runtime has changed. Separate experiment lockfile; no main build dependency, generated asset or new catalogue entry.


Cross-host follow-up: the real App Builder Run and standalone HTML export also pass offline with this probe via ordinary Embed messages and the unchanged `allow-scripts` sandbox (test in the experiment folder). The restrictive CSP belongs to the packaged HTML, not a blanket host Wasm prohibition. The compatibility issue is resolved for this curated sample at the component level; a configurable release, licence review and capability metadata remain separate work. **OpenSCAD** is a prospective niche parametric-design candidate: the upstream [OpenSCAD Playground](https://github.com/openscad/openscad-playground) demonstrates browser WASM geometry generation with model-viewer. Investigate the headless engine as an optional geometry service/library behind a reusable viewer rather than adopting the whole editor. Check worker/resource/export needs, bundle size, performance on school devices and GPL/dependency licence obligations before a distribution decision.
