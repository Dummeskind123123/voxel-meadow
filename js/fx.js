'use strict';
// ---------- Procedural audio, particles and the temporary paint coating ----------
let AC = null, master = null, noiseBuf = null;
function initAudio() { if (AC) { AC.resume(); return; } try { AC = new AudioContext(); master = AC.createGain(); master.gain.value = SET.volume; { const c = AC.createDynamicsCompressor(); c.threshold.value = -9; c.knee.value = 9; c.ratio.value = 7; c.attack.value = .002; c.release.value = .16; master.connect(c).connect(AC.destination); }; noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { AC = null; } }
const vol3 = p => p ? clamp(1 - Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) / 24, 0, 1) ** 2 : 1;
function noise(freq, q, dur, v, p, type = 'bandpass') { v *= vol3(p); if (!AC || v < .003) return; const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime; s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * .5, dur + .02); }
function tone(f0, f1, dur, v, p, type = 'sine', delay = 0, vib = 0) { v *= vol3(p); if (!AC || v < .003) return; const o = AC.createOscillator(), g = AC.createGain(), l = AC.createBiquadFilter(), t = AC.currentTime + delay; o.type = type; l.type = 'lowpass'; l.frequency.value = 1500; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); if (vib) { const w = AC.createOscillator(), k = AC.createGain(); w.frequency.value = vib; k.gain.value = f0 * .06; w.connect(k).connect(o.frequency); w.start(t); w.stop(t + dur); } g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.04, dur * .2)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(l).connect(g).connect(master); o.start(t); o.stop(t + dur + .02); }
const SND = {
  dig: (k, p, v = 1) => k === 'soft' ? noise(500 + rnd(200), .8, .13, .5 * v, p) : k === 'wood' ? (noise(420, 3, .09, .8 * v, p), tone(170, 110, .08, .25 * v, p, 'triangle')) : k === 'glass' ? (noise(4200, 4, .16, .4 * v, p), tone(2300, 1700, .12, .1 * v, p)) : noise(1400 + rnd(400), 1.5, .1, .55 * v, p),
  pop: p => tone(320, 820, .09, .22, p), door: p => { noise(300, 4, .16, .7, p); tone(210, 130, .16, .12, p, 'sawtooth'); },
  cow: p => tone(150, 96, 1.1, .5, p, 'sawtooth'), pig: p => { tone(260, 170, .14, .35, p, 'sawtooth', 0, 40); tone(240, 150, .16, .35, p, 'sawtooth', .18, 40); }, sheep: p => tone(420, 330, .7, .3, p, 'sawtooth', 0, 11),
  hum: (p, k) => { for (let i = 0; i < 3; i++) tone(k * rnd(1.2, .85), k * rnd(1.15, .8), .13, .2, p, 'triangle', i * .14); },
  splat: p => { noise(700 + rnd(500), 2, .14, .35, p); tone(300 + rnd(200), 120, .08, .08, p); }, spray: () => noise(2300, .7, .09, .1),
  munch: () => noise(900 + rnd(500), 2, .09, .6), burp: p => tone(130, 74, .42, .5, p, 'sawtooth', 0, 24), plop: p => { tone(520, 160, .16, .4, p); }, toot: p => tone(180, 95, .35, .3, p, 'sawtooth', 0, 32),
  hurt: () => tone(260, 130, .2, .4, null, 'square'), splash: p => noise(900, .6, .4, .5, p), chirp: () => { const f = rnd(1400, 1000); for (let i = 0; i < 3; i++) tone(f, f * 1.25, .07, .035, null, 'sine', i * .11); }, cricket: () => { for (let i = 0; i < 4; i++) tone(1450, 1430, .04, .02, null, 'square', i * .07); }, step: k => SND.dig(k, null, .22), land: k => SND.dig(k, null, .4), click: () => tone(620, 420, .05, .2), heart: p => tone(rnd(760, 640), 980, .12, .1, p)
};

