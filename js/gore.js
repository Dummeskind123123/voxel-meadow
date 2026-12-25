'use strict';
// ---------- Weapons, blood, gibs ----------
// models and animation are in weapons.js
Object.assign(I, { DEAGLE: 110, SHOTGUN: 111, RIFLE: 112, KATANA: 113, ROCKET: 114 });
const wdef = (id, name, w) => { def(id, name, { solid: false }); DEF[id].wpn = w; };
wdef(I.DEAGLE, 'Desert Eagle', { dmg: 34, mag: 7, cd: .24, rel: 1.45, spread: .004, kick: 1.1, pel: 1, len: .3 });
wdef(I.SHOTGUN, 'Shotgun', { dmg: 7, mag: 6, cd: .75, rel: 2.5, spread: .06, kick: 1.7, pel: 9, len: .75 });
wdef(I.RIFLE, 'Assault Rifle', { dmg: 18, mag: 30, cd: .095, rel: 1.7, spread: .016, kick: .42, pel: 1, auto: 1, len: .7 });
wdef(I.KATANA, 'Katana', { melee: 1, dmg: 70, cd: .42, len: .8 });
wdef(I.ROCKET, 'Rocket Launcher', { rocket: 1, mag: 1, cd: .3, rel: 1.6, kick: 2, len: .7 });
const WPN = [I.DEAGLE, I.SHOTGUN, I.RIFLE, I.KATANA, I.ROCKET];
const BLOOD = [.42, .008, .012], BLD = 0x6b0203, isBlood = c => c[0] < .6 && c[1] < .08 && c[2] < .08;
function bleed(x, y, z, d, n, sp, skip) { for (let i = 0; i < n; i++) part({ x: x + rnd(.1, -.1), y: y + rnd(.1, -.1), z: z + rnd(.1, -.1), vx: d[0] * sp * rnd(1.2, .2) + rnd(1.8, -1.8), vy: d[1] * sp * rnd(1.2, .2) + rnd(2.8, -.6), vz: d[2] * sp * rnd(1.2, .2) + rnd(1.8, -1.8), s: rnd(.1, .04), col: pick([BLD, 0x8c0506, 0x520102]), rgb: BLOOD, life: 4, paint: 1, g: 14, skip, small: i % 3 ? 1 : 0 }); }
function meat(x, y, z, n, cols, sp, d = [0, 0, 0]) { for (let i = 0; i < n; i++) part({ x, y, z, vx: rnd(sp, -sp) + d[0] * sp, vy: rnd(sp * 1.2, 0), vz: rnd(sp, -sp) + d[2] * sp, s: rnd(.13, .05), col: pick(cols), life: rnd(9, 4), hit: 1, g: 16, emi: -.8 }); }

