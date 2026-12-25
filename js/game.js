'use strict';
// ---------- Player, inventory, menus, main loop ----------
const $ = s => document.querySelector(s), SAVE = 'voxelmeadow.save', CFG = 'voxelmeadow.cfg';
const SET = { gfx: 2, weather: 'auto', dyn: true, shafts: true, lens: true, grass: true, view: 8, fov: 75, sens: 1, volume: .6, scale: 1, shadows: true, day: 12, invert: false, creative: true, bob: true, fps: false };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
const PRE = [{ scale: .75, view: 5, shadows: false }, { scale: 1, view: 6, shadows: true }, { scale: 1, view: 8, shadows: true }, { scale: 1, view: 10, shadows: true }, { scale: 1.25, view: 12, shadows: true }];
{ const c = store.get(CFG); Object.assign(SET, c || {}); if (!c || c.gfx === undefined) Object.assign(SET, PRE[2]); }
const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hw: .3, h: 1.8, eye: 1.62, yaw: 0, pitch: 0, hp: 20, food: 20, air: 10 };
let inv = Array(36).fill(null), sel = 0, cursor = null, state = 'loading', worldT = .08, now = 0, days = 1;
const keys = {}; let mL = false, mR = false, brk = null, swing = 0, eatT = 0, petK = 0, blastK = 0, fxHappy = 0, shake = 0, hue = 0, sprayT = 0;
const autoClose = [], doorAnims = [], waterQ = [];
let timeOn = true; const playing = () => state === 'play' || state === 'inv' || state === 'chat';

// ---------- inventory ----------
const maxN = 64; const roomFor = id => inv.some(s => !s || (s.id === id && s.n < maxN));
function give(id, n) { for (const s of inv) if (s && s.id === id && n) { const k = Math.min(n, maxN - s.n); s.n += k; n -= k; } for (let i = 0; i < 36 && n; i++) if (!inv[i]) { const k = Math.min(n, maxN); inv[i] = { id, n: k }; n -= k; } drawInv(); return n; }
const count = id => inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0);
function take(id, n) { for (let i = 35; i >= 0 && n; i--) { const s = inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) inv[i] = null; } } drawInv(); }
function useOne() { if (SET.creative) return; const s = inv[sel]; if (s && --s.n <= 0) inv[sel] = null; drawInv(); }
const REC = [[B.PLANKS, 4, [[B.LOG, 1]]], [I.STICK, 4, [[B.PLANKS, 2]]], [B.TORCH, 4, [[I.STICK, 1], [I.COAL, 1]]], [B.GLASS, 4, [[B.SAND, 4], [I.COAL, 1]]], [B.BRICK, 4, [[B.DIRT, 4], [I.COAL, 1]]], [B.ROOF, 4, [[B.BRICK, 2], [B.DIRT, 2]]], [B.DOOR, 1, [[B.PLANKS, 3]]], [B.WINDOW, 2, [[B.GLASS, 1], [I.STICK, 2]]], [B.GRAVEL, 4, [[B.COBBLE, 2], [B.DIRT, 2]]], [B.STONE, 4, [[B.COBBLE, 4], [I.COAL, 1]]]];
const slotHTML = s => s ? `<img src="${icons[s.id]}" draggable="false">${s.n > 1 ? `<b>${s.n}</b>` : ''}` : '';
function drawInv() {
  $('#hot').innerHTML = inv.slice(0, 9).map((s, i) => `<div class="slot${i === sel ? ' on' : ''}"><i>${i + 1}</i>${slotHTML(s)}</div>`).join('');
  if (state !== 'inv') return; const S_ = (s, i) => `<div class="slot${i === sel ? ' on' : ''}" data-i="${i}" title="${s ? DEF[s.id].name : ''}">${slotHTML(s)}</div>`;
  $('#grid').innerHTML = inv.slice(9).map((s, i) => S_(s, i + 9)).join(''); $('#bar').innerHTML = inv.slice(0, 9).map(S_).join('');
  $('#rech').textContent = SET.creative ? 'All items' : 'Crafting'; $('#rec').className = SET.creative ? 'pal' : ''; if (SET.creative) $('#rec').innerHTML = Object.keys(DEF).filter(k => icons[k] && +k !== B.BEDROCK && +k !== I.BROWNIE).map(k => `<div class="slot" data-p="${k}" title="${DEF[k].name}"><img src="${icons[k]}" draggable="false"></div>`).join(''); else $('#rec').innerHTML = REC.map((r, i) => { const ok = r[2].every(([id, n]) => count(id) >= n); return `<button class="rec" data-r="${i}" ${ok ? '' : 'disabled'}><img src="${icons[r[0]]}"><span>${DEF[r[0]].name} ×${r[1]}<small>${r[2].map(([id, n]) => `${n} ${DEF[id].name}`).join(' + ')}</small></span></button>`; }).join('');
  const c = $('#cursor'); c.innerHTML = slotHTML(cursor); c.style.display = cursor ? 'block' : 'none';
}
$('#inv').addEventListener('mousedown', e => {
  const r = e.target.closest('.rec'), s = e.target.closest('.slot'); if (r && !r.disabled) { const R = REC[+r.dataset.r]; for (let k = 0; k < (e.shiftKey ? 16 : 1) && R[2].every(([id, n]) => count(id) >= n); k++) { R[2].forEach(([id, n]) => take(id, n)); const l = give(R[0], R[1]); if (l) dropItem(R[0], l, P.x, P.y + 1, P.z); } SND.pop(); return; }
  if (!s) { if (cursor && !e.target.closest('.panel')) { tossStack(cursor); cursor = null; drawInv(); } return; }
  if (s.dataset.p) { SND.click(); const id = +s.dataset.p, n = DEF[id].wpn ? 1 : maxN; if (e.shiftKey) give(id, n); else cursor = cursor ? null : { id, n }; drawInv(); return; }
  const i = +s.dataset.i, a = inv[i]; SND.click();
  if (e.shiftKey && a) { const [lo, hi] = i < 9 ? [9, 36] : [0, 9]; for (let k = lo; k < hi && a.n; k++) { const t = inv[k]; if (t && t.id === a.id && t.n < maxN) { const m = Math.min(a.n, maxN - t.n); t.n += m; a.n -= m; } } for (let k = lo; k < hi && a.n; k++) if (!inv[k]) { inv[k] = { id: a.id, n: a.n }; a.n = 0; } if (!a.n) inv[i] = null; }
  else if (e.button === 2) { if (!cursor && a) { const h = Math.ceil(a.n / 2); cursor = { id: a.id, n: h }; a.n -= h; if (!a.n) inv[i] = null; } else if (cursor && (!a || (a.id === cursor.id && a.n < maxN))) { if (a) a.n++; else inv[i] = { id: cursor.id, n: 1 }; if (!--cursor.n) cursor = null; } }
  else if (cursor && a && a.id === cursor.id) { const m = Math.min(cursor.n, maxN - a.n); a.n += m; cursor.n -= m; if (!cursor.n) cursor = null; } else { inv[i] = cursor; cursor = a; } drawInv();
});
addEventListener('mousemove', e => { if (state === 'inv') { $('#cursor').style.left = e.clientX - 22 + 'px'; $('#cursor').style.top = e.clientY - 22 + 'px'; } });
const lookDir = () => { const c = Math.cos(P.pitch); return [-Math.sin(P.yaw) * c, Math.sin(P.pitch), -Math.cos(P.yaw) * c]; };
function tossStack(s) { const d = lookDir(); dropItem(s.id, s.n, P.x + d[0] * .5, P.y + 1.3, P.z + d[2] * .5, [d[0] * 6, d[1] * 6 + 2, d[2] * 6], 1.2); }

