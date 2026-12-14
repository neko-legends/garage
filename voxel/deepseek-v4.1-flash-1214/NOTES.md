# Voxel garage — build notes

## What I built

A single-file three.js scene (`main.js`, ~850 lines) recreating the reference voxel garage. Everything is
procedural: boxes, cylinders and rotated boxes merged into a handful of `BufferGeometry` meshes with per-vertex
colours (`MeshLambertMaterial`), plus three canvas textures generated in code (floor tiles, brick wall, sky).

**Structure**
- Room: 10 × 9.8 local units (X × Z), wall height 3.6, floor top at y = 0, dark plinth below the floor.
  The room group is rotated 10° around Y, scaled 1.4 and offset slightly so the fixed default camera frames it
  like the reference (the reference's room fills the frame; a 10×8 room at the default camera left large empty
  margins). The floor is still "roughly 10 × 8" in local units; the scale is what fits the fixed view.
- Left wall (z = -4): brown-framed black pegboard with red/white/gray wrenches, yellow-handled hammer, blue
  screwdriver, two red-handled pliers and three yellow blocks; dark workbench with two red three-drawer units
  and silver handles; red/black toolboxes and a yellow/black box on the bench; stacked gray crates, a red
  floor toolbox and a small dark box; a light-gray corner cabinet with two drawers, two doors, a yellow/black
  box and a dense blocky potted plant; a black wall lamp with a warm glow.
- Right wall (x = +5): four-pane window with a canvas sky/cloud texture and a deep frame + sill; low dark
  shelf with four cubbies; large sectional garage door with dark frame, alternating slats, black hinges and a
  lock box; a second black wall lamp near the corner.
- Center: dark parking platform with yellow/black hazard stripes on the short ends and corners, a yellow wheel
  stop on the +Z edge, and a low-slung white voxel coupe (black glass, dark roof panel, multi-spoke wheels,
  emissive headlights/taillights, red side markers, black skirts/bumpers).
- Bottom-left: black floor marker with a yellow pixel symbol.
- Bottom-right: green and dark-gray ribbed barrels, a slatted wooden crate with a 3×3 top grid, and stacked
  dark crates.
- Lighting: hemisphere + ambient + shadow-casting directional sun, two warm point lights at the lamps with
  additive glow halos on the walls, and a cool point light at the window.

**Performance**: one screenshot run takes ~1.9–2.0 s in headless software WebGL (limit ~5 s); the page logs
zero console messages.

## What I checked with vision

- Inventoried `ref.png` with `./tools/vision` (full image, 2×2 tiles, and crops of the car, platform, left
  wall, right wall, back corner, floor marker).
- Iterated ~25 screenshots (`./tools/shot`), comparing side-by-side with the reference and using a 100 px grid
  overlay to measure bounding boxes of the car, platform, pegboard, workbench, cabinet, window, shelf, garage
  door, barrels, crate, floor marker, wheel stop and lamps. Final boxes are within roughly 20–60 px of the
  reference for most elements.
- Zoomed 150–250 % crops of the left wall, back corner, right wall and car front, asking for specific
  mismatches; fixed the ones that mattered (lamp visibility, crate colours, cabinet panels/handles, plant
  density, window frame/sill, shelf cubbies, door frame/hinges, barrel ribs, crate slats, headlights, hood).
- Verified the final default view and a close-up (`out/final.png`, `out/final-close.png`) with vision: all key
  elements are present and recognizable, no console errors.

## What I struggled with

- **Camera fit**: the reference is an AI-generated illustration whose perspective is not self-consistent (the
  left wall is much closer/lower than the right wall). With the fixed default camera, a centred 10×8 room
  leaves large empty margins. I rotated the room 10°, scaled it 1.4 and offset it slightly to fill the frame;
  the far corner, wall tops and floor edges now land close to the reference, though the exact perspective
  cannot match.
- **Car**: the reference car is a sleek, finely voxelised coupe; with coarse boxes it reads as a blocky white
  sports coupe rather than a smooth one. I lowered the roof, raked the windshield, added a fastback rear
  window, a flush dark roof panel, larger multi-spoke wheels, emissive headlights and a black front fascia.
- **Vision reliability**: the vision model's pixel coordinates and counts were often inconsistent between
  calls (e.g. claiming the framing was both zoomed in and zoomed out). I relied on the grid-overlay bounding
  boxes and direct pixel sampling for measurements, and used vision for qualitative detail checks.
- **Lighting balance**: early renders were too flat/cool; I tuned hemisphere/ambient/sun/point intensities and
  added wall glow halos to get warm lamp pools with a cool window contrast, matching the reference's mean
  luminance (~0.31 vs ~0.32).
