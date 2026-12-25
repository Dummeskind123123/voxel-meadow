'use strict';
// ---------- Families and old people: children with their parents, grandparents, benches, a normal day ----------
// Children can not be hurt: nothing hits them, and as soon as there is any danger they run home and stay inside.
const FOLKN = 18, OLDM = ['Karl', 'Heinz', 'Walter'], OLDF = ['Erna', 'Hilde', 'Gerda'], isTalk = e => e.type === 'villager' || e.type === 'kid';
const nameIx = i => i >= 12 ? (i % 2 ? 'Grandma ' + OLDF[((i - 12) >> 1) % 3] : 'Grandpa ' + OLDM[((i - 12) >> 1) % 3]) : (i % 2 ? FN_ : MN)[(i >> 1) % 6];
const OLDSAY = {
  wise: ['The best block is the one you sit on.', 'Slow down. The village is not running away.', 'I planted that tree. It was a cube back then too.'], dreamy: ['The clouds were rounder in my day.', 'I danced on this very square once.', 'Mmh. Smells like fresh bread.'],
  grumpy: ['My back! And it is only morning.', 'In my day we walked. Uphill. Both ways.', 'Who moved my bench?'], cosy: ['Have you eaten? You look thin.', 'I am knitting you a scarf. A square one.', 'Put a jacket on, dear.'],
  sly: ['I let them win at cards. Sometimes.', 'I am not asleep, I am listening.', 'Do not tell Hilde about the cake.'], chatty: ['Did I tell you about my knee?', 'You will not believe who waved at me today.', 'Lovely weather for a little walk.']
};
const OLDLOOK = [ // one entry per old person
  { pk: 'wise', acc: 5, bald: 1, top: 0x6b5a48, bot: 0x3a3630, glass: 1 }, { pk: 'cosy', acc: 4, top: 0x7a5a86, shawl: 0xc9b6d6, glass: 1 }, { pk: 'grumpy', acc: 2, top: 0x55694f, bot: 0x4a3b2c },
  { pk: 'chatty', acc: 6, top: 0x4f6f86, shawl: 0xe3d3b4 }, { pk: 'sly', acc: 5, bald: 1, top: 0x7a4a3c, bot: 0x2f3340 }, { pk: 'dreamy', acc: 4, top: 0x9a5f66, shawl: 0x8fa58a, glass: 1 }];
function makeOld(v) { const q = OLDLOOK[(v.ix - 12) % 6]; Object.assign(v, { old: 1, bald: 0, glass: 0, shawl: 0 }, q); v.hair = [0xdedbd5, 0xc2beb8, 0xece9e4][v.ix % 3]; v.per = { sp: .78, w: { look: 1 }, say: OLDSAY[q.pk] }; v.tall = rnd(.97, .91); if (!v.fem) v.cane = 1; else v.cane = v.ix === 15 ? 1 : 0; }
const pairHome = p => houses.length ? houses[[0, 1, 2, 3, 4, 5, 6, 7, 0][p] ?? 0] : { x: CX, z: CZ, dx: CX, dz: CZ + 6 };
const KIDS = [{ n: 'Tim', p: 0, s: .62, y: 8 }, { n: 'Mia', p: 0, f: 1, s: .52, y: 5 }, { n: 'Leo', p: 1, s: .66, y: 9 }, { n: 'Emma', p: 2, f: 1, s: .62, y: 8 }, { n: 'Ben', p: 2, s: .53, y: 5 }, { n: 'Lena', p: 4, f: 1, s: .57, y: 6 }];
const GRAN = { 0: 8, 1: 6, 2: 7 }; // which old couple belongs to which family
const KSAY = ['I can jump one whole block!', 'I am the fastest in the village!', 'My shoes are new!', 'Do you want to play tag?', 'I counted eleven sheep today.', 'Grandpa says the moon is made of quartz.'];
const ASK = [['Why is the sun square?', 'So it does not roll away.'], ['Can we keep the sheep?', 'The sheep already has a home, sweetie.'], ['Are we there yet?', 'We are just going for a walk.'], ['I am hungry!', 'We just had breakfast.'], ['Look, a flower!', 'Pretty! Leave some for the others.'], ['Can I stay up late today?', 'Nice try.'], ['Carry me!', 'You are getting too big for that.'], ['Can I splash in the fountain?', 'Only with your feet.'], ['I love you!', 'I love you too, little one.']];
const PSAY = ['Not too far, please!', 'Who wants an apple later?', 'They grow so fast.', 'Careful on the stones!', 'Five more minutes, then we go on.'];
const STORY = [['When I was little, this village had only one house.', 'We all slept in it. Even the pig.', 'One night the pig ate the door.', 'So we built seven more houses.', 'And that is why every house has a door today.'], ['I once met a fish as big as the fountain.', 'It looked at me. I looked at it.', 'Then it asked me what time it was.', 'I said: a quarter past noon.', 'It said thank you and swam away.'], ['Your dad once got stuck in a tree for a whole day.', 'We threw him apples.', 'He did not catch a single one.', 'In the evening he simply jumped down.', 'The tree was only two blocks high.']];

