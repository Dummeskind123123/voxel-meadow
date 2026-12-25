'use strict';
// ---------- Fire that spreads, burning people, the Molotov cocktail and the nuke with its mushroom cloud ----------
// The host decides where it burns and what breaks. Friends get the same fires and the same blast, and work out their own damage.
const fires = new Map(), FMAX = 170, fireNew = [], fireOff = [], CHAR = [.02, .017, .015];
const BURNS = { [B.LEAVES]: .4, [B.PLANKS]: .05, [B.LOG]: .035, [B.DOOR]: .08, [B.TALLGRASS]: 1, [B.ROSE]: 1, [B.DAISY]: 1 }; // chance to be eaten up, twice a second
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]], openSky = (x, y, z) => lightAt(x, y, z)[0] > .9;
const cellFree = (x, y, z) => { const id = getB(x, y, z); return inW(x, y, z) && (!id || DEF[id].shape === 'cross'); };
function ignite(x, y, z, by, L = rnd(9, 5), g = 0, fall = 3) { // sets one cell on fire
  x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (!cellFree(x, y, z) || fires.size >= FMAX) return false; const near = N6.some(n => getB(x + n[0], y + n[1], z + n[2]) in BURNS); if (!SOLID[getB(x, y - 1, z)] && !near) return fall > 0 && ignite(x, y - 1, z, by, L, g, fall - 1);
  const k = idx(x, y, z); if (fires.has(k)) return false; if (getB(x, y, z)) removeBlock(x, y, z, false); putFire(k, by, L, g); fireNew.push(k, Math.round(L * 10), by | 0); return true;
}
const putFire = (k, by, L, g = 0) => fires.set(k, { x: k % S, y: k / SS | 0, z: (k / S | 0) % S, t: 0, L, by, g, s: rnd(.5), q: Math.random() * 9 });
const fireAt = (x, y, z) => fires.get(idx(Math.floor(x), Math.floor(y), Math.floor(z)));
const fireNear = (x, y, z, h = 1.6) => { if (!fires.size) return null; for (let dy = .1; dy < h; dy += .9) for (const [a, c] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]]) { const Y = y + dy; if (Y < 0 || Y >= H) continue; const f = fireAt(x + a, Y, z + c); if (f) return f; } return null; };
function fireTick(dt) {
  for (const [k, f] of fires) {
    f.t += dt * (1 + (wx.rain > .2 && openSky(f.x, f.y + 1, f.z) ? wx.rain * 3.5 : 0)); if (NET.guest) { if (f.t > f.L + 1.5) fires.delete(k); continue; }
    const id = getB(f.x, f.y, f.z); if (f.t > f.L || (id && DEF[id].shape !== 'cross')) { fires.delete(k); fireOff.push(k); if (id === B.WATER) steam(f.x + .5, f.y + .5, f.z + .5); else if (getB(f.x, f.y - 1, f.z) === B.GRASS && Math.random() < .6) setBlock(f.x, f.y - 1, f.z, B.DIRT); continue; }
    if ((f.s -= dt) > 0) continue; f.s = .5; const [a, b, c] = pick(N6), n = getB(f.x + a, f.y + b, f.z + c);
    if (n in BURNS && Math.random() < BURNS[n] * (f.g > 7 ? .4 : 1)) { if (DEF[n].shape === 'cube') { setBlock(f.x + a, f.y + b, f.z + c, 0); waterQ.push([f.x + a, f.y + b, f.z + c]); debris(f.x + a, f.y + b, f.z + c, n, 3); } else removeBlock(f.x + a, f.y + b, f.z + c, false); if (f.g < 9) ignite(f.x + a, f.y + b, f.z + c, f.by, rnd(6, 3), f.g + 1, 2); }
    else if (f.g < 7 && Math.random() < .4) { const X = f.x + Math.round(rnd(1.4, -1.4)), Y = f.y + Math.round(rnd(1.5, -1)), Z = f.z + Math.round(rnd(1.4, -1.4)); if (cellFree(X, Y, Z) && (getB(X, Y, Z) in BURNS || N6.some(q => getB(X + q[0], Y + q[1], Z + q[2]) in BURNS && getB(X + q[0], Y + q[1], Z + q[2]) !== B.TALLGRASS))) ignite(X, Y, Z, f.by, rnd(8, 4), f.g + 1, 0); }
  }
  if (NET.guest) return; if (fireNew.length) ev('fire', fireNew.splice(0, 240)); if (fireOff.length) ev('foff', fireOff.splice(0, 240)); fireNew.length = fireOff.length = 0;
}
function steam(x, y, z) { puff(x, y, z, 4, 0xe8eef2, .6, .2); smp('splash', .25, { x, y, z }, { rate: 2.2, gap: .12 }); }

