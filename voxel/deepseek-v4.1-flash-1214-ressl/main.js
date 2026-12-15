// Voxel garage — built from boxes and cylinders, merged per material for speed.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x363636);

// Fixed default camera (do not change): elevated 3/4 view of a garage centred at the origin, +Y up.
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(-8.6, 10, 11.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0.3, 0.9, 0);
// Close-up checks: index.html?cam=px,py,pz,tx,ty,tz overrides the view (the default view stays as above).
const cam = new URLSearchParams(location.search).get('cam');
if (cam) { const v = cam.split(',').map(Number); camera.position.set(v[0], v[1], v[2]); controls.target.set(v[3], v[4], v[5]); }
controls.update();

// ---- your garage goes below this line ----

// ---------- palette ----------
const C = {
  floorTile: 0x848488, floorGrout: 0x56565a, floorSlab: 0x5c5c60, floorSlabDark: 0x404044,
  wallBrick: 0x8e8e94, wallMortar: 0x56565c, wallTrim: 0x4a4a4e,
  dark: 0x2a2a2e, darker: 0x1a1a1c, black: 0x141416,
  gray: 0x7a7a7e, lightGray: 0xa8a8ac, midGray: 0x5a5a5e, silver: 0xb8b8bc,
  red: 0xb82828, redDark: 0x8a1e1e, yellow: 0xe8b020, yellowBright: 0xf2c040,
  green: 0x3a7436, greenDark: 0x2a5a28, greenLight: 0x4a8a44,
  blue: 0x4f9bc4, blueLight: 0x7ab8e0,
  brown: 0x7a4e2a, brownLight: 0x9a6a3a, brownDark: 0x5a3a1e,
  white: 0xdcdcd8, whiteDim: 0xc4c4c0, glass: 0x1a1a22,
  lampGlow: 0xffd060, sky: 0x7ab8e0, cloud: 0xf0f4f8,
};

// ---------- geometry builder ----------
const buckets = { matte: [], gloss: [], metal: [], glass: [], emissive: [] };
const S = 1.28; // overall scene scale (floor ~12.8 x 10.2)
let xform = new THREE.Matrix4().makeScale(S, S, S);
const _c = new THREE.Color();

function pushGeo(bucket, geo, color) {
  geo.applyMatrix4(xform);
  const c = _c.set(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  buckets[bucket].push(geo);
}
function addBox(bucket, x0, y0, z0, x1, y1, z1, color) {
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
  if (w < 1e-5 || h < 1e-5 || d < 1e-5) return;
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  pushGeo(bucket, geo, color);
}
function addBoxRot(bucket, cx, cy, cz, w, h, d, color, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  m.setPosition(cx, cy, cz);
  geo.applyMatrix4(m);
  pushGeo(bucket, geo, color);
}
function addCyl(bucket, cx, cy, cz, rTop, rBot, h, color, seg = 12, axis = 'y') {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, seg);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  else if (axis === 'x') geo.rotateZ(Math.PI / 2);
  geo.translate(cx, cy, cz);
  pushGeo(bucket, geo, color);
}
function withTransform(m, fn) {
  const prev = xform.clone();
  xform.multiply(m);
  fn();
  xform = prev;
}
// deterministic pseudo-random for subtle colour variation
let _seed = 1337;
function rnd() { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; }
function vary(hex, amt) {
  const c = new THREE.Color(hex);
  const f = 1 + (rnd() * 2 - 1) * amt;
  c.r = Math.min(1, c.r * f); c.g = Math.min(1, c.g * f); c.b = Math.min(1, c.b * f);
  return c.getHex();
}

// ---------- room dimensions ----------
const RX = 5, RZ = 4, WALL_H = 3.2, WALL_T = 0.35;

// ---------- floor ----------
// slab (cut edges visible)
addBox('matte', -RX, -0.35, -RZ, RX, -0.02, RZ, C.floorSlab);
addBox('matte', -RX - 0.02, -0.35, -RZ - 0.02, RX + 0.02, -0.27, RZ + 0.02, C.floorSlabDark);
// tiles
const NTX = 20, NTZ = 16;
const TILE_X = (2 * RX) / NTX, TILE_Z = (2 * RZ) / NTZ;
for (let ix = 0; ix < NTX; ix++) {
  for (let iz = 0; iz < NTZ; iz++) {
    const x0 = -RX + ix * TILE_X + 0.008, z0 = -RZ + iz * TILE_Z + 0.008;
    addBox('matte', x0, -0.03, z0, x0 + TILE_X - 0.016, 0.0, z0 + TILE_Z - 0.016, vary(C.floorTile, 0.065));
  }
}

// ---------- walls ----------
// backing boxes (mortar / cut faces)
addBox('matte', -RX, 0, -RZ - WALL_T, RX, WALL_H, -RZ, C.wallMortar);
addBox('matte', RX, 0, -RZ, RX + WALL_T, WALL_H, RZ, C.wallMortar);
// top trim ledges
addBox('matte', -RX, WALL_H, -RZ - WALL_T - 0.05, RX, WALL_H + 0.12, -RZ + 0.06, C.wallTrim);
addBox('matte', RX - 0.06, WALL_H, -RZ, RX + WALL_T + 0.05, WALL_H + 0.12, RZ, C.wallTrim);