// ---------- state / menus ----------
function show(id) { for (const e of document.querySelectorAll('.screen')) e.classList.toggle('vis', e.id === id); }
function setState(s) {
  if (state === 'inv' && s !== 'inv' && cursor) { const l = give(cursor.id, cursor.n); if (l) tossStack({ id: cursor.id, n: l }); cursor = null; } state = s; $('#hud').classList.toggle('vis', playing()); $('#chat').className = (playing() ? 'vis' : '') + (s === 'chat' ? ' open' : ''); if (s !== 'chat') $('#chatin').blur(); if (s === 'menu') $('#chatlog').textContent = ''; mL = mR = false; for (const k in keys) keys[k] = false;
  show({ loading: 'load', menu: 'menu', pause: 'pause', inv: 'inv', dead: 'dead' }[s] || ''); $('#relock').style.display = 'none';
  if (s === 'play') lock(); else if (document.pointerLockElement) document.exitPointerLock(); if (s === 'pause' || s === 'dead' || s === 'menu') netUI(); if (s === 'pause') save(); if (s === 'menu') $('#cont').style.display = store.get(SAVE) ? '' : 'none'; drawInv(); if (s === 'inv') $('#cursor').style.display = 'none';
}
function lock() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => needClick()); } catch (e) { needClick(); } }
const needClick = () => { if (state === 'play') $('#relock').style.display = 'block'; };
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) $('#relock').style.display = 'none'; else if (state === 'play') setState('pause'); });
document.addEventListener('pointerlockerror', needClick);
let setBack = 'menu';
const SETS = [['view', 'View distance', 3, 12, 1, v => v * 16 + ' blocks'], ['fov', 'Field of view', 60, 105, 1, v => v + '°'], ['sens', 'Mouse sensitivity', .2, 3, .05, v => Math.round(v * 100) + '%'], ['volume', 'Volume', 0, 1, .05, v => Math.round(v * 100) + '%'], ['scale', 'Render scale', .5, 1.5, .05, v => Math.round(v * 100) + '%'], ['day', 'Day length', 2, 40, 1, v => v + ' min']], TOG = [['creative', 'Creative mode'], ['dyn', 'Keep it smooth (auto resolution)'], ['shadows', 'Sun shadows'], ['shafts', 'Light shafts'], ['grass', '3D grass (Ultra, Omega)'], ['lens', 'Lens effects'], ['bob', 'View bobbing'], ['invert', 'Invert mouse Y'], ['fps', 'Show FPS']];
const GNOTE = ['Plain and fast, for weak PCs.', 'HDR light, soft bloom, real sky, water ripples.', 'Adds two shadow layers, light shafts, reflections, wet ground and sharper textures.', 'Adds volumetric clouds, 3D grass, deep textures and lens effects. Needs a good graphics card.', 'Everything at once: soft long shadows, finest reflections and clouds. For strong graphics cards.'];
function openSettings(b) {
  const seg = (k, l, v) => `<div class="seg" data-seg="${k}">${l.map(([a, n]) => `<button data-v="${a}" class="${a === v ? 'on' : ''}">${n}</button>`).join('')}</div>`; setBack = b; $('#setl').innerHTML = `<h3>Graphics</h3>${seg('gfx', GFX.map((n, i) => [i, n]), SET.gfx)}<p class="note" id="gfxn">${GNOTE[SET.gfx]}</p><h3>Weather</h3>${seg('weather', [['auto', 'Auto'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['storm', 'Storm'], ['snow', 'Snow'], ['fog', 'Fog']], SET.weather)}<br>` + SETS.map(([k, n, a, z, s, f]) => `<label><span>${n}</span><input type="range" min="${a}" max="${z}" step="${s}" value="${SET[k]}" data-k="${k}"><em>${f(SET[k])}</em></label>`).join('') + TOG.map(([k, n]) => `<label><span>${n}</span><input type="checkbox" data-k="${k}" ${SET[k] ? 'checked' : ''}><em></em></label>`).join(''); show('settings');
}
$('#setl').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const k = b.parentNode.dataset.seg; if (k === 'gfx') { SET.gfx = +b.dataset.v; Object.assign(SET, PRE[SET.gfx]); dyn = 1; gpuMs = 0; } else { SET.weather = b.dataset.v; if (b.dataset.v !== 'auto') setWeather(b.dataset.v); } store.set(CFG, SET); SND.click(); const y = $('#settings .panel').scrollTop; openSettings(setBack); $('#settings .panel').scrollTop = y; });
$('#setl').addEventListener('input', e => { const k = e.target.dataset.k; if (e.target.type === 'checkbox') SET[k] = e.target.checked; else { SET[k] = +e.target.value; e.target.nextElementSibling.textContent = SETS.find(s => s[0] === k)[5](SET[k]); } if (master) master.gain.value = SET.volume; store.set(CFG, SET); });
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return; initAudio(); SND.click(); const a = b.dataset.a;
  if (a === 'cont') start(store.get(SAVE)); else if (a === 'new') { if (store.get(SAVE)) show('confirm'); else start(null); } else if (a === 'newyes') start(null); else if (a === 'backmenu') show('menu'); else if (a === 'resume') setState('play'); else if (a === 'set') openSettings(state === 'pause' ? 'pause' : 'menu'); else if (a === 'setback') show(setBack); else if (a === 'help') { setBack = state === 'pause' ? 'pause' : 'menu'; show('help'); } else if (a === 'quit') { save(); const g = NET.guest; if (NET.on) NET.stop(); if (!g) setState('menu'); } else if (a === 'respawn') { spawn(); if (NET.on) NET.reset(); setState('play'); } else if (a === 'multi' || a.startsWith('net')) NET.action(a);
});
function save() { if (!P.inGame || P.dead || NET.guest) return; const ok = store.set(SAVE, { seed: worldSeed, edits, p: [P.x, P.y, P.z, P.yaw, P.pitch, P.hp, P.food], inv, sel, wpn: 1, t: worldT, days, wx: [wx.kind, wx.wet, wx.cover], items: ents.filter(e => e.type === 'item').map(e => [e.id, e.n, e.x, e.y, e.z]) }); if (!ok) toast('Could not save: browser storage is full or blocked'); }
function load_(seed, ed) { edits = ed || {}; coat.clear(); parts.length = 0; respawns = []; aniResp = []; kills = 0; doorAnims.length = autoClose.length = waterQ.length = 0; waterSet.clear(); mapAll = true; generate(seed); populate(); chunks.forEach((_, i) => dirty.add(i)); }
const KIT = () => [[B.TORCH, 24], [B.BRICK, 48], [B.PLANKS, 48], [B.GLASS, 16], [B.WINDOW, 8], [B.DOOR, 4], [B.COBBLE, 32], [I.APPLE, 6], [B.ROOF, 32], [I.BUCKET, 1]].forEach(([i, n]) => give(i, n));
function start(s) {
  setState('loading'); $('#loadmsg').textContent = 'Shaping the island…'; setTimeout(() => {
    const seed = s ? s.seed : (Math.random() * 1e9 | 0) + 1; load_(seed, s ? s.edits : null); P.inGame = true;
    if (s) { [P.x, P.y, P.z, P.yaw, P.pitch, P.hp, P.food] = s.p; inv = s.inv.map(q => q && q.id === I.BROWNIE ? null : q); sel = s.sel; if (!s.wpn) armUp(); worldT = s.t; days = s.days || 1; if (s.wx) { setWeather(s.wx[0], 1); wx.wet = s.wx[1]; wx.cover = s.wx[2]; } for (const [id, n, x, y, z] of s.items || []) if (id !== I.BROWNIE) dropItem(id, n, x, y, z, [0, 0, 0]); P.dead = false; P.vx = P.vy = P.vz = 0; P.fall = P.y; P.air = 10; }
    else { inv = Array(36).fill(null); sel = 0; worldT = .08; days = 1; if (SET.weather === 'auto') { setWeather('clear', 1); wx.wet = wx.cover = 0; } KIT(); armUp(); spawn(); }
    meshSome(1e9, 5); setState('play'); toast(s ? 'Welcome back!' : 'Welcome! Slots 1 to 5 are loaded.'); if (NET.wantOpen) { NET.wantOpen = false; NET.open(); setState('pause'); }
  }, 60);
}
function armUp() { const old = inv.slice(0, 5); for (let i = 0; i < 5; i++) inv[i] = { id: WPN[i], n: 1 }; for (const q of old) if (q) give(q.id, q.n); }
function spawn() { Object.assign(P, { x: CX + .5, y: GROUND + 1.05, z: CZ + 10.5, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 20, food: 20, air: 10, dead: false, fall: GROUND + 1, duck: 0 }); }
let hideHud = false, toastT = 0; function toast(s) { $('#toast').textContent = s; $('#toast').style.opacity = 1; toastT = 3.5; }
function hurt(n, why) { if (P.dead || SET.creative) return; P.hp -= n; shake = .35; SND.hurt(); $('#flash').style.opacity = .45; if (P.hp <= 0) { P.dead = true; P.hp = 0; $('#why').textContent = why; inv.forEach((s, i) => { if (s) dropItem(s.id, s.n, P.x, P.y + .8, P.z, [rnd(3, -3), 4, rnd(3, -3)], 1); inv[i] = null; }); setState('dead'); } }

