'use strict';
// ---------- WebGL2 engine: quality levels, HDR passes, shadows, water ripples, chunk mesher ----------
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', alpha: false });
if (!gl) document.getElementById('loadmsg').textContent = 'This game needs WebGL2. Please open it in an up-to-date Chrome, Edge or Firefox.';
const HDR = gl && gl.getExtension('EXT_color_buffer_float'), TQ = gl && gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (gl) gl.getExtension('OES_texture_float_linear');
function progStart(vs, fs) { // asks nothing yet, so the browser can build many programs at the same time
  const p = gl.createProgram(), ks = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const k = gl.createShader(t); gl.shaderSource(k, s); gl.compileShader(k); gl.attachShader(p, k); return k; }); gl.linkProgram(p); return { p, ks };
}
function progEnd({ p, ks }, name) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const k of ks) if (!gl.getShaderParameter(k, gl.COMPILE_STATUS)) throw new Error('Shader ' + name + ': ' + gl.getShaderInfoLog(k)); throw new Error('Link ' + name + ': ' + gl.getProgramInfoLog(p)); } for (const k of ks) gl.deleteShader(k);
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
  gl.useProgram(p); for (const n in UNIT_) if (u[n]) gl.uniform1i(u[n], UNIT_[n]); if (u.uMat) gl.uniform4fv(u.uMat, matU); return { p, u };
}
// fixed texture units
const UNIT_ = { uTex: 0, uNrm: 1, uShadow: 2, uSky: 3, uMap: 4, uRipT: 5, uPrev: 5, uN3: 6, uScene: 7, uDepth: 8, uG: 9, uHalf: 10, uBloom: 11, uSrc: 11, uShRaw: 12, uCloud: 13 };
let PR = null, PQ = -1, texA, texN, hiA = null, hiN = null, hiRes = 0, shTex, shFB = [], SHN = 0, cubeVB, quadIB, instVB, instVAO, instVAO2, instVB2, coatVB, coatVAO, skyVAO, skirt, mapTex, n3Tex = null, skyT, rawSmp;
const chunks = Array.from({ length: NC * NC }, (_, i) => ({ cx: i % NC, cz: i / NC | 0, vao: null, n: 0, wvao: null, wn: 0, gvao: null, gn: 0, ymax: H }));
const QMAX = 60000, GRASS_R = [0, 0, 0, 34, 62];
// per texture layer: parallax depth, translucency, porosity, specular f0
const matU = new Float32Array(NT * 4); for (const n in TX) matU.set(({ grass: [.06, .1, .7, .03], grassSide: [.05, .1, .9, .03], dirt: [.06, 0, 1, .03], stone: [.05, 0, .6, .04], sand: [.03, 0, 1, .035], log: [.07, 0, .8, .03], logTop: [.02, 0, .9, .03], leaves: [0, .4, .4, .04], planks: [.03, 0, .8, .04], brick: [.07, 0, .9, .04], glass: [0, 0, 0, .08], cobble: [.09, 0, .7, .04], window: [0, 0, .1, .06], coal: [.05, 0, .6, .06], tallgrass: [0, .3, .3, .03], rose: [0, .8, .2, .03], daisy: [0, .8, .2, .03], roof: [.07, 0, .7, .045], gravel: [.08, 0, .8, .04], skin: [0, .22, .1, .035], metal: [0, 0, 0, .62], gunsteel: [0, 0, 0, .2], walnut: [0, 0, .3, .06], grip: [0, 0, .2, .04], wrap: [0, 0, .5, .035], blade: [0, 0, 0, .7], satin: [0, 0, 0, .4], drop: [0, 0, 0, .06], smoke: [0, .6, 0, 0] })[n] || [0, 0, .7, .03], TX[n] * 4);

const bindT = (unit, target, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); };
function mkTex(w, h, ifmt, fmt, type, filt, wrap = gl.CLAMP_TO_EDGE, data = null) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); t.w = w; t.h = h; return t; }
const mk16 = (w, h, filt = gl.LINEAR, wrap) => mkTex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, filt, wrap);
function mkFB(cols, depth, rb) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); if (rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) console.error('framebuffer', st); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; }
function arrTex(d, n, res, unit) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); if (d) gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, res, res, NT, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); else gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(res) + 1, gl.RGBA8, res, res, NT); if (d) gl.generateMipmap(gl.TEXTURE_2D_ARRAY); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, res > 64 ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, res > 64 ? 12 : 4); return t; }