// brick helper
const BW = 0.62, BH = 0.31, BG = 0.025, BD = 0.05;
function brickRow(axis, row, y0, skip) {
  // axis 'z' = left wall (z=-RZ), axis 'x' = back wall (x=RX)
  const len = axis === 'z' ? 2 * RX : 2 * RZ;
  const start = axis === 'z' ? -RX : -RZ;
  const n = Math.floor(len / BW);
  const off = (row % 2) ? BW / 2 : 0;
  for (let i = -1; i <= n; i++) {
    const a0 = start + i * BW + off + BG / 2;
    const a1 = a0 + BW - BG;
    if (a1 <= start + 0.01 || a0 >= start + len - 0.01) continue;
    const c0 = Math.max(a0, start), c1 = Math.min(a1, start + len);
    if (skip && skip(c0, c1, y0, y0 + BH - BG)) continue;
    const col = vary(C.wallBrick, 0.055);
    if (axis === 'z') addBox('matte', c0, y0, -RZ, c1, y0 + BH - BG, -RZ + BD, col);
    else addBox('matte', RX - BD, y0, c0, RX, y0 + BH - BG, c1, col);
  }
}
const rows = Math.floor(WALL_H / BH);
for (let r = 0; r < rows; r++) {
  const y0 = r * BH + BG / 2;
  brickRow('z', r, y0, null);
  brickRow('x', r, y0, (z0, z1, ya, yb) => {
    // door opening: z -0.8..3.6, y 0..2.6
    if (z1 > -0.82 && z0 < 3.62 && ya < 2.62) return true;
    // window opening: z -2.9..-1.7, y 1.35..2.55
    if (z1 > -2.97 && z0 < -1.63 && yb > 1.28 && ya < 2.62) return true;
    return false;
  });
}

// ---------- left wall: crates, toolbox, workbench, pegboard, cabinet ----------
// stacked gray crates (far left)
addBox('matte', -4.9, 0, -3.9, -3.9, 0.58, -3.1, 0x6e6e74);
addBox('matte', -4.8, 0.14, -3.1, -4.0, 0.22, -3.08, 0x3e3e42);
addBox('matte', -4.8, 0.36, -3.1, -4.0, 0.44, -3.08, 0x3e3e42);
addBox('matte', -4.8, 0.62, -3.8, -4.0, 1.2, -3.2, 0x9a9aa0);
for (const yy of [0.72, 0.87, 1.02]) addBox('matte', -4.75, yy, -3.2, -4.05, yy + 0.045, -3.18, 0x5a5a60);
addBox('matte', -4.85, 1.2, -3.85, -3.95, 1.26, -3.15, 0xb0b0b6);
// small crate on top
addBox('matte', -4.65, 1.26, -3.7, -4.15, 1.5, -3.3, 0x7a7a80);
addBox('matte', -4.68, 1.5, -3.73, -4.12, 1.54, -3.27, 0xa0a0a6);
// small dark boxes to the left
addBox('matte', -4.98, 0, -3.8, -4.9, 0.5, -3.3, C.midGray);

// red toolbox on floor in front of crates
addBox('matte', -4.5, 0, -2.75, -3.8, 0.12, -2.3, C.dark);
addBox('matte', -4.47, 0.12, -2.73, -3.83, 0.42, -2.32, C.red);
addBox('matte', -4.52, 0.42, -2.78, -3.78, 0.52, -2.27, C.red);
addBox('matte', -4.3, 0.52, -2.62, -4.0, 0.56, -2.42, C.dark);
addBox('matte', -4.27, 0.56, -2.56, -4.23, 0.64, -2.48, C.dark);
addBox('matte', -4.07, 0.56, -2.56, -4.03, 0.64, -2.48, C.dark);
addBox('matte', -4.27, 0.64, -2.56, -4.03, 0.68, -2.48, C.dark);
addBox('metal', -4.37, 0.2, -2.3, -4.25, 0.36, -2.27, C.silver);
addBox('metal', -4.05, 0.2, -2.3, -3.93, 0.36, -2.27, C.silver);
// small dark crate
addBox('matte', -4.95, 0, -2.2, -4.6, 0.35, -1.85, C.dark);
addBox('matte', -4.98, 0.35, -2.23, -4.57, 0.4, -1.82, C.midGray);

