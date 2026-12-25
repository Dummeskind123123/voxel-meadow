'use strict';
// ---------- Street fights: people who hit back and a crowd in a circle that watches ----------
// BOUT: player id -> one fight. It lives on the host; friends get the poses (po), the punches (np) and the speech.
const BOUT = new Map(), NSP = .42, POWER = { s: 7, h: 10, u: 13 }, NERVE = { grumpy: .97, goofy: .85, cheerful: .7, lazy: .6, shy: .35 };
const YELL = {
  start: ['A FIGHT! Come quick!', 'Oh, this will be good!', 'Make a circle!', 'Give them some space!'], npc: ['Come on, {n}!', 'Hit back, {n}!', 'Use your left, {n}!', '{n}! {n}! {n}!', 'Do not give up, {n}!'], you: ['Nice punch!', 'I bet on the new one!', 'Hands up, new one!', 'One more like that!'],
  both: ['Two cobblestones on {n}!', 'I cannot see anything!', 'Best day of the week!', 'Who is winning?', 'Do not blink!'], ooh: ['OOOH!', 'That had to hurt!', 'Right on the nose!', 'Ouch!', 'Did you see that?!'], cheer: ['YEAH!', 'What a fight!', 'WOOO!'], boo: ['Boooo!', 'Boring!', 'Come on!'], shk: ['Are they... dead?', 'Oh no...', 'That went too far.', 'Somebody check on {n}...'],
  win: ['Show is over.', 'I knew it.', 'You owe me two cobblestones.', 'What a punch!'], lose: ['{n} won! I told you!', 'That was quick.', 'Better luck next time.'], ran: ['What a letdown.', 'Pfff.'], dead: ['Let us go. Now.', '...']
};
const RILE = ['Oh, it is ON!', 'You want a fight? Fine!', 'Big mistake!', 'Come here!', 'That is it!'], TAUNT = ['Is that all?', 'Come on! Hit me!', 'You hit like a sheep!', 'I have been hit harder by a door!', 'Hah! Missed me!', 'Tired already?'], WON = ['And stay down!', 'Who is next?', 'Too easy!', 'Go home!'], AGAIN = ['I am not done yet!', 'Lucky punch!', 'Okay. NOW I am angry!'], FAIR = ['Hey! No weapons!', 'Fists only, coward!', 'Put that away and fight fair!'], IMMF = ['Finally, somebody with courage.', 'I have done this for a thousand years.', 'Again. Harder.', 'You will get tired. I will not.'];
const foeOf = pid => { if (!pid) return { x: P.x, y: P.y, z: P.z, eye: P.eye, duck: P.duck, ko: P.ko > 0, dead: P.dead, armed: !!P.wid }; const p = NET.players.get(pid), t = p && p.ent && p.ent.tg; return t ? { x: t.x, y: t.y, z: t.z, eye: 1.6, duck: t.fl & 16, ko: t.fl & 32, dead: t.fl & 1, armed: !!(DEF[t.held] && DEF[t.held].wpn) } : null; };
const fansOf = b => ents.filter(e => e.st === 'watch' && e.bout === b), npT = v => (now - (v.npA ?? -9)) * NSP, npEv = (v, k) => ev('np', v.nid || 0, k), line = (l, b) => pick(l).replaceAll('{n}', b.v.name);