// ---------- danger ----------
let alarmT = -99, calmT = -9, calmV = true, storyT = 0;
function alarm(x, z, r = 32) { if (Math.hypot(x - CX, z - CZ) < r + 40 || ents.some(e => e.kid && !e.hid && Math.hypot(e.x - x, e.z - z) < r + 25)) { alarmT = now + 70; calmV = false; calmT = now + .5; } }
const calm = () => { if (now > calmT || calmT > now + 1) { calmT = now + .5; calmV = now > alarmT && !ents.some(e => e.type === 'gib' || (e.type === 'villager' && (e.dead || e.st === 'hurt' || e.st === 'flee'))); } return calmV; };
const kidTime = () => { const h = clockH(worldT); return h > 7 && h < 19.5 && wx.rain < .5; };

// ---------- benches around the fountain ----------
const BENCH = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, c]) => { const x = CX + .5 + a * 4.1, z = CZ + .5 + c * 4.1; return { x, z, yaw: yawTo({ x, z }, CX + .5, CZ + .5) }; });
const benchOk = b => SOLID[getB(Math.floor(b.x), GROUND, Math.floor(b.z))] && !SOLID[getB(Math.floor(b.x), GROUND + 1, Math.floor(b.z))];
const seatPos = i => { const b = BENCH[i >> 1], s = i & 1 ? .42 : -.42; return { x: b.x + Math.cos(b.yaw) * s, z: b.z - Math.sin(b.yaw) * s, yaw: b.yaw }; };
const seatFree = i => benchOk(BENCH[i >> 1]) && !ents.some(e => e.seatI === i && (e.st === 'toseat' || e.st === 'seat'));
function drawBenches() {
  const b = solidB; b.tint = null; for (const q of BENCH) { if (Math.hypot(q.x - cam.x, q.z - cam.z) > 90 || !benchOk(q)) continue; const L = lightAt(q.x, GROUND + 1.6, q.z), m = M4.ry(M4.t(M4.id(), q.x, GROUND + 1, q.z), q.yaw); b.sky = L[0]; b.blk = L[1];
    for (const z of [-.16, 0, .16]) b.box(m, 0, .31, z + .02, 1.8, .05, .14, 0x9a6b3e, TX.cloth); for (const y of [.52, .7]) b.box(M4.rx(M4.t(m, 0, y, .27), -.14), 0, 0, 0, 1.8, .13, .045, 0x8d6036, TX.cloth); for (const k of [-1, 1]) { b.box(m, k * .78, .15, -.1, .07, .3, .07, 0x2b2c30); b.box(m, k * .78, .15, .16, .07, .3, .07, 0x2b2c30); b.box(M4.rx(M4.t(m, k * .78, .52, .29), -.14), 0, 0, 0, .06, .5, .05, 0x2b2c30); b.box(m, k * .84, .5, .02, .06, .05, .42, 0x2b2c30); } }
}