// workbench
addBox('matte', -3.75, 0.82, -4.0, -0.25, 0.96, -3.1, 0x66666c);
addBox('matte', -3.75, 0.82, -3.14, -0.25, 0.96, -3.1, 0x7a7a80);
addBox('matte', -3.7, 0, -4.0, -3.6, 0.82, -3.15, C.dark);
addBox('matte', -0.4, 0, -4.0, -0.3, 0.82, -3.15, C.dark);
addBox('matte', -3.7, 0, -4.0, -0.3, 0.82, -3.95, C.dark);
// drawer units
function drawerUnit(x0, x1) {
  addBox('matte', x0, 0.08, -3.95, x1, 0.82, -3.25, C.dark);
  for (let i = 0; i < 3; i++) {
    const y0 = 0.10 + i * 0.24, y1 = y0 + 0.22;
    addBox('matte', x0 + 0.04, y0, -3.25, x1 - 0.04, y1, -3.21, C.red);
    addBox('metal', x0 + 0.16, y0 + 0.08, -3.21, x1 - 0.16, y0 + 0.14, -3.15, 0xd0d0d4);
  }
}
drawerUnit(-3.6, -2.7);
drawerUnit(-1.3, -0.4);

// items on workbench
// left small toolbox + yellow cube
addBox('matte', -3.3, 0.95, -3.85, -2.95, 1.02, -3.55, C.dark);
addBox('matte', -3.28, 1.02, -3.83, -2.97, 1.18, -3.57, C.red);
addBox('matte', -3.32, 1.18, -3.87, -2.93, 1.23, -3.53, C.dark);
addBox('matte', -3.2, 1.23, -3.75, -3.05, 1.27, -3.65, C.gray);
addBox('matte', -2.85, 0.95, -3.8, -2.7, 1.1, -3.65, C.yellow);
// right medium toolbox
addBox('matte', -1.35, 0.95, -3.85, -0.85, 1.03, -3.5, C.dark);
addBox('matte', -1.33, 1.03, -3.83, -0.87, 1.25, -3.52, C.red);
addBox('matte', -1.38, 1.25, -3.88, -0.82, 1.31, -3.47, C.dark);
addBox('matte', -1.2, 1.31, -3.75, -1.0, 1.36, -3.6, C.gray);
addBox('metal', -1.15, 1.08, -3.52, -1.05, 1.2, -3.49, C.silver);

// floor toolbox right of workbench
addBox('matte', -0.25, 0, -3.85, 0.3, 0.6, -3.3, C.dark);
addBox('matte', -0.2, 0.15, -3.3, 0.25, 0.5, -3.27, C.red);
addBox('metal', -0.05, 0.28, -3.27, 0.1, 0.38, -3.24, C.silver);
addBox('matte', -0.3, 0.6, -3.9, 0.35, 0.66, -3.25, C.midGray);

// pegboard
addBox('matte', -3.65, 1.15, -3.99, -0.35, 2.75, -3.95, C.dark);
addBox('matte', -3.73, 2.75, -3.99, -0.27, 2.83, -3.92, C.brown);
addBox('matte', -3.73, 1.07, -3.99, -0.27, 1.15, -3.92, C.brown);
addBox('matte', -3.73, 1.15, -3.99, -3.65, 2.75, -3.92, C.brown);
addBox('matte', -0.35, 1.15, -3.99, -0.27, 2.75, -3.92, C.brown);
// pegboard face texture
{
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1c1c20';
  for (let yy = 8; yy < 128; yy += 12) for (let xx = 8; xx < 256; xx += 12) g.fillRect(xx, yy, 3, 3);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.3 * S, 1.6 * S), mat);
  plane.position.set(-2.0 * S, 1.95 * S, -3.945 * S);
  scene.add(plane);
}

// tools on pegboard (z ~ -3.9)
const TZ0 = -3.92, TZ1 = -3.86;
// red wrench
addBox('matte', -3.24, 1.65, TZ0, -3.14, 2.15, TZ1, C.red);
addBox('matte', -3.3, 2.12, TZ0, -3.08, 2.18, TZ1, C.red);
addBox('matte', -3.3, 2.18, TZ0, -3.23, 2.32, TZ1, C.red);
addBox('matte', -3.15, 2.18, TZ0, -3.08, 2.32, TZ1, C.red);
// gray wrench
addBox('metal', -2.79, 1.65, TZ0, -2.69, 2.15, TZ1, C.silver);
addBox('metal', -2.85, 2.12, TZ0, -2.63, 2.18, TZ1, C.silver);
addBox('metal', -2.85, 2.18, TZ0, -2.78, 2.32, TZ1, C.silver);
addBox('metal', -2.7, 2.18, TZ0, -2.63, 2.32, TZ1, C.silver);
// small tool: red handle, gray shaft
addBox('matte', -2.44, 1.65, TZ0, -2.34, 1.87, TZ1, C.red);
addBox('metal', -2.42, 1.87, TZ0, -2.36, 2.18, TZ1, C.silver);
// hammer
addBox('matte', -2.09, 1.65, TZ0, -1.99, 2.15, TZ1, C.yellow);
addBox('metal', -2.24, 2.12, TZ0, -1.84, 2.26, TZ1, C.silver);
// screwdriver
addBox('matte', -1.76, 1.65, TZ0, -1.62, 1.87, TZ1, C.blue);
addBox('metal', -1.72, 1.87, TZ0, -1.66, 2.22, TZ1, C.silver);
// pliers x2
function pliers(cx) {
  addBox('matte', cx - 0.08, 1.65, TZ0, cx - 0.02, 1.97, TZ1, C.red);
  addBox('matte', cx + 0.02, 1.65, TZ0, cx + 0.08, 1.97, TZ1, C.red);
  addBox('metal', cx - 0.07, 1.97, TZ0, cx - 0.01, 2.18, TZ1, C.silver);
  addBox('metal', cx + 0.01, 1.97, TZ0, cx + 0.07, 2.18, TZ1, C.silver);
}
pliers(-1.35);
pliers(-1.0);
// small yellow blocks
addBox('matte', -1.75, 1.32, TZ0, -1.63, 1.44, TZ1, C.yellow);
addBox('matte', -1.6, 1.32, TZ0, -1.48, 1.44, TZ1, C.yellow);
addBox('matte', -1.4, 1.32, TZ0, -1.28, 1.44, TZ1, C.yellow);
addBox('matte', -1.4, 1.47, TZ0, -1.28, 1.59, TZ1, C.yellow);