// ---------- the crowd ----------
function brawl(v, hard) { // somebody was hit with a fist
  const id = NET.actor, f = id < 0 ? null : foeOf(id); if (!f) return null; let b = BOUT.get(id);
  if (!b) { b = { foe: id, x: (f.x + v.x) / 2, y: v.y, z: (f.z + v.z) / 2, heat: .4, tick: .3, say: 1, snd: 3, chant: 0 }; BOUT.set(id, b); }
  if (b.over) b.over = 0; b.end = ''; b.v = v; b.f = f; b.last = now; b.heat = Math.min(1, b.heat + (hard ? .15 : .05)); return b;
}
function crowdDo(b, kind, loud = 1) { // everybody reacts, each a little later than the next
  if (!b || now - (b.reT || -9) < (kind === 'ooh' ? .7 : .2)) return; b.reT = now; const l = fansOf(b); for (const e of l) if (kind !== 'ooh' || Math.random() < .7) { e.rk = kind; e.rt = now + rnd(.3); e.rl = kind === 'ooh' ? rnd(1.1, .6) : rnd(3.4, 2.2); }
  if (l.length && loud) { SND.crowd({ x: b.x, y: b.y + 1.5, z: b.z }, { ooh: 0, cheer: 1, boo: 2, shk: 0 }[kind]); if (kind === 'shk' || Math.random() < .6) shout(b, kind); }
}
const shout = (b, kind) => { const l = fansOf(b).filter(e => !(e.bubT > 0)); if (l.length) pick(l).say(line(YELL[kind], b), 1.9); };
const standY = (x, z, y) => { x = Math.floor(x); z = Math.floor(z); y = Math.floor(y + .2); for (const d of [0, 1, -1]) if (SOLID[getB(x, y + d - 1, z)] && !SOLID[getB(x, y + d, z)] && !SOLID[getB(x, y + d + 1, z)] && getB(x, y + d, z) !== B.WATER) return y + d; return 0; };
const BUSY = new Set(['hurt', 'mourn', 'beg', 'flee', 'fight', 'watch', 'rest']);
function ring(b) { // who comes, and where everybody stands
  if (!b.over && !b.f.armed) for (const e of ents) if (e.type === 'villager' && e !== b.v && !e.dead && !e.imm && !e.giant && !e.grief && !BUSY.has(e.st) && !(e.thr && e.thr.t > now) && !(e.done > now) && Math.hypot(e.x - b.x, e.z - b.z) < 32 && Math.random() < .5) { e.go('watch', 99); e.bout = b; e.seatI = -1; e.near = 0; e.wt = 0; e.rk = null; e.slot = null; e.side = e.ix === (b.v.ix ^ 1) || Math.random() < .55 ? 'npc' : 'you'; if (Math.random() < .25) e.say(line(YELL.start, b), 2); }
  const l = fansOf(b), n = l.length; if (!n) return; for (const e of l) e.an = Math.atan2(e.z - b.z, e.x - b.x); l.sort((p, q) => p.an - q.an); let s = 0, c = 0; l.forEach((e, i) => { const a = e.an - i * 6.2832 / n; s += Math.sin(a); c += Math.cos(a); }); const a0 = Math.atan2(s, c), R = clamp(n * 1.2 / 6.28, 3.7, 5.2);
  l.forEach((e, i) => { const a = a0 + i * 6.2832 / n; e.slot = null; for (const r of [R, R + 1, R - .8, R + 2, R + 3.2]) { const x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (standY(x, z, b.y)) { e.slot = { x, z }; break; } } });
}
function boutTick(dt) {
  koTick(dt); if (NET.guest) return;
  for (const [id, b] of BOUT) {
    const f = b.f = foeOf(id), v = b.v; if (!f || (b.over && now > b.over)) { BOUT.delete(id); continue; }
    const live = !v.gone && Math.hypot(v.x - f.x, v.z - f.z) < 12, q = 1 - Math.exp(-1.3 * dt); b.x = lerp(b.x, live ? (f.x + v.x) / 2 : f.x, q); b.z = lerp(b.z, live ? (f.z + v.z) / 2 : f.z, q); b.y = lerp(b.y, v.y, q); b.heat = Math.max(.12, b.heat - dt * .05);
    if (ents.some(e => e.st === 'fight' && e.foe === id)) b.last = Math.max(b.last, now - 2); if (!b.over && now - b.last > 7) { b.end = b.end || 'ran'; b.over = now + .5; }
    if ((b.tick -= dt) < 0) { b.tick = .4; ring(b); } const l = fansOf(b); if (l.length > 2 && !b.chant) { b.chant = 1; b.ch = 0; b.cht = now + .8; }
    if (b.chant && b.ch < 3 && now > b.cht) { b.cht = now + .62; b.ch++; for (const e of l) if (Math.random() < .45) { e.say('FIGHT!', .55); e.rk = 'pump'; e.rt = now; e.rl = 2; } SND.crowd({ x: b.x, y: b.y + 1.5, z: b.z }, 4); }
    if (b.cnt && now > b.cnt.t) { const c = b.cnt; if (v.dead || v.st !== 'hurt') b.cnt = null; else if (c.n < c.w.length) { c.t = now + .8; const e = l.find(q => q.side === 'you') || l[0]; if (e) e.say(c.w[c.n], .9); if (l.length) SND.crowd({ x: b.x, y: b.y + 1.5, z: b.z }, 4); c.n++; } else b.cnt = null; }
    if ((b.say -= dt) < 0) { b.say = rnd(2.6, 1.1) - b.heat; const e = l.filter(q => !(q.bubT > 0)); if (e.length && !b.end && b.ch > 2) { const w = pick(e); w.say(line(Math.random() < .3 ? YELL.both : YELL[w.side], b), 2.1); } }
    if ((b.snd -= dt) < 0) { b.snd = rnd(5, 2.6); if (l.length > 2 && !b.end) SND.crowd({ x: b.x, y: b.y + 1.5, z: b.z }, b.heat > .55 ? 1 : 3); }
  }
}
const MOOD = [['arms', 3, 0], ['clap', 1, 3], ['pump', .8, 3], ['up', .1, 2.4], ['yell', 1, 2], ['point', .8, .8]];
FST.watch = (v, dt) => {
  const b = v.bout; if (!b || BOUT.get(b.foe) !== b) { v.bout = null; v.wp = ''; v.done = now + 1; if (b && b.end && Math.random() < .3) v.say(line(YELL[b.end], b), 2.6); v.next(); return; }
  const f = b.f, s = v.slot, l = s ? Math.hypot(s.x - v.x, s.z - v.z) : 0, c = Math.hypot(b.x - v.x, b.z - v.z); v.halt(); v.lk = (v.age * .4 + v.tall * 9) % 1 < .5 ? f : { x: b.v.x, y: b.v.y - (b.v.fall > .5 || b.v.dead ? 1.2 : 0), z: b.v.z };
  if (l > 2.4) { v.steer(s.x, s.z, v.old ? 2 : l > 6 ? 4.2 : 2.6, dt); v.doors(); v.wp = ''; if (v.hitH) v.away = (v.away || 0) + dt; if (v.away > 3) { v.away = 0; v.slot = null; } return; }
  if (l > (v.mv ? .2 : .75)) { v.mv = 1; const k = Math.min(1.7, l * 2.5) / l; v.vx = (s.x - v.x) * k; v.vz = (s.z - v.z) * k; if (v.hitH && v.onGround) v.vy = 7.6; if (cliff(v)) v.halt(); } else v.mv = 0;
  v.yaw += clamp(angDiff(v.yaw, yawTo(v, b.x, b.z)), -5 * dt, 5 * dt); if (c > 14) { v.wp = ''; return; }
  if (v.rk && now > v.rt) { v.wp = v.rk === 'cheer' ? (v.tall * 100 | 0) % 2 ? 'up' : 'clap' : v.rk; if (now > v.rt + v.rl) { v.rk = null; v.wt = 0; } }
  else if ((v.wt -= dt) < 0) { v.wt = rnd(4.5, 1.8); let r = Math.random() * MOOD.reduce((q, m) => q + m[1] + m[2] * b.heat, 0); for (const m of MOOD) if ((r -= m[1] + m[2] * b.heat) < 0) { v.wp = m[0]; break; } }
  if (v.wp === 'up' && !v.old && v.onGround && Math.sin(v.age * 7) > .9) v.vy = 3.4;
};

