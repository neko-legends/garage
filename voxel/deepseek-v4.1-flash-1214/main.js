// Voxel garage — built from boxes/cylinders with merged geometry + canvas textures.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x363538);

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

// ============================================================
//  Voxel builder: accumulates boxes/cylinders, merges per material
// ============================================================
class Vox {
  constructor() { this.geos = []; }
  _push(g, color) {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.geos.push(g);
  }
  // min/max corners
  box(x0, y0, z0, x1, y1, z1, color) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this._push(g, color);
  }
  // center + size
  boxC(cx, cy, cz, w, h, d, color) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(cx, cy, cz);
    this._push(g, color);
  }
  // rotated box (euler radians)
  boxR(cx, cy, cz, w, h, d, rx, ry, rz, color) {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    g.applyMatrix4(m);
    g.translate(cx, cy, cz);
    this._push(g, color);
  }
  // cylinder along Y by default; axis 'x' or 'z' rotates it
  cyl(cx, cy, cz, r, h, color, seg = 12, axis = 'y', rTop = null) {
    const g = new THREE.CylinderGeometry(rTop === null ? r : rTop, r, h, seg);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    else if (axis === 'z') g.rotateX(Math.PI / 2);
    g.translate(cx, cy, cz);
    this._push(g, color);
  }
  build(material, opts = {}) {
    if (!this.geos.length) return null;
    const merged = mergeGeometries(this.geos, false);
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    for (const g of this.geos) g.dispose();
    this.geos = [];
    return mesh;
  }
}

const matVox = new THREE.MeshLambertMaterial({ vertexColors: true });
const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
const matGlass = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55 });

// ============================================================
//  Canvas textures
// ============================================================
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function floorTexture() {
  const S = 512, c = makeCanvas(S, S), g = c.getContext('2d');
  const r = rng(11);
  g.fillStyle = '#8e8c90'; g.fillRect(0, 0, S, S);
  const n = 4, t = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = 140 + Math.floor(r() * 14);
    g.fillStyle = `rgb(${v},${v - 1},${v + 2})`;
    g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
    // subtle mottling
    for (let k = 0; k < 14; k++) {
      const a = 0.05 + r() * 0.06;
      g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(60,58,62,${a})`;
      const w = 8 + r() * 26, h = 6 + r() * 18;
      g.fillRect(i * t + 4 + r() * (t - 12 - w), j * t + 4 + r() * (t - 12 - h), w, h);
    }
  }
  // grout lines
  g.strokeStyle = '#6e6c70'; g.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, S); g.stroke();
    g.beginPath(); g.moveTo(0, i * t); g.lineTo(S, i * t); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function brickTexture() {
  const S = 512, c = makeCanvas(S, S), g = c.getContext('2d');
  const r = rng(23);
  g.fillStyle = '#4a4644'; g.fillRect(0, 0, S, S);
  const rows = 8, cols = 5;
  const bh = S / rows, bw = S / cols;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * bw * 0.5;
    for (let i = -1; i <= cols; i++) {
      const x = i * bw + off;
      const base = 108 + Math.floor(r() * 24);
      const rr = base + 1, gg = base, bb = base + 2;
      g.fillStyle = `rgb(${rr},${gg},${bb})`;
      g.fillRect(x + 3, j * bh + 3, bw - 6, bh - 6);
      // brick face shading
      g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.05})`;
      g.fillRect(x + 5, j * bh + 5, bw - 10, 4);
      g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.06})`;
      g.fillRect(x + 5, j * bh + bh - 10, bw - 10, 4);
      // speckle
      for (let k = 0; k < 5; k++) {
        g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
        g.fillRect(x + 5 + r() * (bw - 16), j * bh + 5 + r() * (bh - 16), 4 + r() * 10, 3 + r() * 6);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function skyTexture() {
  const W = 256, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#3f7fc4'); grd.addColorStop(0.6, '#5f9ad8'); grd.addColorStop(1, '#8cc0ec');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // diagonal pixelated cloud streaks
  const r = rng(7);
  for (let k = 0; k < 9; k++) {
    const cx = r() * W, cy = 20 + r() * (H - 60), len = 30 + r() * 60;
    g.fillStyle = 'rgba(245,250,255,0.9)';
    for (let i = 0; i < len; i += 8) {
      const yy = Math.round((cy + i * 0.45) / 8) * 8;
      const xx = Math.round((cx + i) / 8) * 8;
      g.fillRect(xx, yy, 8 + Math.floor(r() * 3) * 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function woodTexture() {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
  const r = rng(31);
  g.fillStyle = '#8b5a32'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 6; i++) {
    const y = i * S / 6;
    g.fillStyle = i % 2 ? '#7d4e2a' : '#96633a';
    g.fillRect(0, y + 2, S, S / 6 - 4);
    g.fillStyle = 'rgba(40,22,10,0.55)';
    g.fillRect(0, y, S, 3);
    for (let k = 0; k < 8; k++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,220,180' : '40,20,8'},${0.05 + r() * 0.08})`;
      g.fillRect(r() * S, y + 4 + r() * (S / 6 - 10), 20 + r() * 60, 2 + r() * 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================
//  Room dimensions & group
// ============================================================
const W = 10, D = 9.8, H = 3.6;
const X0 = -5, X1 = 5, Z0 = -4, Z1 = 5.8; // room bounds in local coords
const ROT = 0.175; // radians, matches the reference framing from the fixed camera
const SCALE = 1.4;
const garage = new THREE.Group();
garage.rotation.y = ROT;
garage.scale.setScalar(SCALE);
garage.position.set(-1.0, 0, 0.75);
scene.add(garage);

// ---- floor ----
{
  const tex = floorTexture();
  tex.repeat.set(W / 4, D / 4);
  const floorMat = new THREE.MeshLambertMaterial({ map: tex });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.002, (Z0 + Z1) / 2);
  floor.receiveShadow = true;
  garage.add(floor);
  // dark plinth/base under the floor
  const base = new Vox();
  base.box(X0 - 0.12, -0.42, Z0 - 0.12, X1 + 0.12, -0.005, Z1 + 0.12, '#3a383b');
  base.box(X0 - 0.16, -0.5, Z0 - 0.16, X1 + 0.16, -0.42, Z1 + 0.16, '#2c2a2d');
  garage.add(base.build(matVox));
}