// cabinet near corner
addBox('matte', 1.4, 0, -4.0, 3.4, 1.45, -3.35, 0x74747a);
addBox('matte', 1.35, 1.45, -4.0, 3.45, 1.51, -3.3, 0x9a9aa0);
addBox('matte', 1.4, 0, -4.0, 3.4, 0.08, -3.35, C.dark);
// drawers (left)
for (let i = 0; i < 2; i++) {
  const y0 = 0.14 + i * 0.62, y1 = y0 + 0.56;
  addBox('matte', 1.46, y0, -3.35, 2.3, y1, -3.32, C.lightGray);
  addBox('metal', 1.64, y0 + 0.25, -3.32, 2.12, y0 + 0.29, -3.28, C.silver);
}
// doors (right)
addBox('matte', 2.4, 0.14, -3.35, 2.84, 1.35, -3.32, C.gray);
addBox('matte', 2.9, 0.14, -3.35, 3.34, 1.35, -3.32, C.gray);
addBox('metal', 2.76, 0.68, -3.32, 2.8, 0.93, -3.28, C.silver);
addBox('metal', 2.9, 0.68, -3.32, 2.94, 0.93, -3.28, C.silver);
// vent on left side
addBox('matte', 1.38, 0.85, -3.8, 1.4, 1.05, -3.6, C.dark);
// yellow/black box on cabinet
addBox('matte', 1.65, 1.51, -3.85, 1.95, 1.57, -3.55, C.dark);
addBox('matte', 1.65, 1.57, -3.85, 1.95, 1.73, -3.55, C.yellow);
addBox('matte', 1.65, 1.73, -3.85, 1.95, 1.81, -3.55, C.dark);
// potted plant (leafy)
addBox('matte', 2.9, 1.51, -3.85, 3.25, 1.81, -3.5, C.gray);
addBox('matte', 2.87, 1.77, -3.88, 3.28, 1.85, -3.47, C.midGray);
addBox('matte', 2.93, 1.85, -3.82, 3.22, 2.2, -3.53, C.green);
addBox('matte', 2.81, 1.93, -3.78, 3.01, 2.17, -3.58, C.greenDark);
addBox('matte', 3.15, 1.93, -3.78, 3.35, 2.17, -3.58, C.greenLight);
addBox('matte', 2.97, 2.2, -3.78, 3.18, 2.39, -3.57, C.greenLight);
addBox('matte', 2.85, 2.07, -3.72, 3.01, 2.27, -3.6, C.green);
addBox('matte', 3.13, 2.07, -3.72, 3.29, 2.27, -3.6, C.green);
addBox('matte', 2.91, 2.35, -3.74, 3.07, 2.49, -3.62, C.greenDark);
addBox('matte', 2.78, 2.12, -3.76, 2.92, 2.32, -3.62, C.greenLight);
addBox('matte', 3.22, 2.12, -3.76, 3.36, 2.32, -3.62, C.green);
addBox('matte', 3.02, 2.42, -3.72, 3.16, 2.56, -3.6, C.green);

// wall lamp 1 (left wall, above right end of pegboard)
addBox('matte', -1.0, 2.74, -3.99, -0.4, 2.98, -3.7, C.dark);
addBox('emissive', -0.94, 2.69, -3.94, -0.46, 2.74, -3.76, C.lampGlow);

