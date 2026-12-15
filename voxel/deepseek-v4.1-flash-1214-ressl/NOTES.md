# Voxel garage — build notes

## What I built
A single-file three.js scene (`main.js`) recreating the reference voxel garage as a cutaway diorama:

- **Room**: 10×8 floor (scaled 1.28 to fill the fixed default camera view), tiled floor with grout and per-tile colour variation, two brick walls (left wall at z=-4, back wall at x=+5) with staggered 3D bricks, mortar backing, and dark top trim. Floor top is at y=0; the garage is centred at the origin.
- **Car**: white angular Cybertruck-style pickup built from stepped body slabs plus smooth rotated hood/windshield/rear panels, black glass, dark roof panel, black lower skirts/bumpers, white light bar and corner headlights, red side marker, red taillight, and four black wheels with silver multi-spoke rims. It sits on a raised dark platform rotated 20° from the -X axis (matching the reference's diagonal parking angle), with a yellow/black hazard-striped perimeter and a yellow wheel stop on the right long edge.
- **Left wall**: stacked gray crates, red-and-black floor toolbox, small dark crate, long workbench with two red three-drawer units and an open middle bay, red/black toolboxes on top, a brown-framed dark pegboard with a canvas peg-hole texture and blocky tools (red wrench, silver wrench, red-handled tool, yellow hammer, blue screwdriver, two red pliers, small yellow blocks), a gray cabinet with drawers/doors, a yellow/black box, a leafy potted plant, and a black wall lamp with a warm glow.
- **Back wall**: a four-pane window with a canvas blue-sky/cloud texture, gray frame and sill, a low dark shelf with open cubbies and a couple of small items, a large sectional garage door with horizontal panels, dark frame, vertical tracks, hinges and a bottom seal, and a second warm wall lamp near the corner.
- **Floor props**: a black floor pad with a yellow pixel cross/plus emblem near the left wall, a green barrel, a dark gray barrel, a brown wooden crate with slats/cutouts, and dark stacked crates in the right corner.
- **Lighting**: hemisphere light, shadow-casting directional sun, cool fill and front fill, two warm point lights at the wall lamps, and a cool point light at the window. ACES tone mapping, sRGB output, PCF soft shadows.
- **Performance**: all boxes/cylinders are merged per material bucket (matte, gloss, metal, glass, emissive) with vertex colours, so the scene is a handful of draw calls. Headless screenshot renders in ~1.6 s.

## What I checked with vision
- Inventoried `ref.png` with `./tools/vision` (full image, 2×2 tiles, and crops of the left wall, back corner, right wall, car, platform, floor pad, and bottom-left props).
- Iterated on the default view and close-ups (`--cam`) with vision feedback: fixed the pegboard/window planes being unscaled, corrected the car orientation and wedge profile, lowered the roof, enlarged the wheels/rims, fixed the shelf back panel (it was covering the cubbies), moved the floor pad next to the left wall, separated the barrels/crate to stop overlap, and tuned lighting/colour against the reference's measured palette and brightness.
- Final checks: `./tools/shot out/final.png` and `./tools/shot out/final-close.png --cam -5.5,4.5,4.5,-0.5,0.8,-0.5` both report `console messages: 0`.

## What I struggled with
- The reference is a tight crop with a slightly different camera (lower elevation, closer), while the default camera is fixed. I scaled the whole scene by 1.28 so the room fills the frame like the reference; the floor is therefore ~12.8×10.2 rather than exactly 10×8.
- The car's wedge profile took several passes: thin rotated panels initially left gaps underneath, so I filled the body with stepped slabs under the smooth hood/windshield/rear panels. The wheel arches also went through a few shapes before settling on flush dark fender flares.
- The reference's floor emblem is a stylised pixel graphic; I used a clear yellow pixel cross/plus on the black pad.
- Vision feedback on the side-by-side comparison was sometimes inconsistent (e.g. misreading the stacked crates as a cabinet, or the barrels as tires), so I verified specific regions with close-up crops rather than relying on the side-by-side alone.