function initGL() {
  texA = arrTex(texRGBA, 0, TS, 0); texN = arrTex(texNRM, 0, TS, 1);
  rawSmp = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_COMPARE_MODE, gl.NONE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(rawSmp, k, v); gl.bindSampler(12, rawSmp);
  mapTex = mkTex(S, S, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); if (HDR) { skyT = mk16(256, 96, gl.LINEAR, gl.REPEAT); skyT.fb = mkFB([skyT]); }
  const q = new Uint32Array(QMAX * 6); for (let i = 0; i < QMAX; i++) q.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  quadIB = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quadIB); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, q, gl.STATIC_DRAW);
  const cv = []; for (let f = 0; f < 6; f++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = facePos(f, u, v, -.5, -.5, -.5, .5, .5, .5); cv.push(...p, f, u, 1 - v); }
  cubeVB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cubeVB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cv), gl.STATIC_DRAW);
  const mk = () => { const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, cubeVB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quadIB); gl.bindBuffer(gl.ARRAY_BUFFER, vb); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(4 + i, 1); } return [vao, vb]; };
  [instVAO, instVB] = mk();[instVAO2, instVB2] = mk();
  coatVAO = gl.createVertexArray(); coatVB = gl.createBuffer(); gl.bindVertexArray(coatVAO); gl.bindBuffer(gl.ARRAY_BUFFER, coatVB); [[3, 0], [2, 12], [3, 20], [2, 32]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quadIB);
  skyVAO = gl.createVertexArray();
  mW.n = 0; const y = SEA * 16 + 14; for (const [a, b, c, d] of [[-500, -500, 820, 1], [-500, S - 1, 820, 820], [-500, 1, 1, S - 1], [S - 1, 1, 820, S - 1]]) quad(mW, 2, 0, [[a * 16, y, d * 16], [c * 16, y, d * 16], [c * 16, y, b * 16], [a * 16, y, b * 16]], [[0, 0], [0, 0], [0, 0], [0, 0]], [255, 255, 255, 255], [0, 0, 0, 0], [255, 255, 255, 255], 0);
  skirt = { vao: null }; upload(skirt, 'vao', 'n', mW); applyGfx();
}
// ---------- quality ----------
const GFX = ['Low', 'Medium', 'High', 'Ultra', 'Omega'];
function applyGfx() { // builds shaders and buffers for SET.gfx
  let q = clamp(SET.gfx | 0, 0, 4); if (!HDR) q = 0; if (q === PQ) return; const t0 = performance.now(), src = shaders(q, GRASS_R[q] || 40), np = {}, st = {}; for (const k in src) st[k] = progStart(...src[k]); for (const k in src) np[k] = progEnd(st[k], k);
  if (PR) for (const k in PR) gl.deleteProgram(PR[k].p); PR = np; PQ = q; if (q > 0 && !n3Tex) make3D();
  const n = [1024, 2048, 2048, 4096, 4096][q]; if (n !== SHN) { SHN = n; if (shTex) { gl.deleteTexture(shTex); shFB.forEach(f => gl.deleteFramebuffer(f)); } shTex = gl.createTexture(); bindT(2, gl.TEXTURE_2D_ARRAY, shTex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, n, n, 2); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); shFB = [0, 1].map(l => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, shTex, 0, l); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return f; }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  freeRT(); setHiTex([64, 128, 128, 256, 256][q]); shT = [-9, -9]; ripInit(q); PR.ms = performance.now() - t0;
}
function make3D() { // tileable noise volume: r = cloud shapes, g = fine detail
  const n = 64, d = new Uint8Array(n * n * n * 2), rg = m => { const a = new Float32Array(m * m * m * 3); for (let i = 0; i < a.length; i++) a[i] = srand(); return a; }, w4 = rg(4), w8 = rg(8), w16 = rg(16), v5 = rg(5), v10 = rg(10), v20 = rg(20); seedNoise(777);
  const wor = (g, m, x, y, z) => { x *= m; y *= m; z *= m; const X = x | 0, Y = y | 0, Z = z | 0; let b = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const o = (((X + i + m) % m) + ((Y + j + m) % m) * m + ((Z + k + m) % m) * m * m) * 3, p = X + i + g[o] - x, q = Y + j + g[o + 1] - y, r = Z + k + g[o + 2] - z, e = p * p + q * q + r * r; if (e < b) b = e; } return 1 - Math.sqrt(b); };
  const val = (g, m, x, y, z) => { x *= m; y *= m; z *= m; const X = x | 0, Y = y | 0, Z = z | 0, s = t => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), a = (i, j, k) => g[(((X + i) % m) + ((Y + j) % m) * m + ((Z + k) % m) * m * m) * 3]; return lerp(lerp(lerp(a(0, 0, 0), a(1, 0, 0), u), lerp(a(0, 1, 0), a(1, 1, 0), u), v), lerp(lerp(a(0, 0, 1), a(1, 0, 1), u), lerp(a(0, 1, 1), a(1, 1, 1), u), v), w); };
  const A = new Float32Array(n * n * n), C = new Float32Array(n * n * n); let a0 = 9, a1 = -9, c0 = 9, c1 = -9; for (let i = 0; i < A.length; i++) { const x = (i % n) / n, y = ((i / n | 0) % n) / n, z = (i / n / n | 0) / n, w = wor(w4, 4, x, y, z), w2 = wor(w8, 8, x, y, z); A[i] = (val(v5, 5, x, y, z) * .5 + val(v10, 10, x, y, z) * .3 + val(v20, 20, x, y, z) * .2) * .55 + (w * .65 + w2 * .35) * .45; C[i] = w2 * .6 + wor(w16, 16, x, y, z) * .4; a0 = Math.min(a0, A[i]); a1 = Math.max(a1, A[i]); c0 = Math.min(c0, C[i]); c1 = Math.max(c1, C[i]); }
  for (let i = 0; i < A.length; i++) { d[i * 2] = (A[i] - a0) / (a1 - a0) * 255; d[i * 2 + 1] = (1 - (C[i] - c0) / (c1 - c0)) * 255; } n3Tex = gl.createTexture(); bindT(6, gl.TEXTURE_3D, n3Tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, n, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
}
// ---------- render targets ----------
let RT = null; function freeRT() { if (!RT) return; for (const t of RT.tex) gl.deleteTexture(t); for (const f of RT.fbs) gl.deleteFramebuffer(f); gl.deleteRenderbuffer(RT.rb); RT = null; }
function mkRT(W, Hh) {
  freeRT(); const q = PQ, tx = [], fbs = [], T = (w, h, hi = 1, f) => { const t = hi ? mk16(w, h, f) : mkTex(w, h, gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT, gl.LINEAR); tx.push(t); return t; }, F = (...a) => { const f = mkFB(...a); fbs.push(f); return f; }, hi = q > 2;
  const A = T(W, Hh, hi), G = T(W, Hh, 1, gl.NEAREST), D = mkTex(W, Hh, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST), Bt = T(W, Hh, hi); tx.push(D); const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, Hh);
  const L = mkTex(W, Hh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); tx.push(L); RT = { W, H: Hh, A, G, D, B: Bt, L, rb, tex: tx, fbs, bl: [] }; RT.fA = F([A, G], D); RT.fB = F([Bt], null, rb); RT.fL = F([L]);
  if (q > 1) { const w = Math.max(2, W >> 1), h = Math.max(2, Hh >> 1); RT.h1 = T(w, h); RT.h2 = T(w, h); RT.fh1 = F([RT.h1]); RT.fh2 = F([RT.h2]); } if (q > 2) { const k = Math.min(1, (q > 3 ? 1100 : 760) / W), w = Math.max(2, W * k | 0), h = Math.max(2, Hh * k | 0); RT.cl = T(w, h); RT.fcl = F([RT.cl]); }
  let w = W, h = Hh; for (let i = 0; i < (q > 1 ? 7 : 5) && Math.min(w, h) > 16; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); const t = T(w, h, 0); RT.bl.push({ t, f: F([t]), w, h }); }
}
const FU_ = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]], FV_ = [[0, 1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0], [0, 1, 0]];
function facePos(f, u, v, x0, y0, z0, x1, y1, z1) { const lo = [x0, y0, z0], hi = [x1, y1, z1], r = [0, 0, 0], n = NRM[f], U = FU_[f], V = FV_[f]; for (let a = 0; a < 3; a++) r[a] = n[a] ? (n[a] > 0 ? hi[a] : lo[a]) : U[a] ? ((U[a] > 0) === (u === 1) ? hi[a] : lo[a]) : ((V[a] > 0) === (v === 1) ? hi[a] : lo[a]); return r; }