// ---------- poses (drawn the same way for friends) ----------
const POSE = {
  cane: (T, v) => { T.bend = .24; T.hand = [null, [.36, .98 + Math.max(0, Math.sin(v.walk)) * .04 * Math.min(1, v.spd), -.24 - Math.sin(v.walk) * .1 * Math.min(1, v.spd)]]; }, stoop: T => { T.bend = .2; T.hand = [[-.07, .98, -.25], [.07, .97, -.26]]; }, arm: T => { T.bend = .18; T.hand = [null, [.42, 1.02, -.14]]; },
  seat: (T, v) => { T.n = [1.4, 1.42]; T.bend = v.old ? .14 : .02; T.hand = [[-.13, .9, -.3], [.12, .9, -.31]]; }, sleep: (T, v) => { POSE.seat(T, v); T.bend = .3 + Math.sin(v.age * 1.1) * .03; T.face = 'closed'; T.gaze = { l: [0, .7, -.7] }; }, tale: (T, v) => { POSE.seat(T, v); T.face = 'happy'; const s = v.age * 1.6; T.hand = [[-.34, 1.2 + Math.sin(s) * .16, -.36], [.34, 1.2 + Math.cos(s * 1.2) * .16, -.36]]; },
  feed: (T, v) => { T.bend = .26; T.hand = [[-.1, 1, -.28], [.2 + Math.sin(v.age * 3) * .14, 1.05 + Math.max(0, Math.sin(v.age * 3)) * .12, -.4]]; T.gaze = { l: [.2, .2, -1.4] }; T.face = 'happy'; },
  h1: T => { T.face = 'happy'; T.hand = [null, [.43, .87, -.05]]; }, 'h-1': T => { T.face = 'happy'; T.hand = [[-.43, .87, -.05], null]; }, h2: T => { T.face = 'happy'; T.hand = [[-.43, .87, -.05], [.43, .87, -.05]]; },
  k1: T => { T.face = 'happy'; T.hand = [null, [.52, 1.44, -.04]]; }, 'k-1': T => { T.face = 'happy'; T.hand = [[-.52, 1.44, -.04], null]; }, k2: T => { T.face = 'happy'; T.hand = [[-.52, 1.44, -.04], [.52, 1.44, -.04]]; },
  play: T => { T.face = 'happy'; }, run: T => { T.face = 'shock'; }, listen: (T, v) => { T.n = [.5, .75]; T.bend = .16; T.hand = [[-.12, .98, -.3], [.12, .98, -.3]]; T.face = v.age % 9 < 6 ? 'happy' : 'neutral'; }, peek: T => { T.h = [.9, .9]; T.n = [.66, .66]; T.bend = .4; T.hand = [null, [.12, .8, -.5]]; T.gaze = { l: [0, .2, -.9] }; T.face = 'happy'; }
};
const poseOf = v => { const f = v.po && !v.dead && POSE[v.po]; if (!f) return null; const T = T0(); T.rate = 7; f(T, v); return T; };
const seatTick = v => { v.seat = lerp(v.seat || 0, v.po === 'seat' || v.po === 'tale' || v.po === 'sleep' ? .26 : 0, .12); };
function poTick(v) {
  const s = v.st, r = now - (v.hr ?? -9) < .2, l = now - (v.hl ?? -9) < .2; v.wsp = (r || l) && !v.old ? 1.15 : 0;
  v.po = v.dead || s === 'hurt' || s === 'mourn' || s === 'beg' || s === 'flee' || s === 'dance' || s === 'sit' ? '' : s === 'seat' ? (v.tl ? 'tale' : 'seat') : s === 'rest' ? 'sleep' : s === 'feed' ? 'feed' : r && l ? 'h2' : r ? 'h1' : l ? 'h-1' : v.old ? (s === 'with' && v.near ? 'arm' : v.cane ? 'cane' : 'stoop') : ''; seatTick(v);
}
function oldFace(v, b, H_, dk) { // wrinkles, glasses, moustache
  const X = TX.skin; for (const k of [-1, 1]) { b.box(H_, k * .1, .208, -.2035, .1, .007, .006, dk, X); b.box(H_, k * .115, .192, -.2035, .07, .006, .006, dk, X); b.box(H_, k * .135, .11, -.2035, .008, .08, .006, dk, X); if (v.glass) { for (const [x, y, w, h] of [[0, .062, .15, .014], [0, -.062, .15, .014], [-.07, 0, .014, .12], [.07, 0, .014, .12]]) b.box(H_, k * .1 + x, .27 + y, -.228, w, h, .014, 0x4a3a20, TX.plain); b.box(H_, k * .213, .285, -.11, .012, .014, .23, 0x4a3a20, TX.plain); } }
  if (v.glass) b.box(H_, 0, .285, -.23, .06, .014, .014, 0x4a3a20, TX.plain); for (const y of [.395, .415]) b.box(H_, 0, y, -.2025, .24, .006, .006, dk, X); if (v.bald) for (const k of [-1, 1]) b.box(H_, k * .212, .27, .06, .03, .16, .24, v.hair, TX.fur);
}
function folkExtra(v) { // shawl, walking stick, armchair, bread crumbs
  const b = solidB; v.begin(); b.tint = null; if (v.shawl && !v.noHead && !voxOf(v, 'torso', 0)) { b.box(v.mu, 0, 1.28, 0, .52, .14, .34, v.shawl, TX.wool); b.box(v.mu, 0, 1.17, .02, .5, .12, .31, v.shawl, TX.wool); b.box(M4.rz(M4.t(v.mu, 0, 1.1, -.15), .7), 0, 0, 0, .17, .17, .03, v.shawl, TX.wool); }
  if (v.po === 'cane' && v.rig) { const a = v.rig.find(q => q.p === 'arm1' && q.s === 1); if (a) { const h = xf(a.m, [0, -.31, -.02]), H_ = h[1] - v.y; if (H_ > .2) { const m = M4.t(M4.id(), h[0], v.y, h[2]); b.box(m, 0, H_ / 2, 0, .034, H_, .034, 0x5a3820, TX.cloth); b.box(M4.ry(m, v.yaw), 0, H_ + .02, .02, .042, .042, .17, 0x6e4628, TX.cloth); } } }
  if (v.po === 'sleep') { const m = M4.ry(M4.t(M4.id(), v.x, v.y, v.z), v.yaw), c = 0x7d3f36; b.box(m, 0, .16, .02, .7, .3, .62, c, TX.wool); b.box(m, 0, .55, .36, .7, .85, .14, c, TX.wool); for (const k of [-1, 1]) b.box(m, k * .36, .32, .02, .12, .5, .62, 0x6c342c, TX.wool); }
  if (v.po === 'feed' && Math.random() < .12) { const f = [-Math.sin(v.yaw), -Math.cos(v.yaw)]; part({ x: v.x + f[0] * .5, y: v.y + 1, z: v.z + f[1] * .5, vx: f[0] * rnd(1.6, .5) + rnd(.5, -.5), vy: rnd(1.2, .4), vz: f[1] * rnd(1.6, .5) + rnd(.5, -.5), s: .035, col: pick([0xe8c886, 0xc79a55]), life: 5, hit: 1 }); }
}
{ const _d = Villager.prototype.draw; Villager.prototype.draw = function () { _d.call(this); if (this.old && this.mu) folkExtra(this); }; }