// ---- walls ----
{
  const brick = brickTexture();
  // left wall (z = Z0), inner face +Z
  const leftTex = brick.clone(); leftTex.needsUpdate = true; leftTex.repeat.set(W / 2, H / 2);
  const leftMat = new THREE.MeshLambertMaterial({ map: leftTex });
  const leftFace = new THREE.Mesh(new THREE.PlaneGeometry(W, H), leftMat);
  leftFace.position.set(0, H / 2, Z0 + 0.002);
  leftFace.receiveShadow = true;
  garage.add(leftFace);
  // right wall (x = X1), inner face -X
  const rightTex = brick.clone(); rightTex.needsUpdate = true; rightTex.repeat.set(D / 2, H / 2);
  const rightMat = new THREE.MeshLambertMaterial({ map: rightTex });
  const rightFace = new THREE.Mesh(new THREE.PlaneGeometry(D, H), rightMat);
  rightFace.rotation.y = -Math.PI / 2;
  rightFace.position.set(X1 - 0.002, H / 2, (Z0 + Z1) / 2);
  rightFace.receiveShadow = true;
  garage.add(rightFace);

  const wv = new Vox();
  // wall bodies (behind the textured faces)
  wv.box(X0, 0, Z0 - 0.3, X1, H, Z0, '#6f6663');
  wv.box(X1, 0, Z0, X1 + 0.3, H, Z1, '#6f6663');
  // dark coping/trim on top
  wv.box(X0 - 0.06, H, Z0 - 0.36, X1 + 0.36, H + 0.16, Z0 + 0.06, '#4a4649');
  wv.box(X1 - 0.06, H, Z0 - 0.06, X1 + 0.36, H + 0.16, Z1 + 0.06, '#4a4649');
  // corner post trim
  wv.box(X1 - 0.08, 0, Z0 - 0.08, X1 + 0.08, H, Z0 + 0.08, '#5a5456');
  garage.add(wv.build(matVox));
}

// ============================================================
//  Parking platform + hazard stripes + wheel stop
// ============================================================
const PLAT = { x0: -3.7, x1: 2.5, z0: -1.3, z1: 3.6, top: 0.09 };
{
  const v = new Vox();
  // dark base curb
  v.box(PLAT.x0 - 0.06, 0, PLAT.z0 - 0.06, PLAT.x1 + 0.06, 0.06, PLAT.z1 + 0.06, '#1e1d20');
  // top pad
  v.box(PLAT.x0, 0.06, PLAT.z0, PLAT.x1, PLAT.top, PLAT.z1, '#343338');
  // subtle inner panel
  v.box(PLAT.x0 + 0.25, PLAT.top, PLAT.z0 + 0.25, PLAT.x1 - 0.25, PLAT.top + 0.006, PLAT.z1 - 0.25, '#3b3a3f');
  // hazard stripes on the two short ends (alternating yellow/black blocks)
  const yel = '#e8b21c', blk = '#1b1a1d';
  const step = 0.24;
  let k = 0;
  for (let z = PLAT.z0; z < PLAT.z1 - 0.01; z += step, k++) {
    const z1 = Math.min(z + step, PLAT.z1);
    const col = k % 2 ? blk : yel;
    v.box(PLAT.x0 - 0.06, 0.06, z, PLAT.x0 + 0.16, 0.14, z1, col);
    v.box(PLAT.x1 - 0.16, 0.06, z, PLAT.x1 + 0.06, 0.14, z1, col);
  }
  // hazard wrap on the long edges near the corners
  k = 0;
  for (let x = PLAT.x0 + 0.16; x < PLAT.x0 + 1.0; x += step, k++) {
    const x1 = Math.min(x + step, PLAT.x0 + 1.0);
    const col = k % 2 ? blk : yel;
    v.box(x, 0.06, PLAT.z0 - 0.06, x1, 0.14, PLAT.z0 + 0.16, col);
    v.box(x, 0.06, PLAT.z1 - 0.16, x1, 0.14, PLAT.z1 + 0.06, col);
  }
  k = 0;
  for (let x = PLAT.x1 - 1.0; x < PLAT.x1 - 0.16; x += step, k++) {
    const x1 = Math.min(x + step, PLAT.x1 - 0.16);
    const col = k % 2 ? blk : yel;
    v.box(x, 0.06, PLAT.z0 - 0.06, x1, 0.14, PLAT.z0 + 0.16, col);
    v.box(x, 0.06, PLAT.z1 - 0.16, x1, 0.14, PLAT.z1 + 0.06, col);
  }
  // yellow wheel stop along the +Z long edge
  v.box(-1.4, PLAT.top, PLAT.z1 - 0.42, 0.0, PLAT.top + 0.16, PLAT.z1 - 0.16, '#e8b21c');
  v.box(-1.4, PLAT.top + 0.16, PLAT.z1 - 0.42, 0.0, PLAT.top + 0.19, PLAT.z1 - 0.16, '#f2c23a');
  garage.add(v.build(matVox));
}