// ---------- input ----------
addEventListener('keydown', e => {
  if (state === 'play' || state === 'inv') { if (e.code !== 'F11' && e.code !== 'F12' && e.code !== 'F5') e.preventDefault(); } if (e.repeat) return;
  if (state === 'play') { keys[e.code] = true; if (e.code === 'Space' && SET.creative) { if (now - (P.tap ?? -9) < .3) { P.fly = !P.fly; P.tap = -9; toast(P.fly ? 'Flying. Space goes up, C goes down' : 'Flying off'); } else P.tap = now; } if (e.code === 'KeyT') { openChat(); return; } if (e.code === 'Slash' || e.code === 'NumpadDivide' || (e.key === '/' && !keys.KeyW)) { openChat('/'); return; } if (/^Digit[1-9]$/.test(e.code)) { sel = +e.code[5] - 1; pickName(); } if (e.code === 'KeyH') { hideHud = !hideHud; $('#hud').style.opacity = hideHud ? 0 : 1; } if (e.code === 'KeyE') setState('inv'); if (e.code === 'KeyQ' && inv[sel]) { tossStack({ id: inv[sel].id, n: 1 }); useOne(); } if (e.code === 'Escape') setState('pause'); }
  else if (state === 'chat') { if (e.code === 'Escape') setState('play'); else $('#chatin').focus(); } else if (state === 'inv' && (e.code === 'KeyE' || e.code === 'Escape')) setState('play'); else if (state === 'pause' && e.code === 'Escape' && $('#pause').classList.contains('vis')) setState('play');
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mL = mR = false; });
canvas.addEventListener('mousedown', e => { if (state === 'chat') { setState('play'); return; } if (state !== 'play') return; if (!document.pointerLockElement) { lock(); return; } if (e.button === 0) mL = P.click = true; if (e.button === 2) { mR = true; interact(true); } if (e.button === 1) { e.preventDefault(); const h = P.hit; if (h) { const i = inv.findIndex(s => s && s.id === h.id); if (i >= 0 && i < 9) sel = i; else if (i >= 0) [inv[sel], inv[i]] = [inv[i], inv[sel]]; pickName(); } } });
addEventListener('mouseup', e => { if (e.button === 0) mL = false; if (e.button === 2) mR = false; });
document.addEventListener('mousemove', e => { if (state !== 'play' || !document.pointerLockElement) return; const k = .0022 * SET.sens; if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; P.yaw -= e.movementX * k; P.pitch = clamp(P.pitch - e.movementY * k * (SET.invert ? -1 : 1), -1.55, 1.55); });
addEventListener('wheel', e => { if (state !== 'play') return; const d = e.deltaY || e.deltaX; if (d) { sel = (sel + (d > 0 ? 1 : 8)) % 9; pickName(); } }, { passive: true });
function pickName() { drawInv(); eatT = 0; const s = inv[sel]; $('#iname').textContent = s ? DEF[s.id].name : ''; $('#iname').style.opacity = 1; nameT = 1.6; } let nameT = 0;

