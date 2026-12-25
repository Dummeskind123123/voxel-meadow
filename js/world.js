'use strict';
// ---------- World data, generation, lighting, collision, raycast ----------
const S = 320, H = 64, SS = S * S, VOL = SS * H, SEA = 22, CX = S / 2, CZ = S / 2, GROUND = SEA + 4, NC = S / 16;
const idx = (x, y, z) => x + z * S + y * SS;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const pick = a => a[Math.random() * a.length | 0];

const B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5, LOG: 6, LEAVES: 7, PLANKS: 8, BRICK: 9, GLASS: 10, COBBLE: 11,
  TORCH: 12, DOOR: 13, WINDOW: 14, COAL_ORE: 15, TALLGRASS: 16, ROSE: 17, DAISY: 18, ROOF: 19, GRAVEL: 20, BEDROCK: 21, BARRIER: 22 };
const I = { COAL: 100, STICK: 101, APPLE: 102, BROWNIE: 103, BUCKET: 104 };
// Texture layers
const TX = {}; ['grass', 'grassSide', 'dirt', 'stone', 'sand', 'log', 'logTop', 'leaves', 'planks', 'brick', 'glass', 'cobble', 'torch', 'doorLow', 'doorUp',
  'window', 'coal', 'tallgrass', 'rose', 'daisy', 'roof', 'gravel', 'bedrock', 'fur', 'wool', 'cloth', 'skin', 'cow', 'plain', 'heart',
  'crack0', 'crack1', 'crack2', 'crack3', 'coalItem', 'stick', 'apple', 'brownie', 'drop', 'smoke', 'metal', 'bucket', 'gunsteel', 'walnut', 'grip', 'wrap', 'blade', 'satin', 'scales', 'flame'].forEach((n, i) => TX[n] = i);

const DEF = {};
function def(id, name, o) { DEF[id] = Object.assign({ id, name, shape: 'cube', solid: true, opaque: true, hard: 0.6, drop: id, snd: 'stone', op: 15, light: 0 }, o); }
def(B.AIR, 'Air', { solid: false, opaque: false, op: 0, shape: 'none' });
def(B.GRASS, 'Grass', { tex: [TX.grassSide, TX.grass, TX.dirt], drop: B.DIRT, snd: 'soft', hard: .5 });
def(B.DIRT, 'Dirt', { tex: TX.dirt, snd: 'soft', hard: .45 });
def(B.STONE, 'Stone', { tex: TX.stone, drop: B.COBBLE, hard: 1.2 });
def(B.SAND, 'Sand', { tex: TX.sand, snd: 'soft', hard: .4 });
def(B.WATER, 'Water', { solid: false, opaque: false, op: 2, shape: 'water', drop: 0 });
def(B.LOG, 'Oak Log', { tex: [TX.log, TX.logTop, TX.logTop], snd: 'wood', hard: .9 });
def(B.LEAVES, 'Leaves', { tex: TX.leaves, opaque: false, op: 1, snd: 'soft', hard: .2, sway: 1 });
def(B.PLANKS, 'Oak Planks', { tex: TX.planks, snd: 'wood', hard: .8 });
def(B.BRICK, 'Bricks', { tex: TX.brick, hard: 1.1 });
def(B.GLASS, 'Glass', { tex: TX.glass, opaque: false, op: 0, hard: .3, snd: 'glass' });
def(B.COBBLE, 'Cobblestone', { tex: TX.cobble, hard: 1.1 });
def(B.TORCH, 'Torch', { tex: TX.torch, solid: false, opaque: false, op: 0, light: 14, shape: 'torch', hard: .08, snd: 'wood' });
def(B.DOOR, 'Oak Door', { tex: TX.doorLow, opaque: false, op: 0, shape: 'panel', hard: .7, snd: 'wood' });
def(B.WINDOW, 'Window', { tex: TX.window, opaque: false, op: 0, shape: 'panel', hard: .4, snd: 'glass' });
def(B.COAL_ORE, 'Coal Ore', { tex: TX.coal, drop: I.COAL, hard: 1.3 });
def(B.TALLGRASS, 'Tall Grass', { tex: TX.tallgrass, solid: false, opaque: false, op: 0, shape: 'cross', hard: .05, drop: 0, snd: 'soft' });
def(B.ROSE, 'Poppy', { tex: TX.rose, solid: false, opaque: false, op: 0, shape: 'cross', hard: .05, snd: 'soft' });
def(B.DAISY, 'Daisy', { tex: TX.daisy, solid: false, opaque: false, op: 0, shape: 'cross', hard: .05, snd: 'soft' });
def(B.ROOF, 'Roof Tiles', { tex: TX.roof, hard: 1 });
def(B.GRAVEL, 'Gravel', { tex: TX.gravel, snd: 'soft', hard: .5 });
def(B.BEDROCK, 'Bedrock', { tex: TX.bedrock, hard: Infinity });
def(B.BARRIER, 'Barrier', { tex: TX.bedrock, hard: Infinity });
def(I.COAL, 'Coal', { flat: TX.coalItem });
def(I.STICK, 'Stick', { flat: TX.stick });
def(I.APPLE, 'Apple', { flat: TX.apple, food: 5 });
def(I.BROWNIE, 'Mystery Brownie', { flat: TX.brownie, food: 7 });
def(I.BUCKET, 'Water Bucket', { flat: TX.bucket });
[B.TORCH, B.DOOR, B.WINDOW, B.ROSE, B.DAISY, B.TALLGRASS].forEach(b => DEF[b].flat = DEF[b].tex);
const OPAQUE = new Uint8Array(256), SOLID = new Uint8Array(256), OP = new Uint8Array(256), EMIT = new Uint8Array(256);
for (const k in DEF) if (k < 100) { OPAQUE[k] = +DEF[k].opaque; SOLID[k] = +DEF[k].solid; OP[k] = DEF[k].op; EMIT[k] = DEF[k].light; }