// ============================================================
//  Car (low-slung white angular voxel coupe/sedan, facing -X)
// ============================================================
{
  const car = new THREE.Group();
  car.position.set(-0.5, PLAT.top, 0.85);
  garage.add(car);
  const v = new Vox();
  const gv = new Vox();
  const WHITE = '#f4f2f5', WHITE2 = '#dedcdf', BLACK = '#17171a', DARK = '#2a2a2f', GRAY = '#8e8c92', RED = '#d02a2c', GLASS = '#101116', RIM = '#e6e4e8';

  // --- wheels ---
  const wheelX = [-1.62, 1.62], wheelZ = [-1.04, 1.04];
  for (const wx of wheelX) for (const wz of wheelZ) {
    const s = Math.sign(wz);
    // tire
    v.cyl(wx, 0.46, wz, 0.46, 0.36, BLACK, 16, 'z');
    // dark rim disc
    v.cyl(wx, 0.46, wz + s * 0.02, 0.31, 0.38, '#2c2c33', 14, 'z');
    // white outer ring
    v.cyl(wx, 0.46, wz + s * 0.03, 0.31, 0.39, RIM, 14, 'z');
    v.cyl(wx, 0.46, wz + s * 0.035, 0.26, 0.40, '#2c2c33', 14, 'z');
    // hub
    v.cyl(wx, 0.46, wz + s * 0.04, 0.09, 0.41, RIM, 8, 'z');
    // spokes (5)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      v.boxR(wx + Math.cos(a) * 0.155, 0.46 + Math.sin(a) * 0.155, wz + s * 0.05, 0.09, 0.24, 0.02, 0, 0, a, RIM);
    }
  }

  // --- lower body / chassis ---
  v.box(-2.5, 0.34, -1.0, 2.5, 0.7, 1.0, WHITE);
  // black side skirts
  v.box(-2.35, 0.26, -1.1, 2.35, 0.42, -1.0, BLACK);
  v.box(-2.35, 0.26, 1.0, 2.35, 0.42, 1.1, BLACK);
  // black wheel-arch flares
  for (const wx of wheelX) for (const s of [-1, 1]) {
    v.box(wx - 0.56, 0.8, s * 1.0, wx + 0.56, 0.9, s * 1.06, BLACK);
    v.box(wx - 0.56, 0.42, s * 1.0, wx - 0.5, 0.8, s * 1.05, BLACK);
    v.box(wx + 0.5, 0.42, s * 1.0, wx + 0.56, 0.8, s * 1.05, BLACK);
  }
  // front splitter / bumper (low, sharp)
  v.box(-2.64, 0.24, -1.06, -2.5, 0.44, 1.06, BLACK);
  // black front fascia panel
  v.box(-2.56, 0.44, -1.0, -2.5, 0.72, 1.0, BLACK);
  // bright white angular headlights (emissive)
  gv.box(-2.62, 0.5, -0.88, -2.5, 0.7, -0.46, '#ffffff');
  gv.box(-2.62, 0.5, 0.46, -2.5, 0.7, 0.88, '#ffffff');
  gv.box(-2.62, 0.58, -0.46, -2.5, 0.7, -0.34, '#ffffff');
  gv.box(-2.62, 0.58, 0.34, -2.5, 0.7, 0.46, '#ffffff');
  // dark grille between the headlights
  v.box(-2.6, 0.5, -0.34, -2.5, 0.68, 0.34, '#0e0e10');
  // hood (long, gently sloped)
  v.boxR(-1.6, 0.76, 0, 1.86, 0.1, 1.96, 0, 0, 0.13, WHITE);
  v.box(-2.5, 0.62, -0.98, -2.42, 0.7, 0.98, WHITE);
  v.box(-0.78, 0.84, -0.98, -0.7, 0.88, 0.98, WHITE);
  // windshield (heavily raked)
  v.boxR(-0.4, 1.02, 0, 0.07, 0.76, 1.86, 0, 0, -1.12, GLASS);
  // A-pillars
  v.boxR(-0.4, 1.02, -0.93, 0.1, 0.78, 0.08, 0, 0, -1.12, WHITE);
  v.boxR(-0.4, 1.02, 0.93, 0.1, 0.78, 0.08, 0, 0, -1.12, WHITE);
  // roof (low)
  v.box(-0.1, 1.18, -0.95, 1.3, 1.25, 0.95, WHITE);
  // large flush roof panel (dark glass with subtle inner)
  v.box(0.08, 1.25, -0.68, 1.12, 1.265, 0.68, '#2e2c32');
  v.box(0.14, 1.265, -0.62, 1.06, 1.275, 0.62, '#4a4850');
  // side windows (continuous tapered band)
  v.box(-0.1, 0.86, -0.99, 0.5, 1.18, -0.97, GLASS);
  v.box(0.5, 0.86, -0.99, 1.0, 1.15, -0.97, GLASS);
  v.box(1.0, 0.86, -0.99, 1.28, 1.08, -0.97, GLASS);
  v.box(-0.1, 0.86, 0.97, 0.5, 1.18, 0.99, GLASS);
  v.box(0.5, 0.86, 0.97, 1.0, 1.15, 0.99, GLASS);
  v.box(1.0, 0.86, 0.97, 1.28, 1.08, 0.99, GLASS);
  // thin B-pillar
  v.box(0.5, 0.86, -0.995, 0.55, 1.18, -0.965, WHITE);
  v.box(0.5, 0.86, 0.965, 0.55, 1.18, 0.995, WHITE);
  // rear window (fastback slope)
  v.boxR(1.62, 1.02, 0, 0.07, 0.76, 1.72, 0, 0, 1.05, GLASS);
  // rear deck / trunk
  v.box(1.3, 0.7, -0.98, 2.5, 0.84, 0.98, WHITE);
  v.box(2.0, 0.84, -0.96, 2.5, 0.9, 0.96, WHITE);
  // rear bumper
  v.box(2.5, 0.26, -1.04, 2.62, 0.46, 1.04, BLACK);
  // taillights (emissive)
  gv.box(2.5, 0.68, -0.96, 2.58, 0.82, -0.62, '#ff3a30');
  gv.box(2.5, 0.68, 0.62, 2.58, 0.82, 0.96, '#ff3a30');
  // red side markers behind front wheels
  v.box(-1.18, 0.58, -1.01, -0.96, 0.68, -0.995, RED);
  v.box(-1.18, 0.58, 0.995, -0.96, 0.68, 1.01, RED);
  // small side mirrors
  v.box(-0.12, 0.9, -1.1, 0.02, 0.98, -0.98, BLACK);
  v.box(-0.12, 0.9, 0.98, 0.02, 0.98, 1.1, BLACK);
  // door seams
  v.box(0.32, 0.7, -1.005, 0.35, 0.86, -0.995, '#c4c2c6');
  v.box(0.32, 0.7, 0.995, 0.35, 0.86, 1.005, '#c4c2c6');
  // dark lower door trim
  v.box(-0.6, 0.42, -1.01, 1.0, 0.5, -0.995, DARK);
  v.box(-0.6, 0.42, 0.995, 1.0, 0.5, 1.01, DARK);

  const mesh = v.build(matVox);
  car.add(mesh);
  const glowMesh = gv.build(matGlow, { castShadow: false, receiveShadow: false });
  car.add(glowMesh);
}

