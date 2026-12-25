'use strict';
// ---------- Animals, villagers and dropped items ----------
const ents = [];
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const yawTo = (e, x, z) => Math.atan2(-(x - e.x), -(z - e.z));

const deep = (x, y, z) => { x = Math.floor(x); z = Math.floor(z); y = Math.floor(y + .2); for (let q = y; q > y - 4; q--) { const b = getB(x, q, z); if (SOLID[b] || b === B.WATER) return false; } return true; };
function cliff(e) { // does the way ahead drop by more than two blocks? Checked in small steps, so nobody cuts the corner of a hole
  const l = Math.hypot(e.vx, e.vz); if (l < .1) return false; const far = e.hw + .45, u = e.vx / l, v = e.vz / l; for (let d = deep(e.x, e.y, e.z) ? far : .15; d <= far + .01; d += (far - .15) / 3) if (deep(e.x + u * d, e.y, e.z + v * d)) return true; return false;
}
const grassSpot = () => { for (let k = 0; k < 30; k++) { const a = rnd(6.28), r = rnd(80, 30), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, y = surfaceY(x, z); if (y > SEA && Math.hypot(x - P.x, z - P.z) > 20 && getB(x | 0, y - 1, z | 0) === B.GRASS && !SOLID[getB(x | 0, y, z | 0)]) return [x, y + .2, z]; } return null; };
function strayed(e, dt) { // fell into a cave: goes home as soon as nobody can see it. Placed by the player (own) means it may stay
  if (e.own || (e.cavT = (e.cavT ?? rnd(2)) - dt) > 0) return; e.cavT = 2; const y = e.y + e.h * .6; if (lightAt(e.x, y, e.z)[0] > .3 || rockOver(e.x, y, e.z) < 3) { e.cavN = 0; return; } if ((e.cavN = (e.cavN || 0) + 1) < 3) return;
  const o = [P.x, P.y + P.eye, P.z], d = [e.x - o[0], y - o[1], e.z - o[2]], l = Math.hypot(...d); if (l < 5 || (l < 70 && !raycast(o, d.map(v => v / l), l - .6, true))) return;
  const h = e.type === 'villager' ? pairHome(e.ix >> 1) : null, q = h ? [h.dx, GROUND + 1.1, h.dz] : grassSpot(); if (!q) return; [e.x, e.y, e.z] = q; e.vx = e.vy = e.vz = 0; e.cavN = 0; e.next();
}
class Ent {
  constructor(type, x, y, z) { Object.assign(this, { type, x, y, z, vx: 0, vy: 0, vz: 0, yaw: rnd(6.28), hw: .4, h: 1, walk: 0, spd: 0, st: 'idle', stT: rnd(3), hy: 0, hp: 0, wet: 0, wetCol: [1, 1, 1], age: rnd(50) }); }
  phys(dt) {
    buoy(this, dt); const inW_ = this.inWater;
    const ox = this.x, oz = this.z; moveEnt(this, this.vx * dt, this.vy * dt, this.vz * dt); this.spd = lerp(this.spd, Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, .001), .25); this.walk += this.spd * dt * 3.4;
    if (this.wet > 0) { this.wet = Math.max(0, this.wet - dt * .07); if (Math.random() < this.wet * dt * 7) part({ x: this.x + rnd(this.hw, -this.hw), y: this.y + this.h * rnd(.7, .3), z: this.z + rnd(this.hw, -this.hw), s: .05, col: hex(this.wetCol), rgb: this.wetCol, life: 2, paint: 1, small: 1, g: 9, vx: 0 }); }
  }
  steer(x, z, sp, dt) { const y = yawTo(this, x, z); this.yaw += clamp(angDiff(this.yaw, y), -4 * dt, 4 * dt); const k = Math.cos(angDiff(this.yaw, y)) > .3 ? sp : sp * .2; this.vx = -Math.sin(this.yaw) * k; this.vz = -Math.cos(this.yaw) * k; if (this.hitH && this.onGround) this.vy = 7.6; else if (this.hitH && this.inWater) this.vy = 6; if (this.onGround && !this.giant && !this.imm && cliff(this)) { this.vx = this.vz = 0; this.stT -= dt * 5; } }
  halt() { this.vx = this.vz = 0; }
  look(p, dt) { const a = p ? clamp(angDiff(this.yaw, yawTo(this, p.x, p.z)), -1, 1) : 0, b = p ? clamp(Math.atan2((p.y + (p.eye || 1.5)) - (this.y + this.h * .85), Math.hypot(p.x - this.x, p.z - this.z)), -.6, .6) : 0; this.hy = lerp(this.hy, a, 1 - Math.exp(-7 * dt)); this.hp = lerp(this.hp, b, 1 - Math.exp(-7 * dt)); }
  begin() { const L = lightAt(this.x, this.y + this.h * .6, this.z); solidB.sky = L[0]; solidB.blk = L[1]; solidB.tint = this.wet > .02 ? [...this.wetCol, this.wet * .8] : null; }
}