// ---------- moving together ----------
const beside = (g, lat, back) => ({ x: g.x + Math.cos(g.yaw) * lat + Math.sin(g.yaw) * back, z: g.z - Math.sin(g.yaw) * lat + Math.cos(g.yaw) * back });
function follow(v, g, lat, back, dt, max) { // walk next to someone, true when close enough to hold hands
  let q = beside(g, lat, back), tight = houses.some(h => Math.hypot(h.dx - g.x, h.dz - g.z) < 2.2 || Math.hypot(h.x + .5 - g.x, h.z + .5 - g.z) < 4.2); if (tight || SOLID[getB(Math.floor(q.x), Math.floor(v.y + .2), Math.floor(q.z))]) { q = beside(g, lat * .15, .8 + Math.abs(lat) * .5); tight = true; }
  const d = Math.hypot(q.x - v.x, q.z - v.z); if (d < .55) { v.vx = g.vx + (q.x - v.x) * 5; v.vz = g.vz + (q.z - v.z) * 5; v.yaw += clamp(angDiff(v.yaw, g.yaw), -6 * dt, 6 * dt); if (v.hitH && v.onGround) v.vy = 7.6; } else v.steer(q.x, q.z, Math.min(max, 1 + d * 1.4), dt); v.doors(); if (d > 13) { v.lag = (v.lag || 0) + dt; if (v.lag > 9) { v.lag = 0; v.x = g.x; v.y = g.y + .1; v.z = g.z; } } else v.lag = 0; return d < .55 && !tight;
}
function walkHome(v, h, sp, dt) { // to the door first, then inside
  const c = [h.x + .5, h.z + .5], l = Math.hypot(c[0] - v.x, c[1] - v.z); if (l < 1) return true; if (l < 5.2 && (Math.abs(v.x - h.dx) < .7 || Math.abs(v.z - h.dz) < .7 || l < 3)) v.inD = 1; else if (l > 7) v.inD = 0; if (!v.inD && Math.hypot(h.dx - v.x, h.dz - v.z) < .7) v.inD = 1; v.steer(...(v.inD ? c : [h.dx, h.dz]), sp, dt); v.doors(); return false;
}
const partner = v => ents.find(e => e.type === 'villager' && e.ix === (v.ix ^ 1) && !e.dead), idle = e => e && !['hurt', 'mourn', 'beg', 'flee', 'chat', 'meet', 'wait', 'with', 'seat', 'toseat', 'rest', 'gohome'].includes(e.st);
const strollTo = (v, r0, r1, t) => { for (let i = 0; i < 14; i++) { const a = rnd(6.28), d = rnd(r1, r0), x = CX + .5 + Math.cos(a) * d, z = CZ + .5 + Math.sin(a) * d; if (surfaceY(x, z) !== GROUND + 1 || houses.some(h => Math.hypot(h.x - x, h.z - z) < 7)) continue; v.tx = x; v.tz = z; v.go('walk', t); return true; } return false; };
function takeSeat(v, t) { const o = partner(v), l = [...Array(8).keys()].filter(seatFree); if (!l.length) return false; const w = o && (o.st === 'seat' || o.st === 'toseat') ? l.find(i => i === (o.seatI ^ 1)) : undefined; v.seatI = w ?? pick(l); v.seatT = t; v.tl = null; v.go('toseat', 30); if (w === undefined && idle(o) && Math.hypot(o.x - v.x, o.z - v.z) < 16 && seatFree(v.seatI ^ 1) && Math.random() < .7) { o.seatI = v.seatI ^ 1; o.seatT = t; o.tl = null; o.go('toseat', 30); } return true; }