// ---------- the one who hits back ----------
function rile(v) { // does this person want to fight now?
  const id = NET.actor; if (id < 0 || v.dead || v.giant || !isV(v)) return false; if (v.imm) v.nerve = 1; else if (!bruised(v) || v.done > now) return false; else if (v.nerve === undefined) v.nerve = Math.random() < (v.old ? .6 : NERVE[v.pk] ?? .6) ? 1 : 0; else if (!v.nerve && Math.random() < .06) v.nerve = 1; // even a quiet one has a limit
  if (!v.nerve) return false; v.foe = id; v.foeT = now + 40; if (v.st === 'fight') return true; v.go('fight', 99); v.T = null; v.act = null; v.grief = null; v.bout = null; v.atk = rnd(.7, .3); v.orT = v.wpnT = v.lostT = v.cmb = 0; v.npA = -9; v.tt = rnd(7, 3); v.say(pick(v.imm ? IMMF : RILE), 2); return true;
}
const strOf = v => v.imm ? 1.5 : v.old ? .6 : v.pk === 'grumpy' ? 1.2 : v.pk === 'shy' ? .8 : 1;
function stopFight(v, how) {
  const b = BOUT.get(v.foe); v.npA = -9; v.wp = ''; v.lk = null; v.foeT = 0; v.done = v.imm ? 0 : now + 3; v.go(v.imm ? 'stalk' : 'look', 4); if (!v.imm) v.life = Math.max(v.life, 50); if (!how) return; if (how === 'won') v.jig = 3; v.say(pick(how === 'won' ? WON : ['Yeah, run!', 'Coward!', 'And do not come back!']), 2.6);
  if (b && !b.end) { b.end = how === 'won' ? 'lose' : 'ran'; b.over = now + (how === 'won' ? 5 : 3); crowdDo(b, how === 'won' ? 'cheer' : 'boo'); }
}
FST.fight = (v, dt) => {
  const f = foeOf(v.foe), b = BOUT.get(v.foe); v.lk = f; if (!f || f.dead || f.ko) { stopFight(v, f ? 'won' : ''); return; }
  const dx = f.x - v.x, dz = f.z - v.z, l = Math.hypot(dx, dz) || .01, t = npT(v), on = t < .2, stun = now < (v.stun || 0) || v.fall > .25, mv = (k, o) => { v.vx = dx / l * k - dz / l * o; v.vz = dz / l * k + dx / l * o; if (v.hitH && v.onGround) v.vy = 7.6; if (v.onGround && !v.imm && cliff(v)) v.halt(); }; v.halt(); if (b) b.v = v;
  if (f.armed && !v.imm) { // that is not fair
    if (l < 4.5) mv(-1.5, 0); v.yaw += clamp(angDiff(v.yaw, yawTo(v, f.x, f.z)), -6 * dt, 6 * dt); if ((v.wpnT -= dt) < -9) { stopFight(v, 'ran'); return; } if (!(v.bubT > 0) && Math.random() < dt) { v.say(pick(FAIR), 2.2); crowdDo(b, 'boo'); } knock(v, dt); return;
  } v.wpnT = 0; v.lostT = l > 9 ? v.lostT + dt : 0; if (v.lostT > (v.imm ? 25 : 6)) { stopFight(v, 'ran'); return; }
  if (l > 2.7 && !stun) { v.steer(f.x, f.z, v.old ? 2 : 4.1, dt); v.doors(); knock(v, dt); return; }
  v.yaw += clamp(angDiff(v.yaw, yawTo(v, f.x, f.z)), -9 * dt, 9 * dt);
  if (!stun) { if ((v.orT -= dt) < 0) { v.orT = rnd(2.2, .7); v.orb = pick([-1, 1, 1, -1, 0]); } mv(clamp((l - (on ? 1.24 : v.atk < .3 ? 1.45 : 1.85)) * 5, -2.6, on ? 4.5 : 2.6), on ? 0 : v.orb * .95); }
  if (on && !v.npH && t >= .11) { v.npH = 1; land(v, f, l, b); }
  if (!on && !stun) { if (v.cmb > 0 && t < .5) { if (l < 2.1) swingAt(v, (v.npK + 1) % 6); v.cmb--; } else if ((v.atk -= dt) < 0 && l < 2) { v.cmb = Math.random() * 3 | 0; swingAt(v, Math.random() * 6 | 0); v.atk = rnd(1.1, .3) * (v.old ? 1.5 : v.imm ? .6 : v.life < 45 ? 1.3 : 1); } }
  if ((v.tt -= dt) < 0) { v.tt = rnd(9, 4); if (!(v.bubT > 0)) v.say(pick(v.imm ? IMMF : TAUNT), 1.9); } knock(v, dt);
};
function swingAt(v, k) { const L = v.lost || {}; for (let i = 0; i < 6 && L[COMBO[k][0] === 'r' ? 'arm1' : 'arm-1']; i++) k = (k + 1) % 6; if (L[COMBO[k][0] === 'r' ? 'arm1' : 'arm-1']) return; v.npA = now; v.npK = k; v.npH = 0; npEv(v, k); SND.swoosh(COMBO[k][1], 0, .9, v); }
function land(v, f, l, b) { // the punch arrives, unless the player ducked or stepped back
  const [h, k] = COMBO[v.npK], ok = l < 1.95 && Math.abs(f.y - v.y) < 1.4 && Math.abs(angDiff(v.yaw, yawTo(v, f.x, f.z))) < .6; if (!ok) return; if (f.duck && k !== 'u') { crowdDo(b, 'ooh'); return; }
  const n = POWER[k] * strOf(v), side = h === 'r' ? -1 : 1, d = [(f.x - v.x) / l, (f.z - v.z) / l]; npEv(v, 10); if (b) b.heat = Math.min(1, b.heat + .06); if (k !== 's') crowdDo(b, 'ooh');
  if (!v.foe) punched(k, side, d[0], d[1], n, v.name); else { SND.punch(k, 0, v); const p = NET.players.get(v.foe); if (p) sendTo(p.conn, { t: 'pnch', k, s: side, x: r2(d[0]), z: r2(d[1]), n: Math.round(n), by: v.name }); }
}
const parry = v => now > (v.stun || 0) && npT(v) > .2 && Math.random() < (v.imm ? .2 : v.old ? .2 : .34);
function down(v, l, again) { v.st = 'hurt'; v.stT = 60; v.grief = null; v.T = null; v.npA = -9; v.wp = ''; v.lk = null; v.ko = again ? 1 : 2; v.again = again; v.act = l[2] > -.25 ? 'back' : 'prone'; v.actT = 0; v.actL = again ? rnd(3.6, 2.6) : rnd(10, 8); if (v.kb) { v.kb[0] *= 1.6; v.kb[1] *= 1.6; } }
function knockout(v, b, l) { // lost, but alive
  v.life = 45; v.graceT = now + 1.3; v.done = now + 45; v.nerve = 0; v.koT = now; down(v, l, 0); SND.groan(v); NET.toast(`KNOCKOUT! You beat ${v.name}!`); if (!b) return; b.end = 'win'; b.over = now + 6.5; b.heat = 1; b.reT = -9; crowdDo(b, 'cheer'); b.cnt = { n: 0, t: now + .7, w: ['ONE!', 'TWO!', 'THREE!', 'KNOCKOUT!'] };
}
function upAgain(v) { const b = BOUT.get(v.foe); v.again = v.ko = 0; v.T = null; v.act = null; v.go('fight', 99); v.atk = .7; v.npA = -9; v.cmb = v.orT = v.lostT = v.wpnT = 0; v.tt = 5; v.say(pick(AGAIN), 2); crowdDo(b, 'cheer'); }
const soft = v => !P.wid && bruised(v), SOFT = ['Okay, okay! You win!', 'I do not want to fight!', 'My jaw...', 'Ow. Ow. Ow.', 'What is wrong with you?', 'I need to sit down...'];

