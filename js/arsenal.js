'use strict';
// ---------- More weapons: M4, sniper rifle, Uzi, minigun, and the models of the Molotov cocktail and the nuke ----------
// The fire and the big explosion are in fire.js
Object.assign(I, { M4: 130, SNIPER: 131, UZI: 132, MINIGUN: 133, MOLOTOV: 134, NUKE: 135 });
wdef(I.M4, 'M4 Carbine', { dmg: 16, mag: 30, cd: .075, rel: 1.55, spread: .008, kick: .3, pel: 1, auto: 1, len: .7 });
wdef(I.SNIPER, 'Sniper Rifle', { dmg: 120, mag: 5, cd: 1.25, rel: 2.3, spread: .03, kick: 2.6, pel: 1, len: .95, scope: 1, bolt: 1, rng: 240 });
wdef(I.UZI, 'Uzi', { dmg: 11, mag: 32, cd: .05, rel: 1.3, spread: .032, kick: .26, pel: 1, auto: 1, len: .38 });
wdef(I.MINIGUN, 'Minigun', { dmg: 15, mag: 200, cd: .05, rel: 3.4, spread: .026, kick: .16, pel: 1, auto: 1, len: .9, spin: 1, heavy: .72, rl: 'New belt' });
wdef(I.MOLOTOV, 'Molotov', { dmg: 0, thr: 'molly', rls: .2, mag: 1, cd: .3, rel: 1, spread: 0, kick: 0, pel: 1, len: .2, rl: 'Lighting the next one', rdy: 'Lit' });
wdef(I.NUKE, 'Nuke', { dmg: 0, thr: 'nuke', rls: .42, mag: 1, cd: .5, rel: 6, spread: 0, kick: 0, pel: 1, len: .4, heavy: .62, rl: 'Getting a new nuke', rdy: 'Armed' });
WPN.push(I.SNIPER, I.MINIGUN, I.MOLOTOV, I.NUKE, I.M4, I.UZI);
for (const [id, s] of [[I.M4, 'Fast and very accurate. The red dot shows where you hit.'], [I.SNIPER, 'Right click looks through the scope. One shot to the head or body kills, even far away.'], [I.UZI, 'Tiny and wild. Empties 32 rounds in under two seconds.'], [I.MINIGUN, 'Spins up first, then shreds everything. Makes you slow.'], [I.MOLOTOV, 'Bursts into flames. Trees, wood and people catch fire, rain and water put it out.'], [I.NUKE, 'Carried with both hands. Throw it and run, it blows up after six seconds and leaves a huge crater.']]) DEF[id].about = s;