// ============================================================
//  Left wall: pegboard, tools, workbench, lamp, crates, cabinet
// ============================================================
{
  const v = new Vox();
  const WALLZ = Z0; // -4
  const DX = 0.6; // shift pegboard/workbench toward the corner

  // ---- pegboard ----
  const pb = { x0: -3.25 + DX, x1: -0.55 + DX, y0: 1.32, y1: 2.78 };
  v.box(pb.x0, pb.y0, WALLZ, pb.x1, pb.y1, WALLZ + 0.1, '#6b4a2e'); // brown frame
  v.box(pb.x0 + 0.03, pb.y0 + 0.03, WALLZ + 0.1, pb.x1 - 0.03, pb.y1 - 0.03, WALLZ + 0.115, '#8a623e'); // inner bevel
  v.box(pb.x0 + 0.1, pb.y0 + 0.1, WALLZ + 0.115, pb.x1 - 0.1, pb.y1 - 0.1, WALLZ + 0.13, '#1d1c1f'); // dark backing
  // pegboard holes (subtle grid of darker dots)
  for (let x = pb.x0 + 0.22; x < pb.x1 - 0.15; x += 0.18) {
    for (let y = pb.y0 + 0.22; y < pb.y1 - 0.15; y += 0.18) {
      v.box(x - 0.02, y - 0.02, WALLZ + 0.13, x + 0.02, y + 0.02, WALLZ + 0.135, '#2c2b2f');
    }
  }
  const TZ = WALLZ + 0.13; // tool plane
  const RED = '#c8282a', GRAY = '#9a989c', LGRAY = '#c4c2c6', YEL = '#e8b21c', BLUE = '#3a7fc4', DARK = '#2a2a2e';
  const tx = (x) => x + DX;
  // red wrench
  v.box(tx(-2.99), 1.72, TZ, tx(-2.91), 2.42, TZ + 0.08, RED);
  v.box(tx(-3.06), 2.42, TZ, tx(-2.84), 2.52, TZ + 0.08, RED);
  v.box(tx(-3.06), 2.52, TZ, tx(-2.99), 2.66, TZ + 0.08, RED);
  v.box(tx(-2.91), 2.52, TZ, tx(-2.84), 2.66, TZ + 0.08, RED);
  // white/gray wrench
  v.box(tx(-2.66), 1.72, TZ, tx(-2.58), 2.42, TZ + 0.08, LGRAY);
  v.box(tx(-2.73), 2.42, TZ, tx(-2.51), 2.52, TZ + 0.08, LGRAY);
  v.box(tx(-2.73), 2.52, TZ, tx(-2.66), 2.66, TZ + 0.08, LGRAY);
  v.box(tx(-2.58), 2.52, TZ, tx(-2.51), 2.66, TZ + 0.08, LGRAY);
  // gray wrench
  v.box(tx(-2.34), 1.72, TZ, tx(-2.26), 2.42, TZ + 0.08, GRAY);
  v.box(tx(-2.41), 2.42, TZ, tx(-2.19), 2.52, TZ + 0.08, GRAY);
  v.box(tx(-2.41), 2.52, TZ, tx(-2.34), 2.66, TZ + 0.08, GRAY);
  v.box(tx(-2.26), 2.52, TZ, tx(-2.19), 2.66, TZ + 0.08, GRAY);
  // hammer: yellow handle, gray head
  v.box(tx(-2.02), 1.62, TZ, tx(-1.94), 2.34, TZ + 0.08, YEL);
  v.box(tx(-2.16), 2.34, TZ, tx(-1.8), 2.5, TZ + 0.09, GRAY);
  v.box(tx(-2.16), 2.34, TZ, tx(-2.08), 2.56, TZ + 0.09, GRAY);
  // screwdriver: blue handle, gray shaft
  v.box(tx(-1.72), 1.62, TZ, tx(-1.6), 1.94, TZ + 0.08, BLUE);
  v.box(tx(-1.68), 1.94, TZ, tx(-1.64), 2.42, TZ + 0.08, GRAY);
  v.box(tx(-1.7), 2.42, TZ, tx(-1.62), 2.5, TZ + 0.08, GRAY);
  // pliers 1
  v.box(tx(-1.42), 1.62, TZ, tx(-1.36), 2.02, TZ + 0.08, RED);
  v.box(tx(-1.3), 1.62, TZ, tx(-1.24), 2.02, TZ + 0.08, RED);
  v.box(tx(-1.4), 2.02, TZ, tx(-1.26), 2.34, TZ + 0.08, GRAY);
  v.box(tx(-1.4), 2.34, TZ, tx(-1.36), 2.46, TZ + 0.08, GRAY);
  v.box(tx(-1.3), 2.34, TZ, tx(-1.26), 2.46, TZ + 0.08, GRAY);
  // pliers 2
  v.box(tx(-1.12), 1.62, TZ, tx(-1.06), 2.02, TZ + 0.08, RED);
  v.box(tx(-1.0), 1.62, TZ, tx(-0.94), 2.02, TZ + 0.08, RED);
  v.box(tx(-1.1), 2.02, TZ, tx(-0.96), 2.34, TZ + 0.08, GRAY);
  v.box(tx(-1.1), 2.34, TZ, tx(-1.06), 2.46, TZ + 0.08, GRAY);
  v.box(tx(-1.0), 2.34, TZ, tx(-0.96), 2.46, TZ + 0.08, GRAY);
  // small yellow blocks along the bottom
  v.box(tx(-1.78), 1.46, TZ, tx(-1.62), 1.56, TZ + 0.08, YEL);
  v.box(tx(-1.5), 1.46, TZ, tx(-1.34), 1.56, TZ + 0.08, YEL);
  v.box(tx(-1.22), 1.46, TZ, tx(-1.06), 1.56, TZ + 0.08, YEL);

  // ---- workbench ----
  const wb = { x0: -3.45 + DX, x1: -0.35 + DX, z0: WALLZ, z1: WALLZ + 0.78, top: 0.94 };
  // top
  v.box(wb.x0, wb.top, wb.z0, wb.x1, wb.top + 0.14, wb.z1, '#3a383c');
  v.box(wb.x0 + 0.04, wb.top + 0.14, wb.z0 + 0.04, wb.x1 - 0.04, wb.top + 0.155, wb.z1 - 0.04, '#4a484e');
  // back panel
  v.box(wb.x0, 0.1, wb.z0, wb.x1, wb.top, wb.z0 + 0.06, '#4a484e');
  // drawer units
  const du = (x0, x1) => {
    v.box(x0, 0.08, wb.z0 + 0.06, x1, wb.top, wb.z1 - 0.04, '#b8282a');
    for (let i = 0; i < 3; i++) {
      const y0 = 0.14 + i * 0.26, y1 = y0 + 0.22;
      v.box(x0 + 0.04, y0, wb.z1 - 0.04, x1 - 0.04, y1, wb.z1, '#c83234');
      v.box(x0 + 0.14, y0 + 0.08, wb.z1, x1 - 0.14, y0 + 0.14, wb.z1 + 0.05, '#c8c6ca');
    }
  };
  du(-3.4 + DX, -2.55 + DX);
  du(-1.25 + DX, -0.4 + DX);
  // legs / frame
  v.box(-3.4 + DX, 0, wb.z0 + 0.06, -3.32 + DX, 0.08, wb.z1 - 0.04, '#2e2c30');
  v.box(-0.48 + DX, 0, wb.z0 + 0.06, -0.4 + DX, 0.08, wb.z1 - 0.04, '#2e2c30');
  // knee-space shelf
  v.box(-2.55 + DX, 0.3, wb.z0 + 0.06, -1.25 + DX, 0.36, wb.z1 - 0.1, '#3a383c');

  // ---- items on the workbench ----
  const benchY = wb.top + 0.155;
  // left red/black toolbox + small yellow cube beside it
  v.box(tx(-3.15), benchY, -3.72, tx(-2.65), benchY + 0.26, -3.36, '#d02a2c');
  v.box(tx(-3.17), benchY + 0.26, -3.74, tx(-2.63), benchY + 0.34, -3.34, '#1e1e22');
  v.box(tx(-3.0), benchY + 0.34, -3.6, tx(-2.8), benchY + 0.4, -3.48, '#1e1e22');
  v.box(tx(-3.1), benchY + 0.12, -3.36, tx(-3.02), benchY + 0.2, -3.33, '#b0aeb2');
  v.box(tx(-2.78), benchY + 0.12, -3.36, tx(-2.7), benchY + 0.2, -3.33, '#b0aeb2');
  v.box(tx(-2.55), benchY, -3.62, tx(-2.35), benchY + 0.16, -3.42, '#e8b21c');
  // right dark gray/black toolbox with red front panel
  v.box(tx(-1.05), benchY, -3.72, tx(-0.55), benchY + 0.3, -3.36, '#2a2a2e');
  v.box(tx(-1.07), benchY + 0.3, -3.74, tx(-0.53), benchY + 0.38, -3.34, '#1e1e22');
  v.box(tx(-0.9), benchY + 0.38, -3.6, tx(-0.7), benchY + 0.44, -3.48, '#1e1e22');
  v.box(tx(-1.0), benchY + 0.06, -3.36, tx(-0.6), benchY + 0.24, -3.33, '#c8282a');
  v.box(tx(-0.86), benchY + 0.12, -3.33, tx(-0.74), benchY + 0.18, -3.3, '#b0aeb2');
  // small yellow/black box near the middle-left
  v.box(tx(-2.05), benchY, -3.66, tx(-1.8), benchY + 0.16, -3.44, '#e8b21c');
  v.box(tx(-2.05), benchY + 0.16, -3.66, tx(-1.8), benchY + 0.22, -3.44, '#1e1e22');
  v.box(tx(-1.96), benchY + 0.05, -3.44, tx(-1.88), benchY + 0.11, -3.41, '#1e1e22');

  // ---- wall lamp above pegboard (near its right end) ----
  const lamp = (lx, ly, lz) => {
    v.box(lx - 0.1, ly - 0.06, lz, lx + 0.1, ly + 0.06, lz + 0.22, '#1e1e22');
    v.box(lx - 0.26, ly - 0.02, lz + 0.18, lx + 0.26, ly + 0.14, lz + 0.42, '#1e1e22');
    v.box(lx - 0.22, ly - 0.06, lz + 0.22, lx + 0.22, ly - 0.02, lz + 0.38, '#ffb040');
  };
  lamp(0.6, 3.38, WALLZ + 0.02);

  // ---- stacked gray crates (left of workbench, against wall) ----
  const crate = (x0, y0, z0, x1, y1, z1, col, edge) => {
    v.box(x0, y0, z0, x1, y1, z1, col);
    v.box(x0 - 0.015, y1 - 0.06, z0 - 0.015, x1 + 0.015, y1 + 0.015, z1 + 0.015, edge);
    v.box(x0 - 0.015, y0 - 0.015, z0 - 0.015, x1 + 0.015, y0 + 0.05, z1 + 0.015, edge);
    v.box((x0 + x1) / 2 - 0.12, y1 - 0.2, z1, (x0 + x1) / 2 + 0.12, y1 - 0.12, z1 + 0.02, '#2a282c');
  };
  crate(-4.25, 0, -3.92, -3.55, 0.5, -3.2, '#8a888c', '#5a585c');
  crate(-4.2, 0.5, -3.88, -3.6, 0.95, -3.26, '#9a989c', '#666468');
  crate(-4.15, 0.95, -3.84, -3.65, 1.32, -3.32, '#8a888c', '#5a585c');
  crate(-4.05, 1.32, -3.78, -3.7, 1.58, -3.42, '#5a585c', '#3a383c');
  // slat grooves on the crate stack front
  for (let i = 0; i < 3; i++) {
    const yy = 0.12 + i * 0.14;
    v.box(-4.2, yy, -3.2, -3.6, yy + 0.03, -3.18, '#5a585c');
    v.box(-4.15, yy + 0.5, -3.26, -3.65, yy + 0.53, -3.24, '#666468');
  }

  // ---- red toolbox on the floor (left) ----
  v.box(-4.1, 0, -2.72, -3.48, 0.34, -2.12, '#d83032');
  v.box(-4.13, 0.34, -2.75, -3.45, 0.44, -2.09, '#1e1e22');
  v.box(-3.9, 0.44, -2.55, -3.67, 0.52, -2.3, '#1e1e22');
  v.box(-4.05, 0.16, -2.12, -3.95, 0.26, -2.09, '#b0aeb2');
  v.box(-3.62, 0.16, -2.12, -3.52, 0.26, -2.09, '#b0aeb2');
  // small dark gray box beside it
  v.box(-4.3, 0, -1.95, -3.9, 0.3, -1.55, '#4a484c');
  v.box(-4.32, 0.3, -1.97, -3.88, 0.34, -1.53, '#333136');

  // ---- cabinet in the back corner (against left wall) ----
  const cab = { x0: 2.4, x1: 4.5, z0: WALLZ, z1: WALLZ + 0.68, h: 1.5 };
  v.box(cab.x0, 0, cab.z0, cab.x1, cab.h, cab.z1, '#8e8c90');
  v.box(cab.x0 - 0.04, cab.h, cab.z0, cab.x1 + 0.04, cab.h + 0.07, cab.z1 + 0.04, '#a2a0a4');
  // short corner legs + recessed base
  for (const [lx, lz] of [[cab.x0 + 0.04, cab.z0 + 0.04], [cab.x1 - 0.14, cab.z0 + 0.04], [cab.x0 + 0.04, cab.z1 - 0.14], [cab.x1 - 0.14, cab.z1 - 0.14]]) {
    v.box(lx, 0, lz, lx + 0.1, 0.1, lz + 0.1, '#5a585c');
  }
  v.box(cab.x0 + 0.04, 0.1, cab.z1 - 0.02, cab.x1 - 0.04, 0.14, cab.z1 + 0.01, '#5a585c');
  // left half: two drawers with recessed borders and thick handles
  for (let i = 0; i < 2; i++) {
    const y0 = 0.08 + i * 0.68, y1 = y0 + 0.62;
    v.box(cab.x0 + 0.06, y0, cab.z1, cab.x0 + 0.98, y1, cab.z1 + 0.03, '#9a989c');
    v.box(cab.x0 + 0.1, y0 + 0.04, cab.z1 + 0.03, cab.x0 + 0.94, y1 - 0.04, cab.z1 + 0.045, '#8a888c');
    v.box(cab.x0 + 0.3, y0 + 0.26, cab.z1 + 0.045, cab.x0 + 0.74, y0 + 0.34, cab.z1 + 0.09, '#c8c6ca');
  }
  // right half: two doors with recessed panels and vertical handles
  for (let i = 0; i < 2; i++) {
    const x0 = cab.x0 + 1.06 + i * 0.5, x1 = x0 + 0.46;
    v.box(x0, 0.08, cab.z1, x1, cab.h - 0.08, cab.z1 + 0.03, '#9a989c');
    v.box(x0 + 0.05, 0.14, cab.z1 + 0.03, x1 - 0.05, cab.h - 0.14, cab.z1 + 0.045, '#8a888c');
    v.box(i === 0 ? x1 - 0.1 : x0 + 0.06, 0.62, cab.z1 + 0.045, i === 0 ? x1 - 0.06 : x0 + 0.1, 0.86, cab.z1 + 0.09, '#c8c6ca');
  }
  // small dark vent/slot on the left side panel and top of right door
  v.box(cab.x0 - 0.01, 0.55, cab.z1 - 0.3, cab.x0, 0.75, cab.z1 - 0.12, '#3a383c');
  v.box(cab.x0 + 1.62, 1.28, cab.z1 + 0.03, cab.x0 + 1.9, 1.36, cab.z1 + 0.05, '#3a383c');
  // items on cabinet: chunky yellow/black box
  const bx = cab.x0 + 0.22, bz = -3.74;
  v.box(bx, cab.h + 0.07, bz, bx + 0.56, cab.h + 0.24, bz + 0.4, '#e8b21c');
  v.box(bx - 0.02, cab.h + 0.24, bz - 0.02, bx + 0.58, cab.h + 0.32, bz + 0.42, '#1e1e22');
  v.box(bx + 0.14, cab.h + 0.32, bz + 0.1, bx + 0.42, cab.h + 0.35, bz + 0.3, '#3a383c');
  v.box(bx - 0.02, cab.h + 0.07, bz - 0.02, bx + 0.04, cab.h + 0.24, bz + 0.42, '#1e1e22');
  v.box(bx + 0.52, cab.h + 0.07, bz - 0.02, bx + 0.58, cab.h + 0.24, bz + 0.42, '#1e1e22');
  v.box(bx + 0.18, cab.h + 0.12, bz + 0.4, bx + 0.38, cab.h + 0.2, bz + 0.43, '#1e1e22');
  // plant pot (textured dark gray/brown square planter)
  const px = cab.x1 - 0.55;
  v.box(px, cab.h + 0.07, -3.78, px + 0.36, cab.h + 0.42, -3.42, '#6a5a4a');
  v.box(px + 0.03, cab.h + 0.42, -3.75, px + 0.33, cab.h + 0.48, -3.45, '#4a3e32');
  v.box(px + 0.06, cab.h + 0.1, -3.42, px + 0.3, cab.h + 0.38, -3.4, '#7a6a58');
  // dense bushy foliage (many small voxel leaves, varied greens)
  const leafCols = ['#3f7a2e', '#2f6a24', '#4a8a3a', '#25601c', '#5a9a48', '#3a7a30'];
  const lr = rng(77);
  for (let i = 0; i < 42; i++) {
    const lx = px - 0.16 + lr() * 0.68;
    const ly = cab.h + 0.46 + lr() * 0.62;
    const lz = -3.86 + lr() * 0.56;
    const sz = 0.1 + lr() * 0.1;
    v.box(lx, ly, lz, lx + sz, ly + sz, lz + sz, leafCols[Math.floor(lr() * leafCols.length)]);
  }
  // a few taller leaves
  v.box(px + 0.1, cab.h + 0.95, -3.7, px + 0.24, cab.h + 1.1, -3.56, '#62a04a');
  v.box(px - 0.06, cab.h + 0.82, -3.66, px + 0.06, cab.h + 0.96, -3.54, '#4f8a3a');

  garage.add(v.build(matVox));
}