// ---------- burning people and animals ----------
const BURNSAY = ['IT BURNS!', 'AAAAAH!', 'FIRE! FIRE!', 'WATER! WHERE IS WATER?!', 'PUT IT OUT!', 'HELP ME!'];
const setFire = (e, by, t = 5) => { if (!e.flesh || e.type === 'player' || e.type === 'kaiju' || e.type === 'ufo' || e.gone || e.inWater) return; if (!(e.burn > 0)) e.burnQ = 0; e.burn = Math.max(e.burn || 0, t); e.burnBy = by; };
function burnTick(e, dt) { // host only
  if (e.gone || !e.flesh || e.type === 'player') return; if (e.brnC === undefined || (e.brnC -= dt) < 0) { e.brnC = .2; const f = fires.size && !e.boss ? fireNear(e.x, e.y, e.z, Math.min(e.h, 1.6)) : null; if (f) setFire(e, f.by, 5); } if (e.imm && !(e.burn > 0) && e.char > 0) e.char = Math.max(0, e.char - dt * .4); if (!(e.burn > 0)) return;
  if (e.inWater || (wx.rain > .3 && openSky(e.x, e.y + 1.5, e.z) && (e.burn -= dt * 2) < 0)) { e.burn = 0; steam(e.x, e.y + 1, e.z); return; } e.burn -= dt; e.char = Math.min(1, (e.char || 0) + dt * (e.dead ? .3 : .16)); if (Math.random() < dt * .5) ignite(e.x, e.y + .1, e.z, e.burnBy, rnd(5, 3), 5); if (e.dead) return;
  if (isBoom(e)) { if (!e.fuse) e.fuse = .5; return; } const act = NET.actor; NET.actor = e.burnBy; try {
    if (e.giant) { giantLife(e, dt * 30, [0, 0, 0]); return; } if (e.life === undefined) e.life = isV(e) ? 100 : ANI[e.type].life; e.bleedR = e.bleedR || 0; e.life -= dt * (isV(e) ? 15 : 12); e.by = e.burnBy;
    if (e.life <= 0) { e.push = [0, 0, 0]; e.burn = Math.max(e.burn, 7); countKill(e); if (isV(e)) SND.scream(e); else SND[e.type](e); return; }
    if (!isV(e)) { e.st = 'panic'; e.stT = 6; return; } if (e.imm) { if (Math.random() < dt * .3) e.say(pick(['Warm. Cozy.', 'Is that all? A little fire?', 'I like my skin well done.']), 2.4); return; }
    e.thr = { x: e.x + Math.sin(e.age * 1.7 + e.tall * 50) * 3, z: e.z + Math.cos(e.age * 1.3 + e.tall * 70) * 3, t: now + 1 }; if (e.st !== 'flee' && e.st !== 'hurt') { e.T = null; e.go('flee', 9); } e.stT = Math.max(e.stT, 3); if (Math.random() < dt * .9) SND.scream(e); if (Math.random() < dt * .7) e.say(pick(BURNSAY), 1.6);
  } finally { NET.actor = act; }
}
{ const _b = Ent.prototype.begin; Ent.prototype.begin = function () { _b.call(this); if (this.char > .02) { const k = .9 * this.char; solidB.tint = [...CHAR, k]; } }; }

// ---------- the player in the fire ----------
let burnT = 0, burnA = 0, burnH = 0, burnBy = 0;
function selfFire(dt) {
  if (P.dead || !P.inGame) { burnT = 0; return; } const f = fireNear(P.x, P.y, P.z, P.h); if (f && !P.water) { burnT = Math.max(burnT, 2.4); burnBy = f.by; } if (P.water || (wx.rain > .3 && openSky(P.x, P.y + 1.7, P.z))) { if (burnT > 0) SND.splash(P); burnT = 0; }
  if (burnT <= 0) return; burnT -= dt; if ((burnH -= dt) > 0) return; burnH = .5; if (NET.on) { if (NET.pvp || burnBy === NET.me) NET.takeHit(8, burnBy, 0); } else hurt(2, 'You burned to a crisp.');
}

// ---------- Molotov cocktail ----------
class Molly extends Ent {
  constructor(o, d) { super('molly', ...o); this.hw = .06; this.h = .12; this.life = 7; this.rx = 0; this.vx = d[0] * 15; this.vy = d[1] * 15 + 2.6; this.vz = d[2] * 15; }
  netDisc() { return {}; } netSet() { }
  update(dt) {
    this.life -= dt; this.rx -= dt * 11; this.vy -= 13 * dt; const o = [this.x, this.y, this.z], v = [this.vx, this.vy, this.vz], l = v3.len(v) || 1, d = v.map(q => q / l), s = l * dt, h = raycast(o, d, s + .08, true); let t = h ? h.t : null, who = null;
    for (const e of ents) if (e.flesh && !e.gone && !(e.type === 'player' && e.pid === this.by)) { const w = e.r2 ? e.hw : .4, r = rayBox(o, d, [e.x - w, e.y, e.z - w, e.x + w, e.y + (e.r2 ? e.h : e.dead ? .5 : 1.9), e.z + w]); if (r && r[0] < s && (t === null || r[0] < t)) { t = r[0]; who = e; } }
    if (t !== null) { t = Math.max(0, t - .12); smash(this.x + d[0] * t, this.y + d[1] * t, this.z + d[2] * t, this.by || 0, who); return false; } this.x += v[0] * dt; this.y += v[1] * dt; this.z += v[2] * dt; if (getB(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)) === B.WATER) { SND.splash(this); steam(this.x, this.y + .4, this.z); ev('s', 'splash', r2(this.x), r2(this.y), r2(this.z), 0, 0); return false; } this.pup(dt); return this.life > 0 && this.y > -4;
  }
  pup(dt) { if (Math.random() < dt * 40) part({ x: this.x, y: this.y, z: this.z, vx: rnd(.5, -.5), vy: rnd(.6, 0), vz: rnd(.5, -.5), s: rnd(.07, .03), col: pick([0xffd060, 0xff9030]), life: rnd(.4, .2), g: 1, emi: 4 }); }
  draw() { this.begin(); const m = M4.rx(M4.ry(M4.t(M4.id(), this.x, this.y, this.z), Math.atan2(-this.vx, -this.vz)), this.rx); drawWpn(solidB, m, DEF[I.MOLOTOV].wpn, 1.2); const q = xf(m, [0, 0, -.27]); flame(q[0], q[1], q[2], .2, .34, 3); }
}
function molFx(x, y, z) { // breaking glass and a burst of fire
  const p = { x, y, z }; quietly(() => { smp('dig_glass', 1.6, p, { r: 45, rate: 1.05 }); smp('rocket', .8, p, { r: 60, rate: .62 }); noise(420, .6, .9, 1.3, p, 'lowpass'); boomL = { x, y, z, t: .55 };
    for (let i = 0; i < 16; i++) part({ x, y, z, vx: rnd(5, -5), vy: rnd(4, 0), vz: rnd(5, -5), s: rnd(.05, .02), col: 0x7fae62, life: rnd(1.4, .6), hit: 1, g: 14 }); for (let i = 0; i < 46; i++) part({ x, y: y + .1, z, vx: rnd(5.5, -5.5), vy: rnd(4.5, .5), vz: rnd(5.5, -5.5), s: rnd(.26, .08), col: pick([0xffe070, 0xffa028, 0xff6010]), life: rnd(.7, .25), g: 5, emi: 3.5, fade: i % 2, grow: i % 2 }); puff(x, y + .6, z, 6, 0x2a2724, 1.4, .4); });
}
function smash(x, y, z, by, who) {
  molFx(x, y, z); ev('mol', r2(x), r2(y), r2(z)); const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); ignite(X, Y, Z, by, rnd(10, 8)); for (let i = 0; i < 60; i++) { const a = rnd(6.28), r = 2.9 * Math.sqrt(Math.random()), cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r, d = [cx - x, .2, cz - z], l = v3.len(d); if (!raycast([x, y + .15, z], d.map(q => q / l), l, true)) ignite(cx, y + .4, cz, by, rnd(10, 6) * (1.15 - r * .15)); }
  if (who && who.type !== 'player') setFire(who, by, 8); for (const e of ents) if (e.flesh && Math.hypot(e.x - x, e.z - z) < 2.1 + e.hw && Math.abs(e.y + .8 - y) < 2.4) { if (e.type === 'player') { if (e === who) NET.hitPlayer(e, 14, [0, 0, 0], 0); } else if (e.type === 'kaiju' || e.type === 'ufo') e.hurtBy(60); else setFire(e, by, 7); } const a = NET.actor; NET.actor = by; scare(x, z, 26); NET.actor = a;
}