// ---------- block actions ----------
function toggleDoor(x, y, z) {
  if (NET.guest && !NET.mute) { toHost({ t: 'door', x, y, z }); return; }
  const id = getB(x, y, z), i = idx(x, y, z), m = meta[i] & 15; if (id === B.DOOR && (m & 8)) return toggleDoor(x, y - 1, z); const cells = [[x, y, z, m]]; if (id === B.DOOR && getB(x, y + 1, z) === B.DOOR) cells.push([x, y + 1, z, meta[idx(x, y + 1, z)] & 15]);
  for (let k = doorAnims.length - 1; k >= 0; k--) if (doorAnims[k].x === x && doorAnims[k].z === z && Math.abs(doorAnims[k].y - y) < 2) doorAnims.splice(k, 1); for (const [a, b, c, q] of cells) { setBlock(a, b, c, id, (q ^ 4) | 16); doorAnims.push({ x: a, y: b, z: c, id, m: q ^ 4, t: 0 }); } SND.door({ x, y, z }, !(m & 4)); ev('door', x, y, z, m & 4 ? 0 : 1);
}
function updateDoors(dt) {
  for (let i = doorAnims.length - 1; i >= 0; i--) { const d = doorAnims[i]; d.t += dt / .28; if (d.t >= 1) { doorAnims.splice(i, 1); if (getB(d.x, d.y, d.z) === d.id) { if (NET.guest) muted(() => setBlock(d.x, d.y, d.z, d.id, d.m)); else setBlock(d.x, d.y, d.z, d.id, d.m); } } }
  for (let i = autoClose.length - 1; i >= 0; i--) { const d = autoClose[i]; d.t -= dt; if (d.t < 0) { autoClose.splice(i, 1); if (getB(d.x, d.y, d.z) === B.DOOR && (meta[idx(d.x, d.y, d.z)] & 4) && Math.hypot(P.x - d.x - .5, P.z - d.z - .5) > 1.2) toggleDoor(d.x, d.y, d.z); } }
}
function drawDoors() { for (const d of doorAnims) { const f = d.m & 3, pv = [[14.5, 1.5], [14.5, 14.5], [1.5, 14.5], [1.5, 1.5]][f], k = sstep(0, 1, d.t), o = (d.m & 4 ? k : 1 - k) * Math.PI / 2, L = lightAt(d.x, d.y, d.z); solidB.sky = L[0]; solidB.blk = L[1]; const m = M4.ry(M4.t(M4.id(), d.x + pv[0] / 16, d.y, d.z + pv[1] / 16), -f * Math.PI / 2 + o); solidB.box(m, -6.5 / 16, .5, 0, 1, 1, P3, 0xffffff, d.id === B.DOOR ? (d.m & 8 ? TX.doorUp : TX.doorLow) : TX.window); } }
function removeBlock(x, y, z, drops) {
  const id = getB(x, y, z), m = meta[idx(x, y, z)]; if (!id || id === B.WATER) return; setBlock(x, y, z, 0); debris(x, y, z, id, 16); SND.dig(DEF[id].snd, { x, y, z });
  if (drops) { dropItem(DEF[id].drop, 1, x + .5, y + .35, z + .5); if (id === B.LEAVES) { if (Math.random() < .12) dropItem(I.APPLE, 1, x + .5, y + .4, z + .5); if (Math.random() < .1) dropItem(I.STICK, 1, x + .5, y + .4, z + .5); } }
  if (id === B.DOOR) { const o = m & 8 ? y - 1 : y + 1; if (getB(x, o, z) === B.DOOR) { setBlock(x, o, z, 0); debris(x, o, z, id, 8); } return; }
  const up = getB(x, y + 1, z), um = meta[idx(x, y + 1, z)]; if (DEF[up].shape === 'cross' || (up === B.TORCH && um === 0) || (up === B.DOOR && !(um & 8))) removeBlock(x, y + 1, z, true);
  for (const [a, c, k] of [[1, 0, 1], [-1, 0, 2], [0, 1, 3], [0, -1, 4]]) if (getB(x + a, y, z + c) === B.TORCH && meta[idx(x + a, y, z + c)] === k) removeBlock(x + a, y, z + c, true);
  waterQ.push([x, y, z]);
}
function interact(first) {
  const hw_ = inv[sel] && DEF[inv[sel].id].wpn; if (!hw_ && P.aim && P.aim.type === 'villager') { if (first) P.aim.talkTo(); return; } const h = P.hit; if (h && DEF[h.id].shape === 'panel') { if (first) { toggleDoor(h.x, h.y, h.z); swing = 1; } return; }
  const s = inv[sel]; if (s && s.id === I.BUCKET) { if (first) bucket(h); return; } if (!s || DEF[s.id].food || s.id >= 100 || !h) return; let { x, y, z } = h; if (DEF[h.id].shape !== 'cross') { x += h.n[0]; y += h.n[1]; z += h.n[2]; } const cur = getB(x, y, z), d = DEF[s.id]; if (cur && cur !== B.WATER && DEF[cur].shape !== 'cross') return; if (y >= H - 2) { toast('That is as high as you can build'); return; }
  let m = 0; const below = getB(x, y - 1, z); if (d.shape === 'torch') { if (cur === B.WATER) return; m = DEF[h.id].shape === 'cross' ? 0 : { 2: 0, 0: 1, 1: 2, 4: 3, 5: 4 }[h.face]; if (m === undefined || !SOLID[m === 0 ? below : h.id] || (m && DEF[h.id].shape !== 'cube')) return; }
  if (d.shape === 'cross' && below !== B.GRASS && below !== B.DIRT && below !== B.LOG) return; if (d.shape === 'panel') { const a = lookDir(); m = Math.abs(a[0]) > Math.abs(a[2]) ? (a[0] > 0 ? 3 : 1) : (a[2] > 0 ? 0 : 2); }
  if (s.id === B.DOOR && (!SOLID[below] || getB(x, y + 1, z))) return;
  if (d.solid) { const b = selBox(s.id, m); for (const e of [P, ...ents]) if ((e === P || e.model) && e.x + e.hw > x + b[0] && e.x - e.hw < x + b[3] && e.z + e.hw > z + b[2] && e.z - e.hw < z + b[5] && e.y + e.h > y && e.y < y + 1) return; }
  setBlock(x, y, z, s.id, m); if (s.id === B.DOOR) setBlock(x, y + 1, z, B.DOOR, m | 8); if (d.solid && getB(x, y - 1, z) === B.GRASS && d.opaque) setBlock(x, y - 1, z, B.DIRT); SND.dig(d.snd, { x, y, z }); waterQ.push([x, y, z]); swing = 1; useOne();
}
function bucket(h) { const o = [P.x, P.y + P.eye, P.z], d = lookDir(); for (let t = .3; t < Math.min(5, h ? h.t : 5); t += .1) { const p = o.map((v, i) => Math.floor(v + d[i] * t)); if (getB(...p) === B.WATER && (meta[idx(...p)] & 15) === 0 && t > .9) { setBlock(...p, 0); waterQ.push(p); SND.splash(); swing = 1; return; } } if (!h) return; const x = h.x + h.n[0], y = h.y + h.n[1], z = h.z + h.n[2], c = getB(x, y, z); if (c && !washable(c) && c !== B.WATER) return; setBlock(x, y, z, B.WATER, 0); waterQ.push([x, y, z]); SND.splash(); swing = 1; }