// ---------- animals ----------
const AN = { cow: { hw: .48, h: 1.4, sp: 1.1 }, pig: { hw: .42, h: .95, sp: 1.3 }, sheep: { hw: .44, h: 1.25, sp: 1.15 } };
class Animal extends Ent {
  constructor(type, x, y, z) { super(type, x, y, z); this.model = 1; Object.assign(this, AN[type]); this.skin = this.top = this.bot = ANI[type].col; this.pet = 0; this.happy = 0; this.graze = 0; this.var = Math.random(); }
  update(dt) {
    if (this.dead) return deadUpdate(this, dt); strayed(this, dt); if (this.st === 'panic') return panicA(this, dt);
    this.age += dt; this.stT -= dt; const aimed = P.aim === this; this.petted = aimed && P.petting;
    if (aimed) { this.halt(); this.graze = lerp(this.graze, 0, .2); this.look(P, dt); if (this.stT < .5) this.stT = .5; }
    else if (this.st === 'walk') { this.steer(this.tx, this.tz, this.sp, dt); this.look(null, dt); this.graze *= .9; if (this.stT < 0 || Math.hypot(this.tx - this.x, this.tz - this.z) < .6) this.next(); }
    else { this.halt(); this.graze = lerp(this.graze, this.st === 'graze' ? 1 : 0, 1 - Math.exp(-4 * dt)); this.look(this.st === 'idle' && Math.hypot(P.x - this.x, P.z - this.z) < 5 ? P : null, dt); if (this.stT < 0) this.next(); }
    this.happy = Math.max(0, this.happy - dt * .25); if (Math.random() < dt * .025) SND[this.type](this); this.phys(dt);
  }
  next() {
    const r = Math.random(); if (r < .5) { for (let i = 0; i < 8; i++) { const a = rnd(6.28), d = rnd(9, 3), x = this.x + Math.cos(a) * d, z = this.z + Math.sin(a) * d, y = surfaceY(x, z); if (y > 0 && Math.abs(y - this.y) < 4) { this.st = 'walk'; this.tx = x; this.tz = z; this.stT = 8; return; } } }
    this.st = r < .8 ? 'graze' : 'idle'; this.stT = rnd(6, 2);
  }
  draw() {
    this.begin(); const t = this.type, b = solidB, sw = Math.sin(this.walk) * clamp(this.spd, 0, 1) * .6, br = Math.sin(this.age * 2) * .008, hap = clamp(this.happy, 0, 1);
    let m = root(this); drawWounds(b, m, this, 'torso'); drawWounds(b, m, this, 'legs'); if (hap) m = M4.rz(m, Math.sin(this.age * 9) * .025 * hap);
    const leg = (x, z, h, w, col, foot, s, lay = TX.fur) => { const l = M4.rx(M4.t(m, x, h, z), s); b.box(l, 0, -h / 2, 0, w, h, w, col, lay); b.box(l, 0, -h + .05, -.01, w + .02, .1, w + .03, foot, TX.skin); };
    const eyes = (h, x, y, z, s, white) => { const bl = (this.age % 4.3) < .12 || hap > .3; for (const k of [-1, 1]) { if (bl) b.box(h, k * x, y, z, s * 1.2, s * .25, .02, 0x2a1c18); else { b.box(h, k * x, y, z, s * 1.3, s, .02, white); b.box(h, k * (x - s * .2), y, z - .008, s * .6, s * .9, .02, 0x15100e); } } };
    const g = this.graze, chew = this.st === 'graze' ? Math.sin(this.age * 9) * .012 : 0;
    if (t === 'cow') {
      const c = this.var < .33 ? 0xffffff : this.var < .66 ? 0xc9a58c : 0x8d8d95; for (const [x, z, s] of [[-.27, -.5, sw], [.27, -.5, -sw], [-.27, .5, -sw], [.27, .5, sw]]) leg(x, z, .62, .23, c, 0x3a302b, s, TX.cow);
      b.box(m, 0, .98 + br, 0, .82, .74 + br, 1.38, c, TX.cow); b.box(m, 0, .57, .38, .34, .1, .34, 0xe9b0a8, TX.skin); const tl = M4.rz(M4.rx(M4.t(m, 0, 1.25, .7), -.2), Math.sin(this.age * 2.4) * .3); b.box(tl, 0, -.3, .02, .06, .62, .06, c, TX.cow); b.box(tl, 0, -.64, .02, .11, .16, .11, 0x2c2320, TX.wool);
      let h = M4.rx(M4.ry(M4.t(m, 0, lerp(1.22, .8, g), -.72 - g * .1), this.hy), this.hp - g * .8); if (this.noHead) { stump(b, h, 0, -.02, .05, .3); h = M4.s(h, 0, 0, 0); } else drawWounds(b, h, this, 'head'); b.box(h, 0, .05, -.14, .48, .48, .46, c, TX.cow); b.box(h, 0, -.07 + chew, -.42, .38, .25, .16, 0xe2a79c, TX.skin); for (const k of [-1, 1]) { b.box(h, k * .1, -.03, -.505, .06, .06, .02, 0x7a4a44); b.box(h, k * .24, .32, -.1, .08, .18, .08, 0xe8dfc8, TX.skin); b.box(M4.rz(M4.t(h, k * .32, .14, -.05), k * (-.35 + Math.sin(this.age * 1.7) * .1)), 0, 0, 0, .2, .1, .05, c, TX.cow); } eyes(h, .16, .13, -.372, .085, 0xffffff); this.headY = 1.3;
    } else if (t === 'pig') {
      const c = this.var < .7 ? 0xf0a5a0 : 0xd98f84; for (const [x, z, s] of [[-.2, -.32, sw], [.2, -.32, -sw], [-.2, .36, -sw], [.2, .36, sw]]) leg(x, z, .32, .2, c, 0x8a5650, s, TX.skin);
      b.box(m, 0, .58 + br, .02, .64, .56 + br, 1.02, c, TX.skin); let tl = M4.rx(M4.t(m, 0, .76, .54), Math.sin(this.age * 8) * .2); b.box(tl, 0, 0, .03, .05, .05, .1, c); b.box(tl, .04, .05, .08, .09, .05, .05, c);
      let h = M4.rx(M4.ry(M4.t(m, 0, lerp(.7, .5, g), -.52), this.hy), this.hp - g * .5); if (this.noHead) { stump(b, h, 0, -.02, .05, .3); h = M4.s(h, 0, 0, 0); } else drawWounds(b, h, this, 'head'); b.box(h, 0, .04, -.15, .5, .48, .42, c, TX.skin); b.box(h, 0, -.04 + chew, -.4, .25, .18, .12, 0xe58c88, TX.skin); for (const k of [-1, 1]) { b.box(h, k * .06, -.04 + chew, -.465, .05, .07, .02, 0x7a3c3a); b.box(M4.rx(M4.t(h, k * .19, .29, -.15), .5), 0, 0, 0, .15, .16, .05, 0xe58c88, TX.skin); } eyes(h, .16, .11, -.365, .08, 0xffffff); this.headY = .85;
    } else {
      const w = this.var < .75 ? 0xf6f3ea : this.var < .88 ? 0x57504c : 0xb99b80, f = 0xd9c3b0; for (const [x, z, s] of [[-.22, -.36, sw], [.22, -.36, -sw], [-.22, .38, -sw], [.22, .38, sw]]) { leg(x, z, .5, .18, f, 0x40352f, s, TX.fur); b.box(M4.rx(M4.t(m, x, .5, z), s), 0, -.06, 0, .27, .24, .27, w, TX.wool); }
      b.box(m, 0, .84 + br, .02, .8, .7 + br, 1.12, w, TX.wool); b.box(m, 0, .84, .02, .86, .5, .96, w, TX.wool); b.box(m, 0, .9, .62, .18, .2, .12, w, TX.wool);
      let h = M4.rx(M4.ry(M4.t(m, 0, lerp(1.06, .7, g), -.6), this.hy), this.hp - g * .8); if (this.noHead) { stump(b, h, 0, -.02, .05, .3); h = M4.s(h, 0, 0, 0); } else drawWounds(b, h, this, 'head'); b.box(h, 0, .02, -.16, .36, .4, .42, f, TX.fur); b.box(h, 0, .17, -.06, .44, .24, .36, w, TX.wool); b.box(h, 0, -.09 + chew, -.38, .16, .06, .02, 0x7b5a52); for (const k of [-1, 1]) b.box(M4.rz(M4.t(h, k * .27, .05, -.05), -k * .4), 0, 0, 0, .19, .09, .05, f, TX.fur); eyes(h, .115, .06, -.372, .08, 0xffffff); this.headY = 1.15;
    } solidB.tint = null;
  }
}

