// ---------- recorded sounds ----------
// SFX_DATA comes from js/sfx-data.js: { name: [gain, base64 Ogg Opus, ...] }. All recordings are CC0, see SOUNDS.md.
// Until they are decoded (or if that fails) the old synthesized sounds are used.
const SMP = {}, smpLast = {}, smpLive = [];
(() => {
  const s = document.createElement('script'); s.src = 'js/sfx-data.js?v=5'; s.async = true;
  s.onload = async () => {
    const dec = new OfflineAudioContext(1, 1, 48000), names = Object.keys(SFX_DATA);
    for (const n of names) try {
      const [gain, ...list] = SFX_DATA[n], bufs = [];
      for (const b of list) { const r = atob(b), u = new Uint8Array(r.length); for (let i = 0; i < u.length; i++) u[i] = r.charCodeAt(i); bufs.push(await dec.decodeAudioData(u.buffer)); }
      SMP[n] = { gain, bufs, last: -1 }; delete SFX_DATA[n];
    } catch (e) { console.warn('sound', n, e.message); }
  };
  document.head.append(s);
})();
// plays one variant of a recording; p = world position (null = the player), returns false if it is not loaded
// o: r = audible range, rate, gap = shortest time between two of them, delay, dur, key = cut off the previous one with this key
function smp(name, v = 1, p = null, o = {}) {
  const S_ = SMP[name]; if (!S_) return false; if (!AC) return true;
  const t = AC.currentTime + (o.delay || 0), R = o.r || 26; let pan = o.pan || 0, lp = 0;
  if (o.gap) { if (t - (smpLast[name] ?? -9) < o.gap) return true; smpLast[name] = t; }
  if (p) {
    const dx = p.x - cam.x, dy = (p.y || 0) - cam.y, dz = p.z - cam.z, d = Math.hypot(dx, dy, dz), k = clamp(1 - d / R, 0, 1); v *= k * k; const up = caveK > .05 && lightAt(p.x, (p.y || 0) + 1, p.z)[0] > .3 ? 1 - .85 * caveK : 1; v *= up; if (v < .004) return true; // the surface is muffled from below
    pan = clamp((dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw)) / Math.max(d, 2.5), -1, 1) * .75; lp = (900 + 17000 * k ** 2.2) * up;
  }
  while (smpLive.length > 36) { const q = smpLive.shift(); try { q.s.stop(); } catch (e) { } }
  let i = Math.random() * S_.bufs.length | 0; if (i === S_.last && S_.bufs.length > 1) i = (i + 1) % S_.bufs.length; S_.last = i;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = S_.bufs[i]; s.playbackRate.value = (o.rate || 1) * rnd(1.04, .96); g.gain.value = v * S_.gain;
  let out = s; if (lp && lp < 16000) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; out.connect(f); out = f; }
  out.connect(g); if (pan) { const q = AC.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(master); } else g.connect(master);
  if (o.key) { const old = smpLive.find(q => q.key === o.key); if (old) { old.key = null; old.g.gain.setTargetAtTime(old.v * .25, t, .05); } }
  const L = { s, g, v: g.gain.value, key: o.key }; smpLive.push(L); s.onended = () => { const j = smpLive.indexOf(L); if (j >= 0) smpLive.splice(j, 1); };
  s.start(t); if (o.dur) { g.gain.setTargetAtTime(0, t + o.dur, .06); s.stop(t + o.dur + .4); } return true;
}
const STEPS = { [B.GRASS]: 'grass', [B.LEAVES]: 'grass', [B.TALLGRASS]: 'grass', [B.SAND]: 'sand', [B.GRAVEL]: 'gravel', [B.DIRT]: 'dirt' };
const matOf = (k, id) => STEPS[id] || (k === 'soft' ? 'dirt' : k === 'glass' ? 'stone' : k);
const voice = p => 1 + (((p.var ?? Math.abs(p.x * 7.3 + p.z * 3.1)) * 7.7) % 1 - .5) * .16; // everybody gets their own pitch
{
  const old = { ...SND }, mf = p => p && p.fem ? '_f' : '_m';
  const use = (n, f) => { SND[n] = (...a) => { if (!f(...a)) old[n](...a); }; };
  use('shot', (w, p = null) => {
    if (w.snd) { let ok = false; w.snd.forEach(([n, v, rate, delay], i) => { ok = smp(n, v * (p ? 1.15 : .95), p, { r: w.scope ? 170 : 110, rate, delay, key: w.auto ? 'r' + i + (p ? p.pid ?? 'x' : '') : 0 }) || ok; }); if (ok && !p && !w.bolt) smp('casing', .2, null, { delay: rnd(.62, .45), gap: .06 }); return ok; }
    const n = w.rocket ? 'rocket' : w.pel > 1 ? 'shotgun' : w.auto ? 'rifle' : 'deagle', ok = smp(n, p ? 1.15 : .95, p, { r: 110, key: w.auto ? 'r' + (p ? p.pid ?? 'x' : '') : 0 });
    if (ok && !p) { if (w.pel > 1) { smp('pump', .55, null, { delay: .33 }); smp('casing', .22, null, { delay: 1.05, rate: .7 }); } else if (!w.rocket) smp('casing', .2, null, { delay: rnd(.62, .45), gap: .06 }); } return ok;
  });
  use('reload', () => smp('bolt', .6)); use('pump', () => smp('pump', .6)); use('magOut', () => smp('magOut', .55)); use('magIn', () => smp('magIn', .7)); use('shellIn', () => smp('shell', .6));
  // bare fists: k = kind of punch (s straight, h hook, u uppercut), side = -1 left .. 1 right; hooks and uppercuts sound heavier
  const heavy = { s: 1, h: .92, u: .86 }; use('swoosh', (k, side, v, p = null) => smp('punchAir', v, p, { r: 14, rate: heavy[k], pan: side * .3 }));
  use('punch', (k, side, p = null) => smp('punch', k === 's' ? 1 : 1.15, p, { rate: heavy[k], pan: side * .15 })); use('punchWall', (k, side, p = null) => smp('punchWall', .85, p, { rate: heavy[k], pan: side * .15 }));
  use('slash', () => smp('slash', .6)); use('boom', p => smp('boom', 1.5, p, { r: 150 }));
  use('squish', p => smp('flesh', .75, p, { gap: .04 })); use('gore', p => smp('gore', 1, p, { r: 34, gap: .05 })); use('splat', p => smp('splat', .35, p, { gap: .07 }));
  use('scream', p => smp('scream' + mf(p), .9, p, { r: 48, rate: voice(p), gap: .12 })); use('wail', p => smp('wail' + mf(p), .75, p, { r: 38, rate: voice(p), gap: .5 }));
  use('groan', p => smp('groan' + mf(p), .55, p, { rate: voice(p), gap: .25 })); use('sob', p => smp('sob' + mf(p), .45, p, { rate: voice(p) * 1.06, gap: .3 })); use('gasp', p => smp('gasp' + mf(p), .5, p, { rate: voice(p), gap: .3 }));
  use('hurt', () => smp('hurt', .6, null, { gap: .25 }));
  use('cow', p => smp('cow', .95, p, { r: 38, rate: voice(p), gap: .6 })); use('pig', p => smp('pig', .6, p, { rate: voice(p), gap: .3 })); use('sheep', p => smp('sheep', .65, p, { r: 32, rate: voice(p), gap: .4 }));
  use('step', (k, id) => smp('step_' + matOf(k, id), P.duck ? .09 : keys.ShiftLeft || keys.ShiftRight ? .42 : .3)); use('land', (k, id) => smp('step_' + matOf(k, id), .7, null, { rate: .82 }));
  use('dig', (k, p, v = 1, id) => smp((v < 1 ? 'tap_' : 'dig_') + (k === 'glass' ? 'glass' : k === 'wood' ? 'wood' : k === 'soft' ? 'soft' : 'stone'), .7 * (v < 1 ? .7 : 1), p));
  use('door', (p, open) => smp(open ? 'doorOpen' : 'doorClose', .6, p)); use('pop', p => smp('pop', .35, p, { gap: .05 })); use('click', () => smp('click', .3)); use('munch', () => smp('munch', .6)); use('burp', p => smp('burp', .5, p));
  use('splash', p => smp('splash', .6, p, { gap: .08 })); use('trickle', p => smp('trickle', .25, p, { gap: .15 }));
  use('chirp', () => smp('bird', .3, null, { rate: rnd(1.15, .9) })); use('cricket', () => smp('cricket', .22));
  use('thunder', d => { const near = clamp(1 - d / 170, 0, 1); return smp(d < 85 ? 'thunderNear' : 'thunderFar', (.55 + near * .75) * (1 - .8 * caveK)); });
}
// looping rain and wind; replaces the filtered noise from nature.js as soon as the recordings are there
const LOOPS = {}, oldRain = rainSnd;
rainSnd = function (dt) {
  if (!AC || !SMP.rain || !SMP.wind) return oldRain(dt); if (rainN_) { rainN_.g.gain.value = rainN_.g2.gain.value = 0; }
  const roof = lightAt(cam.x, cam.y, cam.z)[0] ** 2, on = (playing() ? 1 : .3) * (1 - caveK) ** 1.5; // no weather down in a cave
  for (const [n, v, f] of [['rain', wx.rain * (.12 + .5 * roof) * on, 900 + 15000 * roof], ['wind', (.05 + Math.max(0, wx.wind - .2) * .7) * (.3 + .7 * roof) * on, 500 + 5000 * roof]]) {
    let l = LOOPS[n]; if (!l) { const s = AC.createBufferSource(), g = AC.createGain(), q = AC.createBiquadFilter(); s.buffer = SMP[n].bufs[0]; s.loop = true; q.type = 'lowpass'; g.gain.value = 0; s.connect(q).connect(g).connect(master); s.start(); l = LOOPS[n] = { g, q }; }
    l.g.gain.setTargetAtTime(v * SMP[n].gain, AC.currentTime, .4); l.q.frequency.setTargetAtTime(f, AC.currentTime, .3);
  }
};