const blocks = new Uint8Array(VOL), meta = new Uint8Array(VOL), skyL = new Uint8Array(VOL), blkL = new Uint8Array(VOL);
const torches = new Set(); let edits = {}; let worldSeed = 1;
const dirty = new Set();
const inW = (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < S && z < S && y < H;
const getB = (x, y, z) => inW(x, y, z) ? blocks[idx(x, y, z)] : (y >= H ? 0 : B.BARRIER);
const lightAt = (x, y, z) => { x = clamp(x | 0, 1, S - 2); z = clamp(z | 0, 1, S - 2); y = clamp(y | 0, 1, H - 1); const i = idx(x, y, z); return [skyL[i] / 15, blkL[i] / 15]; };

// ---------- noise ----------
const perm = new Uint8Array(512);
let rs = 1; function srand() { rs = (rs * 1664525 + 1013904223) >>> 0; return ((rs ^ (rs >>> 15)) >>> 0) / 4294967296; }
function seedNoise(s) { rs = s >>> 0; for (let i = 0; i < 20; i++) srand(); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = srand() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
function n2(x, y) { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = perm[X & 255], b = perm[(X + 1) & 255], y0 = Y & 255, y1 = (Y + 1) & 255; return lerp(lerp(perm[a + y0], perm[b + y0], u), lerp(perm[a + y1], perm[b + y1], u), v) / 255; }
function n3(x, y, z) { const Z = Math.floor(z); let w = z - Z; w = w * w * (3 - 2 * w); return lerp(n2(x + perm[Z & 255], y + perm[(Z + 7) & 255]), n2(x + perm[(Z + 1) & 255], y + perm[(Z + 8) & 255]), w); }
const fbm = (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += n2(x, y) * a; t += a; a *= .5; x = x * 2 + 17.3; y = y * 2 + 9.1; } return s / t; };

function generate(seed) {
  worldSeed = seed; seedNoise(seed); blocks.fill(0); meta.fill(0); skyL.fill(0); blkL.fill(0); torches.clear();
  const hm = new Uint8Array(SS), set = (x, y, z, b, m = 0) => { if (x > 0 && z > 0 && x < S - 1 && z < S - 1 && y > 0 && y < H) { const i = idx(x, y, z); blocks[i] = b; meta[i] = m; } };
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - CX, z - CZ), n = fbm(x * .017 + 50, z * .017 + 50, 5), m = fbm(x * .008 + 9, z * .008 + 9, 2);
    let h = SEA + 2 + (n - .4) * 30 + Math.max(0, m - .52) * 60 * n;
    h = lerp(8 + n * 6, h, 1 - sstep(S * .33, S * .455, d + (n - .5) * 40));
    h = lerp(GROUND, h, sstep(33, 58, d));
    h = clamp(Math.round(h), 5, H - 14); hm[x + z * S] = h;
    const beach = h <= SEA + 1, cavey = d > 45;
    for (let y = 0; y <= Math.max(h, SEA); y++) {
      let b = y < 2 ? B.BEDROCK : y > h ? B.WATER : y < h - 3 ? B.STONE : beach ? B.SAND : y < h ? B.DIRT : B.GRASS;
      if (b === B.STONE && n3(x * .21, y * .21, z * .21) > .8) b = B.COAL_ORE;
      if (y > 2 && y <= h && cavey && (y < h - 5 || h > SEA + 4)) {
        if (Math.abs(n3(x * .06, y * .09, z * .06) - .5) < .05 && Math.abs(n3(x * .06 + 40, y * .09 + 40, z * .06) - .5) < .065) b = B.AIR;
      }
      blocks[idx(x, y, z)] = b;
    }
  }
  // vegetation
  for (let z = 4; z < S - 4; z++) for (let x = 4; x < S - 4; x++) {
    const h = hm[x + z * S], d = Math.hypot(x - CX, z - CZ); if (blocks[idx(x, h, z)] !== B.GRASS || blocks[idx(x, h + 1, z)]) continue;
    const f = n2(x * .035 + 90, z * .035), r = srand();
    if (d > 34 && r < (f > .55 ? .03 : .005)) {
      const t = 4 + (srand() * 3 | 0); set(x, h, z, B.DIRT);
      for (let y = t - 2; y <= t + 1; y++) { const R = y >= t ? 1 : 2; for (let a = -R; a <= R; a++) for (let c = -R; c <= R; c++) { if (Math.abs(a) === R && Math.abs(c) === R && (y === t + 1 || srand() < .5)) continue; if (!getB(x + a, h + 1 + y, z + c)) set(x + a, h + 1 + y, z + c, B.LEAVES); } }
      for (let y = 1; y <= t; y++) set(x, h + y, z, B.LOG);
    } else if (r > .93) set(x, h + 1, z, B.TALLGRASS); else if (r > .922) set(x, h + 1, z, B.ROSE); else if (r > .912) set(x, h + 1, z, B.DAISY);
  }
  buildVillage(set);
  for (let y = 0; y < H; y++) for (let k = 0; k < S; k++) for (const [x, z] of [[0, k], [S - 1, k], [k, 0], [k, S - 1]]) blocks[idx(x, y, z)] = B.BARRIER;
  for (const k in edits) { blocks[k] = edits[k][0]; meta[k] = edits[k][1]; }
  for (let i = 0; i < VOL; i++) if (blocks[i] === B.TORCH) torches.add(i);
  initLight();
}