// ---------- villagers ----------
const PERS = {
  cheerful: { sp: 1.6, w: { walk: 4, chat: 4, dance: 3, sit: 2, look: 1 }, say: ['What a lovely block of a day!', 'I named that cloud Kevin.', 'High five! ...oh wait, no fingers.', 'Everything is square and I love it.'] },
  grumpy: { sp: 1.2, w: { walk: 4, chat: 2, dance: .4, sit: 3, look: 3 }, say: ['Get off my lawn block.', 'Back in my day dirt was free.', 'The sheep are too fluffy. Suspicious.', 'Hmph. Gravel again.'] },
  lazy: { sp: .8, w: { walk: 2, chat: 2, dance: .5, sit: 5, look: 4 }, say: ['Walking is just slow falling.', 'I will do it tomorrow. Or not.', 'Is it nap o\'clock?', 'Five more minutes...'] },
  goofy: { sp: 1.9, w: { walk: 3, chat: 3, dance: 5, sit: 3, look: 1 }, say: ['I licked a torch. Do not recommend.', 'Watch my signature wiggle!', 'My knees are cubes!', 'Boing boing boing!'] },
  shy: { sp: 1.4, w: { walk: 4, chat: 1, dance: .7, sit: 2, look: 5 }, say: ['Oh! Um. Hi.', 'I like your... everything.', 'I practiced saying hello today.', 'Flowers are easy to talk to.'] }
};
const CHAT = [['Did you see the pig?', 'Which one?', 'The round one.', 'They are all rectangles.'], ['I built a house!', 'With what?', 'Confidence.'], ['Smells like rain.', 'My knee said so too.', 'Your knee always says rain.'], ['Do you ever feel... blocky?', 'Only on weekdays.'], ['The sun is square.', 'Always has been.'], ['Race you to the fountain!', 'I just sat down.', 'You are standing.', 'Emotionally.']];
const MN = ['Bram', 'Otto', 'Hugo', 'Fitz', 'Emil', 'Gus'], FN_ = ['Lotte', 'Mina', 'Greta', 'Ida', 'Wilma', 'Rosa'];
class Villager extends Ent {
  constructor(x, y, z, i) {
    super('villager', x, y, z); this.model = 1; this.hw = .28; this.h = 1.8; this.ix = i; this.fem = i % 2 === 1; this.name = nameIx(i); this.pk = Object.keys(PERS)[i % 5]; this.per = PERS[this.pk];
    this.skin = [0xf0c8a0, 0xd9a066, 0x8d5a3b, 0xffdbb5, 0xb97a4e, 0x6b4430][(i * 5 + 1) % 6]; this.hair = [0x3a2417, 0x9c5a2a, 0xe0b050, 0x1c1a1e, 0xb8b4b0, 0xa8331f][(i * 7 + 2) % 6]; this.top = [0x3f6fb0, 0xb8443c, 0x4d8f54, 0xd9a13b, 0x7d4f9e, 0x2f8f8f, 0xcf6f9a][(i * 3) % 7]; this.bot = [0x3b3f55, 0x5a4632, 0x6e2f3a, 0x2f4a3a][(i * 3 + 1) % 4]; this.acc = i % 4; this.tall = rnd(1.05, .93); this.sq = 0; this.sitK = 0; this.face = 0; this.talk = 0; this.cool = rnd(50, 5); this.jig = 0; if (i >= 20) makeSpecial(this); else if (i >= 12) makeOld(this);
  }
  say(s, t = 2.8) { this.bub = s; this.bubT = t; this.talk = Math.min(t, 1.4); SND.hum(this, this.fem ? 330 : 190); }
  go(st, t) { this.st = st; this.stT = t; this.t0 = 0; }
  next() {
    const w = this.per.w; let r = Math.random() * Object.values(w).reduce((a, b) => a + b); let k; for (k in w) if ((r -= w[k]) < 0) break;
    if (k === 'chat') { const o = ents.find(e => e !== this && e.type === 'villager' && !e.dead && e.st !== 'chat' && e.st !== 'sit' && !BUSY.has(e.st) && Math.hypot(e.x - this.x, e.z - this.z) < 14); if (o) { this.mate = o; o.mate = this; this.go('meet', 9); o.go('wait', 9); return; } k = 'walk'; }
    if (k === 'sit') { if (this.cool > 0) k = 'look'; else { this.cool = rnd(40, 15); return this.go('sit', rnd(9, 5)); } }
    if (k === 'dance') return this.go('dance', rnd(5, 3)); if (k === 'look') return this.go('look', rnd(4, 2));
    for (let i = 0; i < 10; i++) { let x, z; if (Math.random() < .25 && houses.length) { const h = pick(houses); x = h.dx; z = h.dz; if (Math.hypot(x - this.x, z - this.z) < 4) { x = h.x + .5; z = h.z + .5; } } else { const a = rnd(6.28), d = rnd(24, 4); x = CX + Math.cos(a) * d; z = CZ + Math.sin(a) * d; if (surfaceY(x, z) !== GROUND + 1) continue; } this.tx = x; this.tz = z; this.go('walk', 14); return; } this.go('look', 2);
  }
  update(dt) {
    if (this.dead) return deadUpdate(this, dt); if (this.st === 'hurt' || this.st === 'mourn' || this.st === 'beg') return woe(this, dt); if (!this.brave && !this.imm && !this.giant) strayed(this, dt); if (griefTick(this, dt)) return;
    this.age += dt; this.stT -= dt; this.t0 = (this.t0 || 0) + dt; this.cool -= dt; this.talk -= dt; if (this.bubT > 0) this.bubT -= dt; let look = null, sit = 0, face = 0; const dP = Math.hypot(P.x - this.x, P.z - this.z), S_ = this.st;
    if (S_ === 'walk') { this.steer(this.tx, this.tz, this.wsp || this.per.sp, dt); this.doors(); if (this.hitH) this.stT -= dt * 3; if (this.stT < 0 || Math.hypot(this.tx - this.x, this.tz - this.z) < .5) this.next(); }
    else if (S_ === 'flee') { if (P.aim === this && P.wid && dP < 7 && Math.random() < dt * 2.5) this.go('beg', rnd(6, 3)); const w = Math.sin(this.age * 2 + this.tall * 40) * .7, q = yawTo(threat(this), this.x, this.z) + w; this.steer(this.x - Math.sin(q) * 5, this.z - Math.cos(q) * 5, this.old ? 2.5 : 4.6, dt); this.doors(); if (Math.random() < dt * .25) { mutter(this, ['AAAH!', 'HELP!', 'Hah... hah...', 'Run, run, run...']); SND.scream(this); } if (this.stT < 0) this.next(); }
    else if (S_ === 'meet') { const o = this.mate; look = o; this.steer(o.x, o.z, this.per.sp, dt); this.doors(); if (o.mate !== this || (o.st !== 'wait')) this.next(); else if (Math.hypot(o.x - this.x, o.z - this.z) < 1.5) { this.conv = pick(CHAT); this.line = 0; this.go('chat', 99); o.go('chat', 99); o.conv = null; this.lt = 0; } else if (this.stT < 0) { o.go('look', 1); this.next(); } }
    else if (S_ === 'wait') { this.halt(); look = this.mate; if (this.stT < 0) this.next(); }
    else if (S_ === 'chat') { this.halt(); const o = this.mate; look = o; this.yaw += clamp(angDiff(this.yaw, yawTo(this, o.x, o.z)), -3 * dt, 3 * dt); if (o.mate !== this || (o.st !== 'chat')) this.next(); else if (this.conv) { this.lt -= dt; if (this.lt < 0) { if (this.line >= this.conv.length) { this.jig = o.jig = 1; this.go('look', 1.5); o.go('look', 2); } else { (this.line % 2 ? o : this).say(this.conv[this.line++], 2.2); this.lt = 2.3; } } } }
    else if (S_ === 'dance') { this.halt(); this.yaw += Math.sin(this.t0 * 5) * dt * 5; if (this.onGround && Math.sin(this.t0 * 8) > .97) this.vy = 4.2; if (this.stT < 0) this.next(); }
    else if (S_ === 'sit') {
      this.halt(); sit = 1; look = dP < 6 ? P : null; if (Math.random() < dt * .1) this.say(pick(this.per.say)); if (this.stT < 0) this.next();
    } else { this.halt(); if (this.t0 < .1) this.lk = { x: this.x + rnd(6, -6), y: this.y + rnd(2, -3), z: this.z + rnd(6, -6) }; look = dP < 5 ? P : this.lk; if (Math.random() < dt * .12) this.say(pick(this.per.say)); if (this.stT < 0) this.next(); }
    this.jig = Math.max(0, this.jig - dt); if (P.aim === this && S_ !== 'flee' && S_ !== 'sit' && S_ !== 'chat') { this.halt(); look = P; }
    this.look(look, dt); this.sitK = lerp(this.sitK, sit, 1 - Math.exp(-7 * dt)); this.face = lerp(this.face, face, 1 - Math.exp(-4 * dt)); this.phys(dt); if (this.y < 2) { this.x = CX + 5; this.y = GROUND + 2; this.z = CZ + 5; }
  }
  doors() { const fx = Math.floor(this.x - Math.sin(this.yaw) * .7), fz = Math.floor(this.z - Math.cos(this.yaw) * .7), y = Math.floor(this.y + .2); if (getB(fx, y, fz) === B.DOOR && !(meta[idx(fx, y, fz)] & 4)) { toggleDoor(fx, y, fz); autoClose.push({ x: fx, y, z: fz, t: 2.6 }); } }
  talkTo() { this.say(`${pick(this.per.say)}`, 3.5); this.yaw = yawTo(this, P.x, P.z); this.jig = .5; if (this.st === 'walk') this.go('look', 3); }
  // draw() and drawHead() live in rig.js
}