// ---------- chunk meshing ----------
const mkM = n => { const b = new ArrayBuffer(n * 64); return { s: new Int16Array(b), b: new Uint8Array(b), n: 0, max: n }; };
const mS = mkM(QMAX), mW = mkM(16000), mG = mkM(8000); const wLev = k => { const m = meta[k] & 15; return m === 0 || m > 7 ? .875 : .875 - m * .1; };
function quad(m, f, lay, p, uv, sk, bl, ao, fl) {
  if (m.n >= m.max) return; const flip = ao[0] + ao[2] < ao[1] + ao[3] ? 1 : 0;
  for (let k = 0; k < 4; k++) { const i = (k + flip) & 3, o = (m.n * 4 + k) * 16, s = o >> 1; m.s[s] = p[i][0]; m.s[s + 1] = p[i][1]; m.s[s + 2] = p[i][2]; m.b[o + 6] = f; m.b[o + 7] = lay; m.b[o + 8] = uv[i][0]; m.b[o + 9] = uv[i][1]; m.b[o + 10] = sk[i]; m.b[o + 11] = bl[i]; m.b[o + 12] = ao[i]; m.b[o + 13] = fl; } m.n++;
}
const CORN = [[0, 0], [1, 0], [1, 1], [0, 1]], CUV = [[0, 16], [16, 16], [16, 0], [0, 0]], DU = FU_.map(v => v[0] + v[1] * SS + v[2] * S), DV = FV_.map(v => v[0] + v[1] * SS + v[2] * S), FP = NRM.map((_, f) => CORN.map(([u, v]) => facePos(f, u, v, 0, 0, 0, 16, 16, 16)));
const A255 = [255, 255, 255, 255], AOV = [110, 160, 210, 255];
function meshBox(m, X, Y, Z, b, tex, L, K, fl, ofs = [0, 0, 0]) { // b in 1/16 units, tex per-face or single
  for (let f = 0; f < 6; f++) { const p = CORN.map(([u, v]) => facePos(f, u, v, ...b)); const uv = p.map(q => { const l = [q[0] - ofs[0], q[1] - ofs[1], q[2] - ofs[2]], U = FU_[f], V = FV_[f], pr = A => { for (let a = 0; a < 3; a++) if (A[a]) return A[a] > 0 ? l[a] : 16 - l[a]; }; return [pr(U), 16 - pr(V)]; }); quad(m, f, tex, p.map(q => [q[0] + X, q[1] + Y, q[2] + Z]), uv, L, K, A255, fl); }
}
const sk = [0, 0, 0, 0], bk = [0, 0, 0, 0], ak = [0, 0, 0, 0];
function meshChunk(c) {
  mS.n = mW.n = mG.n = 0; let ym = 0; const x0 = Math.max(1, c.cx * 16), x1 = Math.min(S - 1, c.cx * 16 + 16), z0 = Math.max(1, c.cz * 16), z1 = Math.min(S - 1, c.cz * 16 + 16);
  for (let y = 1; y < H - 1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    const i = idx(x, y, z), id = blocks[i]; if (id === 0 || id === B.BARRIER) continue; const d = DEF[id], X = (x - c.cx * 16) * 16, Y = y * 16, Z = (z - c.cz * 16) * 16;
    if (d.shape === 'cube') {
      for (let f = 0; f < 6; f++) {
        const nb = NRM[f][0] + NRM[f][1] * SS + NRM[f][2] * S, j = i + nb, n = blocks[j]; if (OPAQUE[n] || (n === id && !d.opaque)) continue; ym = y;
        for (let k = 0; k < 4; k++) {
          const a = j + (CORN[k][0] ? DU[f] : -DU[f]), b = CORN[k][1] ? DV[f] : -DV[f], e = j + b, g = a + b, oa = OPAQUE[blocks[a]], oe = OPAQUE[blocks[e]], og = OPAQUE[blocks[g]] || 0;
          ak[k] = AOV[oa && oe ? 0 : 3 - oa - oe - og]; let s = skyL[j], l = blkL[j], t = 1; if (!oa) { s += skyL[a]; l += blkL[a]; t++; } if (!oe) { s += skyL[e]; l += blkL[e]; t++; } if (!og && !(oa && oe)) { s += skyL[g]; l += blkL[g]; t++; } sk[k] = s / t * 17; bk[k] = l / t * 17;
        }
        if (id === B.GRASS && f === 2 && !n) { const s = skyL[j] * 17, l = blkL[j] * 17; for (let q = 0; q < 2; q++) { const r = perm[(x * 7 + z * 131 + q * 57) & 255], r2 = perm[(x * 31 + z * 17 + q * 91) & 255], cx = 2 + (r & 15) * .8, cz = 2 + (r >> 4) * .8, a = r2 / 40, w = 5 + (r2 & 3), hh = 4 + (r2 >> 5); for (let k = 0; k < 2; k++) { const dx = Math.cos(a + k * 1.57) * w, dz = Math.sin(a + k * 1.57) * w; quad(mG, 2, TX.tallgrass, [[X + cx - dx, Y + 16, Z + cz - dz], [X + cx + dx, Y + 16, Z + cz + dz], [X + cx + dx, Y + 16 + hh, Z + cz + dz], [X + cx - dx, Y + 16 + hh, Z + cz - dz]].map(v => v.map(Math.round)), CUV, [s, s, s, s], [l, l, l, l], A255, 6); } } }
        const T = d.tex, lay = T.length ? T[f === 2 ? 1 : f === 3 ? 2 : 0] : T, P = FP[f]; quad(mS, f, lay, [[P[0][0] + X, P[0][1] + Y, P[0][2] + Z], [P[1][0] + X, P[1][1] + Y, P[1][2] + Z], [P[2][0] + X, P[2][1] + Y, P[2][2] + Z], [P[3][0] + X, P[3][1] + Y, P[3][2] + Z]], CUV, sk, bk, ak, d.sway || 0);
      } continue;
    }
    ym = y; const s = skyL[i] * 17, l = blkL[i] * 17, L = [s, s, s, s], K = [l, l, l, l], m = meta[i];
    if (d.shape === 'water') {
      const up = blocks[i + SS] === B.WATER, lv = k => wLev(k), ch = (a, b) => { if (up) return 16; let s = 0, n = 0; for (const k of [i, i + a, i + b * S, i + a + b * S]) { if (blocks[k + SS] === B.WATER && blocks[k] === B.WATER) return 16; if (blocks[k] === B.WATER) { s += lv(k); n++; } } return s / n * 16; };
      const c00 = ch(-1, -1), c10 = ch(1, -1), c01 = ch(-1, 1), c11 = ch(1, 1), hAt = p => p[0] ? (p[2] ? c11 : c10) : (p[2] ? c01 : c00), fx = c00 + c01 - c10 - c11, fz = c00 + c10 - c01 - c11, mv = !up && Math.abs(fx) + Math.abs(fz) > .5, ang = mv ? ((Math.atan2(fz, fx) / 6.2831853 + 1) % 1) * 255 | 0 : 255, AO = [ang, ang, ang, ang];
      for (let f = 0; f < 6; f++) { const j = i + NRM[f][0] + NRM[f][1] * SS + NRM[f][2] * S, n = blocks[j]; if (n === B.WATER || OPAQUE[n]) continue; const s = Math.max(skyL[j], skyL[i]) * 17, l = Math.max(blkL[j], blkL[i]) * 17; quad(mW, f, 0, CORN.map(([u, v]) => { const p = facePos(f, u, v, 0, 0, 0, 16, 16, 16); return [p[0] + X, (p[1] ? Math.round(hAt(p)) : 0) + Y, p[2] + Z]; }), CUV, [s, s, s, s], [l, l, l, l], AO, mv ? 5 : 0); }
    } else if (d.shape === 'cross') {
      for (const [a, b, e, g] of [[2, 2, 14, 14], [14, 14, 2, 2], [2, 14, 14, 2], [14, 2, 2, 14]]) quad(mS, 2, d.tex, [[X + a, Y, Z + b], [X + e, Y, Z + g], [X + e, Y + 16, Z + g], [X + a, Y + 16, Z + b]], CUV, L, K, A255, 3);
    } else if (d.shape === 'torch') {
      const o = [[0, 0, 0], [-5, 3, 0], [5, 3, 0], [0, 3, -5], [0, 3, 5]][m]; meshBox(mS, X, Y, Z, [7 + o[0], o[1], 7 + o[2], 9 + o[0], 10 + o[1], 9 + o[2]], d.tex, L, K, 2, o);
    } else if (d.shape === 'panel' && !(m & 16)) meshBox(mS, X, Y, Z, selBox(id, m).map(v => v * 16), id === B.DOOR && (m & 8) ? TX.doorUp : d.tex, L, K, 0);
  }
  c.ymax = ym + 1; upload(c, 'vao', 'n', mS); upload(c, 'wvao', 'wn', mW); upload(c, 'gvao', 'gn', mG);
}
function upload(c, k, nk, m) {
  c[nk] = m.n; if (!m.n) return; if (!c[k]) { c[k] = gl.createVertexArray(); c[k + 'b'] = gl.createBuffer(); gl.bindVertexArray(c[k]); gl.bindBuffer(gl.ARRAY_BUFFER, c[k + 'b']); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, false, 16, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, false, 16, 8); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 16, 10); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quadIB); gl.bindVertexArray(null); }
  gl.bindBuffer(gl.ARRAY_BUFFER, c[k + 'b']); gl.bufferData(gl.ARRAY_BUFFER, m.b.subarray(0, m.n * 64), gl.STATIC_DRAW);
}

