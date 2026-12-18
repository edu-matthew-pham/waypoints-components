# Model Viewer compatibility probe (not adopted)

Purpose: investigate a general-purpose community web component for product displays, design portfolios, robotics and engineering visual explanations. This is an isolated experiment, not an App Builder extension, catalogue entry, release asset or Tutorials dependency.

## Try it

From the repository root, install its existing test dependencies with `npm ci`. In this directory run `npm ci --ignore-scripts` and `node probe.mjs`. Set `CHROMIUM_PATH` to a local Chromium executable if Playwright's browser is not installed. The script writes a standalone experiment and two screenshots into the root's ignored `dist/model-viewer-probe/` directory; it also tests the same HTML in an opaque iframe with `sandbox="allow-scripts"`.

The pinned packages are Google model-viewer 4.3.1 (Apache-2.0) and Three.js 0.183.0 (MIT). The experiment uses the upstream bundled module, unmodified except for safe inline-script escaping; the two-plate GLB is generated from original geometry and has no external resources. The package lock records transitive versions and licence metadata. No generated bundle or third-party package is committed; a future distributable needs an upstream/transitive notice review and verified asset hashes.

## Candidate interface

Use the actual public model-viewer properties/methods in a thin wrapper; there is no direct dependency on App Builder:

| Direction | Name | Type / example |
| --- | --- | --- |
| Action | `set_view` | String: front, side, reset |
| Action | `select_part` | String: base |
| Value/event | `ready` | Boolean |
| Value/event | `view` | String: front, side, reset (explicit commands, not every camera movement) |
| Value/event | `part_selected` | String: base |

The geometry, annotation, view presets and descriptive labels are fixed for this proof of concept. A real configurable component would need validated local GLB resources, authored annotation positions/labels, a typed catalogue contract, bounded sizes and a fallback image/description. Do not accept arbitrary glTF external resources, URLs, compressed texture/mesh extensions or unsanitised annotations by default. No AR, GPS, CDN, data upload, storage or host privilege is required for this proof of concept.

## Findings (19 Dec 2026)

- Generated self-contained HTML about 1.07 MB, including a 1,808-byte original model. Keep this optional. No package added to the main component build.
- Headless Chromium using software WebGL: model load, keyboard camera buttons, parent-driven camera changes, clickable 3D hotspot and alternate keyboard part button, spoofed child message rejection, and opaque-frame storage denial passed at 1280 and 390 pixels. No external HTTP requests or browser errors on the experimental policy. Simulated unavailable WebGL returned an explicit text fallback with accessible part selection.
- **Adoption blocker:** even an uncompressed GLB triggers eager WebAssembly initialisation by the bundled meshopt decoder. The existing strict Embed CSP produces a browser error. The experiment passes using the narrow `'wasm-unsafe-eval'` token only in this sandbox's CSP, alongside local data/blob model access; it does not allow general JavaScript `'unsafe-eval'`, network HTTP requests, or same-origin access. This is not a change to either host's policy. The strict-policy comparison is part of the probe.
- Before integration, decide whether to use a reviewed component-specific Wasm policy or a reproducible limited build without unused decoders. Check physical school devices, Safari/Firefox, touch and keyboard camera interaction, larger/malformed/untrusted GLBs, accessibility and licence/notice obligations. Tutorials integration, real devices and arbitrary model uploads are **not tested**. No public release/publishing is implied.

The next candidate review can continue independently; do not make AR, remote models or the entire Three.js stack part of the standard editor.

## App Builder cross-host probe

After building the local HTML with `probe.mjs`, run from the components repository:

```sh
APP_BUILDER_DIR=/path/to/waypoints-tools/app-builder node experiments/model-viewer/app-builder-probe.mjs
```

Use a built App Builder checkout and set `CHROMIUM_PATH` if needed. This constructs a test-only project using the ordinary Embed object's named messages and the existing event sheet. Both actual Run and standalone HTML export passed offline with no external requests/errors in headless Chromium (waypoints-tools ccfb443). The iframe remained exactly `sandbox="allow-scripts"`; camera/part actions and values worked through the existing bridge. The viewer HTML owns its narrow Wasm policy. Current App Builder does not apply a uniform restrictive CSP to arbitrary user-uploaded HTML, so the probe does not claim it has a global Wasm permission system. Curated components must keep their explicit policies; a future capability manifest could declare requirements and enforce review, but no global toggle is needed for this prototype. This tests compatibility, not approval for an untrusted arbitrary model importer or a production release.
