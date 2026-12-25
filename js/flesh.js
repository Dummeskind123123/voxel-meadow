'use strict';
// ---------- Hit zones, bullet holes, bleeding, begging, grief, animal injuries ----------
Villager.prototype.flesh = Animal.prototype.flesh = 1;
let kills = 0, respawns = [], aniResp = [];
const isV = v => v.type === 'villager' || v.type === 'player';
const ANI = { // hit boxes in model space, head pivot, colour
  cow: { torso: [-.41, .6, -.7, .41, 1.36, .7], head: [-.25, .95, -1.24, .25, 1.6, -.71], legs: [-.4, 0, -.62, .4, .6, .62], o: [0, 1.22, -.72], life: 130, col: 0x7a4c33, lift: .42 },
  pig: { torso: [-.32, .3, -.5, .32, .87, .54], head: [-.25, .46, -.94, .25, 1, -.51], legs: [-.3, 0, -.42, .3, .3, .46], o: [0, .7, -.52], life: 85, col: 0xf0a5a0, lift: .33 },
  sheep: { torso: [-.43, .48, -.55, .43, 1.2, .6], head: [-.22, .8, -1, .22, 1.36, -.56], legs: [-.32, 0, -.46, .32, .48, .48], o: [0, 1.06, -.6], life: 85, col: 0xe8e2d4, lift: .42 }
};
function root(v, sq = 1) {
  const f = v.fall || 0; if (!isV(v)) return M4.rz(M4.ry(M4.t(M4.id(), v.x, v.y + ANI[v.type].lift * f, v.z), v.yaw), f * Math.PI / 2);
  const t = v.tall, m = M4.s(M4.ry(M4.t(M4.id(), v.x, v.y - v.sitK * (.5 - (v.seat || 0)) - (v.kn || 0) * .35 * t * (1 - f) + (v.fdir === 2 ? .25 : .15) * f, v.z), v.yaw), t * (2 - sq), t * sq, t * (2 - sq)); return f && v.fdir === 2 ? M4.rz(m, f * Math.PI / 2) : f ? M4.rx(m, f * (v.fdir || 1) * Math.PI / 2) : m;
}
const fleshPt = (v, p) => { const m = root(v); return [0, 4, 8].map(i => m[i] * p[0] + m[i + 1] * p[1] + m[i + 2] * p[2] + m[i + 3]); };
const roomTo = (v, dir) => [.7, 1.3].every(l => !SOLID[getB(Math.floor(v.x + Math.sin(v.yaw) * l * dir), Math.floor(v.y + .3), Math.floor(v.z + Math.cos(v.yaw) * l * dir))]); // never fall into a wall
const fallDir = (v, d) => roomTo(v, d) || !roomTo(v, -d) ? d : -d;
// ---------- wounds ----------
const stump = (b, m, x, y, z, s) => { if (SET.gore === 2) return stumpU(b, m, x, y, z, s, s === .18); const T = b.tint; b.tint = null; b.box(m, x, y, z, s, .07, s, 0x7a0a0a, TX.wool, -.9); b.box(m, x, y - .05, z, .05, .07, .05, 0xe8dcc4); b.tint = T; };
// ---------- damage ----------
function gibFlesh(v, d) { if (v.gone) return; const hd = !v.noHead && isV(v), L = v.lost || {}; if (!v.dead) countKill(v); v.gone = 1; const l = isV(v) ? ['arm-1', 'arm1', 'leg-1', 'leg1'].filter(k => !L[k]).map(k => [k.slice(0, 3), k[0] === 'a' ? 1.2 : .5]) : [['leg', .4], ['leg', .4], ['leg', .4], ['leg', .4], ['chunk', .8]]; for (const [k, y] of [...l, ['chunk', 1], ['chunk', .8]]) ents.push(new Gib(v, k, y, d, 5)); if (hd) ents.push(new Gib(v, 'head', 1.5, d, 4)); if (SET.gore === 2) for (const [k, y] of [['ribs', 1.1], ['ribs', 1], ['heart', 1.1], ['lung', 1.1], ['lung', 1.2], ['liver', 1], ['gut', .8], ['gut', .9]]) addGib(new Gib(v, k, isV(v) ? y : y * .7, d, 4)); bleed(v.x, v.y + .9, v.z, d, 70, 6); meat(v.x, v.y + .9, v.z, 26, [0x7a0a0a, 0xa01818, 0xc05058, 0xe8dcc4], 5, d); puff(v.x, v.y + .9, v.z, 12, 0x8c0a0a, 1.6, .4); SND.gore(v); goreScreen(v); }
function popHead(v, d) { if (ultra(v)) { shootHead(v, d); bleed(...headPt(v), d, 34, 6, v); SND.gore(v); goreScreen(v); return; } if (SET.gore === 2 && !NET.guest) for (const k of ['brain', 'skull', 'skull', 'eye']) { const q = headPt(v), e = new Gib(v, k, 0, d, 3.5); [e.x, e.y, e.z] = q; addGib(e); } const [x, y, z] = headPt(v); v.noHead = 1; bleed(x, y, z, d, 46, 7, v); meat(x, y, z, 30, [v.skin, mixc(v.hair || v.skin, 0x8c0a0a, .6), 0x8c0a0a, 0xb01a1a, 0xe0949c, 0xf0e6d2], 4.5, d); for (let i = 0; i < 2; i++) meat(x, y, z, 1, [0xffffff], 5, d); puff(x, y, z, 10, 0x9c0a0a, 1.4, .34); SND.gore(v); goreScreen(v); }
function goreScreen(v) { if (!SET.gore) return; const l = Math.hypot(v.x - P.x, v.y - P.y, v.z - P.z); if (l < 4) goreL = Math.max(goreL, 1.1 - l * .2); }
function countKill(v) {
  if (NET.credit(v)) kills++; v.dead = 1; v.deadT = 0; v.fall = v.fall || 0; v.fell = v.fall > .5; v.model = 0; v.bubT = 0; v.st = 'dead'; v.h = .4; v.cry = 0; if (!isV(v)) return;
  for (const e of ents) if (e.type === 'villager' && !e.dead && e !== v && e.st !== 'hurt') { const love = e.ix === (v.ix ^ 1), l = Math.hypot(e.x - v.x, e.z - v.z); if (love ? l < 70 : l < 24 && Math.random() < .4) { e.grief = { v, d: love ? 1.2 : rnd(9, 4), love }; if (love) { mutter(e, [`${v.name.toUpperCase()}!!`, 'NO!!']); SND.wail(e); } } }
}
function hurtFlesh(v, cnt, d, w, t, wp) { // cnt: pellets per body part
  const n = Object.values(cnt).reduce((a, b) => a + b, 0); bleed(...wp, d, 6 + Math.min(14, n * 4), 5, v); SND.squish(v);
  const slc = v.slc; v.slc = 0; if (cnt.head && ultra(v) && (!w.melee || slc)) { const q = headPt(v); bleed(...q, d, 26, 6, v); if (slc) bleed(...q, [0, 1, 0], 20, 4, v); SND.gore(v); goreScreen(v); if (!v.dead) { v.push = d; countKill(v); NET.toast(slc ? 'Sliced!' : pick(['HEADSHOT!', 'Boom, headshot!'])); } return; }
  const pop = w.melee || w.dmg > 30 || cnt.head >= 3; if (cnt.head && !v.noHead && pop) { if (w.melee) { v.noHead = 1; const [x, y, z] = headPt(v); if (isV(v)) ents.push(new Gib(v, 'head', 1.5, d, 3)); else { const g = new Gib(v, 'chunk', 1, d, 3); ents.push(g); } bleed(x, y, z, [0, 1, 0], 30, 5, v); SND.gore(v); } else popHead(v, d); if (!v.dead) { v.push = d; countKill(v); if (isV(v)) NET.toast(pick(['HEADSHOT!', 'Boom, headshot!'])); } return; }
  for (const p in cnt) if (isV(v) && /^(arm|leg)/.test(p) && (w.melee || (w.pel > 1 && cnt[p] >= 4 && t < 6))) sever(v, p, d);
  if (v.dead) { v.abuse = (v.abuse || 0) + n * w.dmg; if (v.abuse > (ultra(v) ? 1100 : 320)) gibFlesh(v, d); return; }
  if (v.life === undefined) v.life = isV(v) ? 100 : ANI[v.type].life; v.bleedR = v.bleedR || 0;
  for (const p in cnt) { const dm = cnt[p] * w.dmg; if (p === 'head') v.life -= 999; else if (p === 'torso') { v.life -= dm; v.bleedR += dm * .012; } else { v.life = Math.max(Math.min(v.life, 14), v.life - dm * .35); v.bleedR += dm * .006; if (p.startsWith('leg')) { v.legs = v.legs || {}; v.legs[p] = 1; } else (v.arms = v.arms || {})[p] = 1; } }
  v.vx += d[0] * 2; v.vz += d[2] * 2; if (v.life <= 0) { v.push = d; countKill(v); if (isV(v)) SND.scream(v); return; }
  if (isV(v)) { if (v.st !== 'hurt') { v.go('hurt', 60); v.grief = null; } flinch(v); if (Math.random() < .6) mutter(v, cnt.torso ? ['AAAGH!', 'Hhk—!', 'UGH...', 'Ah—!'] : Object.keys(cnt)[0].startsWith('leg') ? ['AAAH! My leg!', 'GAAH!', 'Nnngh!'] : ['AAAH!', 'My arm—!', 'Ghh!']); v.woeT = 2.5; SND.scream(v); } else { v.st = 'panic'; v.stT = 25; SND[v.type](v); }
}
function sever(v, p, d) { v.lost = v.lost || {}; if (v.lost[p]) return; v.lost[p] = 1; v.wv = (v.wv || 0) + 1; v.wounds = (v.wounds || []).filter(w => w.p !== p); const r_ = v.rig && v.rig.find(k => k.p === p), q = r_ ? [r_.m[3], r_.m[7], r_.m[11]] : fleshPt(v, orgOf(v, p)); ents.push(new Gib(v, p.slice(0, 3), p[0] === 'a' ? 1.1 : .5, d, 3)); bleed(...q, d, 26, 5, v); meat(...q, 6, [0x7a0a0a, 0xa01818, 0xe8dcc4], 3, d); SND.gore(v); v.bleedR = (v.bleedR || 0) + 1.6; }
function applyHits(list, d, w) { const by = new Map(); for (const r of list) addWound(r.v, r, w); cutHits(list, d, w); for (const r of list) { const c = by.get(r.v) || { cnt: {}, t: r.t, wp: r.wp }; c.cnt[r.part] = (c.cnt[r.part] || 0) + 1; by.set(r.v, c); } for (const [v, c] of by) hurtFlesh(v, c.cnt, d, w, c.t, c.wp); }
const threat = v => v.thr && v.thr.t > now ? v.thr : P; // what somebody runs away from
function scare(x, z, r) { const mon_ = NET.actor < 0; for (const e of ents) { if (!e.flesh || e.dead || e.brave || e.type === 'player' || Math.hypot(e.x - x, e.z - z) > r) continue; if (mon_) e.thr = { x, z, t: now + 8 }; if (!isV(e)) { if (e.st !== 'panic') { e.st = 'panic'; e.stT = rnd(9, 5); } continue; } if (e.st === 'hurt' || e.st === 'beg' || (e.st === 'mourn' && e.grief && e.grief.love)) continue; if (e.st !== 'flee') { if (Math.random() < .5) e.say(pick(mon_ ? ['RUN!', 'AAAAAH!', 'HELP!', 'It is blowing up everything!'] : ['RUN!', 'They have a gun!', 'AAAAAH!', 'Not again!', 'Call the guards!', 'I have a family!']), 2); if (Math.random() < .4) SND.scream(e); } e.go('flee', rnd(14, 8)); } }
// ---------- animals ----------
function panicA(v, dt) {
  v.age += dt; v.stT -= dt; v.graze *= .9; v.happy = 0; let down = 0; if (v.life !== undefined && v.bleedR > 0) { v.bleedR *= Math.exp(-.025 * dt); down = v.life < ANI[v.type].life * .3; if (down) v.bleedR = Math.max(v.bleedR, 1); v.life -= v.bleedR * dt; if (Math.random() < dt * (2 + v.bleedR * 5) && v.wounds) { bleed(...woundPt(v, pick(v.wounds)), [0, 0, 0], 1, 0, v); } if (v.life <= 0) { countKill(v); return; } }
  v.fall = lerp(v.fall || 0, down ? .97 : 0, 1 - Math.exp(-5 * dt)); if (down) { v.halt(); v.walk += dt * 9; v.kick = 1; if (Math.random() < dt * .6) SND[v.type](v); } else { v.kick = 0; const q = yawTo(threat(v), v.x, v.z) + Math.sin(v.age * 2.2 + v.var * 9) * .7; v.steer(v.x - Math.sin(q) * 5, v.z - Math.cos(q) * 5, v.legs ? 1.7 : 4.8, dt); if (Math.random() < dt * .5) SND[v.type](v); if (v.stT < 0) v.next(); } v.look(null, dt); v.phys(dt); if (down) v.spd = .5;
}
// ---------- corpses ----------
function deadUpdate(v, dt) {
  const V = isV(v); if (v.gone) { (V ? respawns : aniResp).push(V ? 25 : 30); return false; } v.deadT += dt; v.kn = (v.kn || 0) * Math.exp(-5 * dt); v.sitK = (v.sitK || 0) * Math.exp(-5 * dt); v.kick = 0; if (v.fall < 1) v.age += dt; const hv = V && !v.noHead && voxOf(v, 'head', 0), hold = v.noHead && !v.fell && !voxOf(v, 'head', 0) ? 1.1 : 0; if (!v.fell && v.fall < .02) v.fdir = V ? (v.dd = v.dd || pick([1, 1, -1, 2])) === 2 ? 2 : fallDir(v, v.dd) : 1; if (v.deadT > hold) v.fall = Math.min(1, v.fall + dt * (1 + v.fall * 6)); if (v.fall >= 1 && !v.thud) { v.thud = 1; if (!v.fell) SND.squish(v); bleed(v.x, v.y + .2, v.z, [0, 1, 0], 6, 1.5); }
  if (v.deadT < hold && V) { v.vx = Math.sin(v.age * 6) * .9; v.vz = Math.cos(v.age * 5) * .9; } else { const k = 2 * (1 - v.fall); v.vx = (v.push ? v.push[0] : 0) * k; v.vz = (v.push ? v.push[2] : 0) * k; }
  const nk = V ? [0, 1.4, 0] : ANI[v.type].o, n = V ? neckPt(v, 1.4) : fleshPt(v, nk), n2_ = V ? neckPt(v, 1.9) : fleshPt(v,  [nk[0], nk[1] + .1, nk[2] - .5]), nd = [0, 1, 2].map(i => (n2_[i] - n[i]) * 2); if (v.noHead && v.deadT < 5 && Math.random() < dt * 55 * (1 - v.deadT / 5)) bleed(n[0], n[1] + .05, n[2], nd, 3, 3 + Math.sin(v.deadT * 14) * 2.4);
  if (hv && v.deadT < 7 && Math.random() < dt * 34 * (1 - v.deadT / 7)) bleed(...headPt(v), nd, 2, 1.2 + Math.max(0, Math.sin(v.deadT * 9)) * 2.2);
  if (v.fall >= 1 && v.deadT < 10) { const q = hv ? headPt(v) : v.noHead ? n : V ? neckPt(v, 1) : fleshPt(v, [0, .8, 0]); coatAdd(Math.floor(q[0]), Math.floor(v.y - .1), Math.floor(q[2]), 2, dt * .22, BLOOD); }
  v.phys(dt); if (v.deadT > 60) { puff(v.x, v.y + .2, v.z, 8); (V ? respawns : aniResp).push(12); return false; }
}
function updateGore(dt) {
  P.kick = (P.kick || 0) * Math.exp(-9 * dt); P.flash = Math.max(0, (P.flash || 0) - dt * 14); P.slash = Math.max(0, (P.slash || 0) - dt * 3.6);
  for (let i = respawns.length - 1; i >= 0; i--) if ((respawns[i] -= dt) < 0) { respawns.splice(i, 1); if (ents.filter(e => e.type === 'villager' && !e.dead && !e.brave).length >= FOLKN) continue; const used = new Set(ents.filter(e => e.type === 'villager').map(e => e.ix)), l = [...Array(FOLKN).keys()].filter(n => !used.has(n)), n = l.length ? pick(l) : Math.random() * 12 | 0, h = pairHome(n >> 1); ents.push(new Villager(h.dx, GROUND + 1.1, h.dz, n)); }
  for (let i = aniResp.length - 1; i >= 0; i--) if ((aniResp[i] -= dt) < 0) { if (ents.filter(e => e instanceof Animal && !e.dead).length > 53) { aniResp.splice(i, 1); continue; } for (let k = 0; k < 30; k++) { const a = rnd(6.28), r = rnd(80, 30), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, y = surfaceY(x, z); if (y > SEA && Math.hypot(x - P.x, z - P.z) > 20 && getB(x | 0, y - 1, z | 0) === B.GRASS && !SOLID[getB(x | 0, y, z | 0)]) { ents.push(new Animal(pick(['cow', 'pig', 'sheep']), x, y + .2, z)); aniResp.splice(i, 1); break; } } }
}
SND.sob = p => { for (let i = 0; i < 4; i++) tone((p.fem ? 560 : 330) * rnd(1.1, .95), p.fem ? 400 : 220, .2, .22, p, 'triangle', i * .26, 13); };