const houses = [];
function buildVillage(set) {
  const g = GROUND; houses.length = 0;
  const path = (x, z) => { if (getB(x, g, z) !== B.PLANKS) { set(x, g, z, B.GRAVEL); if (getB(x, g + 1, z) === B.TALLGRASS || getB(x, g + 1, z) === B.ROSE || getB(x, g + 1, z) === B.DAISY) set(x, g + 1, z, 0); } };
  for (let a = -6; a <= 6; a++) for (let c = -6; c <= 6; c++) if (a * a + c * c < 42) { path(CX + a, CZ + c); }
  const L = [[-23, -4, 8, 8, 1], [15, -4, 8, 8, 3], [-4, -23, 9, 7, 2], [-4, 16, 9, 7, 0], [-21, -20, 9, 7, 2], [13, -20, 9, 7, 2], [-21, 13, 9, 7, 0], [13, 14, 9, 7, 0]];
  for (const [ox, oz, w, d, side] of L) { // side: 0=-z 1=+x 2=+z 3=-x
    const x0 = CX + ox, z0 = CZ + oz, x1 = x0 + w - 1, z1 = z0 + d - 1, mx = x0 + (w >> 1), mz = z0 + (d >> 1);
    for (let x = x0 - 1; x <= x1 + 1; x++) for (let z = z0 - 1; z <= z1 + 1; z++) for (let y = g + 1; y < g + 12; y++) set(x, y, z, 0);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      set(x, g, z, B.PLANKS); const ex = x === x0 || x === x1, ez = z === z0 || z === z1;
      if (ex || ez) for (let y = 1; y <= 4; y++) set(x, g + y, z, ex && ez ? B.LOG : y === 1 ? B.COBBLE : B.BRICK);
    }
    for (let k = 0; ; k++) { // gable roof, ridge along x
      const a = z0 - 1 + k, c = z1 + 1 - k; if (a > c) break;
      for (let x = x0 - 1; x <= x1 + 1; x++) { set(x, g + 4 + k, a, B.ROOF); set(x, g + 4 + k, c, B.ROOF); }
      if (k > 0) for (let z = a + 1; z < c; z++) { set(x0, g + 4 + k, z, B.BRICK); set(x1, g + 4 + k, z, B.BRICK); }
    }
    const win = (x, z, f) => { for (const y of [2, 3]) set(x, g + y, z, B.WINDOW, f); };
    if (side !== 0) { win(mx - 1, z0, 0); win(mx + 1, z0, 0); } else { win(mx - 2, z0, 0); win(mx + 2, z0, 0); }
    if (side !== 2) { win(mx - 1, z1, 2); win(mx + 1, z1, 2); } else { win(mx - 2, z1, 2); win(mx + 2, z1, 2); }
    if (side !== 3) win(x0, mz, 3); else { win(x0, mz - 2, 3); win(x0, mz + 2, 3); }
    if (side !== 1) win(x1, mz, 1); else { win(x1, mz - 2, 1); win(x1, mz + 2, 1); }
    const [dx, dz] = [[mx, z0], [x1, mz], [mx, z1], [x0, mz]][side], [nx, nz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
    set(dx, g + 1, dz, B.DOOR, side); set(dx, g + 2, dz, B.DOOR, side | 8);
    set(dx, g + 3, dz, B.BRICK);
    set(dx - nx + (nz ? 1 : 0), g + 3, dz - nz + (nx ? 1 : 0), B.TORCH, side === 0 ? 3 : side === 1 ? 2 : side === 2 ? 4 : 1);
    set(dx + nx + (nz ? 1 : 0), g + 3, dz + nz + (nx ? 1 : 0), B.TORCH, side === 0 ? 4 : side === 1 ? 1 : side === 2 ? 3 : 2);
    set(x0 + 1, g + 1, z0 + 1, B.PLANKS); set(x0 + 1, g + 2, z0 + 1, B.TORCH, 0); set(x1 - 1, g + 1, z1 - 1, B.LOG); set(x1 - 1, g + 2, z1 - 1, B.DAISY);
    let px = dx + nx, pz = dz + nz; path(px, pz);
    for (let n = 0; n < 60 && (px !== CX || pz !== CZ); n++) { if (nx ? px !== CX && (Math.abs(px - CX) > 5 || pz === CZ) : pz === CZ) px += Math.sign(CX - px); else if (pz !== CZ) pz += Math.sign(CZ - pz); else break; path(px, pz); if (nx) path(px, pz + 1); else path(px + 1, pz); }
    houses.push({ x: mx, z: mz, dx: dx + nx + .5, dz: dz + nz + .5 });
  }
  for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const e = Math.abs(a) === 2 || Math.abs(c) === 2; set(CX + a, g, CZ + c, B.COBBLE); set(CX + a, g + 1, CZ + c, e ? B.COBBLE : B.WATER); }
  for (let y = 1; y < 4; y++) set(CX, g + y, CZ, B.COBBLE); set(CX, g + 4, CZ, B.TORCH, 0);
  for (const [a, c] of [[7, 7], [-7, 7], [7, -7], [-7, -7], [11, 4], [-11, 4], [4, 11], [4, -11]]) { for (let y = 1; y < 3; y++) set(CX + a, g + y, CZ + c, B.LOG); set(CX + a, g + 3, CZ + c, B.TORCH, 0); }
}