const TAN = 0xa58c64, GUNK = 0x2b2e34, GUNK2 = 0x3a3e46, YEL = 0xe6b422, HULL = 0x59613c;
const NR = .475, nukeD = z => z < -.22 ? .95 * Math.sqrt(Math.max(0, 1 - ((z + .22) / .86) ** 2)) : z < .36 ? .95 : .95 - (z - .36) * .95; // diameter along the bomb
MODEL[I.M4] = wmodel(o => {
  o.g('body'); o.b(0, .034, .015, .036, .056, .2, GUNK); o.cham(0, .0765, -.012, .043, .05, .262, .009, GUNK2); o.b(0, .012, -.082, .038, .06, .074, GUNK); o.b(0, .03, -.128, .03, .04, .03, GUNK);
  o.b(0, .1045, -.13, .021, .01, .52, GUNK2); for (let i = 0; i < 26; i++) o.b(0, .1115, -.38 + i * .0198, .0215, .007, .0105, GUNK);
  o.cham(0, .0765, -.262, .052, .052, .27, .011, TAN, TX.grip); for (const y of [.0765]) o.pair(.0265, y, -.262, .006, .02, .25, TAN); o.b(0, .0485, -.262, .02, .008, .25, GUNK2); o.cham(0, .0765, -.401, .047, .047, .014, .01, GUNK);
  o.tube(0, .0765, -.47, .0195, .16, GUNK); o.tube(0, .0765, -.43, .03, .03, GUNK); o.tube(0, .0765, -.565, .0275, .06, GUNK); for (let i = 0; i < 3; i++) o.pair(.0134, .0765, -.55 - i * .015, .0014, .012, .007, BORE, TX.plain); o.tube(0, .0765, -.5965, .014, .003, BORE, TX.plain);
  o.b(0, .126, -.395, .014, .03, .012, GUNK); o.b(0, .146, -.395, .003, .014, .003, BLACK);
  o.b(0, .117, -.03, .026, .012, .05, BLACK); o.pair(.0185, .14, -.03, .005, .042, .046, BLACK); o.b(0, .1215, -.03, .036, .007, .046, BLACK); o.b(0, .161, -.03, .042, .006, .048, BLACK); o.b(.0235, .13, -.03, .008, .016, .018, GUNK2, TX.grip);
  o.tube(0, .0705, .165, .029, .17, GUNK); o.cham(0, .054, .235, .036, .074, .12, .01, TAN, TX.grip); o.b(0, .02, .265, .03, .05, .07, TAN, TX.grip, -.35); o.cham(0, .036, .3, .038, .118, .022, .008, TAN, TX.grip); o.b(0, .036, .314, .034, .112, .012, BLACK, TX.grip);
  o.b(0, -.045, .08, .032, .115, .042, TAN, TX.grip, -.3); o.b(0, .003, .07, .032, .03, .05, GUNK); guard(o, .012, .013, .08); o.b(0, .0965, .118, .034, .008, .022, BLACK); for (const [y, z] of [[.034, .06], [.03, .005], [.052, .095]]) o.pair(.0184, y, z, .0016, .008, .008, STEEL, TX.metal); o.b(-.0195, .036, -.025, .004, .022, .016, BLACK);
  o.b(0, .034, -.33, .026, .03, .034, GUNK); o.b(0, -.008, -.33, .029, .078, .029, BLACK, TX.grip); o.b(0, -.049, -.33, .033, .008, .033, GUNK);
  o.g('slide'); o.b(.0205, .076, -.02, .004, .021, .07, STEEL, TX.metal);
  o.g('mag'); for (const [y, z, a, h] of [[-.02, -.084, .04, .06], [-.07, -.091, .16, .056], [-.116, -.102, .27, .052]]) { o.b(0, y, z, .025, h, .062, TAN, TX.gunsteel, a); for (const d of [.014, -.004]) o.pair(.0128, y, z + d, .002, h, .006, 0x8d7650, TX.gunsteel, a); } o.b(0, -.143, -.11, .031, .009, .069, 0x7c6746, TX.grip, .3); o.b(0, .018, -.082, .012, .012, .046, BRASS, TX.metal);
});
MODEL[I.SNIPER] = wmodel(o => {
  o.g('body'); o.cham(0, .02, -.17, .054, .058, .44, .012, OLIVE, TX.grip); o.b(0, .0465, -.17, .036, .01, .42, GUNK); o.cham(0, .0745, .0, .044, .05, .3, .01, GUNK2); o.b(.0215, .08, .012, .004, .02, .08, BORE, TX.plain);
  o.tube(0, .0745, -.26, .034, .26, GUNK); o.tube(0, .0745, -.56, .026, .5, GUNK2); for (let i = 0; i < 6; i++) o.pair(.0128, .0745, -.42 - i * .055, .0012, .006, .036, BORE, TX.plain); o.cham(0, .0745, -.835, .044, .036, .085, .009, GUNK); for (let i = 0; i < 3; i++) o.pair(.0222, .0745, -.812 - i * .022, .0014, .02, .01, BORE, TX.plain); o.tube(0, .0745, -.8785, .016, .003, BORE, TX.plain);
  o.b(0, .0, .055, .05, .07, .08, OLIVE, TX.grip); o.b(0, -.056, .09, .036, .13, .048, OLIVE, TX.grip, -.38); o.b(0, .03, .145, .046, .056, .14, OLIVE, TX.grip); o.cham(0, .012, .3, .045, .106, .2, .012, OLIVE, TX.grip); o.b(0, -.028, .235, .04, .05, .11, OLIVE, TX.grip, .5); o.cham(0, .0715, .275, .038, .034, .15, .01, BLACK, TX.grip); o.cham(0, .006, .407, .047, .128, .022, .01, BLACK, TX.grip); guard(o, -.012, .03, .085);
  for (const k of [-1, 1]) { o.b(k * .034, .008, -.27, .012, .014, .24, BLACK); o.b(k * .034, .008, -.155, .016, .02, .022, GUNK2); } o.b(0, -.008, -.385, .05, .016, .03, GUNK);
  o.b(0, .103, -.06, .022, .012, .2, GUNK); for (const z of [-.115, .0]) { o.b(0, .118, z, .024, .028, .022, BLACK); o.tube(0, .142, z, .041, .02, BLACK); }
  o.tube(0, .142, -.05, .034, .3, GUNK); o.tube(0, .142, -.2, .042, .02, GUNK); o.tube(0, .142, -.245, .058, .09, GUNK); o.tube(0, .142, -.2885, .05, .006, 0x3f63a8, TX.metal); o.tube(0, .142, .085, .042, .03, GUNK); o.tube(0, .142, .125, .049, .06, GUNK); o.tube(0, .142, .1555, .04, .003, 0x24406e, TX.metal); o.b(0, .168, -.055, .024, .024, .024, BLACK, TX.grip); o.b(.026, .142, -.055, .022, .022, .022, BLACK, TX.grip); o.b(-.026, .142, -.055, .02, .026, .026, GUNK2, TX.grip);
  o.g('bolt'); o.tube(0, .0745, .115, .023, .11, CHROME, TX.metal); o.b(.022, .07, .128, .034, .012, .014, CHROME, TX.metal); o.b(.045, .055, .134, .014, .034, .014, CHROME, TX.metal, 0, .5); o.tube(.0565, .038, .134, .024, .024, BLACK, TX.grip);
  o.g('mag'); o.b(0, -.022, -.035, .034, .072, .088, GUNK); o.b(0, -.06, -.035, .039, .01, .094, BLACK, TX.grip); o.b(0, .02, -.035, .014, .014, .07, BRASS, TX.metal);
});
MODEL[I.UZI] = wmodel(o => {
  o.g('body'); o.cham(0, .052, -.045, .046, .066, .29, .006, GUNK2); o.b(0, .012, -.03, .038, .022, .2, GUNK); o.b(0, .0865, -.06, .014, .004, .16, BORE, TX.plain); for (let i = 0; i < 4; i++) o.pair(.0233, .05, -.15 + i * .02, .0012, .034, .006, GUNK);
  o.tube(0, .056, -.2, .036, .03, GUNK); o.tube(0, .056, -.225, .028, .024, GUNK, TX.grip); o.tube(0, .056, -.27, .018, .09, GUNK2); o.tube(0, .056, -.3155, .0105, .003, BORE, TX.plain);
  o.b(0, .096, -.165, .026, .024, .014, GUNK); o.pair(.0115, .112, -.165, .004, .018, .012, GUNK); o.b(0, .108, -.165, .003, .016, .003, BLACK); o.b(0, .096, .075, .026, .024, .014, GUNK); o.pair(.0105, .111, .075, .006, .016, .012, GUNK);
  o.b(0, -.058, .004, .036, .15, .056, GUNK, TX.grip, -.03); o.pair(.0186, -.06, .004, .004, .1, .046, BLACK, TX.grip, -.03); o.b(0, -.05, .034, .026, .11, .012, GUNK2, TX.gunsteel, -.03); guard(o, .006, -.05, .08);
  o.cham(0, .012, -.145, .044, .034, .09, .008, BLACK, TX.grip); o.b(0, .05, .103, .038, .056, .012, GUNK); for (const y of [.032, .068]) o.pair(.0205, y, .16, .005, .011, .13, GUNK2); o.pair(.0205, .05, .225, .006, .05, .012, GUNK2); o.b(0, .028, .229, .046, .012, .012, GUNK2); o.b(0, .012, .231, .046, .05, .012, GUNK2);
  o.g('slide'); o.b(.0222, .064, -.045, .003, .022, .07, STEEL, TX.metal); o.b(0, .096, -.1, .012, .02, .02, STEEL, TX.metal);
  o.g('mag'); o.b(0, -.135, .008, .024, .19, .036, 0x4b4f57, TX.gunsteel, -.03); o.b(0, -.232, .011, .029, .01, .042, BLACK, TX.grip, -.03); o.b(0, -.034, .004, .012, .012, .032, BRASS, TX.metal);
});
MODEL[I.MINIGUN] = wmodel(o => {
  o.g('body'); o.cham(0, 0, -.1, .125, .125, .3, .026, GUNK2); o.tube(0, 0, -.255, .134, .035, GUNK); o.tube(0, 0, .065, .118, .05, GUNK); o.tube(0, 0, .1, .082, .05, 0x5c6068, TX.metal); for (let i = 0; i < 4; i++) o.tube(0, 0, -.16 + i * .045, .1385, .008, GUNK);
  o.b(-.078, -.012, -.09, .07, .075, .12, GUNK); o.b(-.112, -.012, -.09, .012, .05, .08, BRASS, TX.metal); o.b(0, -.085, -.08, .06, .06, .16, GUNK); o.cham(0, -.15, -.07, .115, .125, .2, .012, OLIVE); o.b(0, -.09, -.07, .118, .012, .205, 0x46522f); o.b(.0585, -.15, -.07, .002, .05, .09, 0xe4c95a, TX.plain); for (let i = 0; i < 6; i++) o.b(-.1 + i * .003, -.045 - i * .013, -.12 + i * .012, .035, .013, .062, i % 2 ? BRASS : 0xb98c34, TX.metal, 0, .5);
  for (const z of [-.19, -.02]) o.b(0, .088, z, .018, .07, .02, GUNK); o.b(0, .122, -.105, .026, .022, .215, RUB, TX.grip);
  o.b(-.098, .05, -.205, .1, .026, .034, GUNK); o.b(-.138, .0, -.205, .034, .125, .04, RUB, TX.grip); o.b(-.138, -.058, -.205, .04, .012, .046, GUNK);
  o.b(0, -.005, .15, .05, .05, .09, GUNK); o.b(0, -.062, .185, .034, .125, .042, RUB, TX.grip, -.12); o.b(0, .012, .185, .036, .036, .05, GUNK); o.b(0, -.04, .158, .01, .03, .012, 0xc83a28, TX.metal); o.b(0, -.12, .19, .04, .012, .052, GUNK);
  o.g('barrels'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; o.tube(Math.cos(a) * .037, Math.sin(a) * .037, -.57, .021, .64, i % 2 ? 0x4a4e56 : 0x3b3f46, TX.gunsteel); o.tube(Math.cos(a) * .037, Math.sin(a) * .037, -.8915, .012, .003, BORE, TX.plain); } o.tube(0, 0, -.56, .022, .6, GUNK); for (const [z, l] of [[-.33, .02], [-.58, .018], [-.85, .026]]) o.tube(0, 0, z, .112, l, z < -.8 ? 0x5c6068 : GUNK, TX.metal); o.b(.05, 0, -.85, .02, .02, .028, 0x9aa0a8, TX.metal);
});
MODEL[I.MOLOTOV] = wmodel(o => { // lies along z, the neck points forward
  const G1 = 0x3f6b2c, G2 = 0x54873a; o.g('body'); o.tube(0, 0, .005, .076, .15, G1, TX.satin); o.tube(0, 0, .082, .07, .008, 0x2c4d1f, TX.satin); o.tube(0, 0, .012, .0775, .07, 0xe9dfc4, TX.cloth); o.tube(0, 0, .012, .078, .018, 0xb8302a, TX.cloth); [[.069, .012], [.058, .012], [.046, .012], [.036, .014]].reduce((z, [d, l]) => { o.tube(0, 0, z - l / 2, d, l + .002, G2, TX.satin); return z - l; }, -.07); o.tube(0, 0, -.145, .03, .06, G1, TX.satin); o.tube(0, 0, -.172, .037, .012, G2, TX.satin);
  o.g('rag'); o.b(0, 0, -.188, .025, .022, .034, 0xeae3d2, TX.cloth); o.b(.004, .003, -.208, .032, .016, .03, 0xd9cfb8, TX.cloth, .2); o.b(.021, -.004, -.17, .012, .026, .062, 0xe2d9c5, TX.cloth, 0, .2); o.b(-.006, .002, -.224, .022, .02, .012, 0x3a2a1c, TX.cloth);
});
MODEL[I.NUKE] = wmodel(o => { // fat bomb along z, the nose points forward, with a shark face
  const st = [[-.42, .1], [.08, .09], [.27, .09]], on = (z, a, w, l, th, col, tex = TX.plain, D = nukeD(z)) => { const n = Math.round(a / (Math.PI / 4)) * Math.PI / 4, t = Math.tan(a - n) * D / 2, c = Math.cos(n), s = Math.sin(n), r = D / 2 + th / 2; o.b(c * r - s * t, s * r + c * t, z, th, w, l, col, tex, 0, n); };
  o.g('body'); const nose = [[-1.075, -1.05], [-1.05, -1.02], [-1.02, -.98], [-.98, -.92], [-.92, -.84], [-.84, -.74], [-.74, -.62], [-.62, -.47]]; nose.forEach(([a, b], i) => o.tube(0, 0, (a + b) / 2, Math.max(.1, nukeD(b - .012)), b - a + .012, i < 2 ? 0xc22a20 : HULL, TX.gunsteel)); o.tube(0, 0, -.05, .95, .86, HULL, TX.gunsteel);
  o.tube(0, 0, -.42, .955, .012, 0x3d442a); o.tube(0, 0, .17, .957, .26, YEL, TX.gunsteel); o.tube(0, 0, .105, .9585, .035, 0x16171a, TX.plain); o.tube(0, 0, .235, .9585, .035, 0x16171a, TX.plain); [[.36, .47], [.47, .58], [.58, .7], [.7, .8]].forEach(([a, b]) => o.tube(0, 0, (a + b) / 2, nukeD(a + .02), b - a + .012, HULL, TX.gunsteel));
  for (const k of [-1, 1]) { o.b(k * .33, 0, .87, .018, .66, .3, HULL); o.b(0, k * .33, .87, .66, .018, .3, HULL); o.b(k * .33, 0, 1.0, .022, .665, .04, YEL); o.b(0, k * .33, 1.0, .665, .022, .04, YEL); } o.b(0, 0, .83, .66, .014, .24, 0x474e30); o.b(0, 0, .83, .014, .66, .24, 0x474e30); o.tube(0, 0, .8, .3, .1, 0x474e30);
  for (const k of [0, Math.PI]) { // both sides: radiation sign, eye, mouth with teeth, rivets
    const s = k ? -1 : 1, q = a => k ? Math.PI - a : a; const R = NR + .001; o.b(s * (R + .003), 0, -.19, .006, .3, .3, YEL, TX.plain); o.b(s * (R + .003), 0, -.19, .0062, .33, .2, YEL, TX.plain); o.b(s * (R + .003), 0, -.19, .0062, .2, .33, YEL, TX.plain); o.b(s * (R + .006), 0, -.19, .006, .05, .05, 0x111214, TX.plain); for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.0944; for (const [r, w, l] of [[.062, .04, .035], [.09, .068, .034], [.118, .096, .034]]) o.b(s * (R + .006), Math.sin(a) * r, -.19 + Math.cos(a) * r, .006, l, w, 0x111214, TX.plain, -a + Math.PI / 2); }
    on(-.7, q(.62), .15, .13, .012, 0xf6f4ec); on(-.71, q(.6), .075, .07, .02, 0x101012); on(-.725, q(.68), .024, .022, .024, 0xffffff); on(-.68, q(.83), .06, .19, .02, 0x20241a);
    for (let i = 0; i < 6; i++) { const z = -.9 + i * .075, a = -.36 + i * .035; on(z, q(a), .17, .08, .008, 0x9c1a18); on(z, q(a + .19 / (1 + i * .02)), .05, .036, .014, 0xffffff); on(z + .012, q(a - .17), .045, .034, .014, 0xffffff); }
    for (let i = 0; i < 7; i++) o.b(s * (R + .002), (i - 3) * .06, .02, .006, .014, .014, 0x8a9168, TX.metal);
  }
  o.pair(.32, -.5, -.1, .036, .036, .36, RUB, TX.grip); for (const z of [-.25, .05]) o.pair(.32, -.415, z, .032, .19, .034, GUNK); o.b(0, .5, -.1, .05, .08, .1, GUNK); o.b(0, .545, -.1, .03, .03, .16, STEEL, TX.metal);
  o.g('lamp'); o.tube(0, .505, .17, .07, .07, 0x3a0f0c);
});
// first-person data. hold: left hand [x, y, z], 'top' = carry handle
Object.assign(DEF[I.M4].wpn, { hip: [.17, -.2, -.42], aim: [0, -.1415, -.3], grip: [0, -.04, .078], ga: -.3, hold: [0, .0765, -.24], mz: [0, .0765, -.62], rc: [1, 1.15, .7], mags: 1, dot: [0, .1415, -.05], snd: [['rifle', .95, 1.2], ['deagle', .22, 1.55]] });
Object.assign(DEF[I.SNIPER].wpn, { hip: [.18, -.225, -.4], aim: [0, -.142, -.24], grip: [0, -.05, .088], ga: -.38, hold: [0, .02, -.24], mz: [0, .0745, -.9], rc: [3.4, 5.2, 1.1], mags: 1, snd: [['shotgun', 1.15, .74], ['deagle', 1, .6], ['thunderFar', .4, 1.5, .1]] });
Object.assign(DEF[I.UZI].wpn, { hip: [.16, -.19, -.44], aim: [0, -.116, -.4], grip: [0, -.05, .004], ga: -.03, hold: [0, .012, -.145], mz: [0, .056, -.33], rc: [.8, 1.1, 1.1], mags: 1, snd: [['deagle', .55, 1.5], ['rifle', .45, 1.45]] });
Object.assign(DEF[I.MINIGUN].wpn, { hip: [.23, -.27, -.46], aim: [.2, -.255, -.46], grip: [0, -.052, .184], ga: -.12, hold: 'top', bar: [-.138, -.003, -.205], mz: [0, 0, -.94], rc: [.42, .3, .5], snd: [['rifle', .72, 1.32], ['shotgun', .3, 1.5]] });
Object.assign(DEF[I.MOLOTOV].wpn, { grip: [0, 0, -.145], ga: 0, mz: [0, 0, 0], rc: [0, 0, 0] });
Object.assign(DEF[I.NUKE].wpn, { grip: [0, 0, 0], ga: 0, mz: [0, 0, 0], rc: [0, 0, 0] });
for (const id of WPN) DEF[id].wpn.model = MODEL[id];