// ---------- back wall: window, low shelf, garage door, lamp ----------
// window sky plane
{
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#4f96c8'); grd.addColorStop(1, '#8cc0e0');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#f0f4f8';
  const clouds = [[10, 20, 34, 12], [30, 14, 22, 10], [70, 40, 40, 14], [86, 32, 20, 10], [18, 78, 30, 12], [40, 72, 18, 10], [78, 96, 34, 12]];
  for (const [x, y, w, h] of clouds) g.fillRect(x, y, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.3 * S, 1.3 * S), mat);
  plane.position.set(4.985 * S, 1.95 * S, -2.3 * S);
  plane.rotation.y = -Math.PI / 2;
  scene.add(plane);
}
// window frame
addBox('matte', 4.9, 2.55, -2.95, 5.0, 2.63, -1.65, C.gray);
addBox('matte', 4.9, 1.27, -2.95, 5.0, 1.35, -1.65, C.gray);
addBox('matte', 4.9, 1.35, -2.95, 5.0, 2.55, -2.87, C.gray);
addBox('matte', 4.9, 1.35, -1.73, 5.0, 2.55, -1.65, C.gray);
addBox('matte', 4.92, 1.35, -2.36, 5.0, 2.55, -2.3, C.gray);
addBox('matte', 4.92, 1.92, -2.87, 5.0, 1.98, -1.73, C.gray);
addBox('matte', 4.82, 1.21, -3.05, 5.0, 1.29, -1.55, C.lightGray);

// low shelf under window
addBox('matte', 4.45, 0.72, -3.1, 5.0, 0.8, -1.5, C.midGray);
addBox('matte', 4.45, 0, -3.1, 5.0, 0.08, -1.5, C.dark);
addBox('matte', 4.45, 0.08, -3.1, 5.0, 0.72, -3.02, C.dark);
addBox('matte', 4.45, 0.08, -1.58, 5.0, 0.72, -1.5, C.dark);
addBox('matte', 4.45, 0.08, -2.34, 5.0, 0.72, -2.26, C.dark);
addBox('matte', 4.92, 0.08, -3.1, 5.0, 0.72, -1.5, C.dark);
addBox('matte', 4.62, 0.08, -2.9, 4.9, 0.34, -2.45, 0x3a3a3e);
addBox('matte', 4.68, 0.08, -2.15, 4.86, 0.24, -1.78, C.yellow);

// garage door
const DZ0 = -0.8, DZ1 = 3.6, DH = 2.6;
// frame
addBox('matte', 4.88, 0, DZ0 - 0.1, 5.0, DH + 0.1, DZ0, 0x3a3a3e);
addBox('matte', 4.88, 0, DZ1, 5.0, DH + 0.1, DZ1 + 0.1, 0x3a3a3e);
addBox('matte', 4.88, DH, DZ0 - 0.1, 5.0, DH + 0.1, DZ1 + 0.1, 0x3a3a3e);
addBox('matte', 4.88, 0, DZ0, 5.0, 0.06, DZ1, 0x3a3a3e);
addBox('matte', 4.94, 0.06, DZ0 + 0.02, 4.98, 0.12, DZ1 - 0.02, 0x2a2a2e);
// panels
const NP = 7, PH = DH / NP;
for (let i = 0; i < NP; i++) {
  const y0 = 0.02 + i * PH, y1 = y0 + PH - 0.025;
  const col = (i % 2 === 0) ? 0xa4a4a8 : 0x8e8e92;
  addBox('matte', 4.96, y0, DZ0 + 0.02, 5.02, y1, DZ1 - 0.02, col);
  // subtle highlight strip on top of each panel
  addBox('matte', 4.955, y1 - 0.03, DZ0 + 0.02, 4.96, y1, DZ1 - 0.02, 0xb8b8bc);
}
// vertical tracks
addBox('matte', 4.9, 0, DZ0 + 0.02, 4.96, DH, DZ0 + 0.08, 0x4a4a4e);
addBox('matte', 4.9, 0, DZ1 - 0.08, 4.96, DH, DZ1 - 0.02, 0x4a4a4e);
// hinges / hardware
addBox('matte', 4.92, 2.0, DZ0 + 0.05, 4.97, 2.22, DZ0 + 0.22, C.dark);
addBox('matte', 4.92, 1.05, DZ0 + 0.05, 4.97, 1.27, DZ0 + 0.22, C.dark);
addBox('matte', 4.92, 1.5, DZ1 - 0.22, 4.97, 1.72, DZ1 - 0.05, C.dark);
addBox('matte', 4.92, 0.55, DZ1 - 0.22, 4.97, 0.77, DZ1 - 0.05, C.dark);
addBox('matte', 4.93, 1.55, DZ0 + 0.1, 4.97, 1.68, DZ0 + 0.17, C.dark);

// wall lamp 2 (back wall near corner, left of window)
addBox('matte', 4.7, 2.74, -3.3, 4.99, 2.98, -2.7, C.dark);
addBox('emissive', 4.76, 2.69, -3.24, 4.94, 2.74, -2.76, C.lampGlow);