// ---------- what people decide to do ----------
const kidsOf = v => ents.filter(e => e.kid && e.p === v.ix >> 1), leads = v => v.ix < 12 && !v.old && ((days + (v.ix >> 1)) & 1) === (v.ix & 1) || !idle(partner(v));
function oldNext(v) {
  const h = clockH(worldT), H_ = pairHome(v.ix >> 1); if (h < 6.7 || h >= 20 || wx.rain > .5) { if (Math.hypot(H_.x + .5 - v.x, H_.z + .5 - v.z) < 2.2) return v.go('rest', rnd(60, 30)); v.inD = 0; return v.go('gohome', 70); }
  const o = partner(v), r = Math.random(); if (r < .36 && strollTo(v, 4, 17, 34)) { if (idle(o) && Math.hypot(o.x - v.x, o.z - v.z) < 15 && Math.random() < .75) o.go('with', 36); return; } if (r < .74 && takeSeat(v, rnd(55, 28))) return; if (r < .86) return v.go('feed', rnd(12, 7));
  const m = ents.find(e => e !== v && e.type === 'villager' && !e.dead && idle(e) && Math.hypot(e.x - v.x, e.z - v.z) < 9); if (m) { v.mate = m; m.mate = v; v.go('meet', 14); m.go('wait', 14); return; } v.go('look', rnd(5, 3));
}
function famNext(v) { // the parent who looks after the children today
  const K = kidsOf(v); if (!K.length || !calm() || !kidTime()) return false; const H_ = pairHome(v.ix >> 1), out = K.filter(k => !k.hid), r = Math.random();
  if (!out.length) { if (r < .7 && Math.hypot(H_.dx - v.x, H_.dz - v.z) > 3) { v.tx = H_.dx; v.tz = H_.dz; v.go('walk', 24); return true; } return false; }
  if (r < .56 && strollTo(v, 5, 22, 30)) { const o = partner(v); if (idle(o) && Math.hypot(o.x - v.x, o.z - v.z) < 24 && Math.random() < .65) o.go('with', 32); return true; } if (r < .88 && takeSeat(v, rnd(34, 18))) { v.bubT = 0; return true; } return false;
}
const FST = {
  with(v, dt) { const g = partner(v); if (!g || g.st !== 'walk' || v.stT < 0) { v.near = 0; v.next(); return; } const k = v.old ? null : kidsOf(v).find(e => e.po && e.lat > 0 && !e.hid), c = follow(v, g, v.old ? -.5 : k ? 1.42 : .62, 0, dt, v.old ? 1.7 : 2.6); v.near = c && g.spd > .15 ? 1 : 0; v.lk = v.near && v.age % 7 < 2 ? g : null; },
  toseat(v, dt) { const s = seatPos(v.seatI), f = { x: s.x - Math.sin(s.yaw) * .55, z: s.z - Math.cos(s.yaw) * .55 }, l = Math.hypot(f.x - v.x, f.z - v.z); if (v.stT < 0 || !benchOk(BENCH[v.seatI >> 1])) { v.seatI = -1; v.next(); return; } if (l < .4) { v.go('seat', v.seatT); v.say1 = rnd(9, 3); } else v.steer(f.x, f.z, v.per.sp, dt); v.lk = null; },
  seat(v, dt) {
    const s = seatPos(v.seatI); v.vx = clamp((s.x - v.x) * 5, -2, 2); v.vz = clamp((s.z - v.z) * 5, -2, 2); v.yaw += clamp(angDiff(v.yaw, s.yaw), -5 * dt, 5 * dt); if (v.t0 % 6 < dt) v.lk = Math.random() < .5 ? { x: v.x + rnd(6, -6), y: v.y, z: v.z + rnd(6, -6) } : partner(v); if (!benchOk(BENCH[v.seatI >> 1])) { v.next(); return; }
    if (v.tl) { v.ts -= dt; if (v.ts < 0) { if (v.ti >= v.tl.length) { v.tl = null; storyT = now + rnd(200, 110); for (const k of ents) if (k.kid && k.st === 'listen') { k.say(pick(['Again! Again!', 'Is that true?', 'You are the best!'])); break; } } else { v.say(v.tl[v.ti++], 3.6); v.ts = 4.4; } } if (v.stT < 6) v.stT = 6; return; }
    if (v.old && now > storyT && v.t0 > 3 && calm() && ents.some(k => k.kid && !k.hid && Math.hypot(k.x - v.x, k.z - v.z) < 22) && !ents.some(e => e.tl)) { v.tl = pick(STORY); v.ti = 0; v.ts = 6; v.say('Come here, children! Story time!', 3.5); return; }
    v.say1 -= dt; if (v.say1 < 0) { v.say1 = rnd(24, 11); v.say(pick(v.old ? v.per.say : kidsOf(v).some(k => !k.hid) ? PSAY : v.per.say)); } if (v.stT < 0 || (v.old && clockH(worldT) >= 20)) { v.seatI = -1; v.next(); }
  },
  feed(v, dt) { v.halt(); v.lk = null; if (v.stT < 0) v.next(); },
  gohome(v, dt) { v.lk = null; if (walkHome(v, pairHome(v.ix >> 1), v.per.sp * 1.15, dt)) v.go('rest', rnd(60, 30)); else if (v.stT < 0) { const h = pairHome(v.ix >> 1); if (Math.hypot(P.x - v.x, P.z - v.z) > 22) { v.x = h.x + .5; v.y = GROUND + 1.1; v.z = h.z + .5; } v.stT = 40; } },
  rest(v, dt) { v.halt(); v.lk = null; if (Math.random() < dt * .06) v.say('Zzz...', 3); if (v.stT < 0) v.next(); }
};
{
  const _n = Villager.prototype.next, _u = Villager.prototype.update;
  Villager.prototype.next = function () { this.near = 0; this.lk = null; if (this.old) return oldNext(this); if (this.ix < 12 && leads(this) && famNext(this)) return; _n.call(this); };
  Villager.prototype.update = function (dt) {
    const f = !this.dead && FST[this.st]; if (!f) { const r = _u.call(this, dt); poTick(this); return r; } if (griefTick(this, dt)) { poTick(this); return; }
    this.age += dt; this.stT -= dt; this.t0 = (this.t0 || 0) + dt; this.cool -= dt; this.talk -= dt; if (this.bubT > 0) this.bubT -= dt; this.jig = Math.max(0, this.jig - dt); f(this, dt); const aim = P.aim === this && this.st !== 'rest';
    this.look(aim ? P : this.lk, dt); this.sitK = lerp(this.sitK, this.st === 'seat' || this.st === 'rest' ? 1 : 0, 1 - Math.exp(-6 * dt)); this.phys(dt); poTick(this);
  };
}

