# LUNARSEYE — picture & infographic improvement plan

**Status: plan only.** No application code was changed. Every planned picture in this folder is a mock-up rendered from the app's real data
(LOLA terrain, computed Sun/Earth geometry, the saved API responses). Illustrative parts are labelled on the pictures.

* `00-overview.png` — the whole plan on one page: now → planned 2D → planned 3D for every picture.
* `01-planned-2D.png`, `02-planned-3D.png` — all planned 2D / 3D pictures, larger, with numbered notes.
* `unit-NN-<name>.png` — one detailed board per picture (what is wrong today, what changes, how to build it).
* `pictures/<name>/after-2d.png`, `after-3d.png` — the individual full-resolution mock-ups.

Colour is data in this product (gold = sunlight, blue = Earth in view, brown = terrain, green/red/orange only for limits and assumptions, purple = model).
The plan keeps that rule, keeps the evidence tags (OBS / DERIVED / MODEL / CALC / ASSUMED / PLACEHOLDER) on every number, and adds six rules every picture follows:
a plain-words headline computed from the data; labels on the picture instead of a legend; a "how to read this" box; trust tags on numbers; one colour = one meaning; 2D to read and 3D to explore, carrying the same numbers.

## 1. Layout test unit

*This is only a layout test of the board compositor with placeholder images.*

**What is hard to read today**
- Placeholder problem one that wraps onto a second line to test the layout
- Placeholder problem two
- Placeholder problem three

**Planned — 2D**
1. **First improvement** — One plain sentence that explains it.
2. **Second improvement** — Another plain sentence about the change.

**Planned — 3D**
1. **3D thing** — What the 3D adds in a sentence.

**Real data behind it**
- timeline-shackleton-year.json: sun.vis

**Honest labels**
- Shading is an illustration

**How to build it**
- Effort: M
- Files to change: `apps/web/src/features/x.tsx`
- New components: Foo
- New data needed: none
- Risks: none