// ---------- the nuke ----------
class Nuke extends Ent {
  constructor(o, d) { super('nuke', ...o); this.hw = .46; this.h = .94; this.boss = 1; this.fuse = 6; this.rx = 0; this.beep = 0; this.yaw = Math.atan2(-d[0], -d[2]); this.vx = d[0] * 9.5; this.vy = d[1] * 9.5 + 3.6; this.vz = d[2] * 9.5; }
  netDisc() { return { f: Math.max(0, Math.ceil(this.fuse * 2) / 2) }; } netSet(d) { this.fuse = num(d.f, 0, 9); }
  blast() { this.fuse = Math.min(this.fuse, .12); }
  update(dt) {
    this.age += dt; const vy = this.vy; this.phys(dt); if (this.onGround) { if (vy < -2.5) { this.vy = -vy * .22; nukeThud(this.x, this.y, this.z); ev('nthud', r2(this.x), r2(this.y), r2(this.z)); if (!this.told) { this.told = 1; const a = NET.actor; NET.actor = this.by || 0; scare(this.x, this.z, 60); NET.actor = a; } } const f = Math.exp(-2.2 * dt); this.vx *= f; this.vz *= f; } this.rx = this.inWater ? this.rx * .98 : clamp(this.vy * .035, -.5, .3);
    if (Math.hypot(this.vx, this.vz) < .2) this.vx = this.vz = 0; this.pup(dt); this.fuse -= dt; if (this.fuse > 0 && this.y > -3) return true; nukeBoom(this.x, Math.max(2, this.y + .4), this.z, this.by || 0); return false;
  }
  pup(dt) { if (NET.guest) this.fuse = Math.max(0, this.fuse - dt); if ((this.beep -= dt) < 0) { this.beep = clamp(this.fuse * .16, .09, .8); this.bl = .09; const v = loud(this, 60); if (v > 0) { tone(1180, 1175, .075, .5 * v, null, 'square'); tone(590, 588, .075, .3 * v, null, 'square'); } } this.bl = (this.bl || 0) - dt; if (!this.sir) { this.sir = 1; siren(this); } }
  draw() { this.begin(); const m = M4.rx(M4.ry(M4.t(M4.id(), this.x, this.y + .475, this.z), this.yaw), this.rx); drawWpn(solidB, m, DEF[I.NUKE].wpn); if (this.bl > 0) { solidB.box(m, 0, .505, .17, .085, .085, .085, 0xff2a18, TX.plain, 9); const q = xf(m, [0, .62, .17]); flare(q[0], q[1], q[2], .8, 0xff3a20, 3, .45); } }
}
function siren(p) { const v = loud(p, 150); if (v <= 0) return; for (let i = 0; i < 2; i++) { tone(230, 640, 1.5, .3 * v, null, 'sawtooth', i * 2.7); tone(640, 250, 1.3, .3 * v, null, 'sawtooth', i * 2.7 + 1.38); } }
function nukeThud(x, y, z) { const p = { x, y, z }; quietly(() => { smp('boom', .7, p, { r: 60, rate: 1.5, dur: .3 }); smp('casing', 1, p, { r: 50, rate: .28 }); noise(180, 1, .3, 1.2, p); shake = Math.max(shake, .3 * loud(p, 24)); puff(x, y + .1, z, 10, 0x9a9080, 2, .3); }); }
const blasts = [], clouds = []; let nukeL = null, flashA = 0;
function nukeBoom(x, y, z, by = 0) { // host: collects what breaks, sorted by distance, the shock wave then eats through the list
  nukeFx(x, y, z, by); ev('nuke', r2(x), r2(y), r2(z), by); const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), q = [], R = 13;
  for (let b = -Math.min(Y - 1, 15); b <= Math.min(H - 1 - Y, 26); b++) for (let a = -32; a <= 32; a++) for (let c = -32; c <= 32; c++) { const id = getB(X + a, Y + b, Z + c); if (!id || id === B.WATER || DEF[id].hard === Infinity) continue; const l = Math.hypot(a, b < 0 ? b * 1.5 : b * .8, c), n = Math.sin(a * .9 + b * .4) + Math.cos(c * .8 - b * .5); if (l < R + n * .6) q.push([l, X + a, Y + b, Z + c, 0]); else if (l > 32) continue; else if (id === B.LEAVES || id === B.LOG || DEF[id].shape !== 'cube') { if (l < 24 || Math.random() > (l - 23) / 9) q.push([l, X + a, Y + b, Z + c, 0]); } else if (id === B.BRICK || id === B.ROOF || id === B.PLANKS || id === B.GLASS || id === B.WINDOW || (b >= 0 && id === B.COBBLE)) { if (Math.random() > ((l - R) / 19) ** 1.4) q.push([l, X + a, Y + b, Z + c, 0]); } else if (id === B.GRASS && Math.random() > (l - 15) / 16) q.push([l, X + a, Y + b, Z + c, l < 18 && Math.random() < .5 ? B.GRAVEL : B.DIRT]); }
  for (let b = -Math.min(Y - 1, 14); b <= Math.min(H - 1 - Y, 22); b++) for (let a = -48; a <= 48; a++) for (let c = -48; c <= 48; c++) { const l = Math.hypot(a, b, c); if (l <= 32 || l > 48) continue; const id = getB(X + a, Y + b, Z + c); if ((id === B.GLASS || id === B.WINDOW) || (l < 38 && id === B.LEAVES && Math.random() < .3)) q.push([l, X + a, Y + b, Z + c, 0]); }
  q.sort((a, b) => a[0] - b[0]); blasts.push({ x, y, z, by, t: 0, q, i: 0, hit: new Set(), n: 0, gibs: 0, k0: kills }); const a = NET.actor; NET.actor = by; scare(x, z, 150); NET.actor = a;
}
function blastTick(dt) {
  for (let j = blasts.length - 1; j >= 0; j--) {
    const b = blasts[j], T = performance.now(); b.t += dt; const W = Math.min(56, 5 + b.t * 42); let n = 0; const act = NET.actor; NET.actor = b.by;
    while (b.i < b.q.length && b.q[b.i][0] <= W && n < 260 && (n % 8 || performance.now() - T < 6)) { const [l, x, y, z, to] = b.q[b.i++], id = getB(x, y, z); n++; if (!id || id === B.WATER) continue; if (DEF[id].shape !== 'cube') { removeBlock(x, y, z, false); if (id === B.WINDOW && Math.random() < .3) SND.dig('glass', { x, y, z }); continue; } if (to) { setBlock(x, y, z, to); continue; } setBlock(x, y, z, 0); if (N6.some(q => getB(x + q[0], y + q[1], z + q[2]) === B.WATER)) waterQ.push([x, y, z]); if (Math.random() < (l > 9 ? .05 : .015)) quietly(() => debris(x, y, z, id, 3)); if (id === B.GLASS && Math.random() < .25) SND.dig('glass', { x, y, z }); }
    for (const e of [...ents]) { if (b.hit.has(e) || e.type === 'player' || e.gone) continue; const dx = e.x - b.x, dy = e.y + .8 - b.y, dz = e.z - b.z, l = Math.max(.01, Math.hypot(dx, dy * .7, dz) - (e.r2 ? e.hw : 0)); if (l > W || l > 54) continue; b.hit.add(e); nukeEnt(e, b, l, [dx / l, .35 + Math.max(0, dy / l) * .5, dz / l]); } NET.actor = act;
    if (!b.fall && b.t > 1.1 && b.i >= b.q.length) { b.fall = 1; collapse(b); }
    if (!b.fire && b.t > .7) { b.fire = 1; for (let i = 0; i < 46; i++) { const a = rnd(6.28), r = rnd(30, 13), x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, y = surfaceY(x, z); if (y > 1 && y < H - 2) ignite(x, y, z, b.by, rnd(14, 6), 5); } }
    if (b.t > 2.2 && b.i >= b.q.length) { blasts.splice(j, 1); if (b.n > 1) { const q = NET.actor; NET.actor = b.by; NET.toast(`☢ The nuke got ${b.n}!`); NET.actor = q; } }
  }
}
const LOOSE = new Set([B.BRICK, B.ROOF, B.PLANKS, B.GLASS, B.WINDOW, B.COBBLE, B.LOG, B.LEAVES, B.DOOR, B.TORCH]);
function collapse(b) { // whatever is no longer connected to the ground comes down
  const X = Math.floor(b.x), Y = Math.floor(b.y), Z = Math.floor(b.z), ok = new Set(), st = [], all = []; for (let y = Math.max(1, Y - 14); y <= Math.min(H - 2, Y + 28); y++) for (let a = -36; a <= 36; a++) for (let c = -36; c <= 36; c++) { const id = getB(X + a, y, Z + c); if (!LOOSE.has(id)) continue; const k = idx(X + a, y, Z + c); all.push(k); const u = getB(X + a, y - 1, Z + c); if ((SOLID[u] && !LOOSE.has(u)) || Math.abs(a) === 36 || Math.abs(c) === 36) { ok.add(k); st.push(k); } }
  const A = new Set(all); while (st.length) { const k = st.pop(), x = k % S, y = k / SS | 0, z = (k / S | 0) % S; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) for (let c = -1; c <= 1; c++) { const n = idx(x + a, y + e, z + c); if (A.has(n) && !ok.has(n)) { ok.add(n); st.push(n); } } }
  const l = all.filter(k => !ok.has(k)).map(k => [0, k % S, k / SS | 0, (k / S | 0) % S, 0]); b.q.push(...l); if (l.length > 20) { const p = { x: b.x, y: b.y, z: b.z }; smp('boom', .8, p, { r: 90, rate: .55 }); for (let i = 0; i < Math.min(40, l.length); i++) { const q = pick(l); quietly(() => debris(q[1], q[2], q[3], getB(q[1], q[2], q[3]) || B.BRICK, 2)); } }
}
function nukeEnt(e, b, l, d) {
  if (e.type === 'nuke') { e.fuse = Math.min(e.fuse, .35); return; } if (!e.flesh) { if (l < 13 && (e.type === 'item' || e.type === 'gib')) ents.splice(ents.indexOf(e), 1); else { e.vx += d[0] * 14; e.vy += 7; e.vz += d[2] * 14; } return; }
  if (e.type === 'kaiju') { e.hurtBy(l < 18 ? 99999 : 3200 * (1 - l / 56)); return; } if (e.type === 'ufo') { e.hurtBy(l < 45 ? 9999 : 200); return; } if (e.giant) { if (l < 46) giantLife(e, l < 24 ? 99999 : 1500, d); return; } if (e.imm || isBoom(e)) { if (l < 36) gibFlesh(e, d); return; }
  const live = !e.dead; e.by = b.by; if (l < 15 || (l < 28 && b.gibs > 9)) { if (live) { countKill(e); b.n++; } ash(e, d); e.gone = 1; return; } if (l < 28) { b.gibs++; if (live) b.n++; gibFlesh(e, d); return; } if (l > 47) return;
  e.vx = d[0] * 13; e.vz = d[2] * 13; e.vy = 9 * (1.4 - l / 47); setFire(e, b.by, 6); e.char = Math.max(e.char || 0, .55); if (live && isV(e)) { SND.scream(e); if (l < 37 && Math.random() < .6) sever(e, pick(['arm-1', 'arm1', 'leg-1', 'leg1']), d); }
}
function ash(e, d) { const f = [r2(e.x), r2(e.y), r2(e.z), r2(d[0]), r2(d[2])]; ashFx(...f); ev('ash', ...f); }
function ashFx(x, y, z, a, c) { for (let i = 0; i < 22; i++) part({ x: x + rnd(.3, -.3), y: y + rnd(1.7, .1), z: z + rnd(.3, -.3), vx: a * rnd(14, 4) + rnd(2, -2), vy: rnd(4, .5), vz: c * rnd(14, 4) + rnd(2, -2), s: rnd(.13, .05), col: pick([0x16130f, 0x2a2521, 0x4a433c, 0xff7a20]), life: rnd(2.6, .9), g: 2, hit: 1 }); for (let i = 0; i < 4; i++) part({ x, y: y + rnd(.6, .1), z, vx: a * 3 + rnd(2, -2), vy: 3, vz: c * 3 + rnd(2, -2), s: rnd(.14, .07), col: 0xe8dcc4, life: 9, g: 14, hit: 1 }); }
function nukeFx(x, y, z, by) { // everybody: light, sound, cloud and what it does to yourself
  const p = { x, y, z }, l = Math.hypot(cam.x - x, cam.y - y, cam.z - z), v = clamp(1.15 - l / 260, .25, 1), cave = caveK > .5 ? .35 : 1; nukeL = { x, y, z, t: 0 }; clouds.push({ x, y: Math.max(y, groundY(x, z) - 1), z, t: 0, s: Math.random() * 9 }); if (clouds.length > 3) clouds.shift(); flashA = Math.max(flashA, cave * clamp(1.7 - l / 160, .5, 1.6)); shake = Math.max(shake, .3);
  const late = l / 120, q = f => setTimeout(() => { if (AC) f(); }, late * 1000); quietly(() => { smp('boom', 2.6 * v * cave, null, { rate: .5, delay: late }); smp('boom', 2.2 * v * cave, null, { rate: .3, delay: late + .12 }); smp('rocket', 1.5 * v * cave, null, { rate: .3, delay: late }); smp('thunderNear', 1.6 * v, null, { rate: .55, delay: late + .3 }); smp('thunderFar', 1.7 * v, null, { rate: .5, delay: late + 1.4 }); });
  q(() => { noise(120, .5, 5.5, 2.4 * v, null, 'lowpass'); noise(600, .4, 1.6, 1.3 * v * cave, null, 'lowpass'); tone(70, 24, 3.4, 1.5 * v, null, 'sine'); if (l < 45) { tone(1430, 1425, 5, .13 * (1 - l / 45), null, 'sine', .4); } }); waves.push({ x, y, z, by, l, t: 0 });
}
const waves = []; // the shock wave on its way to the player
function waveTick(dt) {
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; w.t += dt; const dx = P.x - w.x, dy = P.y + .9 - w.y, dz = P.z - w.z, l = Math.hypot(dx, dy, dz) || 1; if (5 + w.t * 42 < l && w.t < 6) continue; waves.splice(i, 1); shake = Math.max(shake, clamp(1.5 - l / 80, .25, 1.35)); if (l > 52 || P.dead || !P.inGame) continue;
    const under = lightAt(P.x, P.y + 1, P.z)[0] < .3 && l > 13 && !!raycast([P.x, P.y + 1, P.z], [-dx / l, -dy / l, -dz / l], l - 6, true), k = under ? .2 : 1; P.vx += dx / l * 20 * k * (1 - l / 60); P.vz += dz / l * 20 * k * (1 - l / 60); if (!P.fly) P.vy += 11 * k * (1 - l / 60); if (l < 30 && !under) burnT = Math.max(burnT, 3), burnBy = w.by; const n = k * (l < 17 ? 400 : Math.max(0, (44 - l) * 5)); if (n < 1) continue; goreL = Math.max(goreL, SET.creative && !NET.on ? 0 : .3); if (NET.on) { if (NET.pvp || w.by === NET.me) NET.takeHit(n, w.by, 0); } else hurt(Math.ceil(n / 5), 'You got nuked.');
  }
}
Object.assign(FX, { fire: ([l]) => { for (let i = 0; i < l.length; i += 3) { const k = l[i] | 0; if (k >= 0 && k < VOL && fires.size < FMAX + 40) putFire(k, l[i + 2] | 0, num(l[i + 1], 0, 400) / 10); } }, foff: ([l]) => { for (const k of l) fires.delete(k); }, mol: a => molFx(...a), nuke: a => nukeFx(num(a[0]), num(a[1]), num(a[2]), a[3] | 0), nthud: a => nukeThud(...a), ash: a => ashFx(...a.map(q => num(q))) });
const NETK = { molly: s => new Molly([s[0], s[1], s[2]], [0, 0, -1]), nuke: s => new Nuke([s[0], s[1], s[2]], [0, 0, -1]) };
SM.molly = ['x', 'y', 'z', 'rx', 'vx', 'vz']; SM.nuke = ['x', 'y', 'z', 'yaw', 'rx'];
{ // burning and charred bodies are part of what friends get to see
  const _d = disc; disc = function (e) { const o = _d(e); if (e.flesh && !e.netDisc && e.type !== 'player') { o.bu = e.burn > 0 ? 1 : 0; o.ch = Math.ceil((e.char || 0) * 6); } return o; };
  const _s = setDisc; setDisc = function (e, d, fresh) { _s(e, d, fresh); if ('bu' in d) e.burn = d.bu ? 99 : 0; if ('ch' in d) e.char = num(d.ch, 0, 6) / 6; };
}
function launch(id, o, d, by) { const w = DEF[id].wpn, e = w.thr === 'nuke' ? new Nuke(o, d) : w.thr ? new Molly(o, d) : new Rocket(o, d); e.by = by; ents.push(e); return e; }