// ---------- animation: each hook fills moving parts (mvp), changes the pose (L) and returns the left hand ----------
function magHand(w, p, em, o0, oy, back) { // left hand pulls the magazine out and brings a new one
  const o = p < .34 ? key(p, [[.12, [0, 0, 0, 0]], [.19, [0, -.03, 0, .1]], [.34, [-.08, -.45, .04, .5]]]) : key(p, [[.34, [-.08, -.45, .04, .4]], [.48, [0, -.035, 0, .1]], [.55, [0, 0, 0, 0]]]), M_ = [o[0] + o0[0], o[1] + oy, o[2] + o0[2], o0[3] + o[3], 0, 0], H_ = [...w.hold, 0, 0, 0];
  return [[o[0], o[1], o[2], o[3], 0, 0], p < .12 ? key(p, [[0, H_], [.12, M_]]) : p < .58 ? M_ : key(p, [[.58, M_], [back, H_]])];
}
const tiltMag = (L, p, em, a = 1) => { const k = key(p, [[0, 0], [.14, 1], [.6, 1], [em ? .92 : .8, em ? .6 : .2], [1, 0]]), u = key(p, [[.52, 0], [.56, 1], [.64, 0]]); L[0] -= .06 * k * a; L[1] += .045 * k * a + .02 * u; L[3] += (.2 * k) * a + .07 * u; L[4] += .3 * k * a; L[5] -= .42 * k * a; };
DEF[I.M4].wpn.anim = ({ L, mvp, s, p, R, em, id, w }) => {
  const lock_ = (ammo[id] <= 0 && !R) || (R && em && p < .8); mvp.slide = [0, 0, lock_ ? .05 : R && em ? key(p, [[.8, .05], [.84, 0]]) : s < .07 ? Math.sin(Math.min(1, s / .065) * Math.PI) * .055 : 0, 0, 0, 0]; if (!R) return null; tiltMag(L, p, em);
  const [m, h] = magHand(w, p, em, [0, 0, -.1, .3], -.12, em ? .97 : .82); mvp.mag = m; if (em && p > .62) { L[5] += key(p, [[.62, 0], [.74, .3], [.9, .3], [1, 0]]); return key(p, [[.6, [0, -.12, -.1, .3, 0, 0]], [.76, [-.05, .035, -.02, 0, 0, -1.2]], [.8, [-.036, .035, -.02, 0, 0, -1.2]], [.84, [-.06, .03, -.02, 0, 0, -1.1]], [.97, [...w.hold, 0, 0, 0]]]); } return h;
};
DEF[I.UZI].wpn.anim = ({ L, mvp, s, p, R, em, id, w }) => {
  mvp.slide = [0, 0, R && em ? key(p, [[.74, 0], [.82, .07], [.85, .07], [.88, 0]]) : s < .05 ? Math.sin(Math.min(1, s / .046) * Math.PI) * .06 : 0, 0, 0, 0]; if (!R) return null; tiltMag(L, p, em, .9); const [m, h] = magHand(w, p, em, [0, 0, .01, .0], -.26, em ? .97 : .82); mvp.mag = m;
  if (em && p > .62) return key(p, [[.6, [0, -.26, .01, 0, 0, 0]], [.74, [0, .155, -.1, 0, 0, 3.1]], [.82, [0, .155, -.03, 0, 0, 3.1]], [.85, [0, .155, -.03, 0, 0, 3.1]], [.97, [...w.hold, 0, 0, 0]]]); return h;
};
DEF[I.SNIPER].wpn.anim = ({ L, mvp, s, p, R, em, A, was, w }) => { // the right hand works the bolt after every shot
  const cyc = R ? (em ? (p - .62) * 2.3 + .28 : 9) : s, up = key(cyc, [[.3, 0], [.4, 1], [.78, 1], [.88, 0]]), bk = key(cyc, [[.4, 0], [.54, .085], [.6, .085], [.76, 0]]); mvp.bolt = [0, 0, bk, 0, 0, 0]; if (up > 0) { mvp.bolt[5] = 0; }
  if (cyc > .16 && cyc < 1.06) { const g = [...w.grip, w.ga, 0, 0], b = [.066, .044 + up * .03, .15, -.2, .15, .7 + up * .5], b2 = [.066, .044 + up * .03, .15 + bk, -.2, .15, .7 + up * .5]; A.rh = cyc < .3 ? key(cyc, [[.16, g], [.3, b]]) : cyc < .88 ? b2 : key(cyc, [[.88, b], [1.06, g]]); A.rk = 1; } else A.rk = 0;
  const c = key(cyc, [[.16, 0], [.3, 1], [.84, 1], [1.06, 0]]); L[3] += .1 * c; L[5] += .16 * c; L[1] -= .015 * c; L[2] += bk * .25; const hit = t => R ? em && A.rp < p && (A.rp - .62) * 2.3 + .28 < t && cyc >= t : was < t && s >= t; if (hit(.41)) SND.reload(); if (hit(.52) && !R) casing(L[0] + .05, L[1] + .09, L[2] + .02, 0);
  if (!R) return null; tiltMag(L, Math.min(1, p * 1.45), false); const q = Math.min(1, p * 1.45), [m, h] = magHand(w, q, em, [0, 0, -.035, 0], -.09, .82); mvp.mag = m; return h;
};
DEF[I.MINIGUN].wpn.anim = ({ L, mvp, s, p, R, crossed, w }) => {
  mvp.barrels = [0, 0, 0, 0, 0, P.spinA || 0]; const k = P.spin || 0, j = s < .08 ? 1 : .25 * k; L[0] += rnd(.0022, -.0022) * j; L[1] += rnd(.0022, -.0022) * j; if (!R) return null;
  const c = key(p, [[0, 0], [.12, 1], [.86, 1], [1, 0]]); L[0] -= .1 * c; L[1] += .06 * c; L[3] += .3 * c; L[4] += .45 * c; L[5] -= .2 * c + key(p, [[.6, 0], [.64, .05], [.7, 0]]); if (crossed(.2)) SND.magOut(); if (crossed(.6)) SND.magIn(); if (crossed(.84)) SND.reload();
  const box = [0, -.24, -.07, 0, 0, 0], out = [-.3, -.6, .05, .2, 0, .3], top = [...w.bar, 0, 0, 0]; if (p < .06 || p > .96) return null; return p < .14 ? key(p, [[0, top], [.14, box]]) : p < .62 ? key(p, [[.18, box], [.32, out], [.42, out], [.6, box]]) : key(p, [[.64, box], [.76, [-.13, .0, -.09, 0, 0, .9]], [.84, [-.12, .02, -.09, 0, 0, .9]], [.96, top]]);
};
// bob, look lag and landing for the things that are thrown
function carrySway(dt, id) {
  const A = ANM; dt = Math.min(dt, .05); if (A.id !== id) { A.id = id; A.eq = 0; A.shot = A.sl = 9; A.rp = 0; A.from = null; } A.eq = Math.min(1, A.eq + dt * 2.4); if (P.onGround && !A.gnd) A.y[1] -= clamp(-(A.vy || 0) * .1, 0, 1.4); A.gnd = P.onGround; A.vy = P.vy; spr(A.y, 150, 15, dt); const q = 1 - Math.exp(-11 * dt); A.lx = clamp(lerp(A.lx + clamp(angDiff(A.yaw, P.yaw), -.3, .3) * .55, 0, q), -.14, .14); A.ly = clamp(lerp(A.ly + clamp(P.pitch - A.pitch, -.3, .3) * .55, 0, q), -.14, .14); A.yaw = P.yaw; A.pitch = P.pitch;
  const bob = P.bob || 0, mv = SET.bob ? P.mv || 0 : 0; return { eq: 1 - (1 - A.eq) ** 3, s: Math.sin(bob) * mv, c: Math.abs(Math.cos(bob)) * mv, br: Math.sin(now * 1.7) };
}
DEF[I.MOLOTOV].wpn.own = (base, w, dt, id) => {
  const c = carrySway(dt, id), A = ANM, t = THR.t, R = P.reload > 0, p = R ? clamp(1 - P.reload / w.rel, 0, 1) : 1; const idle = [.27, -.24, -.5, .1, .15, -.12], wind = [.36, .02, -.24, .95, .1, -.35], out = [.12, -.02, -.78, -.75, .1, .1], down = [.24, -.62, -.36, -.4, .1, 0];
  const L = t < .5 ? key(t, [[0, idle], [.13, wind], [.2, [.22, .06, -.6, .1, .1, -.1]], [.26, out], [.5, down]]) : R || ammo[id] <= 0 ? key(p, [[0, down], [.45, down], [.8, idle]]) : idle.slice(); L[0] += c.s * .012 + A.lx * .12; L[1] += -c.c * .014 + c.br * .003 + A.y[0] * .5 - A.ly * .1 - (1 - c.eq) * .4; L[5] += A.lx * .5 + c.s * .03;
  const G = pose6(M4.id(), L), W = mul34(base, G); A.G = G; if (R && p > .4) A.lit = p; const has = t < .2 || (!(t < .5) && (R ? p > .45 : ammo[id] > 0)); if (has) { const m = M4.rx(M4.t(W, 0, -.135, 0), Math.PI / 2); drawWpn(handB, m, w); if (!R || p > .72) handFlame(M4.t(W, 0, .075, 0), 1); }
  if (R && A.rp < .72 && p >= .72) SND.lighter(); A.rp = R ? p : 0; handGrip(base, G, 1, false, [.46, -.72, -.02]);
};
DEF[I.NUKE].wpn.own = (base, w, dt, id) => {
  const c = carrySway(dt, id), A = ANM, t = THR.t, R = P.reload > 0, p = R ? clamp(1 - P.reload / w.rel, 0, 1) : 1; const idle = [0, .715, -.86, .02, 0, 0], dip = [0, .56, -.7, .16, 0, 0], out = [0, .62, -1.75, -.22, 0, 0], gone = [0, -1.1, -.7, 0, 0, 0], high = [0, 1.7, -.8, .1, 0, 0];
  let L = t < .9 ? key(t, [[0, idle], [.26, dip], [.42, out], [.9, gone]]) : R || ammo[id] <= 0 ? key(p, [[0, gone], [.8, gone], [.93, [0, .6, -.84, .08, 0, 0]], [1, idle]]) : idle.slice(); const wob = 1 + .35 * Math.sin(now * 1.1); L[0] += c.s * .035 + A.lx * .2; L[1] += -c.c * .035 + c.br * .007 + A.y[0] * .7 - A.ly * .15 + (1 - c.eq) * .9; L[3] += c.br * .008 * wob; L[4] -= A.lx * .3; L[5] += c.s * .025 + A.lx * .4 + Math.sin(now * .8) * .01;
  const has = t < .42 || (!(t < .9) && (R ? p > .8 : ammo[id] > 0)), G = pose6(M4.id(), L), W = mul34(base, G); A.G = G; if (R && A.rp < .92 && p >= .92) { SND.heave(null, 1); shake = Math.max(shake, .12); } A.rp = R ? p : 0;
  if (has) { drawWpn(handB, W, w); const on = Math.sin(now * 6) > .55; if (on) handB.box(W, 0, .505, .17, .08, .08, .08, 0xff3020, TX.plain, 4, .9); }
  const lift = t < .9 && t > .42 ? key(t, [[.42, 0], [.7, -.8], [.9, -1.2]]) : !has ? -1.3 : 0; if (lift > -1.1) for (const k of [-1, 1]) handBar(base, M4.t(G, k * .32, -.5 + lift * .4, -.14 + (lift ? .1 : 0)), k, [k * .47, -.62, -.22]);
};
function handFlame(m, k) { // small flame in front of the camera, made of glowing blocks
  for (let i = 0; i < 5; i++) { const u = i / 5, f = Math.sin(now * 17 + i * 2.1) * .3 + Math.sin(now * 29 + i * 1.3) * .2, s = (.05 - u * .034) * (1 + f * .3) * k; handB.box(M4.ry(m, i * .8 + now * 2), f * .012 * i * k, u * .13 * k, f * .008 * i, s, s * 1.7, s, [0xfff2b0, 0xffd050, 0xffa028, 0xff7818, 0xe84a10][i], TX.plain, [5, 5, 4, 3, 2][i], .85 - u * .35); }
}

