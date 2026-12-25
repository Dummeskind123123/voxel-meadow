'use strict';
// ---------- Fighting with bare fists: hits, swollen faces, broken noses, knockdowns ----------
// k = kind of punch (s straight, h hook, u uppercut). The ids only exist on the network, they are not items.
const HANDW = { s: { id: 115, dmg: 7 }, h: { id: 116, dmg: 10 }, u: { id: 117, dmg: 13 } }, HANDID = {};
for (const k in HANDW) { Object.assign(HANDW[k], { melee: 1, fist: 1, k, pel: 1, len: 0 }); HANDID[HANDW[k].id] = HANDW[k]; }
const wpnOf = id => HANDID[id] || (DEF[id] && DEF[id].wpn);
const REACH = 3, AIMFAN = [[0, 0], [.12, 0], [-.12, 0], [0, -.14], [.25, 0], [-.25, 0], [0, .12]];
function punchHit(o, d, k, side) { // the fist arrives: whom or what does it hit?
  const W = HANDW[k], A = FAU, R = [Math.cos(P.yaw), 0, -Math.sin(P.yaw)], U = v3.x(R, d); let r = null;
  for (const [a, b] of P.aim || !P.hit ? AIMFAN : AIMFAN.slice(0, 1)) { const q = v3.nrm(v3.add(v3.add(d, R, a), U, b)), c = shootRay(o, q, REACH, W); if (c.v) { r = c; break; } }
  if (!r) { if (!P.aim && P.hit && P.hit.t < 4.2) { A.hit[1] = 2.6; A.hh = side > 0 ? 'r' : 'l'; SND.punchWall(k, side); NET.punch(A.n, 2); } return; }
  A.hit[1] = 3.4; A.hh = side > 0 ? 'r' : 'l'; shake = Math.max(shake, k === 's' ? .05 : .09); SND.punch(k, side); NET.punch(A.n, 1);
  if (r.part === 'head' && isV(r.v) && SET.gore) A.bl = Math.min(1, (A.bl || 0) + .14);
  applyHits([r], v3.nrm(k === 'h' ? v3.add(v3.add([0, 0, 0], d, .55), R, -side * .85) : k === 'u' ? [d[0] * .5, .9, d[2] * .5] : d), W); startle(P.x, P.z);
}
const startle = (x, z) => { for (const e of ents) if (e.flesh && !e.dead && !isV(e) && !isBoom(e) && Math.hypot(e.x - x, e.z - z) < 5 && e.st !== 'panic') { e.st = 'panic'; e.stT = rnd(4, 2); } }; // only animals run from a brawl, people come to watch
function punchTick(dt, s, o, d) { // once per step while no weapon is held; drawFists only shows it
  const A = FAU, id = s ? s.id : 0, fight = mL || P.fight; P.fight = 0; if (A.id !== id) { A.id = id; A.eq = 0; A.r = A.l = A.use = 9; } const was = { r: A.r, l: A.l, u: A.use }; for (const k of ['r', 'l', 'use', 'last']) A[k] += dt; A.bl = Math.max(0, (A.bl || 0) - dt * (P.water ? .8 : .008));
  if (swing > A.was + .01) {
    if (s) { if (A.use > .16) { A.use = 0; A.push = !fight; if (fight && !(P.hit && !P.aim)) { SND.swoosh('s', 1, .9); NET.punch(0, 0); } } }
    else if (Math.min(A.r, A.l) > .17) { A.n = A.last > .9 ? 0 : (A.n + 1) % COMBO.length; A.last = 0; const [h, k] = COMBO[A.n]; A[h + 'f'] = A[h + 'p']; A[h] = 0; A[h + 'k'] = k; A[h + 'q'] = fight; SND.swoosh(k, h === 'r' ? 1 : -1, mL && P.hit && !P.aim ? .4 : 1.2); NET.punch(A.n, 0); }
  } A.was = swing;
  if (s) { if (was.u < .13 && A.use >= .13 && !A.push) punchHit(o, d, 's', 1); return; }
  for (const h of ['r', 'l']) { const th = A[h + 'k'] === 's' ? .1 : .135; if (was[h] < th && A[h] >= th && A[h + 'q']) punchHit(o, d, A[h + 'k'], h === 'r' ? 1 : -1); }
}
// ---------- what a punch does ----------
const OUCH = { head: ['Mmph—!', 'My nose—!', 'Ghk—!', 'Ow— stop!', 'My teeth...'], torso: ['Oof—!', 'Hhk—!', 'Can\'t... breathe...', 'Ugh—!'], arm: ['Ow!', 'Stop it!', 'Nngh!'] };
function beatHead(v, m, wp, l, w) { // fb = [left eye, right eye, nose, lip, brow, teeth lost]
  const f = v.fb ? v.fb.slice() : [0, 0, 0, 0, 0, 0], q = invP(m, wp), add = (i, n) => { f[i] = r2(Math.min(1, f[i] + n * rnd(1.25, .8))); }, eye = w.k === 'h' ? (l[0] > 0 ? 0 : 1) : q[0] < 0 ? 0 : 1;
  if (w.k === 'h') { add(eye, .42); add(3, .18); add(4, .3); } else if (w.k === 'u') { add(3, .5); add(2, .35); } else if (q[1] < .13) { add(3, .5); add(2, .15); } else if (Math.abs(q[0]) < .075) { add(2, .5); add(3, .2); } else { add(eye, .45); add(4, .25); add(2, .12); }
  const n = xf(m, [0, .1, -.3]); bleed(...n, d3(l, m), Math.round((f[2] + f[3]) * 3.5), 3.2, v); if (f[2] + f[3] > .9 && Math.random() < .5) SND.squish(v); if (f[3] > .5 && f[5] < 4 && Math.random() < (w.k === 's' ? .3 : .6)) { f[5]++; tooth(v, m); } v.fb = f;
}
const d3 = (l, m) => v3.nrm([0, 4, 8].map(i => m[i] * l[0] + m[i + 1] * l[1] + m[i + 2] * l[2]));
function tooth(v, m) { if (!SET.gore) return; const q = xf(m, [0, .08, -.26]), f = d3([rnd(.7, -.7), .4, -1], m); part({ x: q[0], y: q[1], z: q[2], vx: f[0] * 2.6, vy: rnd(3, 1.6), vz: f[2] * 2.6, sz: [.022, .03, .02], spin: rnd(16, -16), col: 0xe8e0cc, lay: TX.skin, emi: -.6, life: 20, g: 13, hit: 1 }); }
function caveIn(v, q, l) { const g = voxOf(v, 'head', 0); if (!ultra(v) || v.noHead || (g && g.cnt < g.n0 * .66)) return; carve(v, { p: 'head', s: 0, q, d: l, r: .05, x: .04, l: .075, w: .1, k: 0, z: Math.random() * 1e6 | 0 }, true); SND.gore(v); }
function beat(v, cnt, d, w, wp) {
  const V = isV(v), up = w.k === 'u', part_ = Object.keys(cnt)[0], hd = part_ === 'head' && !v.noHead, fi = !v.dead && v.st === 'fight', dn = !v.dead && v.st === 'hurt' && v.again; if (!v.dead && now < (v.graceT || 0)) return; const b = V && !v.dead && !v.giant ? brawl(v, w.k !== 's') : null;
  if (fi && parry(v)) { v.npA = -9; v.blA = now; npEv(v, 6); v.atk = Math.min(v.atk, .15); v.life -= 1; v.kb = [d[0], d[2]]; return; } // arms up in time
  const e = V && rigOf(v).find(q => q.p === (hd ? 'head' : 'torso')), l = e ? v3.nrm(invD(e.m, d)) : [0, 0, 1], n = w.dmg * (hd ? 1.35 : part_ === 'torso' || part_ === 'legs' ? .85 : .5) * (fi || dn ? .31 : 1), R = v.R;
  if (V && hd && e) beatHead(v, e.m, wp, l, w); else if (!V && hd) bleed(...wp, d, 4, 3, v);
  if (v.dead) { v.abuse = (v.abuse || 0) + n; if (hd && V && v.abuse > 24) caveIn(v, invP(e.m, wp), l); return; }
  if (R && hd) { R.hy -= l[0] * 1.1; R.hr -= l[0] * .35; R.hp += l[2] * .5 + (up ? .8 : 0); } if (v.life === undefined) v.life = V ? 100 : ANI[v.type].life;
  v.life -= n; v.bleedR = (v.bleedR || 0) + (hd ? .08 : .01); v.beatT = now + 14; if (up && v.onGround) v.vy = fi ? 2.6 : 3.4;
  if (!V) { v.vx += d[0] * 4; v.vz += d[2] * 4; if (v.life <= 0) { v.push = d; countKill(v); } else { v.st = 'panic'; v.stT = 20; } SND[v.type](v); return; }
  const kb = { s: 3, h: 2.4, u: 1.6 }[w.k] * (fi ? .7 : 1); v.kb = [d[0] * kb, d[2] * kb]; if (R && v.fall < .4) R.bend = clamp(R.bend + (hd ? -l[2] * .3 : l[2] * .55), -.5, 1.1);
  if (hd && w.k !== 's') crowdDo(b, 'ooh'); const stagger = () => { if (now > (v.stun || 0) + .5 && Math.random() < (w.k === 's' ? .2 : .6)) { v.stun = now + (w.k === 's' ? .2 : .36); v.atk = Math.min(v.atk, .3); npEv(v, 7); if (npT(v) < .11) v.npA = -9; } };
  if ((fi || dn) && !v.imm) { // a fighter goes down first, he does not simply die on his feet
    if (v.life < 22) { knockout(v, b, l); return; } if (dn) { SND.groan(v); return; }
    if (up && hd && v.life < 65 && !v.kd && Math.random() < .55) { v.kd = 1; down(v, l, 1); SND.groan(v); if (b) { b.reT = -9; crowdDo(b, 'ooh'); b.cnt = { n: 0, t: now + .8, w: ['ONE!', 'TWO!', 'THREE!', 'FOUR!'] }; } return; }
    stagger(); if (Math.random() < .2) mutter(v, OUCH[hd ? 'head' : 'torso']); SND.groan(v); return;
  }
  if (v.life <= 0) { v.push = v3.nrm([d[0], 0, d[2]]); if (hd) caveIn(v, invP(e.m, wp), l); bleed(...wp, d, 8, 4, v); if (b) { b.last = now + 5; if (!v.imm) { b.end = 'dead'; b.over = now + 4.5; b.reT = -9; crowdDo(b, 'shk'); } } countKill(v); SND.groan(v); if (NET.actor === NET.me) goreL = Math.max(goreL, SET.gore ? .3 : 0); if (!v.imm) NET.toast(pick(['Beaten to death!', 'Lights out!'])); return; }
  if (!(v.fall > .5) && rile(v)) { stagger(); SND.groan(v); return; }
  if (v.st !== 'hurt') { v.go('hurt', 60); v.grief = null; } flinch(v);
  if (v.fall < .3 && ((up && hd && v.life < 72) || (v.life < 34 && !v.ko2))) { if (v.life < 34) v.ko2 = 1; down(v, l, 0); }
  v.woeT = 2; if (Math.random() < .5) mutter(v, OUCH[hd ? 'head' : part_ === 'torso' ? 'torso' : 'arm']); SND.groan(v);
}
function knock(v, dt) { const k = v.kb; if (!k) return; v.vx += k[0]; v.vz += k[1]; const q = Math.exp(-6 * dt); k[0] *= q; k[1] *= q; if (Math.hypot(...k) < .1) v.kb = null; }
const bruised = v => !!v.wounds && !v.noHead && !v.guts && v.wounds.every(w => w.ex === 2); // beaten, but no open wounds
function dripW(v) { const w = pick(v.wounds); return w.ex === 2 && (w.p !== 'head' || Math.random() < .6) ? null : w; } // bruises do not bleed, noses do
// ---------- how a beaten face looks ----------
function beatFace(v, b, H_, sc) {
  const f = v.fb, [, , n, lip, br, te] = f, T = b.tint, S_ = TX.skin, M = (v.fx || EX.neutral)[3], my = .075 - (M > .06 ? .012 : 0), BL = 0x7d0505;
  for (const k of [-1, 1]) { const s = f[k < 0 ? 0 : 1]; if (s < .08) continue; b.box(H_, k * .105, .262, -.2018, .17, .15, .006, mixc(sc, 0x43143c, .25 + s * .5), S_); b.box(H_, k * .112, .208, -.2032, .13, .04, .008, mixc(sc, 0x170b2e, .3 + s * .5), S_); b.box(H_, k * .1, .306 - s * .012, -.212, .122, .022 + .045 * s, .026, mixc(sc, 0x3a0f3a, .3 + s * .5), S_); b.box(H_, k * .104, .226, -.21, .116, .014 + .026 * s, .022, mixc(sc, 0x2a0d3a, .3 + s * .5), S_); b.box(H_, k * .15, .152, -.2022, .1, .075, .006 + .014 * s, mixc(sc, 0x7a1826, s * .5), S_); }
  if (n > .12) { b.box(M4.rz(M4.t(H_, .014 * n, .17, -.249), -.09 * n), 0, 0, 0, .092 + .024 * n, .163, .116, mixc(sc, 0x6e1426, .2 + .35 * n), S_); b.box(H_, 0, .235, -.2125, .15 * n, .022, .02, mixc(sc, 0x2c0e30, .25 + .45 * n), S_); }
  if (lip > .2) b.box(H_, .035, my - M / 2 - .01, -.211, .07, .018 + .016 * lip, .02 + .01 * lip, mixc(0x8a3038, 0x4e1426, lip * .6), S_);
  b.tint = null;
  if (n > .3) for (const [x, q] of [[-.022, 1], [.026, .7]]) { const h = (.03 + .1 * n) * q; b.box(H_, x, .092 - h / 2, -.216, .02, h, .008, BL, S_, -1); } if (n > .75) b.box(H_, .004, .056, -.2155, .1, .02, .006, 0x6a0404, S_, -1);
  if (lip > .4) { const h = .05 * lip; b.box(H_, .05, my - M / 2 - .02 - h / 2, -.215, .018, h, .008, BL, S_, -1); b.box(H_, -.015, .022, -.2045, .1 * lip, .026, .006, 0x6a0404, S_, -1); }
  if (br > .35) { const k = f[0] > f[1] ? -1 : 1, h = .16 * br; b.box(M4.rz(M4.t(H_, k * .125, .328, -.226), k * .3), 0, 0, 0, .055, .012, .008, 0x4a0303, TX.wool, -1); b.box(H_, k * .16, .322 - h / 2, -.2085, .015, h, .012, BL, S_, -1); }
  if (te && M > .025 && (v.fx || EX.neutral)[6] > .3) for (let i = 0; i < te; i++) b.box(H_, [-.012, .02, -.036, .044][i], my + M / 2 - .008, -.2115, .02, .02, .004, 0x140404); b.tint = T;
}
// ---------- other players who punch ----------
function punchFx(pid, n, h) { const e = entOf(pid); if (!e || !COMBO[n]) return; const k = COMBO[n][1]; if (!h) { e.ft = 0; e.fk = n; SND.swoosh(k, 0, .9, e); } else SND[h === 1 ? 'punch' : 'punchWall'](k, 0, e); }
function guardPose(e, T, s, c) {
  const [h, k] = COMBO[e.fk || 0], i = h === 'r' ? 1 : 0, x = i ? 1 : -1, t = e.ft, w = sstep(0, .05, t) * (1 - sstep(.05, .1, t)), p = sstep(.04, .11, t) * (1 - sstep(.17, .42, t)); T.rate = 34; T.snap = 40; T.bend = .1 + p * .1; T.twist = x * (.42 * p - .25 * w); T.face = 'grim'; T.hand = [[-.15, 1.32, -.34], [.15, 1.32, -.34]];
  T.hand[i] = v3.mix(v3.add(T.hand[i], k === 'u' ? [0, -.3, .1] : [x * .08, -.04, .14], w), k === 'h' ? [-.14 * x, 1.4 + s * .5, -.54] : k === 'u' ? [.02, 1.66, -.5] : [.02 * x, 1.36 + s * .55, -.68 * c], p);
}