// ---------- lighting (flood fill) ----------
const DIRS = [1, -1, SS, -SS, S, -S]; let lq = [];
function touch(i) { const x = i % S, z = (i / S | 0) % S, cx = x >> 4, cz = z >> 4, a = x & 15, b = z & 15; dirty.add(cx + cz * NC); const l = a === 0 && cx > 0 ? -1 : a === 15 && cx < NC - 1 ? 1 : 0, m = b === 0 && cz > 0 ? -1 : b === 15 && cz < NC - 1 ? 1 : 0; if (l) dirty.add(cx + l + cz * NC); if (m) dirty.add(cx + (cz + m) * NC); if (l && m) dirty.add(cx + l + (cz + m) * NC); }
function spread(arr, sky, mark) {
  for (let h = 0; h < lq.length; h++) {
    const i = lq[h], l = arr[i]; if (l <= 1) continue;
    for (let d = 0; d < 6; d++) { const j = i + DIRS[d]; if (j < 0 || j >= VOL) continue; const o = OP[blocks[j]]; if (o === 15) continue; const nl = sky && d === 3 && l === 15 && o === 0 ? 15 : l - (o > 1 ? o : 1); if (nl > arr[j]) { arr[j] = nl; lq.push(j); if (mark) touch(j); } }
  } lq = [];
}
function initLight() {
  for (let z = 1; z < S - 1; z++) for (let x = 1; x < S - 1; x++) { let l = 15; for (let y = H - 1; y > 0 && l > 0; y--) { const i = idx(x, y, z); l -= OP[blocks[i]]; if (l > 0) skyL[i] = l; } }
  for (let y = 1; y < H - 1; y++) for (let z = 1; z < S - 1; z++) for (let x = 1; x < S - 1; x++) { const i = idx(x, y, z), l = skyL[i]; if (l > 2 && ((skyL[i + 1] < l - 1 && !OPAQUE[blocks[i + 1]]) || (skyL[i - 1] < l - 1 && !OPAQUE[blocks[i - 1]]) || (skyL[i + S] < l - 1 && !OPAQUE[blocks[i + S]]) || (skyL[i - S] < l - 1 && !OPAQUE[blocks[i - S]]))) lq.push(i); }
  spread(skyL, true, false);
  for (const t of torches) { blkL[t] = EMIT[B.TORCH]; lq.push(t); } spread(blkL, false, false);
}
function unlight(arr, i0, sky) {
  const q = [i0, arr[i0]]; arr[i0] = 0; touch(i0);
  for (let h = 0; h < q.length; h += 2) { const i = q[h], l = q[h + 1]; for (let d = 0; d < 6; d++) { const j = i + DIRS[d]; if (j < 0 || j >= VOL) continue; const n = arr[j]; if (!n) continue; if (n < l || (sky && d === 3 && l === 15 && n === 15)) { arr[j] = 0; touch(j); q.push(j, n); if (!sky && EMIT[blocks[j]]) { arr[j] = EMIT[blocks[j]]; lq.push(j); } } else lq.push(j); } }
}
function setBlock(x, y, z, id, m = 0, record = true) {
  if (x < 1 || z < 1 || y < 1 || x > S - 2 || z > S - 2 || y > H - 2) return false;
  const i = idx(x, y, z), old = blocks[i]; blocks[i] = id; meta[i] = m; touch(i); mapQ.add(x + z * S); if (record) edits[i] = [id, m & 15];
  if (old === B.TORCH) torches.delete(i); if (id === B.TORCH) torches.add(i);
  if (OP[old] !== OP[id] || EMIT[old] !== EMIT[id]) {
    unlight(blkL, i, false); if (EMIT[id]) { blkL[i] = EMIT[id]; lq.push(i); } if (!OPAQUE[id]) for (const d of DIRS) if (i + d < VOL) lq.push(i + d); spread(blkL, false, true);
    unlight(skyL, i, true); if (!OPAQUE[id]) for (const d of DIRS) if (i + d < VOL) lq.push(i + d); spread(skyL, true, true);
  } return true;
}