// ---------- poses ----------
Object.assign(EX, { yell: [.8, .22, -.012, .1, .15, .012, 1], daze: [.25, -.3, .01, .05, .12, .02, .4] });
Object.assign(POSE, {
  guard(T, v) {
    const t = npT(v), s = Math.sin(v.age * 6.5), blk = now - (v.blA ?? -9) < .4, stun = now < (v.stun || 0); T.rate = 12; T.snap = 16; T.face = stun ? 'pain' : 'grim'; T.bend = .13 + s * .025; T.twist = .22; T.h = [.32 + s * .06, -.16 - s * .06]; T.n = [.4, .32]; T.hand = [[-.13, 1.36 + s * .02, -.4], [.14, 1.33 - s * .02, -.31]];
    if (blk) { T.bend = .3; T.snap = 40; T.rate = 26; T.hand = [[-.08, 1.5, -.29], [.08, 1.52, -.28]]; T.face = 'pain'; return; } if (stun) { T.hand = [[-.2, 1.15, -.3], [.2, 1.1, -.28]]; return; } if (t > .5) return;
    const [h, k] = COMBO[v.npK || 0], i = h === 'r' ? 1 : 0, x = i ? 1 : -1, w = sstep(0, .06, t) * (1 - sstep(.06, .11, t)), p = sstep(.05, .11, t) * (1 - sstep(.16, .4, t)); T.rate = 30; T.snap = 45; T.twist = x * (.55 * p - .4 * w); T.bend = .13 + p * .2; T.face = p > .3 ? 'yell' : 'grim';
    T.hand[i] = v3.mix(v3.add(T.hand[i], k === 'u' ? [0, -.36, .12] : [x * .1, -.06, .2], w), k === 'h' ? [-.2 * x, 1.58, -.62] : k === 'u' ? [.04 * x, 1.78, -.5] : [.02 * x, 1.6, -.8], p);
  },
  arms: (T, v) => { T.hand = [[.16, 1.1, -.25], [-.16, 1.04, -.27]]; T.face = 'neutral'; T.bend = .03 + Math.sin(v.age * 2) * .02; }, clap: (T, v) => { const c = Math.abs(Math.sin(v.age * 9)) * .15; T.snap = 40; T.hand = [[-.04 - c, 1.24, -.4], [.04 + c, 1.24, -.4]]; T.face = 'happy'; },
  pump: (T, v) => { const s = Math.sin(v.age * 8.5); T.snap = 30; T.rate = 14; T.hand = [[-.2, 1.05, -.24], [.33, 1.62 + s * .16, -.16 - s * .05]]; T.face = s > 0 ? 'yell' : 'happy'; T.twist = -.12; T.bend = s * .05; }, up: (T, v) => { const s = Math.sin(v.age * 9) * .07; T.snap = 26; T.hand = [[-.3 - s, 1.76, -.08], [.3 - s, 1.76, -.08]]; T.face = 'yell'; T.bend = -.07; },
  yell: (T, v) => { T.hand = [[-.14, 1.5, -.28], [.14, 1.5, -.28]]; T.face = 'yell'; T.bend = .12 + Math.sin(v.age * 7) * .05; }, point: (T, v) => { T.hand = [[-.05, 1.0, -.27], [.08, 1.34, -.56]]; T.face = 'happy'; T.bend = .08 + Math.max(0, Math.sin(v.age * 10)) * .06; },
  ooh: T => { T.snap = 24; T.rate = 16; T.hand = [[-.22, 1.72, -.04], [.22, 1.72, -.04]]; T.face = 'shock'; T.bend = -.1; }, boo: (T, v) => { T.hand = [null, [.3, 1.12 + Math.sin(v.age * 6) * .06, -.44]]; T.face = 'yell'; T.bend = .1; }, shk: T => { T.hand = [[-.05, 1.42, -.31], [.04, 1.4, -.31]]; T.face = 'fear'; T.bend = .06; }
});
function npcFx(nid, k) { const v = nids.get(nid); if (!v) return; if (k < 6) { v.npA = now; v.npK = k; SND.swoosh(COMBO[k][1], 0, .9, v); } else if (k === 6) v.blA = now; else if (k === 7) v.stun = now + .35; else if (k === 10) SND.punch('h', 0, v); }