// ---------- 3x4 row-major matrices for box models ----------
const M4 = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
  t: (m, x, y, z) => { const r = m.slice(); r[3] += m[0] * x + m[1] * y + m[2] * z; r[7] += m[4] * x + m[5] * y + m[6] * z; r[11] += m[8] * x + m[9] * y + m[10] * z; return r; },
  rx: (m, a) => { const c = Math.cos(a), s = Math.sin(a), r = m.slice(); for (let i = 0; i < 12; i += 4) { r[i + 1] = m[i + 1] * c + m[i + 2] * s; r[i + 2] = m[i + 2] * c - m[i + 1] * s; } return r; },
  ry: (m, a) => { const c = Math.cos(a), s = Math.sin(a), r = m.slice(); for (let i = 0; i < 12; i += 4) { r[i] = m[i] * c - m[i + 2] * s; r[i + 2] = m[i] * s + m[i + 2] * c; } return r; },
  rz: (m, a) => { const c = Math.cos(a), s = Math.sin(a), r = m.slice(); for (let i = 0; i < 12; i += 4) { r[i] = m[i] * c + m[i + 1] * s; r[i + 1] = m[i + 1] * c - m[i] * s; } return r; },
  s: (m, x, y, z) => { const r = m.slice(); for (let i = 0; i < 12; i += 4) { r[i] *= x; r[i + 1] *= y; r[i + 2] *= z; } return r; }
};
class Batch {
  constructor(n) { this.d = new Float32Array(n * 20); this.n = 0; this.max = n; this.sky = 1; this.blk = 0; this.tint = null; }
  box(m, x, y, z, sx, sy, sz, col, lay = TX.plain, emi = 0, alpha = 1) {
    if (this.n >= this.max) return; const o = this.n++ * 20, d = this.d; for (let r = 0; r < 3; r++) { const i = r * 4; d[o + i] = m[i] * sx; d[o + i + 1] = m[i + 1] * sy; d[o + i + 2] = m[i + 2] * sz; d[o + i + 3] = m[i] * x + m[i + 1] * y + m[i + 2] * z + m[i + 3]; }
    let r = (col >> 16) / 255, g = (col >> 8 & 255) / 255, b = (col & 255) / 255; const t = this.tint; if (t) { r = lerp(r, t[0], t[3]); g = lerp(g, t[1], t[3]); b = lerp(b, t[2], t[3]); }
    d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = alpha; d[o + 16] = lay; d[o + 17] = this.sky; d[o + 18] = this.blk; d[o + 19] = emi;
  }
}
const solidB = new Batch(16000), alphaB = new Batch(4000), handB = new Batch(900);

// ---------- camera math ----------
const cam = { x: CX, y: 40, z: CZ, yaw: 0, pitch: 0, roll: 0, fov: 75 };
function mul4(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[c * 4 + k]; r[c * 4 + i] = s; } return r; }
function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov * Math.PI / 360); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }
function camMat() { return M4.rz(M4.rx(M4.ry(M4.t(M4.id(), cam.x, cam.y, cam.z), cam.yaw), cam.pitch), cam.roll); }
function viewOf(m) { const d = (c, x, y, z) => m[c] * x + m[c + 4] * y + m[c + 8] * z, x = m[3], y = m[7], z = m[11]; return new Float32Array([m[0], m[1], m[2], 0, m[4], m[5], m[6], 0, m[8], m[9], m[10], 0, -d(0, x, y, z), -d(1, x, y, z), -d(2, x, y, z), 1]); }

