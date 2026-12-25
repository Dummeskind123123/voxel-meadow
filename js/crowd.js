'use strict';
// ---------- Crowd sounds, computed when the game starts (no recordings) ----------
// Every voice is a buzz (vocal cords) through three resonators (mouth shape); many voices with their own pitch and timing make a crowd.
{
  const SR = 24000, rn = (a, b = 0) => b + Math.random() * (a - b), at = (l, t) => { const x = t * (l.length - 1), i = Math.min(l.length - 2, x | 0), k = x - i; return Array.isArray(l[0]) ? l[i].map((v, j) => v + (l[i + 1][j] - v) * k) : l[i] + (l[i + 1] - l[i]) * k; };
  const KIND = { // mouth shapes over time, pitch over time, loudness of the resonators, seconds, voices
    ooh: { f: [[330, 760, 2350], [430, 900, 2450], [360, 780, 2350]], p: [1.18, 1.3, 1.02, .82], g: [1, .55, .1], s: 1.25, n: 15 }, yeah: { f: [[330, 2100, 2850], [560, 1800, 2600], [790, 1280, 2550], [760, 1220, 2500]], p: [1.15, 1.42, 1.5, 1.3, 1.1], g: [1, .7, .3], s: 1.5, n: 16 },
    boo: { f: [[300, 700, 2300], [320, 760, 2300], [310, 700, 2300]], p: [.92, .9, .84, .74], g: [1, .5, .08], s: 1.6, n: 14 }, hey: { f: [[620, 1750, 2550], [480, 2000, 2650], [360, 2150, 2700]], p: [1.2, 1.32, 1.05], g: [1, .7, .3], s: .5, n: 15, tight: 1 }
  };
  const room = a => { for (const [d, g] of [[.031, .22], [.053, .17], [.089, .11]]) { const n = d * SR | 0; for (let i = n; i < a.length; i++) a[i] += a[i - n] * g; } return a; }; // echo from the houses
  const done = (a, rms = .16) => { let s = 0, n = 0; for (const v of a) if (Math.abs(v) > 1e-4) { s += v * v; n++; } const k = rms / Math.sqrt(s / Math.max(1, n)); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k * 1.2) / 1.2; const b = new AudioBuffer({ length: a.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(a, 0); return b; };
  const voices = q => {
    const N = (q.s + .45) * SR | 0, out = new Float32Array(N);
    for (let v = 0; v < q.n; v++) {
      const fem = v % 2, f0 = fem ? rn(265, 185) : rn(150, 92), sc = fem ? rn(1.22, 1.1) : rn(1.06, .94), st = rn(q.tight ? .05 : .2) * SR | 0, L = q.s * rn(1.05, .8) * SR | 0, amp = rn(1, .45), vib = rn(6.5, 4.5), vd = rn(.022, .006), z = [0, 0, 0, 0, 0, 0]; let ph = rn(1), lo = 0, jit = 0, c = null;
      for (let i = 0; i < L && st + i < N; i++) {
        const t = i / L; if (i % 48 === 0) { jit = jit * .9 + rn(.006, -.006); c = at(q.f, t).map((f, j) => { const w = 2 * Math.PI * f * sc / SR, r = Math.exp(-Math.PI * [95, 120, 190][j] / SR); return [2 * r * Math.cos(w), -r * r, (1 - r) * q.g[j] * 9]; }); }
        const p = f0 * at(q.p, t) * (1 + Math.sin(i / SR * 6.283 * vib) * vd + jit); ph += p / SR; if (ph > 1) ph -= 1; lo += ((ph < .6 ? Math.sin(ph / .6 * Math.PI) ** 2 * (1 - ph) : 0) - .18 + rn(.09, -.09) - lo) * .62; let s = 0; for (let j = 0; j < 3; j++) { const y = c[j][0] * z[j * 2] + c[j][1] * z[j * 2 + 1] + lo * c[j][2]; z[j * 2 + 1] = z[j * 2]; z[j * 2] = y; s += y; }
        out[st + i] += s * amp * Math.min(1, i / (SR * (q.tight ? .02 : .07))) * Math.min(1, (L - i) / (SR * .22));
      }
    } return done(room(out));
  };
  const claps = () => { const N = 2.6 * SR | 0, out = new Float32Array(N); for (let p = 0; p < 11; p++) { const r = rn(.3, .19), w = 2 * Math.PI * rn(2300, 950) / SR, a = rn(1, .35); for (let t = rn(.35); t < 2.2 - rn(.5); t += r * rn(1.12, .9)) { const o = t * SR | 0; let y1 = 0, y2 = 0; const R = .93; for (let i = 0; i < 900 && o + i < N; i++) { const y = 2 * R * Math.cos(w) * y1 - R * R * y2 + rn(1, -1) * Math.exp(-i / 95); y2 = y1; y1 = y; out[o + i] += y * a * .4; } } } return done(room(out), .11); };
  const whistle = () => { const N = .95 * SR | 0, out = new Float32Array(N); let ph = 0; for (let i = 0; i < .72 * SR; i++) { const t = i / SR, f = t < .22 ? 1500 + 6500 * t : t < .3 ? 0 : 1900 + 1500 * Math.sin((t - .3) / .42 * Math.PI) ; if (!f) continue; ph += (f + Math.sin(t * 180) * 25) / SR; out[i] = (Math.sin(ph * 6.283) + rn(.12, -.12)) * Math.min(1, (t < .3 ? t : t - .3) * 40, (t < .3 ? .22 - t : .72 - t) * 30); } return done(room(out), .1); };
  const jobs = [['c_ooh', () => voices(KIND.ooh), 3], ['c_yeah', () => voices(KIND.yeah), 3], ['c_boo', () => voices(KIND.boo), 2], ['c_hey', () => voices(KIND.hey), 3], ['c_clap', claps, 2], ['c_whistle', whistle, 1]].flatMap(([n, f, k]) => Array(k).fill([n, f]));
  const work = () => { const j = jobs.shift(); if (!j) return; try { const b = j[1](); (SMP[j[0]] = SMP[j[0]] || { gain: 1, bufs: [], last: -1 }).bufs.push(b); } catch (e) { console.warn('crowd', e.message); return; } setTimeout(work, 90); }; setTimeout(work, 2500);
}
SND.crowd = (p, k = 0) => { // 0 ooh, 1 cheer, 2 boo, 3 applause, 4 one shout
  const o = { r: 40, gap: .3 }; if (k === 0) smp('c_ooh', .8, p, o); else if (k === 2) smp('c_boo', .75, p, o); else if (k === 3) smp('c_clap', .6, p, o); else if (k === 4) smp('c_hey', .85, p, o); else { smp('c_yeah', .85, p, o); smp('c_clap', .55, p, { ...o, delay: .25 }); if (Math.random() < .5) smp('c_whistle', .3, p, { ...o, delay: rnd(.8, .2) }); }
};
