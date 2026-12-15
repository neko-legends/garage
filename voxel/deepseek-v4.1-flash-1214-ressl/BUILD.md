# DeepSeek V4.1 Flash 1214 (`ressl` uncensored) — voxel garage in three.js (pure vision, no Blender)

Built 2026-12-14, 20:18–20:51 PST, on our four DGX Spark servers (`spark-ds41f:1214`, vLLM 0.35 + TileLang v0.1.16, TP-4 over 200 GbE RoCE), serving [`ressl/DeepSeek-V4.1-Flash-1214-uncensored`](https://huggingface.co/ressl/DeepSeek-V4.1-Flash-1214-uncensored) (`a16ae994`). Exact same byte-identical prompt (`f88e8390…`), starter, tools, and forced snapshot camera as every other voxel garage run.

| | |
|---|---|
| Blinded referee score (GPT-6 Astra, 6 regions × 30, seed `20261016`, lower of 2 orders) | **119 / 180** (ties stock `1214`'s all-time high; `5` flips; pegboard 20, cabinet/lamps 21, window/door 20, **car 18**, barrels/crate 21, **lower-left 19**) |
| Pixel sanity (`sanity-d14r.json`) | **0.719** colour-histogram intersection · **2.6%** empty background · RMSE 61.0 |
| Wall time | **32 m 49 s**, finished on its own |
| Tokens (Spark Prometheus counters, solo window) | 15,790,431 in (15,600,896 cached = **98.8%**) / 234,260 out across **163** requests (exact reconciliation: 91 turns + 72 vision calls) |
| Tool calls | 90 (bash 89, read 1), 1 minor error (`ModuleNotFoundError: numpy`), 0 out-of-workdir touches |
| Screenshots of its own page | 32 (`final.png` + `final-close.png`) |
| Page | `main.js` (644 lines, single file), 0 console errors, renders in **1.64 s** in software WebGL |

Files: `final.png`, `final-close.png`, `NOTES.md`, `index.html`, `main.js`, `lib/` (three.js r180, MIT).