// ---------- throwing: the item leaves the hand a moment after the click ----------
const THR = { t: 9, id: 0, go: 0 };
function updateThrow(dt, w, id, o, d) {
  if (THR.id !== id) { THR.id = id; THR.t = 9; THR.go = 0; } THR.t += dt; P.cd = Math.max(0, (P.cd || 0) - dt); if (ammo[id] === undefined) ammo[id] = 1; const pull = P.click; P.click = false;
  if (THR.go && THR.t >= w.rls) { THR.go = 0; ammo[id] = 0; const R = [Math.cos(P.yaw), 0, -Math.sin(P.yaw)], big = w.thr === 'nuke', q = big ? [P.x + d[0] * .4, P.y + 2.05, P.z + d[2] * .4] : o.map((v, i) => v + d[i] * .55 + R[i] * .12 + (i === 1 ? .08 : 0)); NET.shot(id); NET.rocket(q, d, id); if (big) { SND.heave(null, 0); P.kick = 1; shake = Math.max(shake, .16); } else SND.swoosh('h', .4, .8); return; }
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) ammo[id] = 1; return; } if (THR.go || THR.t < w.rls + .12) return; if (ammo[id] <= 0) { P.rT = P.reload = w.rel; P.rE = 1; ANM.rp = 0; return; } if (!pull || P.cd > 0) return; P.cd = w.cd; THR.t = 0; THR.go = 1; if (w.thr === 'nuke') SND.heave(null, 2);
}
// minigun: the barrels need a moment to get going
function spinTick(dt, w, on) { const a = P.spin || 0; P.spin = clamp(a + (on ? dt / .55 : -dt / 1.1), 0, 1); P.spinA = ((P.spinA || 0) + P.spin * dt * 38) % (Math.PI * 2); return P.spin >= .98; }
let motor_ = null; // electric whine of the motor
function motorSnd(v) {
  if (!AC || (!motor_ && v <= 0)) return; if (!motor_) { const g = AC.createGain(), f = AC.createBiquadFilter(), a = AC.createOscillator(), b = AC.createOscillator(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 1100; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(master); a.start(); b.start(); motor_ = { g, a, b }; }
  const t = AC.currentTime; motor_.g.gain.setTargetAtTime(v > .01 ? .035 + v * .05 : 0, t, .05); motor_.a.frequency.setTargetAtTime(50 + v * 330, t, .03); motor_.b.frequency.setTargetAtTime(76 + v * 498, t, .03);
}
// ---------- how other players hold them (body space, left and right hand) ----------
DEF[I.MINIGUN].wpn.tp = (T, e, s, c) => { T.hand = [[-.02, 1.06 + s * .25, -.42], [.24, .92 + s * .1, -.16]]; T.bend = -.05; };
DEF[I.MINIGUN].wpn.tdraw = (e, m0, w) => { e.sp = Math.max(0, (e.sp || 0) - .012); e.ba = (e.ba || 0) + e.sp * .6; const h = xf(m0, [0, -.3, 0]), m = M4.rx(M4.ry(M4.t(M4.id(), ...h), e.yaw), e.pitch); drawWpn(solidB, M4.t(m, 0, .06, -.21), w, 1.15, { barrels: [0, 0, 0, 0, 0, e.ba] }); };
DEF[I.MOLOTOV].wpn.tp = (T, e, s, c) => { const q = e.ws ?? 9, r = q < .5; T.hand = [null, r ? key(q, [[0, [.3, 1.7, -.05]], [.14, [.1, 1.5, -.55]], [.5, [.2, 1.1, -.4]]]) : [.26, 1.22 + s * .2, -.4]]; if (r) T.rate = T.snap = 34; };
DEF[I.MOLOTOV].wpn.tdraw = (e, m0, w) => { if ((e.ws ?? 9) < .8 || e.tg.fl & 8) return; const h = xf(m0, [0, -.3, 0]); drawWpn(solidB, M4.rx(M4.ry(M4.t(M4.id(), h[0], h[1] - .1, h[2]), e.yaw), Math.PI / 2), w, 1.1); flame(h[0], h[1] + .12, h[2], .16, .3, e.pid * 3.1); };
const nukeOver = e => (e.ws ?? 9) > .8 && !(e.tg.fl & 8); // is the bomb still over the head?
DEF[I.NUKE].wpn.tp = (T, e, s, c) => { const q = e.ws ?? 9; if (q < .8) { T.rate = T.snap = 30; T.hand = q < .3 ? [[-.26, 1.62, -.5], [.26, 1.62, -.5]] : [[-.3, 1.05, -.35], [.3, 1.05, -.35]]; T.bend = q < .3 ? .35 : .1; return; } if (e.tg.fl & 8) { T.hand = [null, null]; return; } T.hand = [[-.315, 1.86, -.02], [.315, 1.86, -.02]]; T.snap = 16; T.bend = -.03; T.trem = .5; };
DEF[I.NUKE].wpn.tdraw = (e, m0, w) => { if (!nukeOver(e) || e.tg.fl & 32) return; const s = Math.sin(e.walk) * clamp(e.spd * .4, 0, 1), y = e.y + 2.345 - (e.kn || 0) * .5 + Math.abs(s) * .03, m = M4.rz(M4.rx(M4.ry(M4.t(M4.id(), e.x, y, e.z), e.yaw), Math.sin(e.age * 1.3) * .015 - (e.kn || 0) * .15), s * .035 + Math.sin(e.age * .9) * .012); drawWpn(solidB, m, w); if (Math.sin(now * 6) > .55) solidB.box(m, 0, .505, .17, .08, .08, .08, 0xff3020, TX.plain, 5); };

Object.assign(SND, {
  lighter: () => { noise(5200, 3, .05, .35); setTimeout(() => noise(1500, .8, .35, .3), 90); },
  heave: (p, k) => { if (k === 1) { smp('casing', .5, p, { rate: .32 }); smp('step_stone', 1, p, { rate: .5 }); noise(220, 1, .2, .7, p); } else if (k === 2) { smp('groan_m', .4, p, { rate: 1.05 }); } else { smp('hurt', .55, p, { rate: .85 }); smp('slash', .5, p, { rate: .5, r: 40 }); } }
});