// ---------- parking group (platform + car + wheel stop), rotated 45 deg ----------
const parkMat = new THREE.Matrix4().makeRotationY(-Math.PI * 160 / 180);
withTransform(parkMat, () => {
  // platform
  const PL = 7.0, PW = 4.1, PHt = 0.14;
  addBox('matte', -PL / 2, 0, -PW / 2, PL / 2, PHt, PW / 2, 0x3a3a3e);
  addBox('matte', -PL / 2 + 0.1, PHt, -PW / 2 + 0.1, PL / 2 - 0.1, PHt + 0.015, PW / 2 - 0.1, 0x46464c);
  // hazard stripe border around the perimeter (alternating yellow/black)
  const HB = 0.4, HW = 0.14, HH = 0.055;
  const nLong = Math.floor(PL / HB), nShort = Math.floor(PW / HB);
  for (let i = 0; i < nLong; i++) {
    const x0 = -PL / 2 + i * HB, x1 = x0 + HB - 0.02;
    const col = (i % 2 === 0) ? C.yellow : C.black;
    addBox('matte', x0, PHt, -PW / 2, x1, PHt + HH, -PW / 2 + HW, col);
    addBox('matte', x0, PHt, PW / 2 - HW, x1, PHt + HH, PW / 2, col);
  }
  for (let i = 0; i < nShort; i++) {
    const z0 = -PW / 2 + i * HB, z1 = z0 + HB - 0.02;
    const col = (i % 2 === 0) ? C.yellow : C.black;
    addBox('matte', -PL / 2, PHt, z0, -PL / 2 + HW, PHt + HH, z1, col);
    addBox('matte', PL / 2 - HW, PHt, z0, PL / 2, PHt + HH, z1, col);
  }
  // wheel stop on local -Z side (world bottom-right), near front wheel / front door
  addBox('matte', 0.0, 0, -PW / 2 - 0.3, 1.8, 0.14, -PW / 2 - 0.08, C.yellow);
  addBox('matte', 0.0, 0.14, -PW / 2 - 0.3, 1.8, 0.17, -PW / 2 - 0.08, C.yellowBright);

  // ---- car (local +X = front) ----
  withTransform(new THREE.Matrix4().makeScale(1.12, 1.0, 1.18), () => {
  const CY = PHt; // car sits on platform
  const body = (x0, x1, y0, y1, z0, z1, col, bucket = 'gloss') => addBox(bucket, x0, CY + y0, z0, x1, CY + y1, z1, col);
  // lower black chassis / skirts
  body(-2.2, 2.2, 0.16, 0.3, -1.06, 1.06, C.black, 'matte');
  body(-2.2, 2.2, 0.3, 0.48, -1.06, -1.0, C.black, 'matte');
  body(-2.2, 2.2, 0.3, 0.48, 1.0, 1.06, C.black, 'matte');
  // solid white body wedge (stepped slabs under the smooth panels)
  body(-2.4, 2.4, 0.45, 0.75, -1.0, 1.0, C.white);          // lower tub
  // hood region: top rises from 0.75 at x=2.4 to 0.95 at x=0.9
  for (let i = 0; i < 8; i++) {
    const x0 = 0.9 + i * 0.1875, x1 = x0 + 0.1875;
    const top = 0.95 - ((x0 + 0.09375) - 0.9) / 1.5 * 0.2;
    body(x0, x1, 0.45, top, -1.0, 1.0, C.white);
  }
  // windshield region: lower full-width body + narrow wedge under glass
  body(-0.2, 0.9, 0.45, 0.95, -1.0, 1.0, C.white);
  for (let i = 0; i < 7; i++) {
    const x0 = -0.2 + i * 0.15714, x1 = x0 + 0.15714;
    const top = 1.28 - ((x0 + 0.07857) + 0.2) / 1.1 * 0.33;
    body(x0, x1, 0.95, top, -0.9, 0.9, C.white);
  }
  // cabin block (narrower)
  body(-1.0, -0.2, 0.45, 1.28, -0.9, 0.9, C.white);
  // rear region: top rises from 0.9 at x=-2.4 to 1.35 at x=-1.0
  for (let i = 0; i < 7; i++) {
    const x0 = -2.4 + i * 0.2, x1 = x0 + 0.2;
    const top = 0.9 + ((x0 + 0.1) + 2.4) / 1.4 * 0.38;
    body(x0, x1, 0.45, top, -1.0, 1.0, C.white);
  }
  // hood panel (sloped flat plane)
  addBoxRot('gloss', 1.655, CY + 0.89, 0, 1.513, 0.08, 2.0, C.white, 0, 0, -0.1326);
  // windshield (sloped dark glass) + white A-pillars
  addBoxRot('glass', 0.36, CY + 1.148, 0, 1.148, 0.07, 1.8, C.glass, 0, 0, -0.291);
  for (const s of [-1, 1]) {
    addBoxRot('gloss', 0.36, CY + 1.148, s * 0.95, 1.148, 0.09, 0.1, C.white, 0, 0, -0.291);
  }
  // rear panel (sloped white) + rear window
  addBoxRot('gloss', -1.71, CY + 1.128, 0, 1.451, 0.08, 2.0, C.white, 0, 0, 0.265);
  addBoxRot('glass', -1.615, CY + 1.165, 0, 0.8, 0.06, 1.6, C.glass, 0, 0, 0.265);
  // roof + dark center panel
  body(-1.0, -0.2, 1.28, 1.34, -0.9, 0.9, C.white);
  body(-0.85, -0.3, 1.34, 1.36, -0.4, 0.4, 0x3a3a3e, 'matte');
  // front nose, bumper, light bar, headlights
  body(2.35, 2.5, 0.58, 0.76, -1.0, 1.0, C.white);
  body(2.35, 2.58, 0.28, 0.58, -1.05, 1.05, C.black, 'matte');
  body(2.48, 2.52, 0.64, 0.7, -0.85, 0.85, 0xffffff, 'emissive');
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? 0.78 : -0.98, z1 = s > 0 ? 0.98 : -0.78;
    body(2.48, 2.54, 0.72, 0.84, z0, z1, 0xffffff, 'emissive');
  }
  // lower splitter detail
  body(2.56, 2.6, 0.3, 0.38, -0.9, 0.9, 0x3a3a3e, 'matte');
  // rear tailgate, bumper, taillight
  body(-2.5, -2.4, 0.58, 0.9, -0.95, 0.95, C.whiteDim);
  body(-2.58, -2.35, 0.28, 0.58, -1.05, 1.05, C.black, 'matte');
  body(-2.54, -2.5, 0.76, 0.84, -0.8, 0.8, 0xff3020, 'emissive');
  // side windows (dark band) + pillars + details
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? 0.9 : -0.92, z1 = s > 0 ? 0.92 : -0.9;
    body(-0.98, -0.18, 0.88, 1.25, z0, z1, C.glass, 'glass');
    // pillars
    body(-0.2, -0.13, 0.85, 1.25, z0, z1, C.white);
    body(-0.53, -0.47, 0.85, 1.25, z0, z1, C.white);
    body(-1.0, -0.94, 0.85, 1.25, z0, z1, C.white);
    // red side marker behind front wheel
    body(0.95, 1.1, 0.66, 0.76, s > 0 ? 1.0 : -1.03, s > 0 ? 1.03 : -1.0, C.red, 'matte');
    // door seam + handle + side crease
    body(-0.35, -0.31, 0.48, 0.9, s > 0 ? 1.0 : -1.02, s > 0 ? 1.02 : -1.0, C.midGray, 'matte');
    body(-0.55, -0.4, 0.82, 0.88, s > 0 ? 1.0 : -1.03, s > 0 ? 1.03 : -1.0, C.dark, 'matte');
    body(-2.2, 2.2, 0.74, 0.76, s > 0 ? 1.0 : -1.01, s > 0 ? 1.01 : -1.0, C.midGray, 'matte');
  }
  // wheel arches (dark fender flares, flush with body side)
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? 1.0 : -1.03, z1 = s > 0 ? 1.03 : -1.0;
    for (const wx of [1.55, -1.55]) {
      body(wx - 0.58, wx + 0.58, 0.8, 1.0, z0, z1, C.dark, 'matte');
    }
  }
  // wheels
  for (const s of [-1, 1]) {
    for (const wx of [1.55, -1.55]) {
      const wz = s * 1.0;
      // tire
      addCyl('matte', wx, CY + 0.48, wz, 0.48, 0.48, 0.38, C.black, 16, 'z');
      // rim ring
      const outerZ = s * 1.2;
      addCyl('metal', wx, CY + 0.48, outerZ, 0.32, 0.32, 0.05, C.silver, 16, 'z');
      addCyl('matte', wx, CY + 0.48, outerZ + s * 0.01, 0.22, 0.22, 0.06, C.dark, 16, 'z');
      addCyl('metal', wx, CY + 0.48, outerZ + s * 0.02, 0.085, 0.085, 0.07, C.silver, 10, 'z');
      // spokes
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 2 / 5;
        addBoxRot('metal', wx + Math.cos(a) * 0.15, CY + 0.48 + Math.sin(a) * 0.15, outerZ + s * 0.015, 0.23, 0.065, 0.035, C.silver, 0, 0, a);
      }
    }
  }
  });
});