// ============================================================
//  Right wall: window, low shelf, garage door, lamp
// ============================================================
{
  const v = new Vox();
  const WALLX = X1; // 5

  // ---- window (z -1.9..-0.5, y 1.4..2.7) ----
  const win = { z0: -1.9, z1: -0.5, y0: 1.4, y1: 2.7 };
  // deep recessed frame (protrudes into the room)
  v.box(WALLX - 0.16, win.y0 - 0.14, win.z0 - 0.14, WALLX, win.y1 + 0.14, win.z0, '#6a686c');
  v.box(WALLX - 0.16, win.y0 - 0.14, win.z1, WALLX, win.y1 + 0.14, win.z1 + 0.14, '#6a686c');
  v.box(WALLX - 0.16, win.y1, win.z0, WALLX, win.y1 + 0.14, win.z1, '#6a686c');
  v.box(WALLX - 0.16, win.y0 - 0.14, win.z0, WALLX, win.y0, win.z1, '#6a686c');
  // inner frame lip
  v.box(WALLX - 0.1, win.y0, win.z0, WALLX, win.y1, win.z0 + 0.06, '#9a989c');
  v.box(WALLX - 0.1, win.y0, win.z1 - 0.06, WALLX, win.y1, win.z1, '#9a989c');
  v.box(WALLX - 0.1, win.y1 - 0.06, win.z0, WALLX, win.y1, win.z1, '#9a989c');
  v.box(WALLX - 0.1, win.y0, win.z0, WALLX, win.y0 + 0.06, win.z1, '#9a989c');
  // thick mullions
  v.box(WALLX - 0.09, win.y0, (win.z0 + win.z1) / 2 - 0.05, WALLX, win.y1, (win.z0 + win.z1) / 2 + 0.05, '#8a888c');
  v.box(WALLX - 0.09, (win.y0 + win.y1) / 2 - 0.05, win.z0, WALLX, (win.y0 + win.y1) / 2 + 0.05, win.z1, '#8a888c');
  // glass plane with sky texture
  const sky = skyTexture();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(win.z1 - win.z0, win.y1 - win.y0), new THREE.MeshBasicMaterial({ map: sky }));
  glass.rotation.y = -Math.PI / 2;
  glass.position.set(WALLX - 0.03, (win.y0 + win.y1) / 2, (win.z0 + win.z1) / 2);
  garage.add(glass);
  // wide protruding stone sill
  v.box(WALLX - 0.24, win.y0 - 0.2, win.z0 - 0.2, WALLX, win.y0 - 0.12, win.z1 + 0.2, '#9a989c');
  v.box(WALLX - 0.2, win.y0 - 0.12, win.z0 - 0.16, WALLX, win.y0 - 0.08, win.z1 + 0.16, '#b0aeb2');

  // ---- low shelf below window (2x2 cubbies) ----
  const sh = { z0: -2.1, z1: -0.3, x0: WALLX - 0.68, x1: WALLX, h: 0.88 };
  v.box(sh.x0, 0, sh.z0, sh.x1, 0.08, sh.z1, '#3a383c'); // recessed base
  v.box(sh.x0 - 0.03, sh.h - 0.1, sh.z0 - 0.03, sh.x1, sh.h, sh.z1 + 0.03, '#6a686c'); // thick top slab
  v.box(sh.x0, 0.08, sh.z0, sh.x1, sh.h - 0.1, sh.z0 + 0.08, '#5a585c'); // side
  v.box(sh.x0, 0.08, sh.z1 - 0.08, sh.x1, sh.h - 0.1, sh.z1, '#5a585c'); // side
  v.box(sh.x0, 0.08, (sh.z0 + sh.z1) / 2 - 0.04, sh.x1, sh.h - 0.1, (sh.z0 + sh.z1) / 2 + 0.04, '#5a585c'); // vertical divider
  v.box(sh.x0, (sh.h - 0.1) / 2 - 0.03, sh.z0, sh.x1, (sh.h - 0.1) / 2 + 0.03, sh.z1, '#5a585c'); // middle shelf
  v.box(sh.x1 - 0.06, 0.08, sh.z0, sh.x1, sh.h - 0.1, sh.z1, '#3a383c'); // back
  // dark interiors (4 cubbies)
  const midZ = (sh.z0 + sh.z1) / 2, midY = (sh.h - 0.1) / 2;
  for (const [za, zb] of [[sh.z0 + 0.08, midZ - 0.04], [midZ + 0.04, sh.z1 - 0.08]]) {
    for (const [ya, yb] of [[0.08, midY - 0.03], [midY + 0.03, sh.h - 0.1]]) {
      v.box(sh.x0 + 0.08, ya, za, sh.x1 - 0.06, yb, zb, '#262428');
    }
  }

  // ---- garage door (z 0.5..4.4, y 0..2.4) ----
  const gd = { z0: 0.5, z1: 4.4, y0: 0, y1: 2.4 };
  // thick stepped dark frame with protruding corner blocks
  v.box(WALLX - 0.16, gd.y1, gd.z0 - 0.18, WALLX, gd.y1 + 0.2, gd.z1 + 0.18, '#3a383c');
  v.box(WALLX - 0.16, gd.y0, gd.z0 - 0.18, WALLX, gd.y1, gd.z0, '#3a383c');
  v.box(WALLX - 0.16, gd.y0, gd.z1, WALLX, gd.y1, gd.z1 + 0.18, '#3a383c');
  v.box(WALLX - 0.2, gd.y1, gd.z0 - 0.22, WALLX, gd.y1 + 0.24, gd.z0 - 0.02, '#2a282c');
  v.box(WALLX - 0.2, gd.y1, gd.z1 + 0.02, WALLX, gd.y1 + 0.24, gd.z1 + 0.22, '#2a282c');
  // wide matte panels with alternating gray tones
  const slatH = 0.3;
  for (let y = gd.y0 + 0.02, i = 0; y < gd.y1 - 0.02; y += slatH, i++) {
    const y1 = Math.min(y + slatH - 0.03, gd.y1 - 0.02);
    const col = i % 2 ? '#9a989c' : '#a6a4a8';
    v.box(WALLX - 0.07, y, gd.z0, WALLX, y1, gd.z1, col);
    // seam shadow
    v.box(WALLX - 0.075, y1, gd.z0, WALLX, y1 + 0.03, gd.z1, '#6a686c');
    // highlight
    v.box(WALLX - 0.08, y + 0.02, gd.z0 + 0.04, WALLX - 0.07, y + 0.06, gd.z1 - 0.04, '#bcbabf');
  }
  // black hinges / brackets
  for (const hy of [0.65, 1.55]) {
    v.box(WALLX - 0.1, hy, gd.z0 + 0.06, WALLX - 0.07, hy + 0.22, gd.z0 + 0.2, '#1e1e22');
    v.box(WALLX - 0.1, hy, gd.z1 - 0.2, WALLX - 0.07, hy + 0.22, gd.z1 - 0.06, '#1e1e22');
  }
  // black lock/handle box on the lower-right
  v.box(WALLX - 0.11, 0.55, gd.z1 - 0.55, WALLX - 0.07, 0.85, gd.z1 - 0.35, '#1e1e22');
  v.box(WALLX - 0.12, 0.66, gd.z1 - 0.5, WALLX - 0.11, 0.74, gd.z1 - 0.4, '#4a484c');
  // bottom rubber seal
  v.box(WALLX - 0.09, 0, gd.z0, WALLX, 0.06, gd.z1, '#2a282c');

  // ---- wall lamp near the corner (on right wall) ----
  const lx = WALLX - 0.02, ly = 3.38, lz = -3.1;
  v.box(lx - 0.22, ly - 0.06, lz - 0.1, lx, ly + 0.06, lz + 0.1, '#1e1e22');
  v.box(lx - 0.46, ly - 0.02, lz - 0.3, lx - 0.18, ly + 0.16, lz + 0.3, '#1e1e22');
  v.box(lx - 0.42, ly - 0.08, lz - 0.26, lx - 0.22, ly - 0.02, lz + 0.26, '#ffb040');

  garage.add(v.build(matVox));
}