// ---------- player update ----------
const hsv = h => [0, 4, 2].map(o => clamp(Math.abs((h * 6 + o) % 6 - 3) - 1, 0, 1) * .85 + .12);
const bodyFree = (x, y, z, h, w = P.hw, e = 1e-3) => !solidBoxes(x - w, y, z - w, x + w, y + h, z + w).some(b => x + w > b[0] + e && x - w < b[3] - e && z + w > b[2] + e && z - w < b[5] - e && y + h > b[1] + e && y < b[4] - e);
function edgeStop(dx, dz) { // ducking: never step off an edge
  const on = (a, b) => !bodyFree(P.x + a, P.y - .6, P.z + b, .59), cut = v => Math.abs(v) < .02 ? 0 : v - Math.sign(v) * .02; const a = dx, b = dz; while (dx && !on(dx, 0)) dx = cut(dx); while (dz && !on(0, dz)) dz = cut(dz); while ((dx || dz) && !on(dx, dz)) { dx = cut(dx); dz = cut(dz); } if (dx !== a) P.vx = 0; if (dz !== b) P.vz = 0; return [dx, dz];
}
function updatePlayer(dt) {
  if (keys.KeyC && !P.fly && !P.water) P.duck = 1; else if (P.duck && bodyFree(P.x, P.y, P.z, 1.8)) P.duck = 0; P.h = P.duck ? 1.3 : 1.8; P.eye = lerp(P.eye, P.duck ? 1.14 : 1.62, 1 - Math.exp(-14 * dt));
  const s = inv[sel], W_ = s && DEF[s.id].wpn, f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), L = Math.hypot(f, r) || 1; P.water = getB(Math.floor(P.x), Math.floor(P.y + .6), Math.floor(P.z)) === B.WATER; const head = getB(Math.floor(P.x), Math.floor(P.y + P.eye), Math.floor(P.z)) === B.WATER;
  P.sprint = (keys.ShiftLeft || keys.ShiftRight) && f > 0 && P.food > 3 && !P.duck; let sp = (P.sprint ? 6.8 : P.duck ? 1.9 : 4.4) * (P.sm || 1) * (P.fly ? 2.4 : P.water ? .55 : 1) * (fxHappy > 0 ? 1.25 : 1) * (eatT > 0 ? .5 : 1); const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), wx = (-sy * f + cy * r) / L * sp, wz = (-cy * f - sy * r) / L * sp, ac = 1 - Math.exp(-(P.onGround ? 13 : P.fly ? 7 : P.water ? 5 : 3.5) * dt); P.vx += (wx - P.vx) * ac; P.vz += (wz - P.vz) * ac;
  if (SET.creative) { P.hp = P.food = 20; P.air = 10; } else P.fly = false; const down = keys.KeyC || ((keys.ShiftLeft || keys.ShiftRight) && !f && !r && !keys.Space); if (P.fly && P.onGround && down) P.fly = false;
  if (P.fly) { P.vy = lerp(P.vy, ((keys.Space ? 1 : 0) - (down ? 1 : 0)) * (P.sprint ? 15 : 9) * (P.sm || 1), 1 - Math.exp(-10 * dt)); P.fall = P.y; }
  else if (P.water) { { const sf = surfAt(P.x, P.y + .3, P.z); if (sf) { const c = current(sf[1]); P.vx += c[0] * 16 * dt; P.vz += c[1] * 16 * dt; P.wake = (P.wake || 0) + Math.hypot(P.vx, P.vz) * dt; if (P.wake > .4 && sf[0] - P.y < 1.9) { P.wake = 0; ripple(P.x, P.z, .4, .09); if (Math.random() < .5) splash(P.x, sf[0], P.z, 2, 1.8); } } } P.vy -= 7 * dt; P.vy *= Math.exp(-2.2 * dt); if (keys.Space) P.vy = Math.min(P.vy + 24 * dt, P.hitH ? 6.5 : 3.6); else if (keys.KeyC) P.vy -= 9 * dt; P.fall = P.y; if (!P.wasW) { const k = clamp(-P.vy / 14, .1, 1); splash(P.x, Math.floor(P.y + .6) + .9, P.z, 10 + k * 45 | 0, 2.5 + k * 6); ripple(P.x, P.z, .8, .15 + k * .45); } } else { P.vy -= 25 * dt; if (keys.Space && P.onGround) { P.vy = 8.3; P.food -= .02; } } P.wasW = P.water; P.vy = Math.max(P.vy, -45);
  const wasG = P.onGround, ox = P.x, oz = P.z; let mx = P.vx * dt, mz = P.vz * dt; if (P.duck && wasG && P.vy <= 0) [mx, mz] = edgeStop(mx, mz); moveEnt(P, mx, P.vy * dt, mz); P.x = clamp(P.x, 14, S - 14); P.z = clamp(P.z, 14, S - 14); const mv = Math.hypot(P.x - ox, P.z - oz);
  if (P.onGround) { const fell = P.fall - P.y; if (!wasG && fell > .9) { const b = getB(Math.floor(P.x), Math.floor(P.y - .1), Math.floor(P.z)); SND.land(b ? DEF[b].snd : 'soft', b); } if (fell > 3.6) hurt(Math.floor(fell - 3), 'You fell a bit too far.'); P.fall = P.y; P.bob = (P.bob || 0) + mv * 2.1; P.stepD = (P.stepD || 0) + mv; if (P.stepD > 2.1) { P.stepD = 0; const b = getB(Math.floor(P.x), Math.floor(P.y - .1), Math.floor(P.z)); if (b) SND.step(DEF[b].snd, b); } } else P.fall = Math.max(P.fall === undefined ? P.y : P.fall, P.y); if (P.dead) return;
  P.mv = lerp(P.mv || 0, P.onGround ? clamp(mv / Math.max(dt, .001) / 5, 0, 1.2) : 0, 1 - Math.exp(-9 * dt));
  P.food = Math.max(0, P.food - dt * (P.sprint && mv ? .045 : .014)); P.regen = (P.regen || 0) + dt; if (P.regen > 3) { P.regen = 0; if (P.food > 14 && P.hp < 20) { P.hp = Math.min(20, P.hp + 1); P.food -= .25; } if (P.food <= 0 && P.hp > 2) hurt(1, 'You got too hungry.'); }
  if (head) { P.air -= dt; if (P.air < 0) { P.air = 1; hurt(2, 'You forgot that people need air.'); } } else P.air = Math.min(10, P.air + dt * 5); if (P.dead) return;
  // aiming
  const o = [P.x, P.y + P.eye, P.z], d = lookDir(); P.hit = raycast(o, d, 5); let best = P.hit ? P.hit.t : 5; P.aim = null; for (const e of ents) if (e.model && Math.abs(e.x - P.x) < 7 && Math.abs(e.z - P.z) < 7) { const w = e.hw + .12, b = rayBox(o, d, [e.x - w, e.y, e.z - w, e.x + w, e.y + e.h + .1, e.z + w]); if (b && b[0] < best) { best = b[0]; P.aim = e; } }
  // petting
  P.petting = !!(!W_ && keys.KeyR && P.aim && P.aim instanceof Animal && best < 3.4); petK = lerp(petK, P.petting ? 1 : 0, 1 - Math.exp(-10 * dt));
  if (P.petting) { const a = P.aim; a.happy = 1; a.pet += dt; P.heartT = (P.heartT || 0) - dt; if (P.heartT < 0) { P.heartT = .45; hearts(a.x, a.y + a.headY + .3, a.z, 2); SND.heart(); if (Math.random() < .3) SND[a.type](a); } if (a.pet > 3) { a.pet = 0; P.hp = Math.min(20, P.hp + 1); toast(`The ${a.type} loves you! +½ heart`); } }
  if (P.wid !== (W_ ? s.id : 0)) { P.wid = W_ ? s.id : 0; P.reload = 0; P.click = false; } P.zoom = lerp(P.zoom || 0, W_ && !W_.melee && mR ? 1 : 0, 1 - Math.exp(-14 * dt)); if (W_) updateGun(dt, W_, s.id, o, d);
  // breaking
  const sameB = brk && P.hit && brk.x === P.hit.x && brk.y === P.hit.y && brk.z === P.hit.z; if (mL && !W_ && P.hit && !P.aim && blastK < .3) { if (!sameB) brk = { x: P.hit.x, y: P.hit.y, z: P.hit.z, t: 0, s: 0 }; const hd_ = DEF[P.hit.id].hard; brk.t += dt / (SET.creative && hd_ < 99 ? Math.min(.1, hd_) : hd_); brk.s -= dt; if (brk.s < 0) { brk.s = .22; swing = 1; SND.dig(DEF[P.hit.id].snd, brk, .5); debris(brk.x, brk.y, brk.z, P.hit.id, 2); } if (brk.t >= 1) { removeBlock(brk.x, brk.y, brk.z, !SET.creative); brk = null; P.food -= .01; } } else brk = null; if (mL && !W_ && P.aim && swing <= 0) swing = 1;
  // eating / repeated placing
  const canEat = mR && s && DEF[s.id].food && !(P.hit && DEF[P.hit.id].shape === 'panel') && !(P.aim && P.aim.type === 'villager'); if (canEat) { const pv = eatT; eatT += dt; if ((eatT / .2 | 0) !== (pv / .2 | 0)) { SND.munch(); const c = s.id === I.BROWNIE ? 0x6b3d1e : 0xd84038; for (let i = 0; i < 5; i++) part({ x: o[0] + d[0] * .45, y: o[1] - .16 + d[1] * .45, z: o[2] + d[2] * .45, vx: rnd(1, -1) + d[0], vy: rnd(1.6, .2), vz: rnd(1, -1) + d[2], s: .035, col: c, life: .6 }); } if (eatT > 1.4) finishEat(s.id); } else eatT = 0;
  P.placeT = mR && !canEat ? (P.placeT || 0) + dt : 0; if (P.placeT > .26) { P.placeT = 0; interact(false); }
  // paint blaster
  const bl = keys.KeyF; blastK = lerp(blastK, bl ? 1 : 0, 1 - Math.exp(-14 * dt)); if (bl && blastK > .6) { hue = (hue + dt * .16) % 1; sprayT -= dt; while (sprayT < 0) { sprayT += .03; const c = hsv(hue), R = [cy, 0, -sy]; part({ x: o[0] + d[0] * .75 - R[0] * .3, y: o[1] + d[1] * .75 - .22, z: o[2] + d[2] * .75 - R[2] * .3, vx: d[0] * 19 + R[0] * .6 + rnd(.9, -.9) + P.vx * .6, vy: d[1] * 19 + 1.2 + rnd(.9, -.9), vz: d[2] * 19 + R[2] * .6 + rnd(.9, -.9) + P.vz * .6, s: rnd(.13, .07), rgb: c, col: hex(c), life: 4, paint: 1, g: 15 }); } if (Math.random() < dt * 14) SND.spray(); } else sprayT = 0;
}
function finishEat(id) { eatT = 0; P.food = Math.min(20, P.food + DEF[id].food); useOne(); SND.burp(); const d = lookDir(); if (id === I.BROWNIE) { fxHappy = 8; toast(pick(['Surprisingly fudgy. Speed boost!', 'Best not to ask. Speed boost!', 'Notes of cocoa and mystery. Speed boost!'])); for (let i = 0; i < 26; i++) { const c = hsv(Math.random()); part({ x: P.x + d[0], y: P.y + 1.4 + d[1], z: P.z + d[2], vx: rnd(2.4, -2.4), vy: rnd(3, 0), vz: rnd(2.4, -2.4), s: .07, col: hex(c), life: rnd(1.3, .6), g: 3, emi: .8 }); } } else puff(P.x + d[0] * .7, P.y + 1.4 + d[1] * .7, P.z + d[2] * .7, 5, 0x9fe07a, .5, .08); }