// ---------- shapes / collision / raycast ----------
const panelBox = (f, t) => f === 0 ? [0, 0, 0, 1, 1, t] : f === 1 ? [1 - t, 0, 0, 1, 1, 1] : f === 2 ? [0, 0, 1 - t, 1, 1, 1] : [0, 0, 0, t, 1, 1];
const UNIT = [0, 0, 0, 1, 1, 1], P3 = 3 / 16;
function selBox(id, m) {
  const s = DEF[id].shape; if (s === 'panel') return panelBox((m & 4) ? ((m & 3) + 1) & 3 : m & 3, P3);
  if (s === 'cross') return [.2, 0, .2, .8, .8, .8];
  if (s === 'torch') return m === 0 ? [.4, 0, .4, .6, .65, .6] : m === 1 ? [0, .2, .38, .25, .85, .62] : m === 2 ? [.75, .2, .38, 1, .85, .62] : m === 3 ? [.38, .2, 0, .62, .85, .25] : [.38, .2, .75, .62, .85, 1];
  return UNIT;
}
function solidBoxes(x0, y0, z0, x1, y1, z1) {
  const o = []; for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
    const id = getB(x, y, z); if (!SOLID[id]) continue; let b = UNIT; if (DEF[id].shape === 'panel') { const m = meta[idx(x, y, z)]; if (m & 4) continue; b = selBox(id, m); }
    o.push([x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]]);
  } return o;
}
function moveEnt(e, dx, dy, dz) {
  const w = e.hw, h = e.h, E = 1e-4, L = solidBoxes(e.x - w + Math.min(dx, 0) - .01, e.y + Math.min(dy, 0) - .01, e.z - w + Math.min(dz, 0) - .01, e.x + w + Math.max(dx, 0) + .01, e.y + h + Math.max(dy, 0) + .01, e.z + w + Math.max(dz, 0) + .01);
  const ox = dx, oy = dy, oz = dz, X = b => e.x + w > b[0] + E && e.x - w < b[3] - E, Y = b => e.y + h > b[1] + E && e.y < b[4] - E, Z = b => e.z + w > b[2] + E && e.z - w < b[5] - E;
  for (const b of L) if (X(b) && Z(b)) { if (dy > 0 && e.y + h <= b[1] + E) dy = Math.min(dy, b[1] - e.y - h); if (dy < 0 && e.y >= b[4] - E) dy = Math.max(dy, b[4] - e.y); } e.y += dy;
  for (const b of L) if (Y(b) && Z(b)) { if (dx > 0 && e.x + w <= b[0] + E) dx = Math.min(dx, b[0] - e.x - w); if (dx < 0 && e.x - w >= b[3] - E) dx = Math.max(dx, b[3] - e.x + w); } e.x += dx;
  for (const b of L) if (Y(b) && X(b)) { if (dz > 0 && e.z + w <= b[2] + E) dz = Math.min(dz, b[2] - e.z - w); if (dz < 0 && e.z - w >= b[5] - E) dz = Math.max(dz, b[5] - e.z + w); } e.z += dz;
  e.onGround = oy < 0 && dy > oy + 1e-7; e.hitH = Math.abs(dx - ox) > 1e-6 || Math.abs(dz - oz) > 1e-6; if (Math.abs(dy - oy) > 1e-7) e.vy = 0;
}
function rayBox(o, d, b) { // returns [t, face]
  let t0 = -1e9, t1 = 1e9, f = 0; for (let a = 0; a < 3; a++) { if (Math.abs(d[a]) < 1e-9) { if (o[a] < b[a] || o[a] > b[a + 3]) return null; continue; } let n = (b[a] - o[a]) / d[a], m = (b[a + 3] - o[a]) / d[a], s = 1; if (n > m) { [n, m] = [m, n]; s = 0; } if (n > t0) { t0 = n; f = a * 2 + s; } t1 = Math.min(t1, m); }
  return t0 <= t1 && t1 > 0 ? [Math.max(t0, 0), f] : null;
}
const NRM = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function raycast(o, d, max, solidOnly) {
  let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]); const st = d.map(Math.sign), td = d.map(v => Math.abs(1 / v)), p = [x, y, z], tm = d.map((v, a) => v === 0 ? Infinity : ((v > 0 ? p[a] + 1 : p[a]) - o[a]) / v);
  for (let t = 0; t <= max;) {
    const id = getB(p[0], p[1], p[2]);
    if (id && id !== B.WATER && id !== B.BARRIER && (!solidOnly || SOLID[id])) { const b = selBox(id, meta[idx(...p)]), r = rayBox(o, d, [p[0] + b[0], p[1] + b[1], p[2] + b[2], p[0] + b[3], p[1] + b[4], p[2] + b[5]]); if (r && r[0] <= max) return { x: p[0], y: p[1], z: p[2], id, t: r[0], face: r[1], n: NRM[r[1]] }; }
    const a = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2); t = tm[a]; p[a] += st[a]; tm[a] += td[a];
  } return null;
}
const surfaceY = (x, z) => { for (let y = H - 2; y > 0; y--) { const b = getB(x | 0, y, z | 0); if (b === B.WATER) return -1; if (SOLID[b] && b !== B.LEAVES && b !== B.LOG) return y + 1; } return -1; };