// ---------- floor props ----------
// black floor pad with yellow pixel emblem (lightning bolt)
addBox('matte', -4.95, 0, -1.5, -3.95, 0.03, -0.5, C.darker);
{
  const pat = [
    '..XXX..',
    '..XXX..',
    'XXXXXXX',
    'XXXXXXX',
    'XXXXXXX',
    '..XXX..',
    '..XXX..',
  ];
  const cell = 0.11, ox = -4.45 - 3.5 * cell, oz = -1.0 - 3.5 * cell;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    if (pat[r][c] === 'X') addBox('matte', ox + c * cell, 0.03, oz + r * cell, ox + (c + 1) * cell - 0.008, 0.05, oz + (r + 1) * cell - 0.008, C.yellow);
  }
}

// barrels
function barrel(cx, cz, r, h, colA, colB, topCol) {
  // main body
  addCyl('matte', cx, h / 2, cz, r, r, h, colA, 14, 'y');
  // horizontal ridge rings
  for (const f of [0.22, 0.5, 0.78]) {
    addCyl('matte', cx, h * f, cz, r + 0.035, r + 0.035, 0.06, colB, 14, 'y');
  }
  // top rim + lid
  addCyl('matte', cx, h + 0.02, cz, r + 0.02, r + 0.02, 0.05, colB, 14, 'y');
  addCyl('matte', cx, h + 0.05, cz, r - 0.02, r - 0.02, 0.03, topCol, 14, 'y');
  addCyl('matte', cx, h + 0.07, cz, r * 0.35, r * 0.35, 0.02, colB, 10, 'y');
}
barrel(3.7, 2.65, 0.4, 1.2, C.green, C.greenDark, C.greenLight);
barrel(2.9, 3.3, 0.36, 0.95, 0x4a4a4e, 0x3e3e42, 0x6a6a6e);