// ============================================================
//  Right corner props: barrels, wooden crate, stacked crates
// ============================================================
{
  const v = new Vox();
  // barrel: matte body, recessed lid, two crisp ribs
  const barrel = (cx, cz, r, h, col, rib, lid) => {
    v.cyl(cx, h / 2, cz, r, h, col, 14, 'y');
    for (const yy of [h * 0.28, h * 0.72]) {
      v.cyl(cx, yy, cz, r + 0.03, 0.08, rib, 14, 'y');
    }
    // raised top rim + recessed lid
    v.cyl(cx, h + 0.02, cz, r + 0.02, 0.06, rib, 14, 'y');
    v.cyl(cx, h + 0.04, cz, r * 0.82, 0.05, lid, 14, 'y');
    v.cyl(cx, h + 0.06, cz, r * 0.25, 0.03, rib, 10, 'y');
  };
  barrel(1.6, 4.7, 0.38, 1.2, '#3f6a2e', '#2f5a22', '#4a7a36');
  // gray barrel
  barrel(0.4, 4.2, 0.36, 1.0, '#444246', '#333136', '#55535a');
  // wooden crate (slatted, 3x3 top grid, recessed sides)
  const wc = { x0: 0.8, x1: 1.5, z0: 4.7, z1: 5.4, y0: 0, y1: 0.75 };
  v.box(wc.x0, wc.y0, wc.z0, wc.x1, wc.y1, wc.z1, '#7a4a28');
  // recessed side panels with horizontal slats
  for (let i = 0; i < 4; i++) {
    const y0 = wc.y0 + 0.05 + i * 0.17, y1 = y0 + 0.13;
    v.box(wc.x0 - 0.015, y0, wc.z0 + 0.06, wc.x1 + 0.015, y1, wc.z0 + 0.02, '#8b5a32');
    v.box(wc.x0 - 0.015, y0, wc.z1 - 0.02, wc.x1 + 0.015, y1, wc.z1 - 0.06, '#8b5a32');
    v.box(wc.x0 + 0.06, y0, wc.z0 - 0.015, wc.x0 + 0.02, y1, wc.z1 + 0.015, '#8b5a32');
    v.box(wc.x1 - 0.02, y0, wc.z0 - 0.015, wc.x1 - 0.06, y1, wc.z1 + 0.015, '#8b5a32');
  }
  // 3x3 top grid
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const x0 = wc.x0 + 0.04 + i * 0.21, z0 = wc.z0 + 0.04 + j * 0.21;
    v.box(x0, wc.y1, z0, x0 + 0.17, wc.y1 + 0.03, z0 + 0.17, (i + j) % 2 ? '#96633a' : '#8b5a32');
  }
  // corner posts
  for (const [px, pz] of [[wc.x0, wc.z0], [wc.x1 - 0.07, wc.z0], [wc.x0, wc.z1 - 0.07], [wc.x1 - 0.07, wc.z1 - 0.07]]) {
    v.box(px, wc.y0, pz, px + 0.07, wc.y1, pz + 0.07, '#6b4022');
  }
  // stacked dark crates behind the green barrel, against the right wall
  const crate = (x0, y0, z0, x1, y1, z1, col, edge) => {
    v.box(x0, y0, z0, x1, y1, z1, col);
    v.box(x0 - 0.015, y1 - 0.06, z0 - 0.015, x1 + 0.015, y1 + 0.015, z1 + 0.015, edge);
    v.box(x0 - 0.015, y0 - 0.015, z0 - 0.015, x1 + 0.015, y0 + 0.05, z1 + 0.015, edge);
    // slat grooves
    for (let i = 0; i < 2; i++) {
      const yy = y0 + 0.14 + i * 0.16;
      v.box(x0 + 0.04, yy, z1, x1 - 0.04, yy + 0.03, z1 + 0.015, edge);
    }
  };
  crate(2.8, 0, 4.4, 3.4, 0.5, 5.2, '#4a484c', '#333136');
  crate(2.85, 0.5, 4.45, 3.4, 0.95, 5.15, '#55535a', '#3a383c');
  crate(2.9, 0.95, 4.53, 3.4, 1.3, 5.07, '#4a484c', '#333136');

  garage.add(v.build(matVox));
}