// ---------- first-person hands ----------
function drawHands(dt) {
  handB.n = 0; if (!playing()) return; swing = Math.max(0, swing - dt * 4.2); const L = lightAt(P.x, P.y + 1.4, P.z); handB.sky = L[0]; handB.blk = L[1]; const bx = SET.bob ? Math.sin((P.bob || 0)) * .018 * P.mv : 0, by = SET.bob ? -Math.abs(Math.cos((P.bob || 0))) * .02 * P.mv : 0, base = M4.t(camMat(), bx, by, 0), s = inv[sel], a = Math.sin((1 - swing) * Math.PI) * (swing > 0 ? 1 : 0), sk_ = SKIN, sl = 0x3f7fb5, arm = (m, z = 0) => { handB.box(m, 0, 0, .1 + z, .1, .1, .3, sk_, TX.skin); handB.box(m, 0, 0, .38 + z, .135, .135, .34, sl, TX.cloth); };
  const e = eatT > 0 ? sstep(0, .25, eatT) : 0;
  if (petK > .03) { const t = now * 5; const m = M4.rz(M4.rx(M4.t(base, lerp(.34, .1, petK) + Math.sin(t) * .06 * petK, lerp(-.5, -.17, petK) + Math.cos(t * 2) * .012, lerp(-.4, -.85, petK)), .35 * petK), Math.sin(t) * .15); arm(m); handB.box(m, 0, .01, -.1, .1, .05, .14, sk_, TX.skin); }
  else if (s && DEF[s.id].wpn) drawGun(camMat(), DEF[s.id].wpn, dt, s.id);
  else { let m = M4.t(base, lerp(.36, .06, e) - a * .18, lerp(-.34, -.24, e) + a * .1 + (e ? Math.sin(eatT * 30) * .012 : 0), lerp(-.62, -.42, e) - a * .16); m = M4.ry(M4.rx(m, -a * .7 + .12), .18 + a * .4 + e * .5); arm(m, .03); if (s) { const it = M4.ry(M4.t(m, -.01, .1, -.1), DEF[s.id].flat !== undefined ? -.35 : .7); drawItem(handB, it, s.id, (s.id === I.BROWNIE ? .2 : .17) * (s.id === I.BROWNIE || DEF[s.id].food ? 1 - Math.max(0, eatT) * .3 : 1)); } }
  const lb = M4.ry(M4.rx(M4.t(base, lerp(-.42, -.3, blastK), lerp(-.62, -.27, blastK) + (keys.KeyF ? rnd(.006, -.006) : 0), lerp(-.45, -.56, blastK) + (keys.KeyF ? rnd(.012) : 0)), .08 - (1 - blastK) * .6), -.12); if (blastK > .02) { arm(lb, .02); const c = hex(hsv(hue)); handB.box(lb, 0, .07, -.12, .1, .1, .34, 0xf4f4f0, TX.skin); handB.box(lb, 0, .07, -.33, .055, .055, .1, 0xff8a2b, TX.skin); handB.box(lb, 0, .16, -.06, .085, .11, .15, c, TX.plain, .15); handB.box(lb, 0, .225, -.06, .05, .025, .06, 0xff8a2b, TX.skin); handB.box(lb, 0, .07, -.2, .106, .03, .06, 0x2f6fd0, TX.skin); }
}