// brown wooden crate
{
  const x0 = 3.45, x1 = 4.25, z0 = 3.15, z1 = 3.95, y0 = 0, y1 = 0.8;
  addBox('matte', x0, y0, z0, x1, y1, z1, C.brown);
  // frame posts
  for (const [px, pz] of [[x0, z0], [x0, z1 - 0.08], [x1 - 0.08, z0], [x1 - 0.08, z1 - 0.08]]) {
    addBox('matte', px, y0, pz, px + 0.08, y1, pz + 0.08, C.brownDark);
  }
  // top/bottom rails
  addBox('matte', x0, y1 - 0.08, z0, x1, y1, z0 + 0.08, C.brownDark);
  addBox('matte', x0, y1 - 0.08, z1 - 0.08, x1, y1, z1, C.brownDark);
  addBox('matte', x0, y1 - 0.08, z0, x0 + 0.08, y1, z1, C.brownDark);
  addBox('matte', x1 - 0.08, y1 - 0.08, z0, x1, y1, z1, C.brownDark);
  // top slats
  for (let i = 0; i < 4; i++) {
    const zz = z0 + 0.1 + i * 0.18;
    addBox('matte', x0 + 0.1, y1, zz, x1 - 0.1, y1 + 0.03, zz + 0.12, (i % 2 === 0) ? C.brownLight : C.brown);
  }
  // recessed cutouts on visible faces (+Z and -X)
  for (const xx of [x0 + 0.16, x0 + 0.44]) addBox('matte', xx, 0.24, z1, xx + 0.2, 0.56, z1 + 0.02, 0x3a2412);
  for (const zz of [z0 + 0.16, z0 + 0.44]) addBox('matte', x0 - 0.02, 0.24, zz, x0, 0.56, zz + 0.2, 0x3a2412);
}

// dark gray stacked crates behind green barrel
addBox('matte', 4.35, 0, 3.25, 4.95, 0.5, 3.95, 0x3a3a3e);
addBox('matte', 4.4, 0.5, 3.3, 4.9, 1.0, 3.9, 0x4a4a4e);
for (const yy of [0.18, 0.36, 0.68, 0.86]) {
  addBox('matte', 4.37, yy, 3.95, 4.93, yy + 0.04, 3.97, 0x2a2a2e);
  addBox('matte', 4.35, yy, 3.27, 4.37, yy + 0.04, 3.93, 0x2a2a2e);
}

// ---------- finalize merged meshes ----------
const materials = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0 }),
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.12 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.35 }),
  emissive: new THREE.MeshBasicMaterial({ vertexColors: true }),
};
for (const key of Object.keys(buckets)) {
  if (!buckets[key].length) continue;
  const merged = mergeGeometries(buckets[key], false);
  const mesh = new THREE.Mesh(merged, materials[key]);
  mesh.castShadow = key !== 'emissive';
  mesh.receiveShadow = key !== 'emissive';
  scene.add(mesh);
}

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(0xd2d8e6, 0x3a3632, 0.85));
const sun = new THREE.DirectionalLight(0xfff0d8, 1.35);
sun.position.set(-7 * S, 13 * S, 9 * S);
sun.target.position.set(0, 0, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -11; sun.shadow.camera.right = 11;
sun.shadow.camera.top = 11; sun.shadow.camera.bottom = -11;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 40;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight(0x9ab8e0, 0.3);
fill.position.set(8 * S, 6 * S, -6 * S);
scene.add(fill);
const frontFill = new THREE.DirectionalLight(0xdfe6f2, 0.35);
frontFill.position.set(-4 * S, 6 * S, 10 * S);
scene.add(frontFill);
const lamp1 = new THREE.PointLight(0xffb850, 30, 4.0 * S, 2);
lamp1.position.set(-0.7 * S, 2.55 * S, -3.0 * S);
scene.add(lamp1);
const lamp2 = new THREE.PointLight(0xffb850, 30, 4.0 * S, 2);
lamp2.position.set(4.0 * S, 2.55 * S, -3.0 * S);
scene.add(lamp2);
const winLight = new THREE.PointLight(0x88bbff, 5.0, 4 * S, 2);
winLight.position.set(4.4 * S, 1.9 * S, -2.3 * S);
scene.add(winLight);

// ---- your garage goes above this line ----

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
window.__scene = scene;