// ============================================================
//  Floor marker (black pad with yellow pixel symbol)
// ============================================================
{
  const v = new Vox();
  const mx0 = -4.9, mx1 = -3.7, mz0 = -1.7, mz1 = -0.5;
  v.box(mx0, 0, mz0, mx1, 0.035, mz1, '#1b1a1d');
  v.box(mx0 + 0.04, 0.035, mz0 + 0.04, mx1 - 0.04, 0.045, mz1 - 0.04, '#232226');
  // yellow pixel symbol: 7x7 grid pattern
  const pat = [
    '0111110',
    '0100010',
    '0111010',
    '0001010',
    '0111010',
    '0100000',
    '0111110',
  ];
  const cell = 0.105;
  const ox = (mx0 + mx1) / 2 - 3.5 * cell, oz = (mz0 + mz1) / 2 - 3.5 * cell;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
    if (pat[j][i] === '1') {
      v.box(ox + i * cell, 0.045, oz + j * cell, ox + (i + 1) * cell, 0.055, oz + (j + 1) * cell, '#e8b21c');
    }
  }
  garage.add(v.build(matVox));
}

// ============================================================
//  Lighting
// ============================================================
{
  const hemi = new THREE.HemisphereLight(0xd8e0ee, 0x6a5a4c, 0.9);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0xffe8d0, 0.35);
  scene.add(amb);

  const sun = new THREE.DirectionalLight(0xfff0dd, 1.3);
  sun.position.set(-7, 13, 9);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -11; sun.shadow.camera.right = 11;
  sun.shadow.camera.top = 11; sun.shadow.camera.bottom = -11;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 45;
  sun.shadow.bias = -0.0015;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  // warm wall lamps (positions in garage-local coords, scaled/rotated with the room)
  const lampLocal = [
    [0.6, 3.3, -3.72],
    [4.72, 3.25, -3.1],
  ];
  const c = Math.cos(ROT), sn = Math.sin(ROT), S = SCALE, OX = -1.0, OZ = 0.75;
  for (const [lx, ly, lz] of lampLocal) {
    const wx = (lx * c + lz * sn) * S + OX, wz = (-lx * sn + lz * c) * S + OZ, wy = ly * S;
    const p = new THREE.PointLight(0xffa840, 14, 7, 2);
    p.position.set(wx, wy, wz);
    scene.add(p);
  }
  // cool window light
  const wl = [4.4, 2.1, -1.95];
  const winLight = new THREE.PointLight(0x9cc8ff, 5, 6, 2);
  winLight.position.set((wl[0] * c + wl[2] * sn) * S + OX, wl[1] * S, (-wl[0] * sn + wl[2] * c) * S + OZ);
  scene.add(winLight);

  // warm glow halos on the walls behind the lamps
  const gc = makeCanvas(128, 128), gg = gc.getContext('2d');
  const grd = gg.createRadialGradient(64, 64, 2, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,190,90,0.7)');
  grd.addColorStop(0.35, 'rgba(255,160,60,0.32)');
  grd.addColorStop(1, 'rgba(255,140,40,0)');
  gg.fillStyle = grd; gg.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(gc);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  // left wall halo
  const g1 = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), glowMat);
  g1.position.set(0.6, 3.2, Z0 + 0.03);
  garage.add(g1);
  // right wall halo
  const g2 = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), glowMat);
  g2.rotation.y = -Math.PI / 2;
  g2.position.set(X1 - 0.03, 3.15, -3.1);
  garage.add(g2);
}

// ---- your garage goes above this line ----

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
window.__scene = scene;