// ---------- HUD ----------
const bubs = new Map(); let hudS = '';
function drawHUD(dt) {
  $('#stats').style.display = SET.creative ? 'none' : '';
  const bar = (v, f, h, e) => Array.from({ length: 10 }, (_, i) => `<span class="${v >= i * 2 + 1.5 ? f : v >= i * 2 + .5 ? h : e}"></span>`).join(''), s = [Math.ceil(P.hp), Math.round(P.food), P.air < 9.9 ? Math.ceil(P.air) : 0].join(); if (s !== hudS) { hudS = s; $('#hp').innerHTML = bar(Math.ceil(P.hp), 'h1', 'h2', 'h0'); $('#food').innerHTML = bar(P.food, 'f1', 'f2', 'f0'); $('#air').innerHTML = P.air < 9.9 ? '<span class="a1"></span>'.repeat(Math.ceil(Math.max(0, P.air))) : ''; }
  const gs = inv[sel], gw = gs && DEF[gs.id].wpn, am = (gw && !gw.melee ? (P.reload > 0 ? 'Reloading…' : `${ammo[gs.id] ?? gw.mag} / ${gw.mag}`) : '') + (kills ? `<small>Kills ${kills}</small>` : ''); if ($('#ammo').dataset.h !== am) { $('#ammo').dataset.h = am; $('#ammo').innerHTML = am; } let hint = ''; const a = P.aim; if (a && a.type === 'player') hint = a.name; else if (a && a instanceof Animal) hint = gw ? '' : `<kbd>R</kbd> Pet`; else if (a) hint = a.T || a.dead ? a.name : `${a.name}, ${a.pk}` + (gw ? '' : ' <kbd>Right click</kbd> Talk'); else if (P.hit && DEF[P.hit.id].shape === 'panel') hint = `<kbd>Right click</kbd> ${meta[idx(P.hit.x, P.hit.y, P.hit.z)] & 4 ? 'Close' : 'Open'}`; else if (inv[sel] && DEF[inv[sel].id].food) hint = `Hold <kbd>Right click</kbd> Eat`; if ($('#hint').dataset.h !== hint) { $('#hint').dataset.h = hint; $('#hint').innerHTML = hint; }
  toastT -= dt; if (toastT < 0) $('#toast').style.opacity = 0; nameT -= dt; if (nameT < 0) $('#iname').style.opacity = 0; $('#flash').style.opacity = Math.max(0, +$('#flash').style.opacity - dt * 1.4); $('#rainbow').style.opacity = clamp(fxHappy / 3, 0, 1) * .5; $('#bite').style.opacity = eatT > 0 ? .25 : 0;
  const h = (worldT < .65 ? 6 + worldT / .65 * 13 : 19 + (worldT - .65) / .35 * 11) % 24; $('#clock').textContent = `Day ${days}, ${String(h | 0).padStart(2, '0')}:${String((h % 1) * 60 | 0).padStart(2, '0')}`;
}
function drawBubbles() { for (const [e, b] of bubs) if (!ents.includes(e)) { b.remove(); bubs.delete(e); } for (const e of ents) { if (e.type !== 'villager') continue; let b = bubs.get(e); const p = e.bubT > 0 && playing() && Math.hypot(e.x - cam.x, e.z - cam.z) < 18 ? project(e.x, e.y + 2.25, e.z) : null; if (!p) { if (b) b.style.display = 'none'; continue; } if (!b) { b = document.createElement('div'); b.className = 'bub'; $('#bubs').append(b); bubs.set(e, b); } if (b.textContent !== e.bub) b.textContent = e.bub; b.style.display = 'block'; b.style.transform = `translate(${(p[0] * innerWidth).toFixed(1)}px,${(p[1] * innerHeight).toFixed(1)}px) translate(-50%,-100%) scale(${clamp(5 / p[2], .55, 1.1).toFixed(2)})`; } }