// ---------- sun, sky colours and weather ----------
let env = {}, lastVP = null, drawnChunks = 0, expo = 1;
const WX = { clear: { cov: .3, over: 0, rain: 0, snow: 0, fog: 0, wind: .18 }, cloudy: { cov: .62, over: .3, rain: 0, snow: 0, fog: .0004, wind: .35 }, rain: { cov: .92, over: .85, rain: .6, snow: 0, fog: .0055, wind: .55 }, storm: { cov: 1, over: 1, rain: 1, snow: 0, fog: .009, wind: 1 }, snow: { cov: .85, over: .75, rain: 0, snow: 1, fog: .008, wind: .3 }, fog: { cov: .6, over: .65, rain: 0, snow: 0, fog: .034, wind: .06 } };
const wx = Object.assign({ kind: 'clear', left: 150, wet: 0, cover: 0, flash: 0, bolt: 0, bolts: [], dx: 0, dz: 0 }, WX.clear);
function setWeather(k, snap) { wx.kind = k; wx.left = rnd(260, 120); if (snap) Object.assign(wx, WX[k]); }
function updateWeather(dt) {
  if (NET.guest) wx.left = 99; else if (SET.weather !== 'auto') { if (wx.kind !== SET.weather && WX[SET.weather]) setWeather(SET.weather); } else if ((wx.left -= dt) < 0) setWeather(pick({ clear: ['cloudy', 'cloudy', 'rain', 'fog'], cloudy: ['clear', 'rain', 'storm', 'snow'], rain: ['storm', 'cloudy', 'clear'], storm: ['rain', 'cloudy'], snow: ['cloudy', 'clear'], fog: ['clear', 'cloudy'] }[wx.kind]));
  const t = WX[wx.kind], k = 1 - Math.exp(-dt * .28); for (const q in t) wx[q] = lerp(wx[q], t[q], k); wx.wet = clamp(wx.wet + dt * (wx.rain > .1 ? wx.rain * .07 : -.012 - .012 * env.day * (1 - wx.over)), 0, 1); wx.cover = clamp(wx.cover + dt * (wx.snow > .3 ? .035 : -.018 - wx.rain * .06), 0, 1); wx.dx += dt * (2 + wx.wind * 9); wx.dz += dt * (.8 + wx.wind * 5);
  wx.flash = Math.max(0, wx.flash - dt * (wx.flash > .5 ? 9 : 2.6)); for (let i = wx.bolts.length - 1; i >= 0; i--) if ((wx.bolts[i].t -= dt) < 0) wx.bolts.splice(i, 1);
  if (wx.rain > .85 && (wx.bolt -= dt) < 0) { wx.bolt = rnd(13, 4); strike(); } if (wx.flick && (wx.flick -= dt) <= 0) { wx.flick = 0; wx.flash = 1.4; } rainSnd(dt);
}
function strike(x, z) { const a = rnd(6.28), d = rnd(170, 45); x = x ?? P.x + Math.cos(a) * d; z = z ?? P.z + Math.sin(a) * d; const y0 = x > 1 && z > 1 && x < S - 1 && z < S - 1 ? Math.max(SEA, topSolid(x | 0, z | 0)) : SEA, seg = []; let p = [x + rnd(25, -25), 175, z + rnd(25, -25)]; const n = 17; for (let i = 1; i <= n; i++) { const k = i / n, q = [lerp(p[0], x, .16 + k * .5) + rnd(8, -8) * (1 - k), lerp(175, y0, k), lerp(p[2], z, .16 + k * .5) + rnd(8, -8) * (1 - k)]; if (i === n) { q[0] = x; q[2] = z; } seg.push([p, q, .42]); if (Math.random() < .3) { let b = q; for (let j = 0; j < 4; j++) { const c = [b[0] + rnd(9, -9), b[1] - rnd(9, 3), b[2] + rnd(9, -9)]; seg.push([b, c, .16]); b = c; } } p = q; } wx.bolts.push({ seg, t: .24 }); wx.flash = 2.2; wx.flick = .13; setTimeout(() => SND.thunder(d), d * 9); if (d < 50) shake = Math.max(shake, .25); }
function drawBolts() { alphaB.sky = 1; alphaB.blk = 0; for (const b of wx.bolts) for (const [p, q, w] of b.seg) { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), m = segMat([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], p, q); alphaB.box(m, 0, -l / 2, 0, w, l * 1.02, w, 0xdfe6ff, TX.plain, 9, Math.min(1, b.t * 9)); } }
function computeEnv(t) {
  const a = t < .65 ? t / .65 * Math.PI : Math.PI + (t - .65) / .35 * Math.PI, l = Math.hypot(1, .35), sd = [Math.cos(a) / l, Math.sin(a) / l, .35 / l], y = sd[1], day = sstep(-.14, .2, y), dn = sstep(0, .12, -y), low = 1 - sstep(.05, .45, Math.abs(y));
  const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), el = Math.max(0, Math.asin(clamp(y, -1, 1)) * 57.3), am = 1 / (Math.sin(el / 57.3) + .15 * Math.pow(el + 3.885, -1.253)), T = [.0488, .117, .222].map(b => Math.exp(-b * am)); // light reddens with the length of its path through air
  const up = sstep(-.015, .045, y), col = y > 0 ? T.map((v, i) => v * [3.55, 3.5, 3.45][i] * up) : [.15 * dn, .22 * dn, .4 * dn], ov = wx.over, dim = 1 - .94 * ov; const L = y > 0 ? sd : sd.map(v => -v); let amb = mix3(mix3([.034, .05, .105], [.6, .72, .93], day), [.52, .4, .46], low * day * .45); const g = (amb[0] + amb[1] + amb[2]) / 3; amb = mix3(amb, [g * .82, g * .86, g * .95], ov).map(v => v * (1 - .38 * ov)); amb = amb.map((v, i) => v + wx.flash * [.55, .62, .95][i]);
  const gz = [.42, .47, .54].map(v => v * lerp(.03, .75, day)); env = { sun: sd, L, day, col: col.map(v => v * dim), amb, zen: mix3(mix3([.004, .007, .02], [.1, .27, .72], day), gz, ov), hor: mix3(mix3(mix3([.012, .018, .04], [.52, .72, .95], day), [.85, .48, .26], low * sstep(-.2, .05, y) * .6), gz.map(v => v * 1.15), ov) };
}
// ---------- height and water map (rain, ripples, caustics) ----------
const mapD = new Uint8Array(S * S * 4), mapQ = new Set(); let mapAll = true;
const topSolid = (x, z) => { for (let y = H - 1; y > 0; y--) if (SOLID[blocks[idx(x, y, z)]]) return y + 1; return 0; };
function mapCol(x, z) { let t = 0, w = 0, l = 0; for (let y = H - 1; y > 0; y--) { const k = idx(x, y, z), b = blocks[k]; if (!b) continue; if (b === B.WATER) { w = y + 1; l = wLev(k); if (!t) t = 0; break; } if (SOLID[b] && b !== B.BARRIER) { if (!t) t = y + 1; if (OPAQUE[b] && y < SEA - 1) break; } } if (x < 1 || z < 1 || x > S - 2 || z > S - 2) { w = SEA + 1; l = .875; } const o = (x + z * S) * 4; mapD[o] = t; mapD[o + 1] = w; mapD[o + 2] = l * 255; mapD[o + 3] = 255; }
function syncMap() { if (!mapAll && !mapQ.size) return; bindT(4, gl.TEXTURE_2D, mapTex); if (mapAll || mapQ.size > 40) { if (mapAll) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) mapCol(x, z); else for (const k of mapQ) mapCol(k % S, k / S | 0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, mapD); } else for (const k of mapQ) { mapCol(k % S, k / S | 0); gl.texSubImage2D(gl.TEXTURE_2D, 0, k % S, k / S | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, mapD, k * 4); } mapAll = false; mapQ.clear(); }
// ---------- interactive water ripples (wave equation on the GPU) ----------
let rip = null; const ripQ = []; function ripInit(q) { if (rip) { rip.t.forEach(t => gl.deleteTexture(t)); rip.f.forEach(f => gl.deleteFramebuffer(f)); rip = null; } if (q < 1) return; const n = [0, 256, 256, 512, 512][q], t = [0, 1].map(() => mk16(n, n)); rip = { n, size: q > 2 ? 48 : 32, t, f: t.map(x => mkFB([x])), i: 0, ox: 0, oz: 0, acc: 0 }; rip.f.forEach(f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
function ripple(x, z, r, s, blood = 0) { if (rip && ripQ.length < 96 && Math.abs(x - cam.x) < rip.size / 2 && Math.abs(z - cam.z) < rip.size / 2) ripQ.push([x, z, r, s, blood]); }
function simRipples(dt, use) {
  rip.acc = Math.min(rip.acc + dt, .05); let sh = 1; const px = rip.size / rip.n; while (rip.acc >= 1 / 60) {
    rip.acc -= 1 / 60; const nx = Math.round((cam.x - rip.size / 2) / px) * px, nz = Math.round((cam.z - rip.size / 2) / px) * px, sx = (nx - rip.ox) / rip.size, sz = (nz - rip.oz) / rip.size; rip.ox = nx; rip.oz = nz; const U = use(PR.rip); gl.uniform2f(U.uShift, sx, sz); const d = ripQ.splice(0, 16), a = new Float32Array(64), b = new Float32Array(16); d.forEach((q, i) => { a.set(q.slice(0, 4), i * 4); b[i] = q[4]; }); gl.uniform4fv(U.uD, a); gl.uniform1fv(U.uB, b); gl.uniform1i(U.uDn, d.length);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rip.f[1 - rip.i]); gl.viewport(0, 0, rip.n, rip.n); bindT(5, gl.TEXTURE_2D, rip.t[rip.i]); gl.drawArrays(gl.TRIANGLES, 0, 3); rip.i = 1 - rip.i;
  } bindT(5, gl.TEXTURE_2D, rip.t[rip.i]);
}
const waveY = (x, z) => (.024 + .034 * wx.wind) * (Math.sin(x * .55 + z * .23 + now * 1.25) + .7 * Math.sin(x * -.31 + z * .74 + now * 1.55) + .45 * Math.sin(x * 1.1 + z * -.87 + now * 2.2));

// ---------- frame ----------
let dyn = 1, tqs = [], gpuMs = 0, dynT = 0, lastR = 0, shT = [-9, -9], shM = [null, null], blk0 = null; const SH_R = [[52, 1], [52, 1], [20, 96], [18, 110], [17, 130]];
function render(time, set, held, coat) {
  applyGfx(); hiTexStep(); syncMap(); const q = PQ, post = q > 0, dt = clamp(time - lastR, 0, .05); lastR = time;
  const css = Math.min(window.devicePixelRatio || 1, 2), CW = Math.max(2, Math.round(innerWidth * css)), CH = Math.max(2, Math.round(innerHeight * css)), sc = set.scale * (set.dyn ? dyn : 1), W = Math.max(2, Math.round(CW * sc)), Hh = Math.max(2, Math.round(CH * sc)), cw = post ? CW : W, ch = post ? CH : Hh; if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } if (post && (!RT || RT.W !== W || RT.H !== Hh)) mkRT(W, Hh);
  const cm = camMat(), V = viewOf(cm), far = set.view * 16, PM = persp(cam.fov, W / Hh, .06, 900), VP = mul4(PM, V); lastVP = VP; const th = Math.tan(cam.fov * Math.PI / 360), as = W / Hh;
  const wb = getB(Math.floor(cam.x), Math.floor(cam.y), Math.floor(cam.z)) === B.WATER, under = wb && (getB(Math.floor(cam.x), Math.floor(cam.y) + 1, Math.floor(cam.z)) === B.WATER || cam.y - Math.floor(cam.y) < wLev(idx(Math.floor(cam.x), Math.floor(cam.y), Math.floor(cam.z))) + waveY(cam.x, cam.z));
  const cl = lightAt(cam.x, cam.y, cam.z), vis_ = Math.max(cl[0] ** 1.5 * lerp(.3, 1, env.day), cl[1] ** 2 * .45); expo = lerp(expo, lerp(2.1, 1, sstep(0, .75, vis_)) * (1 + .18 * wx.over), 1 - Math.exp(-dt * 1.4));
  // shadow cascades, snapped to texels; the far one is refreshed every other frame
  const f = env.L.map(v => -v), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nm = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, r = nm(cr(f, [0, 0, 1])), u = cr(r, f), ddt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], R = SH_R[q], fw = [-cm[2], 0, -cm[10]];
  frameN++; const cas = q > 1 ? [0, 1] : [0], redo = set.shadows ? cas.filter(i => i === 0 || !shM[1] || frameN % 2 === 0) : []; for (const i of redo) { const HS = R[i], tx = HS * 2 / SHN, C = [cam.x + fw[0] * HS * .45, cam.y, cam.z + fw[2] * HS * .45], a = Math.round(ddt(r, C) / tx) * tx, b = Math.round(ddt(u, C) / tx) * tx, c = ddt(f, C), D = 90 + HS; shM[i] = new Float32Array([r[0] / HS, u[0] / HS, f[0] / D, 0, r[1] / HS, u[1] / HS, f[1] / D, 0, r[2] / HS, u[2] / HS, f[2] / D, 0, -a / HS, -b / HS, -c / D, 1]); }
  const SHA = new Float32Array(32); if (shM[0]) SHA.set(shM[0]); if (shM[1]) SHA.set(shM[1], 16);
  const use = (p, vp) => { gl.useProgram(p.p); const U = p.u, v3 = (n, v) => U[n] && gl.uniform3fv(U[n], v), f1 = (n, v) => U[n] && gl.uniform1f(U[n], v), f2 = (n, a, b) => U[n] && gl.uniform2f(U[n], a, b); if (U.uVP) gl.uniformMatrix4fv(U.uVP, false, vp || VP); if (U.uSh) gl.uniformMatrix4fv(U.uSh, false, SHA); if (U.uCam) gl.uniform3f(U.uCam, cam.x, cam.y, cam.z); v3('uSunDir', env.sun); v3('uLDir', env.L); v3('uSunCol', env.col); v3('uAmb', env.amb); v3('uZen', env.zen); v3('uHor', env.hor); f1('uFogD', far); f1('uTime', time % 3600); f1('uUnder', +under); f1('uShOn', +set.shadows); f1('uExp', expo); f1('uWet', wx.wet); f1('uSnow', wx.cover); f1('uRain', wx.rain); f1('uCov', wx.cov); f1('uWind', wx.wind); f1('uFogX', wx.fog); f1('uOver', wx.over); f1('uFlash', wx.flash); f2('uShR', R[0], R[1]); f2('uDrift', wx.dx % 100000, wx.dz % 100000); f2('uPx', 1 / W, 1 / Hh); f2('uTan', th * as, th); if (U.uRip) gl.uniform4f(U.uRip, rip ? rip.ox : 0, rip ? rip.oz : 0, rip ? rip.size : 1, rip ? 1 : 0); if (U.uHeld) gl.uniform4fv(U.uHeld, held); if (U.uR) { gl.uniform3f(U.uR, cm[0] * th * as, cm[4] * th * as, cm[8] * th * as); gl.uniform3f(U.uU, cm[1] * th, cm[5] * th, cm[9] * th); gl.uniform3f(U.uF, -cm[2], -cm[6], -cm[10]); } return U; };
  bindT(0, gl.TEXTURE_2D_ARRAY, hiA || texA); bindT(1, gl.TEXTURE_2D_ARRAY, hiN || texN); bindT(2, gl.TEXTURE_2D_ARRAY, shTex); bindT(12, gl.TEXTURE_2D_ARRAY, shTex); bindT(4, gl.TEXTURE_2D, mapTex); if (post) { bindT(3, gl.TEXTURE_2D, skyT); bindT(6, gl.TEXTURE_3D, n3Tex); }
  const fs = (p, fb, w, h, set_) => { const U = use(p); if (U.uZ) gl.uniform1f(U.uZ, 0); if (set_) set_(U); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  let tq = null; if (TQ && tqs.length < 4) { tq = gl.createQuery(); gl.beginQuery(TQ.TIME_ELAPSED_EXT, tq); }
  gl.bindVertexArray(skyVAO); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); if (post) { fs(PR.lut, skyT.fb, 256, 96); simRipples(dt, use); if (q > 2) fs(PR.cloud, RT.fcl, RT.cl.w, RT.cl.h); }
  gl.bindBuffer(gl.ARRAY_BUFFER, instVB); gl.bufferData(gl.ARRAY_BUFFER, solidB.d.subarray(0, solidB.n * 20), gl.DYNAMIC_DRAW);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.depthMask(true);
  const drawInst = (vao, n) => { if (!n) return; gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_INT, 0, n); }, chunk = (U, c, v, n) => { gl.uniform3f(U.uOff, c.cx * 16, 0, c.cz * 16); gl.bindVertexArray(c[v]); gl.drawElements(gl.TRIANGLES, c[n] * 6, gl.UNSIGNED_INT, 0); };
  const vis = []; for (const c of chunks) { const x = c.cx * 16, z = c.cz * 16, d = Math.hypot(x + 8 - cam.x, z + 8 - cam.z); if (d < far + 12) { c.d = d; vis.push(c); } } vis.sort((a, b) => a.d - b.d);
  if (redo.length) {
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2.5); for (const i of redo) { gl.bindFramebuffer(gl.FRAMEBUFFER, shFB[i]); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT); const M = shM[i], U = use(PR.worldS, M); for (const c of vis) { if (!c.n || c.d > R[i] * 1.5 + 45) continue; const x = c.cx * 16 + 8, z = c.cz * 16 + 8, px = M[0] * x + M[4] * 32 + M[8] * z + M[12], py = M[1] * x + M[5] * 32 + M[9] * z + M[13], e = 1 + 36 / R[i]; if (Math.abs(px) > e || Math.abs(py) > e) continue; chunk(U, c, 'vao', 'n'); } use(PR.instS, M); drawInst(instVAO, solidB.n); } gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, post ? RT.fA : null); gl.viewport(0, 0, W, Hh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
  const pl = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) pl.push([VP[3] + s * VP[i], VP[7] + s * VP[4 + i], VP[11] + s * VP[8 + i], VP[15] + s * VP[12 + i]]);
  const seen = vis.filter(c => { const x = c.cx * 16, z = c.cz * 16; for (const p of pl) if (p[0] * (p[0] > 0 ? x + 16 : x) + p[1] * (p[1] > 0 ? c.ymax + 1 : 0) + p[2] * (p[2] > 0 ? z + 16 : z) + p[3] < 0) return false; return true; }); drawnChunks = seen.length;
  let U = use(PR.world); for (const c of seen) if (c.n) chunk(U, c, 'vao', 'n'); if (GRASS_R[q] && set.grass) { gl.disable(gl.CULL_FACE); for (const c of seen) if (c.gn && c.d < GRASS_R[q] + 12) chunk(U, c, 'gvao', 'gn'); gl.enable(gl.CULL_FACE); }
  use(PR.inst); drawInst(instVAO, solidB.n);
  if (q > 2) bindT(13, gl.TEXTURE_2D, RT.cl); U = use(PR.sky); gl.uniform1f(U.uZ, .99999); gl.bindVertexArray(skyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  if (coat.n) { gl.depthMask(false); use(PR.coat); gl.bindVertexArray(coatVAO); gl.bindBuffer(gl.ARRAY_BUFFER, coatVB); gl.bufferData(gl.ARRAY_BUFFER, coat.d.subarray(0, coat.n * 40), gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, coat.n * 6, gl.UNSIGNED_INT, 0); gl.depthMask(true); }
  if (post) {
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(skyVAO); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bindT(7, gl.TEXTURE_2D, RT.A); bindT(8, gl.TEXTURE_2D, RT.D); bindT(9, gl.TEXTURE_2D, RT.G);
    if (q > 1) { const vs = set.shafts ? (under ? .035 : (.0022 + .0045 * (1 - sstep(.05, .5, Math.abs(env.sun[1]))) + wx.fog * .22) * (1 - wx.over * .4)) : 0; bindT(10, gl.TEXTURE_2D, null); fs(PR.half, RT.fh1, RT.h1.w, RT.h1.h, U => gl.uniform1f(U.uVolS, vs)); bindT(10, gl.TEXTURE_2D, RT.h1); fs(PR.blur, RT.fh2, RT.h1.w, RT.h1.h); bindT(10, gl.TEXTURE_2D, RT.h2); }
    gl.depthMask(false); fs(PR.res, RT.fB, W, Hh); gl.depthMask(true); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.fA); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.fB); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fB); gl.viewport(0, 0, W, Hh); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
  }
  gl.disable(gl.CULL_FACE); U = use(PR.water); gl.uniform3f(U.uOff, 0, 0, 0); gl.bindVertexArray(skirt.vao); gl.drawElements(gl.TRIANGLES, skirt.n * 6, gl.UNSIGNED_INT, 0); for (let i = seen.length - 1; i >= 0; i--) if (seen[i].wn) chunk(U, seen[i], 'wvao', 'wn');
  const rn = [1500, 3500, 7000, 13000, 22000][q]; gl.depthMask(false); for (const [m, a, n] of [[0, wx.rain, rn], [2, wx.rain, rn / 3 | 0], [1, wx.snow, rn * .8 | 0]]) if (a > .02 && !under) { U = use(PR.rain); gl.uniform1f(U.uMode, m); gl.uniform1f(U.uAmt, a); gl.bindVertexArray(skyVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } gl.enable(gl.CULL_FACE);
  if (alphaB.n) { gl.bindBuffer(gl.ARRAY_BUFFER, instVB2); gl.bufferData(gl.ARRAY_BUFFER, alphaB.d.subarray(0, alphaB.n * 20), gl.DYNAMIC_DRAW); use(PR.soft); drawInst(instVAO2, alphaB.n); } gl.depthMask(true);
  if (handB.n) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindBuffer(gl.ARRAY_BUFFER, instVB2); gl.bufferData(gl.ARRAY_BUFFER, handB.d.subarray(0, handB.n * 20), gl.DYNAMIC_DRAW); use(PR.inst, mul4(persp(70, W / Hh, .02, 20), V)); drawInst(instVAO2, handB.n); }
  gl.disable(gl.BLEND);
  if (post) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(skyVAO); let src = RT.B; RT.bl.forEach((b, i) => { bindT(11, gl.TEXTURE_2D, src); fs(PR.down, b.f, b.w, b.h, U => gl.uniform1f(U.uFirst, +(i === 0))); src = b.t; }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = RT.bl.length - 1; i > 0; i--) { bindT(11, gl.TEXTURE_2D, RT.bl[i].t); fs(PR.up, RT.bl[i - 1].f, RT.bl[i - 1].w, RT.bl[i - 1].h); } gl.disable(gl.BLEND);
    bindT(11, gl.TEXTURE_2D, RT.bl[0].t); bindT(7, gl.TEXTURE_2D, RT.B); const sp = project(cam.x + env.sun[0] * 200, cam.y + env.sun[1] * 200, cam.z + env.sun[2] * 200), ex = lightAt(cam.x, cam.y + 1, cam.z)[0] > .95 && cam.pitch > -.9 && !under ? wx.rain : 0; lens = lerp(lens, set.lens ? ex : 0, 1 - Math.exp(-dt * (ex > lens ? .5 : 1.4))); goreL = Math.max(0, goreL - dt * .14);
    fs(PR.final, RT.fL, W, Hh, U => { gl.uniform4f(U.uSunS, sp ? sp[0] : 0, sp ? 1 - sp[1] : 0, sp && set.lens && env.sun[1] > -.02 && !under ? (1 - wx.over) * .8 : 0, 0); gl.uniform1f(U.uLens, lens); gl.uniform1f(U.uGore, set.lens ? goreL : 0); gl.uniform1f(U.uAsp, as); }); bindT(11, gl.TEXTURE_2D, RT.L); fs(PR.fxaa, null, CW, CH, U => gl.uniform1f(U.uSharp, q > 1 ? .22 : .1)); for (const k of [7, 8, 9, 10, 11, 13]) bindT(k, gl.TEXTURE_2D, null);
  }
  gl.bindVertexArray(null); if (tq) { gl.endQuery(TQ.TIME_ELAPSED_EXT); tqs.push(tq); } while (tqs.length && gl.getQueryParameter(tqs[0], gl.QUERY_RESULT_AVAILABLE)) { const t = tqs.shift(); if (!gl.getParameter(TQ.GPU_DISJOINT_EXT)) gpuMs = lerp(gpuMs, gl.getQueryParameter(t, gl.QUERY_RESULT) / 1e6, gpuMs ? .1 : 1); gl.deleteQuery(t); }
  dynT += dt; frMs = lerp(frMs, set.real || 16, .05); if (set.dyn && dynT > 1.5 && document.hasFocus()) { dynT = 0; const o = dyn; if (gpuMs > 14 && frMs > 18.5) dyn = Math.max(.5, dyn - (gpuMs > 24 ? .15 : .07)); else if (gpuMs < 10.5 && dyn < 1) dyn = Math.min(1, dyn + .05); if (o !== dyn) gpuMs = 0; }
}
let frMs = 16, frameN = 0, lens = 0, goreL = 0;
function project(x, y, z) { const v = lastVP, w = v[3] * x + v[7] * y + v[11] * z + v[15]; if (w < .1) return null; return [(v[0] * x + v[4] * y + v[8] * z + v[12]) / w * .5 + .5, .5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * .5, w]; }