// ---------- dropped items ----------
class Item extends Ent {
  constructor(id, n, x, y, z) { super('item', x, y, z); this.id = id; this.n = n; this.hw = .12; this.h = .24; this.life = 240; this.delay = .4; }
  update(dt) { this.age += dt; this.life -= dt; this.delay -= dt; const f = Math.exp(-(this.onGround ? 8 : 1) * dt); this.vx *= f; this.vz *= f; const d = Math.hypot(P.x - this.x, P.y + .6 - this.y, P.z - this.z); if (this.delay < 0 && !P.dead && d < 2.3 && roomFor(this.id)) { this.vx = (P.x - this.x) * 7; this.vz = (P.z - this.z) * 7; if (d < 1.1) { const left = give(this.id, this.n); if (left < this.n) SND.pop(); this.n = left; if (!left) this.life = 0; } } this.phys(dt); return this.life > 0 && this.y > -5; }
  draw() { this.begin(); const big = this.id === I.BROWNIE, m = M4.ry(M4.t(M4.id(), this.x, this.y + (big ? .1 : .2 + Math.sin(this.age * 2.5) * .06), this.z), big ? this.yaw : this.age * 1.5); drawItem(solidB, m, this.id, big ? .42 : .26); }
}
function drawItem(b, m, id, s) {
  const d = DEF[id]; if (d.wpn) return drawWpn(b, m, d.wpn, s * 3); if (d.egg) return drawEgg(b, m, d.egg, s); if (id === I.BROWNIE) { b.box(m, 0, 0, 0, s, s * .4, s * .62, 0x6b3d1e, TX.wool); b.box(m, 0, s * .22, 0, s * .94, s * .08, s * .56, 0x3c1f10, TX.skin); for (const [x, z] of [[-.3, .1], [.05, -.15], [.28, .12]]) b.box(m, x * s, s * .27, z * s, s * .1, s * .06, s * .1, 0xf0dcb0); }
  else if (id === B.TORCH) { b.box(m, 0, 0, 0, s * .22, s * 1.1, s * .22, 0x9a7044, TX.cloth); b.box(m, 0, s * .62, 0, s * .26, s * .24, s * .26, 0xffc858, TX.plain, 1.2); }
  else if (d.flat !== undefined) b.box(m, 0, 0, 0, s * 1.2, s * 1.2, .02, 0xffffff, d.flat);
  else { const T = d.tex; if (T.length) { b.box(m, 0, 0, 0, s, s, s, 0xffffff, T[0]); b.box(m, 0, s * .5, 0, s * .998, .004, s * .998, 0xffffff, T[1]); } else b.box(m, 0, 0, 0, s, s, s, 0xffffff, T); }
}
function dropItem(id, n, x, y, z, v, delay = .4) { if (!id) return; const e = new Item(id, n, x, y, z); [e.vx, e.vy, e.vz] = v || [rnd(1, -1), 2.5, rnd(1, -1)]; e.delay = delay; ents.push(e); return e; }
function populate() {
  ents.length = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, r = 8 + (i % 3) * 2; ents.push(new Villager(CX + Math.cos(a) * r, GROUND + 1.1, CZ + Math.sin(a) * r, i)); } folkIn();
  const T = ['cow', 'pig', 'sheep']; for (let i = 0, n = 0; i < 3000 && n < 54; i++) { const near = n < 12, a = rnd(6.28), r = near ? rnd(46, 28) : rnd(125, 40), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, y = surfaceY(x, z); if (y < SEA + 1 || getB(x | 0, y - 1, z | 0) !== B.GRASS || SOLID[getB(x | 0, y, z | 0)]) continue; const t = T[(n / (near ? 1 : 3) | 0) % 3]; for (let k = 0; k < (near ? 1 : 3); k++, n++) ents.push(new Animal(t, x + rnd(2, -2) * +!near, y + 1.5, z + rnd(2, -2) * +!near)); }
}