// ---------- main loop ----------
function meshSome(ms, maxR) { if (!dirty.size) return; const t = performance.now(), l = [...dirty].map(i => [i, Math.hypot(chunks[i].cx * 16 + 8 - cam.x, chunks[i].cz * 16 + 8 - cam.z)]).sort((a, b) => a[1] - b[1]); for (const [i, d] of l) { if (maxR && d > maxR * 16) break; meshChunk(chunks[i]); dirty.delete(i); if (performance.now() - t > ms) break; } }
let last = 0, fpsN = 0, fpsT = 0, saveT = 0, ambT = 3;
function step(dt) { // simulation
  now += dt; if (timeOn) worldT += dt / (SET.day * 60); if (worldT >= 1) { worldT -= 1; days++; }
  if (playing()) { if (state !== 'play') { for (const k in keys) keys[k] = false; mL = mR = false; } updatePlayer(dt); saveT += dt; if (saveT > 30) { saveT = 0; save(); } } else { P.aim = null; P.petting = false; }
  for (let i = ents.length - 1; i >= 0; i--) { const e = ents[i]; if (e.type !== 'item' && NET.far(e)) continue; if (NET.upd(e, dt) === false) ents.splice(i, 1); }
  updateParts(dt); updateCoat(dt); updateDoors(dt); flowWater(dt); updateWeather(dt); ambientLife(dt); updateGore(dt); fxHappy = Math.max(0, fxHappy - dt); shake = Math.max(0, shake - dt);
  for (const t of torches) if (Math.random() < dt * 5) { const x = t % S, z = (t / S | 0) % S, y = t / SS | 0; if (Math.abs(x - cam.x) + Math.abs(z - cam.z) > 26) continue; const m = meta[t], o = [[0, 0, 0], [-.31, .19, 0], [.31, .19, 0], [0, .19, -.31], [0, .19, .31]][m]; part({ x: x + .5 + o[0] + rnd(.05, -.05), y: y + .66 + o[1], z: z + .5 + o[2] + rnd(.05, -.05), vy: .5, s: .055, col: pick([0xffd060, 0xff9030, 0xffb040]), life: rnd(.5, .25), g: -.6, emi: 1.4 }); if (Math.random() < .15) part({ x: x + .5 + o[0], y: y + .8 + o[1], z: z + .5 + o[2], vy: .5, s: .06, col: 0x555555, life: 1.3, g: -.2, fade: 1, grow: 1 }); }
  ambT -= dt; if (ambT < 0) { ambT = rnd(9, 3); if (env.day > .5) SND.chirp(); else SND.cricket(); }
}
function draw(dt) {
  if (playing() || state === 'pause' || state === 'dead') { const b = SET.bob ? P.mv || 0 : 0; cam.x = P.x; cam.y = P.y + P.eye + Math.abs(Math.sin((P.bob || 0))) * .055 * b - (state === 'dead' ? 1.1 : 0); cam.z = P.z; cam.yaw = P.yaw; cam.pitch = P.pitch; cam.roll = Math.sin((P.bob || 0)) * .004 * b + Math.sin(shake * 40) * shake * .08 + (fxHappy > 0 ? Math.sin(now * 2.2) * .03 * Math.min(1, fxHappy / 3) : 0) + (state === 'dead' ? .5 : 0); cam.fov = lerp(cam.fov, SET.fov * (1 - (P.zoom || 0) * .38) + (P.sprint && P.mv > .5 ? 8 : 0) + (fxHappy > 0 ? Math.sin(now * 3) * 4 : 0), 1 - Math.exp(-8 * dt)); }
  else { const a = now * .045 + .6; cam.x = CX + Math.sin(a) * 40; cam.z = CZ + Math.cos(a) * 40; cam.y = GROUND + 17; cam.yaw = a; cam.pitch = -.3; cam.roll = 0; cam.fov = 65; }
  computeEnv(worldT); solidB.n = alphaB.n = 0; const R = SET.view * 16; for (const e of ents) if (Math.hypot(e.x - cam.x, e.z - cam.z) < Math.min(R, 90)) e.draw(); drawDoors(); drawParts(); drawBolts(); buildCoat();
  if (brk && brk.t > 0 && P.hit) { const b = selBox(P.hit.id, meta[idx(brk.x, brk.y, brk.z)]), e = .006; const n = P.hit.n, L = lightAt(brk.x + n[0], brk.y + n[1], brk.z + n[2]); alphaB.sky = L[0]; alphaB.blk = L[1]; alphaB.box(M4.id(), brk.x + (b[0] + b[3]) / 2, brk.y + (b[1] + b[4]) / 2, brk.z + (b[2] + b[5]) / 2, b[3] - b[0] + e, b[4] - b[1] + e, b[5] - b[2] + e, 0xffffff, TX['crack' + Math.min(3, brk.t * 4 | 0)], 0, .8); }
  if (!hideHud && P.hit && !P.aim && state === 'play') { const b = selBox(P.hit.id, meta[idx(P.hit.x, P.hit.y, P.hit.z)]), c = [P.hit.x, P.hit.y, P.hit.z], w = .012, I_ = M4.id(); alphaB.sky = alphaB.blk = 0; for (let a = 0; a < 3; a++) for (const p of [0, 3]) for (const q of [0, 3]) { const u = (a + 1) % 3, v = (a + 2) % 3, ce = [0, 0, 0], sz = [w, w, w]; ce[a] = c[a] + (b[a] + b[a + 3]) / 2; ce[u] = c[u] + b[u + p] + (p ? .003 : -.003); ce[v] = c[v] + b[v + q] + (q ? .003 : -.003); sz[a] = b[a + 3] - b[a]; alphaB.box(I_, ...ce, ...sz, 0x000000, TX.plain, 0, .6); } }
  drawHands(dt); const held = inv[sel] && inv[sel].id === B.TORCH && P.inGame && state !== 'menu'; if (boomL && (boomL.t -= dt * 2.2) < 0) boomL = null; render(now, SET, boomL ? [boomL.x, boomL.y + .5, boomL.z, boomL.t * boomL.t * 45] : [cam.x, cam.y - .1, cam.z, Math.max(held ? 2.2 : 0, (P.flash || 0) * 9)], coatBuf); drawBubbles();
}
const SET_real = v => Object.defineProperty(SET, 'real', { value: Math.min(v, 100), enumerable: false, configurable: true });
function frame(t) {
  requestAnimationFrame(frame); const real = (t - last) / 1000; last = t; SET_real(real * 1000); const dt = clamp(real, .0001, .05); if (state === 'loading') return;
  if ((state !== 'pause' && state !== 'dead') || NET.on) step(dt); NET.tick(real > 1 ? .1 : Math.max(real, 0)); NET.tags(); meshSome(5); draw(dt); if (P.inGame) drawHUD(dt);
  fpsN++; fpsT += real; if (fpsT > .5) { $('#fps').textContent = SET.fps ? `${Math.round(fpsN / fpsT)} FPS${gpuMs ? ` · GPU ${gpuMs.toFixed(1)} ms` : ''} · ${Math.round(SET.scale * (SET.dyn ? dyn : 1) * 100)}%` : ''; fpsN = fpsT = 0; }
}
addEventListener('beforeunload', save);
if (gl) setTimeout(() => {
  try { makeTextures(); initGL(); const s = store.get(SAVE); load_(s ? s.seed : 20261225, s ? s.edits : null); cam.x = CX; cam.z = CZ; computeEnv(worldT); meshSome(1e9, 5); setState('menu'); requestAnimationFrame(frame); NET.init(); }
  catch (e) { $('#loadmsg').textContent = 'Could not start: ' + e.message; console.error(e); }
}, 50);