// ---------- being hit yourself ----------
let hinted = 0;
function punched(k, side, dx, dz, n, by) {
  if (P.dead || P.ko > 0 || !P.inGame || P.fly) return; if (!hinted) { hinted = 1; toast('Hold C to duck under punches, or step back!'); } SND.punch(k, side); SND.hurt(); const u = k === 's' ? 2.8 : 3.8; P.vx += dx * u; P.vz += dz * u; if (k === 'u' && P.onGround) P.vy = 3; shake = Math.max(shake, k === 's' ? .18 : .3); P.jy = (P.jy || 0) + side * (k === 'h' ? .26 : .07); P.jp = (P.jp || 0) + (k === 'u' ? .3 : k === 's' ? .1 : .02);
  $('#flash').style.opacity = k === 's' ? .25 : .4; if (SET.gore) goreL = Math.max(goreL, k === 's' ? .16 : .3); P.bar = (P.bar ?? 100) - n; P.barT = now; P.ow = (P.ow || 0) + 1; if (!NET.on && !SET.creative) hurt(k === 's' ? 1 : 2, `${by} beat you up.`); if (P.bar <= 0 && !P.dead) { P.bar = 0; P.ko = 3.6; P.vx += dx * 4; P.vz += dz * 4; toast(`KNOCKED OUT! ${by} wins this one.`); SND.land('soft', B.DIRT); }
}
function koTick(dt) {
  if (P.dead || !P.inGame) { P.ko = 0; P.bar = 100; } if (P.ko > 0 && (P.ko -= dt) <= 0) { P.ko = 0; P.bar = 60; P.barT = now; } else if (!(P.ko > 0) && now - (P.barT || 0) > 5) P.bar = Math.min(100, (P.bar ?? 100) + dt * 14);
  P.koK = lerp(P.koK || 0, P.ko > .7 ? 1 : 0, 1 - Math.exp(-(P.ko > .7 ? 7 : 3.5) * dt)); const q = Math.exp(-7 * dt); P.jy = (P.jy || 0) * q; P.jp = (P.jp || 0) * q;
}
let vsS = '', vsT = -9, vsN = '';
const vsOf = v => v.st === 'fight' || (v.again && v.st === 'hurt') ? v.foe + ',' + Math.round(clamp(v.imm ? v.life : (v.life - 22) / .78, 0, 100)) : v.koT && now - v.koT < 3 && !v.dead ? v.foe + ',0' : '';
function fightHud() { // both bars at the top
  let q = null; const me = String(NET.me || 0); for (const e of ents) if (e.type === 'villager') { const s = NET.guest ? e.vs : vsOf(e); if (s && s.split(',')[0] === me) { q = [e.name, +s.split(',')[1]]; if (!NET.guest && BOUT.get(e.foe) && BOUT.get(e.foe).v === e) break; } }
  if (q) { vsT = now; vsN = q[0]; } const on = q || now - vsT < 1.5 || P.ko > 0, s = on ? [Math.round(P.bar ?? 100), q ? q[1] : -1, vsN].join() : ''; $('#kod').style.opacity = (P.koK || 0) * .82; if (s === vsS) return; vsS = s; $('#fight').style.opacity = on ? 1 : 0; if (!on) return; $('#fight i:first-of-type u').style.width = Math.max(0, P.bar ?? 100) + '%'; if (q) $('#fight i:last-of-type u').style.width = q[1] + '%'; $('#fight b:last-child').textContent = vsN;
}
