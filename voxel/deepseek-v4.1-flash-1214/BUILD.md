# DeepSeek V4.1 Flash 1214 — voxel garage in three.js (pure vision, no Blender)

Built 2026-12-14, 12:46–13:23 PST, on our four DGX Spark servers (`spark-ds41f:1214`, vLLM 0.35 + TileLang v0.1.16, TP-4 over 200 GbE RoCE), by a pi coding agent on `sparks/auto` serving official `deepseek-ai/DeepSeek-V4.1-Flash-1214` (`8108c1f4`, native fp8 dense + 32×32 ue8m0 fp4 experts). Same byte-identical prompt (`f88e8390…`), starter, tools, and forced snapshot camera as the 2026-10-16/17 DeepSeek, DeepSeek 1017, Nemotron, and GLM runs. Open `index.html` through any static web server; drag to orbit.

| | |
|---|---|
| Blinded referee score (GPT-6 Astra, 6 regions × 30, seed `20261016`, lower of 2 orders) | **119 / 180** (6-for-6 region sweep: pegboard 20, cabinet/lamps 24, window/door 21, car 17, barrels/crate 21, lower-left 16) |
| Pixel sanity (`sanity.py`) | **0.792** colour-histogram intersection · **0.4%** empty background · RMSE 56.3 |
| Wall time | **36 m 39 s**, finished on its own |
| Tokens (Spark Prometheus counters, solo window) | 34,289,104 in (34,028,544 prefix-cache hits = **99.24%**) / 247,183 out across 262 requests |
| of which the agent (`pi_usage`) | 34,198,759 in (34,028,544 cached) / 205,139 out over 172 turns |
| of which the vision harness (`vision-d14.jsonl`) | 84,170 in / 41,984 out over 80 model calls (76 invocations) |
| Tool calls | 171 (bash 167, write 3, read 1), 2 minor errors, 0 out-of-workdir touches |
| Screenshots of its own page | 33 (`out/final.png` + `out/final-close.png`) |
| Page | `main.js` (853 lines, single file), 0 console errors, renders in 2.09 s in software WebGL |

## What it did
- Drawn its own green measurement grid over `ref.png`, cropped all four quadrants, and solved the 3D camera inverse-projection math before writing `main.js`.
- Built the complete garage in one clean merged-geometry Three.js file (~853 lines) with canvas textures for mortar brick walls, floor tiles, and window sky/clouds.
- Ran 25+ progressive visual self-refinement passes (31 distinct 1080p renders captured), catching and fixing wall lamp positions, barrel/crate foreground placement, the 4-bay window cubby shelf, cabinet side vent, leafy voxel plant, garage door lock box, recessed crate slats, and glowing LED headlights.

Files: `final.png` (default view), `final-close.png` (pegboard/workbench close-up), `NOTES.md`, `index.html`, `main.js`, `lib/` (three.js r180, MIT, unchanged from the starter).