// ---------- what people say about it ----------
let talkT = 0; const NUKESAY = ['Is that a NUKE?!', 'Put that down. Slowly.', 'Why does it have TEETH?', 'I am moving to another village.', 'You are carrying a WHAT?', 'Nope. Nope. Nope.', 'That is not a pumpkin.', 'Everybody stay calm. AAAAH!'];
function nukeTalk(dt) {
  if ((talkT -= dt) > 0) return; talkT = 1.1; const who = []; if (P.wid === I.NUKE && ammo[I.NUKE] !== 0 && !P.dead) who.push([P, 0]); for (const p of NET.players.values()) if (p.ent && !p.ent.dead && p.ent.tg.held === I.NUKE && !(p.ent.tg.fl & 8)) who.push([p.ent, p.pid]);
  for (const [q, pid] of who) for (const e of ents) if (e.type === 'villager' && !e.dead && !e.brave && !e.imm && !e.giant && !BUSY.has(e.st) && Math.hypot(e.x - q.x, e.z - q.z) < 13 && Math.random() < .3) { e.lk = q; if (Math.random() < .3) { e.say(pick(NUKESAY), 2.6); SND.gasp(e); e.go('flee', rnd(9, 5)); e.thr = { x: q.x, z: q.z, t: now + 6 }; } else { e.go('look', 2.5); e.t0 = .2; e.say(pick(NUKESAY), 2.6); } }
}
{ const _u = updateGore; updateGore = function (dt) { _u(dt); fireTick(dt); if (P.inGame) { selfFire(dt); waveTick(dt); } if (NET.guest) { blasts.length = 0; return; } blastTick(dt); for (const e of ents) if (e.flesh) burnTick(e, dt); nukeTalk(dt); }; }
function fireReset() { fires.clear(); fireNew.length = fireOff.length = 0; blasts.length = clouds.length = waves.length = 0; nukeL = null; flashA = burnT = burnA = 0; }