// ---------- particles ----------
const parts = [];
function part(o) { const i = parts.length < 1800 ? parts.length : Math.random() * parts.length | 0; if (i === parts.length || parts[i].ooze) parts[i] = (Object.assign({ vx: 0, vy: 0, vz: 0, s: .08, col: 0xffffff, life: 1, g: 14, lay: TX.plain, emi: 0, t: 0, rot: rnd(6.28) }, o)); }
const avgCol = {}; function blockCol(id) { if (avgCol[id]) return pick(avgCol[id]); const t = DEF[id].tex, l = Array.isArray(t) ? t[0] : t, a = []; for (let k = 0; k < 400 && a.length < 10; k++) { const i = l * 16384 + (Math.random() * 4096 | 0) * 4; if (texRGBA[i + 3] > 100) a.push(texRGBA[i] << 16 | texRGBA[i + 1] << 8 | texRGBA[i + 2]); } avgCol[id] = a.length ? a : [0x888888]; return pick(avgCol[id]); }
function debris(x, y, z, id, n) { for (let i = 0; i < n; i++) part({ x: x + rnd(), y: y + rnd(), z: z + rnd(), vx: rnd(2, -2), vy: rnd(3.5, .5), vz: rnd(2, -2), s: rnd(.12, .05), col: blockCol(id), life: rnd(.9, .4), hit: 1 }); }
function puff(x, y, z, n, col = 0xdddddd, sp = .8, s = .16) { for (let i = 0; i < n; i++) part({ x, y, z, vx: rnd(sp, -sp), vy: rnd(sp * 1.4, .2), vz: rnd(sp, -sp), s: rnd(s, s * .5), col, life: rnd(1, .5), g: -1, fade: 1, grow: 1 }); }
function hearts(x, y, z, n) { for (let i = 0; i < n; i++) part({ x: x + rnd(.5, -.5), y, z: z + rnd(.5, -.5), vy: rnd(1.2, .6), s: rnd(.26, .16), life: 1.1, g: 0, lay: TX.heart, face: 1, emi: .25 }); }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; p.vy -= p.g * dt; if (p.leaf && p.g) { p.vx += Math.sin(p.t * 4 + p.rot) * dt * 3; p.vz += Math.cos(p.t * 3.3 + p.rot) * dt * 3; p.vy = Math.max(p.vy, -.9); p.rot += dt * 2; } if (p.fly) { p.vx += Math.sin(p.t * 2.1 + p.fly) * dt * 1.4; p.vz += Math.cos(p.t * 1.7 + p.fly) * dt * 1.4; } const sp = Math.hypot(p.vx, p.vy, p.vz); let dead = p.t > p.life;
    if (p.paint) {
      if (sp > .01) { const h = raycast([p.x, p.y, p.z], [p.vx / sp, p.vy / sp, p.vz / sp], sp * dt + .02, true); if (h) { paintHit(p, h); dead = true; } }
      if (!dead) for (const e of ents) if (e.model && !e.kid && e !== p.skip && Math.abs(p.x - e.x) < e.hw + .15 && Math.abs(p.z - e.z) < e.hw + .15 && p.y > e.y && p.y < e.y + e.h + .1) { e.wet = Math.min(isBlood(p.rgb) ? .28 : 1, (e.wet || 0) + .16 * p.paint); e.wetCol = p.rgb; droplets(p.x, p.y, p.z, p.rgb, 3, [-p.vx * .15, 1.5, -p.vz * .15]); if (Math.random() < .4) SND.splat(p); if (e.type === 'villager' && !isBlood(p.rgb) && Math.random() < .08) e.say(pick(['Hey! My good outfit!', 'Ooh, fresh colour!', 'I am ART now.', 'That tickles!'])); dead = true; break; }
      if (!dead && getB(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) === B.WATER) { const bl = isBlood(p.rgb); ripple(p.x, p.z, .18 + p.s * 2, .02 + p.s * .25, bl ? .16 + p.s * 2.4 : 0); if (Math.random() < .4) part({ x: p.x, y: p.y + .1, z: p.z, vx: rnd(1, -1), vy: rnd(2.4, 1), vz: rnd(1, -1), s: .05, col: bl ? 0xb06060 : 0xcfe8f5, lay: TX.drop, face: 1, life: .5 }); dead = true; }
    } else if (p.wat && p.vy < 0 && getB(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) === B.WATER) { ripple(p.x, p.z, .16, .025); dead = true; } else if (p.hit && SOLID[getB(Math.floor(p.x + p.vx * dt), Math.floor(p.y + p.vy * dt), Math.floor(p.z + p.vz * dt))]) { if (p.ooze && p.g) { const X = Math.floor(p.x), Y = Math.floor(p.y - .12), Z = Math.floor(p.z); if (SOLID[getB(X, Y, Z)]) { coatAdd(X, Y, Z, 2, .018, BLOOD); p.vx = p.vz = p.vy = 0; } else { p.vx = p.vz = 0; p.vy = -rnd(.28, .04); } p.g = 0; } else { p.vx *= .3; p.vz *= .3; p.vy = 0; p.g = 0; } }
    if (dead) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
}
function drawParts() {
  const cm = camMat(); for (const p of parts) {
    const k = p.t / p.life, B_ = p.fade ? alphaB : solidB, L = lightAt(p.x, p.y, p.z); B_.sky = L[0]; B_.blk = L[1]; let s = p.s * (p.grow ? 1 + k * 1.6 : p.face ? 1 : 1 - k * k * .8), m;
    if (PQ > 0 && p.fade) { alphaB.sky = L[0]; alphaB.blk = L[1]; m = cm.slice(); m[3] = p.x; m[7] = p.y; m[11] = p.z; alphaB.box(M4.rz(m, p.rot + p.t * .5 * (p.rot > 3 ? 1 : -1)), 0, 0, 0, s * 3, s * 3, .001, p.col, TX.smoke, p.emi, .85 * (1 - k) * Math.min(1, p.t * 9)); continue; }
    if (p.face) { m = cm.slice(); m[3] = p.x; m[7] = p.y; m[11] = p.z; B_.box(m, 0, 0, 0, s, s, .01, p.col, p.lay, p.fly ? p.emi * (.5 + .5 * Math.sin(p.t * 5)) : p.emi || (p.lay === TX.drop ? -1 : 0)); continue; }
    if (PQ > 0 && p.paint) { const sp = Math.hypot(p.vx, p.vy, p.vz), sx = p.vx * cm[0] + p.vy * cm[4] + p.vz * cm[8], sy = p.vx * cm[1] + p.vy * cm[5] + p.vz * cm[9], q = Math.hypot(sx, sy); m = cm.slice(); m[3] = p.x; m[7] = p.y; m[11] = p.z; if (q > .05) m = M4.rz(m, Math.atan2(-sx, sy)); B_.box(m, 0, 0, 0, s, s * (1 + Math.min(3, q * .13)), .01, p.col, TX.drop, -1); continue; }
    m = M4.t(M4.id(), p.x, p.y, p.z); if (p.paint) { const sp = Math.hypot(p.vx, p.vz); m = M4.rx(M4.ry(m, Math.atan2(-p.vx, -p.vz)), Math.atan2(p.vy, sp)); B_.box(m, 0, 0, 0, s * .8, s * .8, s + Math.hypot(sp, p.vy) * .014, p.col); B_.box(m, 0, 0, 0, s * 1.05, s * 1.05, s * .8, p.col); }
    else if (p.sz) B_.box(M4.rx(M4.ry(m, p.rot), p.g ? p.t * p.spin : 0), 0, p.g ? 0 : p.sz[1] / 2, 0, ...p.sz, p.col, p.lay);
    else B_.box(M4.rx(M4.ry(m, p.rot), p.rot), 0, 0, 0, s, s, s, p.col, p.lay, p.emi, p.fade ? .55 * (1 - k) : 1);
  }
}