class Gib extends Ent {
  constructor(v, kind, y, d, sp) { super('gib', v.x, v.y + y, v.z); this.v = v; this.kind = kind; this.hw = .12; this.h = .24; this.life = 40; this.rx = rnd(6); this.ry = rnd(6); this.sx = rnd(12, -12); this.vx = d[0] * sp + rnd(2.5, -2.5); this.vy = rnd(6, 3); this.vz = d[2] * sp + rnd(2.5, -2.5); this.col = kind === 'leg' ? (v.fem ? v.skin : v.bot) : v.top; }
  update(dt) { this.life -= dt; const vy = this.vy; if (this.onGround) { const f = Math.exp(-5 * dt); this.vx *= f; this.vz *= f; this.sx *= f; } this.rx += this.sx * dt; this.phys(dt); if (this.onGround && vy < -4) { this.vy = -vy * .3; SND.squish(this); bleed(this.x, this.y + .1, this.z, [0, 1, 0], 4, 1); } if (this.life > 36 && Math.random() < dt * 22) bleed(this.x, this.y + .1, this.z, [0, 0, 0], 1, 0); return this.life > 0 && this.y > -5; }
  draw() { this.begin(); let m = M4.rx(M4.ry(M4.t(M4.id(), this.x, this.y + .13, this.z), this.ry), this.rx); const b = solidB; if (this.kind === 'head') { this.v.drawHead(b, M4.t(m, 0, -.2, 0), 0, 1, 0, 0, true); b.box(m, 0, -.22, 0, .2, .06, .2, 0x7a0a0a, TX.wool, -.9); b.box(m, 0, -.26, .03, .06, .08, .06, 0xe8dcc4); } else if (this.kind === 'chunk') { b.box(m, 0, 0, 0, .3, .24, .22, this.col, TX.cloth); b.box(m, 0, .13, 0, .27, .05, .2, 0x7a0a0a, TX.wool, -.9); b.box(m, .05, .17, 0, .2, .03, .04, 0xe8dcc4); } else { b.box(m, 0, 0, 0, .16, .42, .17, this.col, TX.cloth); b.box(m, 0, -.27, 0, .14, .16, .15, this.v.skin, TX.skin); b.box(m, 0, .22, 0, .13, .05, .14, 0x7a0a0a, TX.wool, -.9); b.box(m, 0, .27, 0, .05, .08, .05, 0xe8dcc4); } solidB.tint = null; }
}
function boomFx(x, y, z) {
  SND.boom({ x, y, z }); shake = Math.max(shake, .6 * vol3({ x, y, z }) + .1); boomL = { x, y, z, t: 1 }; const wS = surfAt(x, y, z) || surfAt(x, y - 1, z); if (wS) { splash(x, wS[0], z, 70, 11); ripple(x, z, 1.6, .6); } else ripple(x, z, 2, .2); puff(x, y, z, 26, 0x555555, 4, 1); for (let i = 0; i < 50; i++) part({ x, y, z, vx: rnd(9, -9), vy: rnd(9, -3), vz: rnd(9, -9), fade: i % 2, s: rnd(.4, .12), col: pick([0xffe070, 0xff8a20, 0xff5010]), life: rnd(.7, .25), g: 2, emi: 2 });
}
function explode(x, y, z) {
  quietly(() => boomFx(x, y, z)); ev('boom', r2(x), r2(y), r2(z));
  const R = 2.7, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let c = -4; c <= 4; c++) { const q = Math.hypot(X + a + .5 - x, Y + b + .5 - y, Z + c + .5 - z), id = getB(X + a, Y + b, Z + c); if (!id || id === B.WATER || DEF[id].hard === Infinity) continue; if (DEF[id].shape !== 'cube' && q < R + 1) { removeBlock(X + a, Y + b, Z + c, false); continue; } if (q < R - rnd(.5)) { if (Math.random() < .3) debris(X + a, Y + b, Z + c, id, 5); setBlock(X + a, Y + b, Z + c, 0); waterQ.push([X + a, Y + b, Z + c]); } }
  for (const e of [...ents]) { const dx = e.x - x, dy = e.y + .8 - y, dz = e.z - z, l = Math.hypot(dx, dy, dz) || 1; if (l > 6) continue; const d = [dx / l, dy / l, dz / l]; if (e.type === 'player') { if (l < 5) { e.by = NET.actor; NET.hitPlayer(e, (5.4 - l) * (e.pid === NET.actor ? 14 : 30), d, 0); } continue; } if (e.flesh) { if (l < 2.6) gibFlesh(e, d); else if (!e.gone) { const ps = rigOf(e), W = { dmg: 9, pel: 9 }, hs = []; for (let i = 0; i < 9 - l; i++) { const pt = pick(ps.filter(q => q.p !== 'head')), b = pt.b, ax = pick([0, 2]), lp = [0, 1, 2].map(k => rnd(b[k + 3], b[k])); lp[ax] = b[ax + (Math.random() < .5 ? 3 : 0)]; hs.push({ v: e, part: pt.p, s: pt.s, lp, ax, box: b, t: 9, wp: [e.x, e.y + 1, e.z] }); } if (l < 4 && isV(e) && !e.dead) sever(e, pick(['arm-1', 'arm1', 'leg-1', 'leg1']), d); applyHits(hs, d, W); e.vy = 4; } } else { e.vx += d[0] * 6; e.vy += 5; e.vz += d[2] * 6; } }
  const l = Math.hypot(P.x - x, P.y + .9 - y, P.z - z); if (l < 5) { P.vy += 7; if (NET.on) { if (NET.pvp) NET.takeHit((5.4 - l) * (NET.actor === NET.me ? 14 : 30), NET.actor, 0); } else hurt(Math.ceil((5 - l) * 3), 'You blew yourself up.'); } scare(x, z, 45);
}
let boomL = null;
class Rocket extends Ent {
  constructor(o, d) { super('rocket', ...o); this.d = d; this.life = 5; }
  update(dt) { this.life -= dt; const o = [this.x, this.y, this.z], s = 26 * dt, h = raycast(o, this.d, s + .1, true); let t = h ? h.t : null; for (const e of ents) if (e.flesh && !e.dead && !(e.type === 'player' && e.pid === this.by)) { const r = rayBox(o, this.d, [e.x - .4, e.y, e.z - .4, e.x + .4, e.y + 1.9, e.z + .4]); if (r && r[0] < s && (t === null || r[0] < t)) t = r[0]; } if (t !== null) { t = Math.max(0, t - .1); explode(this.x + this.d[0] * t, this.y + this.d[1] * t, this.z + this.d[2] * t); return false; } this.x += this.d[0] * s; this.y += this.d[1] * s; this.z += this.d[2] * s; puff(this.x, this.y, this.z, 2, 0xaaaaaa, .4, .2); part({ x: this.x, y: this.y, z: this.z, s: .2, col: 0xffa030, life: .12, g: 0, emi: 2 }); return this.life > 0; }
  draw() { this.begin(); const m = M4.rx(M4.ry(M4.t(M4.id(), this.x, this.y, this.z), Math.atan2(-this.d[0], -this.d[2])), Math.asin(this.d[1])); const q = M4.t(M4.s(m, 1.25, 1.25, 1.25), 0, -.07, .45); drawGroup(solidB, q, MODEL[I.ROCKET].rocket); drawGroup(solidB, q, MODEL[I.ROCKET].fins); }
}
const ammo = {};
function updateGun(dt, w, id, o, d) { // called every step while a weapon is held
  P.cd = Math.max(0, (P.cd || 0) - dt); if (ammo[id] === undefined) ammo[id] = w.mag; const pull = w.auto || w.melee ? mL : P.click; P.click = false;
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) ammo[id] = w.mag; return; } if (!w.melee && (ammo[id] <= 0 || (keys.KeyR && ammo[id] < w.mag))) { P.rE = ammo[id] <= 0; P.rN = w.mag - Math.max(0, ammo[id]); P.rT = P.reload = w.pel > 1 ? w.rel * (.3 + .7 * P.rN / w.mag) : w.rel; return; } if (!pull || P.cd > 0) return; P.cd = w.cd;
  NET.shot(id); if (w.melee) { P.slash = 1; ANM.slash(); SND.slash(); let best = null; for (const a of [0, -.25, .25, -.5, .5]) { const c = Math.cos(a), s = Math.sin(a), q = [d[0] * c + d[2] * s, d[1], d[2] * c - d[0] * s], r = shootRay(o, q, 3.4, w); if (r.v && !best) best = [r, q]; } if (best) { const [r, q] = best; applyHits([r], q, w); scare(P.x, P.z, 12); } return; }
  ANM.fire(w); ammo[id]--; P.kick = Math.min(1.6, (P.kick || 0) + w.kick); P.flash = 1; P.pitch = clamp(P.pitch + w.kick * .018, -1.55, 1.55); P.yaw += rnd(.008, -.008) * w.kick; const R = [Math.cos(P.yaw), 0, -Math.sin(P.yaw)], sd = .2 * (1 - (P.zoom || 0)), mz = o.map((v, i) => v + d[i] * (w.len + .35) + R[i] * sd - (i === 1 ? .12 : 0)); scare(P.x, P.z, 32); SND.shot(w);
  for (let i = 0; i < 3; i++) part({ x: mz[0], y: mz[1], z: mz[2], vx: d[0] * 3 + rnd(1, -1), vy: d[1] * 3 + rnd(1, -1), vz: d[2] * 3 + rnd(1, -1), s: rnd(.12, .05), col: pick([0xffe890, 0xffb040]), life: .06, g: 0, emi: 3 }); puff(mz[0], mz[1], mz[2], 2, 0xcccccc, .5, .08);
  if (w.rocket) { NET.rocket(mz, d, id); return; } if (w.pel === 1) { const g = ANM.G ? xf(ANM.G, [.03, .07, -.03]) : [.2, -.12, -.5]; casing(...g, 0); }
  const sp = w.spread * (P.zoom > .5 ? .35 : 1) * (P.duck ? .6 : 1), hits = []; for (let i = 0; i < w.pel; i++) { const l = d.map(v => v + rnd(sp, -sp)), n = Math.hypot(...l), q = l.map(v => v / n), r = shootRay(o, q, 100, w); if (r.v) hits.push(r); } applyHits(hits, d, w);
}
Object.assign(SND, {
  shot: (w, p = null) => { const b = w.rocket ? .7 : w.auto ? .8 : 1.2; noise(w.auto ? 1500 : 900, .5, w.pel > 1 ? .55 : .38, 1.6 * b, p, 'lowpass'); noise(3800, .7, .08, .7 * b, p); tone(w.pel > 1 ? 110 : 160, 38, .22, .8 * b, p, 'square'); if (w.pel > 1 && !p) setTimeout(() => SND.reload(), 330); },
  reload: () => { noise(2600, 5, .05, .5); setTimeout(() => noise(1700, 5, .06, .6), 110); }, slash: () => noise(3000, 1.6, .18, .45), squish: p => { noise(420, 1.2, .16, .7, p); tone(170, 70, .1, .2, p); }, gore: p => { noise(300, .7, .35, 1.4, p, 'lowpass'); noise(1100, 1.5, .22, .8, p); tone(120, 45, .2, .5, p); },
  scream: p => tone(p.fem ? 820 : 520, p.fem ? 480 : 260, .7, .4, p, 'sawtooth', 0, 9), boom: p => { noise(260, .4, 1.3, 2.4, p, 'lowpass'); tone(85, 26, .9, 1.2, p, 'square'); }
});