// ---------- children ----------
const TAG = { it: null, t: 0 };
class Kid extends Villager {
  constructor(i) {
    const q = KIDS[clamp(i | 0, 0, KIDS.length - 1)], H_ = pairHome(q.p); super(H_.x + .5, GROUND + 1.1, H_.z + .5, q.p * 2 + (q.f ? 1 : 0)); if (this.hair === 0xb8b4b0) this.hair = 0x5a3a22;
    Object.assign(this, { type: 'kid', kid: 1, kn_: i, p: q.p, name: q.n, pk: `${q.y} years old`, tall: q.s, h: q.s * 1.95, hw: .2, acc: q.f ? 5 : 4, top: [0xe8b23a, 0xe57a8f, 0x4fa3d8, 0x9a6fd0, 0x66b85a, 0xf08a4a][i % 6], bot: [0x3f5a8a, 0x6a4a8a, 0x6a5238][i % 3], per: { sp: 1.3, w: {}, say: KSAY }, home: H_, hid: 1, model: 0, wake: rnd(6, 1), lat: 0, mode: 'play', askT: rnd(20, 6), po: 'play' });
  }
  say(s, t = 2.6) { this.bub = s; this.bubT = t; this.talk = Math.min(t, 1.3); SND.hum(this, this.fem ? 520 : 470); }
  hide() { this.hid = 1; this.model = 0; this.bubT = 0; this.runT = 0; this.st = 'home'; this.x = this.home.x + .5; this.y = GROUND + 1.1; this.z = this.home.z + .5; this.halt(); this.wake = rnd(9, 2); }
  come() { this.hid = 0; this.model = 1; this.st = 'play'; this.mode = 'play'; this.stT = 0; this.inD = 1; }
  guard() { // the grown-up who is looking after this child right now
    if (this.gT > now && this.gT < now + 1 && this.g_ && !this.g_.dead) return this.g_; this.gT = now + .6; const ok = e => e.type === 'villager' && !e.dead && !['hurt', 'mourn', 'beg', 'flee'].includes(e.st), l = ents.filter(e => ok(e) && e.ix >> 1 === this.p); return this.g_ = l.find(e => ((days + this.p) & 1) === (e.ix & 1)) || l[0] || ents.find(e => ok(e) && e.ix >> 1 === GRAN[this.p]) || null;
  }
  update(dt) {
    this.age += dt; this.stT -= dt; this.talk -= dt; if (this.bubT > 0) this.bubT -= dt; this.jig = Math.max(0, this.jig - dt); const safe = calm(), day = kidTime(), g = this.guard(); let sit = 0, kn = 0, look = null;
    if (this.hid) { if (day && safe && g && (this.wake -= dt) < 0 && Math.hypot(g.x - this.home.dx, g.z - this.home.dz) < 12) this.come(); return; }
    if (!safe || !day || !g) { this.st = safe ? 'bed' : 'run'; this.po = safe ? 'play' : 'run'; this.runT = (this.runT || 0) + dt; if (walkHome(this, this.home, safe ? 1.9 : 5, dt) || this.runT > (safe ? 45 : 7)) { this.hide(); return; } }
    else {
      this.runT = 0; const T_ = ents.find(e => e.tl && e.old && Math.hypot(e.x - this.x, e.z - this.z) < 24), mates = ents.filter(e => e.kid && !e.hid && e.p === this.p), me = mates.indexOf(this); this.lat = me % 2 ? -.7 : .7;
      if (T_ && g.st !== 'walk') { // sit in front of the storyteller
        const all = ents.filter(e => e.kid && !e.hid), i = all.indexOf(this), a = BENCH[T_.seatI >> 1], q = a && beside({ ...a, yaw: a.yaw }, (i - (all.length - 1) / 2) * .62, -1.5 - (i % 2) * .35), l = q ? Math.hypot(q.x - this.x, q.z - this.z) : 9; this.st = 'listen'; if (l > .35 && !(l < .7 && this.sitK > .5)) { this.po = 'play'; if (q) this.steer(q.x, q.z, 2.8, dt); } else { this.halt(); sit = 1; this.po = 'listen'; look = T_; this.yaw += clamp(angDiff(this.yaw, yawTo(this, T_.x, T_.z)), -5 * dt, 5 * dt); if (Math.random() < dt * .05) this.say(pick(['And then?', 'Whoa!', 'No way!', 'Hihi!'])); }
      } else if (g.st === 'walk') { // hand in hand
        this.st = 'follow'; const c = follow(this, g, this.lat, 0, dt, 3.4), o = ents.find(e => e.type === 'villager' && e.st === 'with' && e.near && e.ix === (g.ix ^ 1) && !e.old); this.po = 'play'; if (c) { const r = this.lat > 0; g[r ? 'hr' : 'hl'] = now; this.po = r ? 'k-1' : 'k1'; if (r && o) { o.hl = now; this.po = 'k2'; } } this.talkTime(g, dt); look = this.bubT > 0 ? g : null;
      } else [look, kn] = this.play(g, dt);
    }
    if (this.rep && (this.rep.t -= dt) < 0) { if (g && !g.dead && g.bubT <= 0 && !g.T) g.say(this.rep.s); this.rep = null; }
    this.look(P.aim === this ? P : look, dt); this.sitK = lerp(this.sitK, sit, 1 - Math.exp(-7 * dt)); this.kn = lerp(this.kn || 0, kn, 1 - Math.exp(-8 * dt)); this.phys(dt); if (this.y < 2) this.hide();
  }
  talkTime(g, dt) { if ((this.askT -= dt) < 0 && !g.T) { this.askT = rnd(34, 16); const [a, b] = pick(ASK); this.say(a); this.rep = { t: 2.5, s: b }; } }
  play(g, dt) {
    const near = ents.filter(e => e.kid && !e.hid && e !== this && Math.hypot(e.x - this.x, e.z - this.z) < 22), dg = Math.hypot(g.x - this.x, g.z - this.z); let look = null, kn = 0; this.po = 'play'; this.st = 'play'; this.talkTime(g, dt);
    if (this.stT < 0) { const r = Math.random(); this.mode = near.length && r < .55 ? 'tag' : r < .75 ? 'explore' : r < .88 ? 'hop' : 'near'; this.stT = this.mode === 'tag' ? rnd(22, 12) : rnd(7, 4); if (this.mode === 'tag') for (const k of near) if (k.st === 'play' && k.mode !== 'tag') { k.mode = 'tag'; k.stT = this.stT; } const a = rnd(6.28), d = rnd(5, 1.5); this.tx = g.x + Math.cos(a) * d; this.tz = g.z + Math.sin(a) * d; if (houses.some(h => Math.hypot(h.x - this.tx, h.z - this.tz) < 6)) { this.tx = g.x; this.tz = g.z + 1; } }
    if (dg > 15 && this.mode !== 'tag') { this.steer(g.x, g.z, 3.3, dt); this.doors(); return [null, 0]; }
    if (this.mode === 'tag') {
      const T_ = near.filter(k => k.mode === 'tag' && k.st === 'play'); if (!T_.length) { this.stT = 0; this.halt(); return [null, 0]; } if (!TAG.it || TAG.it.hid || TAG.it.mode !== 'tag' || TAG.it.st !== 'play') { TAG.it = this; TAG.t = 1.5; this.say('I am it! Run!'); } const wide = Math.hypot(this.x - CX, this.z - CZ);
      if (TAG.it === this) { TAG.t -= dt; const o = T_.reduce((a, k) => Math.hypot(k.x - this.x, k.z - this.z) < Math.hypot(a.x - this.x, a.z - this.z) ? k : a), l = Math.hypot(o.x - this.x, o.z - this.z); if (TAG.t > 0) { this.halt(); this.jig = .1; } else { this.steer(o.x, o.z, 3.35, dt); if (l < .8) { TAG.it = o; TAG.t = 1.6; this.say('Tag! You are it!'); o.jig = .6; this.jig = .5; } } look = o; }
      else { const i = TAG.it, l = Math.hypot(i.x - this.x, i.z - this.z) || 1; if (l < 5.5) { let ax = (this.x - i.x) / l, az = (this.z - i.z) / l; if (wide > 9) { ax += (CX - this.x) / wide * 1.3; az += (CZ - this.z) / wide * 1.3; } const w = Math.sin(this.age * 1.7 + this.kn_ * 2) * .7; this.steer(this.x + (ax * Math.cos(w) - az * Math.sin(w)) * 4, this.z + (az * Math.cos(w) + ax * Math.sin(w)) * 4, 3.05, dt); } else { this.halt(); look = i; this.yaw += clamp(angDiff(this.yaw, yawTo(this, i.x, i.z)), -4 * dt, 4 * dt); if (this.onGround && Math.random() < dt * 2) this.vy = 4; if (Math.random() < dt * .08) this.say(pick(['Catch me!', 'You will never get me!', 'Hihihi!'])); } }
    } else if (this.mode === 'explore') { if (Math.hypot(this.tx - this.x, this.tz - this.z) > .5 && this.stT > 3) this.steer(this.tx, this.tz, 2.5, dt); else { this.halt(); kn = .6; this.po = 'peek'; } }
    else if (this.mode === 'hop') { this.halt(); this.st = 'dance'; if (this.onGround && Math.random() < dt * 3) this.vy = 4.6; this.yaw += dt * Math.sin(this.age) * 3; }
    else if (dg > 1.7) this.steer(g.x, g.z, 2.2, dt); else { this.halt(); look = g; this.yaw += clamp(angDiff(this.yaw, yawTo(this, g.x, g.z)), -4 * dt, 4 * dt); }
    return [look, kn];
  }
  draw() { if (!this.hid) super.draw(); }
}
Kid.prototype.flesh = 0;
function folkIn() { // called when a world starts
  alarmT = -99; calmT = -9; TAG.it = null; storyT = now + rnd(70, 35); for (let i = 12; i < FOLKN; i++) { const s = seatPos((i - 12) % 8), v = new Villager(s.x - Math.sin(s.yaw) * .6, GROUND + 1.1, s.z - Math.cos(s.yaw) * .6, i); v.cool = rnd(40, 12); ents.push(v); if (i < 16) { v.seatI = i - 12; v.seatT = rnd(50, 25); v.go('toseat', 20); } else v.st = 'look'; }
  for (let i = 0; i < KIDS.length; i++) { const k = new Kid(i); ents.push(k); if (kidTime()) { const g = k.guard(); if (g) { k.come(); k.inD = 0; k.x = g.x + rnd(1, -1); k.y = g.y; k.z = g.z + rnd(1, -1); } } }
}