// ---------- paint coating: cells on block faces that flow, drip and dry up ----------
const coat = new Map(), coatBuf = { d: new Float32Array(16000 * 40), n: 0 }, COAT_MAX = 1500;
const hex = c => (c[0] * 255 << 16) | (c[1] * 255 << 8) | c[2] * 255 | 0;
const coatable = (x, y, z) => { const id = getB(x, y, z); return SOLID[id] && id !== B.BARRIER && DEF[id].shape === 'cube'; };
const cellOK = (x, y, z, f) => { const n = NRM[f]; return coatable(x, y, z) && !coatable(x + n[0], y + n[1], z + n[2]); };
const ck = (x, y, z, f) => idx(x, y, z) * 6 + f;
function coatAdd(x, y, z, f, a, rgb) { if (!cellOK(x, y, z, f)) return; const k = ck(x, y, z, f); let c = coat.get(k); if (!c) { if (coat.size >= COAT_MAX) return; c = { x, y, z, f, a: 0, rgb: rgb.slice(), drip: rnd(1) }; coat.set(k, c); } const t = a / (c.a + a + .001); for (let i = 0; i < 3; i++) c.rgb[i] = lerp(c.rgb[i], rgb[i], t); c.a = Math.min(1.7, c.a + a); }
function droplets(x, y, z, rgb, n, v) { for (let i = 0; i < n; i++) part({ x, y, z, vx: v[0] + rnd(2.2, -2.2), vy: v[1] + rnd(2.2, -.4), vz: v[2] + rnd(2.2, -2.2), s: rnd(.06, .025), col: hex(rgb), life: rnd(.7, .3), hit: 1 }); }
function paintHit(p, h) {
  const px = p.x + p.vx * .001, n = h.n; if (DEF[h.id].shape === 'cube') { coatAdd(h.x, h.y, h.z, h.face, (p.small ? .06 : .17) * p.paint, p.rgb); }
  if (!p.small) { droplets(p.x + n[0] * .06, p.y + n[1] * .06, p.z + n[2] * .06, p.rgb, 5, [n[0] * 2, n[1] * 2 + .8, n[2] * 2]); if (Math.random() < .35) SND.splat(p); }
}
function nbCell(c, f) { // neighbour surface cell when moving in direction f across the face
  const d = NRM[f], n = NRM[c.f]; if (coatable(c.x + d[0] + n[0], c.y + d[1] + n[1], c.z + d[2] + n[2])) return [c.x + d[0] + n[0], c.y + d[1] + n[1], c.z + d[2] + n[2], f ^ 1];
  if (coatable(c.x + d[0], c.y + d[1], c.z + d[2])) return [c.x + d[0], c.y + d[1], c.z + d[2], c.f]; return [c.x, c.y, c.z, f];
}
let coatT = 0;
function updateCoat(dt) {
  coatT += dt; if (coatT < .08) return; dt = coatT; coatT = 0;
  for (const [k, c] of [...coat]) {
    c.a -= dt * (.026 + c.a * .022) * (isBlood(c.rgb) ? .16 : 1); if (wx.rain > .1 && skyL[idx(c.x + NRM[c.f][0], clamp(c.y + NRM[c.f][1], 1, H - 1), c.z + NRM[c.f][2])] === 15) c.a -= dt * wx.rain * .035; if (c.a <= .04 || !cellOK(c.x, c.y, c.z, c.f)) { coat.delete(k); continue; }
    const wall = c.f !== 2 && c.f !== 3, ex = c.a - (wall ? .5 : .62);
    if (ex > 0) for (let f = 0; f < 6; f++) { if ((f >> 1) === (c.f >> 1)) continue; const w = wall ? (f === 3 ? 1.5 : f === 2 ? 0 : .22) : .5; if (!w) continue; const q = nbCell(c, f), o = coat.get(ck(...q)), diff = c.a - (o ? o.a : 0); if (diff <= 0 && f !== 3) continue; const mv = Math.min(ex * w * dt, c.a * .2); coatAdd(...q, mv, c.rgb); c.a -= mv; }
    c.drip -= dt * c.a; if (c.drip < 0 && c.a > .45 && c.f !== 2) { c.drip = rnd(2.2, .5); const n = NRM[c.f], u = rnd(.9, .1), low = !coatable(c.x, c.y - 1, c.z) || c.f === 3; if (low || Math.random() < .3) part({ x: c.x + (n[0] ? (n[0] > 0 ? 1.04 : -.04) : u), y: c.f === 3 ? c.y - .05 : c.y + .05, z: c.z + (n[2] ? (n[2] > 0 ? 1.04 : -.04) : n[1] ? rnd(.9, .1) : u), s: .055, col: hex(c.rgb), rgb: c.rgb, life: 3, paint: 1, small: 1, g: 9 }); }
  }
}
function buildCoat() {
  const D = coatBuf.d; let q = 0; const get = (c, U, V, a, b) => { const x = c.x + U[0] * a + V[0] * b, y = c.y + U[1] * a + V[1] * b, z = c.z + U[2] * a + V[2] * b; if (!cellOK(x, y, z, c.f)) return [c.a, c.rgb]; const o = coat.get(ck(x, y, z, c.f)); return o ? [o.a, o.rgb] : [0, c.rgb]; };
  for (const c of coat.values()) {
    if (q > 15900) break; const U = FU_[c.f], V = FV_[c.f], n = NRM[c.f], g = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) g.push(a || b ? get(c, U, V, a, b) : [c.a, c.rgb]);
    const at = (i, j) => { const s = [[i, j]]; if (i !== 1) s.push([i, 1]); if (j !== 1) s.push([1, j]); if (i !== 1 || j !== 1) s.push([1, 1]); const u = [...new Set(s.map(p => p[0] + p[1] * 3))]; let a = 0, r = [0, 0, 0], w = 0; for (const k of u) { a += g[k][0]; const wt = g[k][0] + .001; w += wt; for (let m = 0; m < 3; m++) r[m] += g[k][1][m] * wt; } return [a / u.length, r.map(v => v / w)]; };
    const L = lightAt(c.x + n[0], c.y + n[1], c.z + n[2]), vs = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const [a, r] = at(i, j), p = [c.x, c.y, c.z], u = i / 2, v = j / 2; for (let m = 0; m < 3; m++) p[m] += n[m] ? (n[m] > 0 ? 1 : 0) : U[m] ? (U[m] > 0 ? u : 1 - u) : (V[m] > 0 ? v : 1 - v); vs.push([...p, c.f, a, ...r, ...L]); }
    for (const o of [0, 1, 3, 4]) for (const k of [o, o + 1, o + 4, o + 3]) { D.set(vs[k], (q * 4 + [o, o + 1, o + 4, o + 3].indexOf(k)) * 10); if (k === o + 3) q++; }
  } coatBuf.n = q;
}