// ---------- drawing: flames, the cloud and the light ----------
function flame(x, y, z, w, h, s, a = 1) { // one flame out of three swaying sheets that face the camera
  const L = alphaB, d = Math.hypot(x - cam.x, z - cam.z); L.sky = 0; L.blk = 0; const n = d > 38 ? 1 : d > 16 ? 2 : 3; for (let i = 0; i < n; i++) { const t = now * (7 + i * 2.3) + s * 5 + i * 2, f = 1 + Math.sin(t) * .16 + Math.sin(t * 1.73) * .1, H_ = h * f * (1 - i * .17), W_ = w * (1.05 - i * .16) * (1 + Math.sin(t * .7) * .08), m = M4.rz(M4.ry(M4.t(M4.id(), x + Math.sin(s * 9 + i * 2.4) * w * .17, y, z + Math.cos(s * 7 + i * 2.9) * w * .17), cam.yaw), Math.sin(t * .6) * .1); L.box(m, 0, H_ * .47, i * .02, W_, H_, .001, [0xffffff, 0xfff0d8, 0xffe0b0][i], TX.flame, 2.6 + i * .8, .85 * a); }
}
function flare(x, y, z, s, col, emi, a) { const m = camMat(); m[3] = x; m[7] = y; m[11] = z; alphaB.box(m, 0, 0, 0, s, s, .001, col, TX.smoke, emi, a); }
let fireV = 0, fireP = null, crackle = null;
function burnBody(e) { // flames on a body, along the whole length if it lies on the ground
  const k = clamp(e.burn, 0, 1), dn = e.fall || 0, c = Math.cos(e.yaw), s = Math.sin(e.yaw), g = e.giant ? 2.6 : 1, a = e instanceof Animal; for (let i = 0; i < 5; i++) { const u = (i / 4 - .5), dir = e.fdir === -1 ? 1 : -1, lx = a ? 0 : Math.sin(i * 2.4) * .14, lz = a ? u * 1.1 : dn * (i / 4) * 1.5 * dir, y = a ? .55 : lerp(.25 + i * .33, .1, dn); flame(e.x + (c * lx + s * lz) * g, e.y + y * g, e.z + (-s * lx + c * lz) * g, .5 * g, (.75 + .2 * Math.sin(i * 7)) * g * k, i * 1.7 + (e.ix || 0), k); }
  if (Math.random() < .25) part({ x: e.x + rnd(.3, -.3), y: e.y + (dn > .5 ? .4 : 1.7) * g, z: e.z + rnd(.3, -.3), vx: rnd(.3, -.3), vy: rnd(1.6, .8), vz: rnd(.3, -.3), s: rnd(.3, .15), col: 0x1c1917, life: rnd(1.6, .8), g: -.6, fade: 1, grow: 1 });
}
function cloudDraw(C) { // about 200 soft puffs: fireball, stem, rolling cap, dust ring on the ground
  const t = C.t, q = [], rise = 5 + 31 * (1 - Math.exp(-t / 3.4)), R = 2.5 + 11.5 * (1 - Math.exp(-t / 3.8)), r = 3 + 4.2 * (1 - Math.exp(-t / 3)), heat = Math.exp(-t / 2.6), out = 1 - sstep(19, 30, t), wob = i => Math.sin(i * 12.9898 + C.s) * 43758.5453 % 1, dx = wx.wind * Math.max(0, t - 6) * .35, low = PQ < 2 ? .5 : 1, dark = [.17, .145, .125], lite = [.6, .55, .5];
  const put = (x, y, z, s, hot, li, a) => { const f = clamp(hot, 0, 1), c = [0, 1, 2].map(k => lerp(lerp(dark[k], lite[k], li), [1, .5, .16][k], f)); q.push([C.x + x + dx * y / 36, C.y + y, C.z + z, s, hex(c), f * f * 7, a]); };
  if (t < 2.4) { const k = 1 - Math.exp(-t * 2.2), s = 2 + 10.5 * k, fa = 1 - sstep(1, 2.4, t); for (let i = 0; i < 34 * low; i++) { const a = i * 2.39996, y = 1 - 2 * (i + .5) / (34 * low), c = Math.sqrt(1 - y * y); put(Math.cos(a) * c * s * .72, Math.abs(y) * s * .85 + k * 3, Math.sin(a) * c * s * .72, s * 1.05, 1.3 - t * .25, .6, .85 * fa); } }
  if (t > .25) {
    const on = sstep(.25, 1.2, t) * out; for (let i = 0; i < 88 * low; i++) { const a = i * 2.39996, p = Math.abs(wob(i)) * 6.283 + t * 1.5 * Math.exp(-t / 14), cr = Math.cos(p), sr = Math.sin(p), Q = R + r * .85 * cr; put(Math.cos(a) * Q, rise + r * .72 * sr, Math.sin(a) * Q, r * (1.25 + .35 * wob(i + 50)), heat * (1.15 - .75 * sr - .35 * cr), clamp(.45 + .5 * sr, 0, 1), .8 * on); }
    for (let i = 0; i < 22 * low; i++) { const a = i * 2.39996, u = Math.sqrt((i + .5) / 22) * R * .95; put(Math.cos(a) * u, rise + r * (.85 - .3 * (u / R) ** 2), Math.sin(a) * u, r * 1.45, heat * .55, .95, .8 * on); }
    for (let i = 0; i < 60 * low; i++) { const u = (i + (t * 1.4) % 1) / (60 * low), a = i * 2.39996 + t * .5, w = (2 + 3.2 * (1 - u) ** 3 + 2.2 * u ** 4) * (.7 + Math.min(1, t / 5) * .5); put(Math.cos(a) * w, u * rise, Math.sin(a) * w, 4.7 + 1.6 * Math.abs(wob(i)), heat * (1.05 - u * .4), .35 + .3 * wob(i + 9), .85 * on); }
    const g = 5 + 27 * (1 - Math.exp(-t / 2.3)), ga = (1 - sstep(4, 11, t)) * .6; if (ga > .01) for (let i = 0; i < 44 * low; i++) { const a = i * 6.283 / (44 * low) + wob(i) * .1, X = Math.cos(a) * g, Z = Math.sin(a) * g; put(X, 1 + Math.abs(wob(i)) * 1.6 + (groundY(C.x + X, C.z + Z) - C.y) * .8, Z, 4.4 + t * .35, heat * .25 * Math.max(0, 1 - t / 2), .75, ga); }
    if (t < 3.6) { const k = sstep(.3, .7, t) * (1 - sstep(1.6, 3.6, t)) * .5, w = 8 + t * 13; for (let i = 0; i < 36 * low; i++) { const a = i * 6.283 / (36 * low); q.push([C.x + Math.cos(a) * w, C.y + rise * .62, C.z + Math.sin(a) * w, 4.6, 0xf4f4f6, .15, k]); } }
  }
  const cm = camMat(), f = lookDir(); for (const e of q) e[7] = (e[0] - cam.x) * f[0] + (e[1] - cam.y) * f[1] + (e[2] - cam.z) * f[2]; q.sort((a, b) => b[7] - a[7]); alphaB.sky = 1; alphaB.blk = 0; let i = 0; for (const [x, y, z, s, c, e, a, d] of q) { i++; if (d < -4 || a < .01) continue; const m = cm.slice(), n = clamp((d - 1) / 7, 0, 1); m[3] = x; m[7] = y; m[11] = z; if (n > .02) alphaB.box(M4.rz(m, i * 1.7 + t * .05), 0, 0, 0, s * 1.35, s * 1.35, .001, c, TX.smoke, e, a * n); }
}
function crackleSnd(v) { // endless crackling, computed once
  if (!AC || (!crackle && v < .01)) return; if (!crackle) { const n = AC.sampleRate * 4, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * 1.6 * (.7 + .3 * Math.sin(i / n * 6.283 * 5)); } for (let k = 0; k < 95; k++) { const o = Math.random() * (n - 3000) | 0, a = Math.random() ** 2 * .8 + .08, w = 60 + Math.random() * 500; for (let i = 0; i < w * 5; i++) d[o + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / w); } const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(master); s.start(); crackle = g; }
  crackle.gain.setTargetAtTime(v, AC.currentTime, .15);
}
function fireFrame(dt) { // called once per frame before the picture is drawn, returns the strongest light [x, y, z, power] or null
  const on = playing(), go = on || state === 'dead' || (NET.on && state === 'pause'); let n = 0, sx = 0, sy = 0, sz = 0, w = 0; if (go) for (const c of clouds) c.t += dt; while (clouds.length && clouds[0].t > 30) clouds.shift(); for (const c of clouds) cloudDraw(c);
  const add = (x, y, z, k) => { const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z), q = k / (1 + d * d * .012); sx += x * q; sy += y * q; sz += z * q; w += q; n += k; };
  for (const f of fires.values()) { const d = Math.hypot(f.x + .5 - cam.x, f.z + .5 - cam.z); if (d > 95) continue; const k = Math.min(1, f.t * 3) * clamp((f.L - f.t) / 1.6, .15, 1), h = 1.05 + .55 * Math.sin(f.q * 7); add(f.x + .5, f.y + .8, f.z + .5, k); flame(f.x + .5, f.y - .04, f.z + .5, 1.15, (h + .25) * k, f.q, 1); if (on && d < 45) { if (Math.random() < dt * 1.6) part({ x: f.x + rnd(), y: f.y + rnd(1, .4), z: f.z + rnd(), vx: rnd(.6, -.6), vy: rnd(3, 1.2), vz: rnd(.6, -.6), s: rnd(.045, .02), col: 0xffa030, life: rnd(1.3, .5), g: -.5, emi: 5 }); if (Math.random() < dt * 1.1) part({ x: f.x + rnd(), y: f.y + 1.2, z: f.z + rnd(), vx: rnd(.3, -.3) + wx.wind * .3, vy: rnd(1.8, 1), vz: rnd(.3, -.3), s: rnd(.5, .25), col: pick([0x1e1b19, 0x34302c]), life: rnd(2.6, 1.4), g: -.4, fade: 1, grow: 1 }); } }
  for (const e of ents) if (e.burn > 0 && !e.gone && Math.hypot(e.x - cam.x, e.z - cam.z) < 70) { add(e.x, e.y + 1, e.z, 1.4 * clamp(e.burn, 0, 1)); burnBody(e); } else if (e.type === 'player' && e.tg.fl & 64 && !e.dead) { e.burn = 0; add(e.x, e.y + 1, e.z, 1.4); burnBody({ ...e, burn: 1, yaw: e.yaw, fall: 0 }); }
  for (const e of ents) if (e.type === 'molly') add(e.x, e.y, e.z, .7); if (P.wid === I.MOLOTOV && P.inGame && ammo[P.wid] !== 0 && !(P.reload > 0)) add(cam.x - Math.sin(cam.yaw) * .6, cam.y, cam.z - Math.cos(cam.yaw) * .6, .35);
  crackleSnd(on ? Math.min(.5, w * .09) : 0); motorSnd(on && P.wid === I.MINIGUN ? P.spin || 0 : 0); if (P.wid !== I.MINIGUN || !on) P.spin = Math.max(0, (P.spin || 0) - dt * 1.4);
  burnA = lerp(burnA, burnT > 0 && on ? 1 : 0, 1 - Math.exp(-7 * dt)); const bo = burnA > .02 ? (burnA * (.75 + .25 * Math.sin(now * 13))).toFixed(2) : '0'; if ($('#burn').style.opacity !== bo) $('#burn').style.opacity = bo; flashA = Math.max(0, flashA - dt * (flashA > .7 ? .55 : .42)); const fo = Math.min(1, flashA).toFixed(2); if ($('#nflash').style.opacity !== fo) $('#nflash').style.opacity = fo;
  const sc = on && P.wid && DEF[P.wid].wpn.scope && (P.zoom || 0) > .8 && !(P.reload > 0) && !(THR.go); if ($('#scope').dataset.on !== String(+!!sc)) { $('#scope').dataset.on = +!!sc; $('#scope').style.display = sc ? 'block' : 'none'; $('#cross').style.visibility = sc ? 'hidden' : ''; } nukeTag();
  if (nukeL) { nukeL.t += dt; const t = nukeL.t; if (t < 7) return [nukeL.x, nukeL.y + 4 + Math.min(26, t * 7), nukeL.z, 1500 * Math.exp(-t * .75) * Math.min(1, (7 - t))]; nukeL = null; }
  if (w < .001) { fireP = null; fireV = 0; return null; } const g = [sx / w, sy / w, sz / w]; fireP = fireP ? v3.mix(fireP, g, 1 - Math.exp(-6 * dt)) : g; fireV = lerp(fireV, Math.min(30, 3 + n * 1.3) * Math.min(1, n), 1 - Math.exp(-8 * dt)); return [fireP[0], fireP[1] + .35, fireP[2], fireV * (.88 + .12 * Math.sin(now * 11) * Math.sin(now * 17.3))];
}
function nukeTag() { // countdown above the bomb
  let e = null, d = 90; for (const q of ents) if (q.type === 'nuke') { const l = Math.hypot(q.x - cam.x, q.z - cam.z); if (l < d) { d = l; e = q; } } const p = e && playing() ? project(e.x, e.y + 1.75, e.z) : null, el = $('#ntag'); if (!p) { if (el.style.display !== 'none') el.style.display = 'none'; return; } const s = '☢ ' + Math.max(0, e.fuse).toFixed(1); if (el.textContent !== s) el.textContent = s; el.style.display = 'block'; el.style.transform = `translate(${(p[0] * innerWidth).toFixed(1)}px,${(p[1] * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
}
