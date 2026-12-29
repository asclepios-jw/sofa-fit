// 한쪽 끝을 들어 비스듬히 지나가는 길 찾기. 바닥에 낮은 모서리를 댄 채 (x, y, 도는 각 th, 드는 각 ph)를 함께 찾는다. 길이는 cm
var TILT_FN = function (g) { // 함수째 글자로 바꿔 작업자(Worker)에서도 돌린다
  const R = Math.PI / 180, BIG = 1e4;
  // 길이 L, 두께 H인 옆모습을 ph만큼 들었을 때: 바닥에 비친 길이, 가장 높은 곳, 그리고 높이 Z보다 위에 있는 부분이 차지하는 앞뒤 구간 [u0, u1] (가운데가 0, +가 들린 쪽)
  function side(L, H, ph) { const c = Math.cos(ph * R), s = Math.sin(ph * R), P = [[0, 0], [L * c, L * s], [L * c - H * s, L * s + H * c], [-H * s, H * c]], a = L * c + H * s, m = (L * c - H * s) / 2; return { a, top: L * s + H * c, P: P.map(([x, z]) => [x - m, z]) }; }
  function above(S, Z) { if (S.top <= Z + 1e-9) return null; const X = []; S.P.forEach((p, i) => { const q = S.P[(i + 1) % 4]; if (p[1] > Z) X.push(p[0]); if ((p[1] - Z) * (q[1] - Z) < 0) X.push(p[0] + (q[0] - p[0]) * (Z - p[1]) / (q[1] - p[1])); }); return [Math.min(...X), Math.max(...X)]; }
  // 바닥 네모(앞뒤 구간 u0~u1, 폭 b)가 벽 w에 닿는 중심 x의 구간. 중심의 높이는 y
  function hitRange(u0, u1, b, c, s, y, w) {
    const o = (u0 + u1) / 2, a = u1 - u0, C = Math.abs(c), Z = Math.abs(s), ex = (w[1] - w[0]) / 2, ey = (w[3] - w[2]) / 2, dy = y + o * s - (w[2] + w[3]) / 2; if (Math.abs(dy) >= (a * Z + b * C) / 2 + ey - 1e-9) return null;
    let l = -(a * C + b * Z) / 2 - ex, r = -l; const p = a / 2 + ex * C + ey * Z, q = b / 2 + ex * Z + ey * C;
    if (C > 1e-9) { const u = (-p - dy * s) / c, v = (p - dy * s) / c; l = Math.max(l, Math.min(u, v)); r = Math.min(r, Math.max(u, v)); } else if (Math.abs(dy * s) >= p) return null;
    if (Z > 1e-9) { const u = (-q + dy * c) / s, v = (q + dy * c) / s; l = Math.max(l, Math.min(u, v)); r = Math.min(r, Math.max(u, v)); } else if (Math.abs(dy * c) >= q) return null;
    if (r - l < 1e-9) return null; const k = (w[0] + w[1]) / 2 - o * c; return [k + l, k + r];
  }
  // sc: move.js의 scene. H: {door: 문 높이, out: 문 앞 천장, in: 문 안 천장}
  function plan(sc, L, W, T, H, { dph = 3, dth = 2, dy = 1, path = false } = {}) {
    const diag = Math.hypot(Math.hypot(L, T), W), X0 = -sc.D / 2 - diag - 60, X1 = Math.max(sc.B / 2, sc.D / 2 + sc.end), top = Math.min(sc.y + diag / 2 + 20, sc.y + sc.depth), nP = Math.round(90 / dph) + 1, nT = Math.round(360 / dth), nY = Math.floor(top / dy) + 1;
    const lintel = [-sc.D / 2, sc.D / 2, sc.A, sc.y], outC = [-BIG, BIG, -BIG, sc.A], inC = [-BIG, BIG, sc.y, BIG], S = Array.from({ length: nP }, (_, p) => { const q = side(L, T, p * dph); return { ...q, parts: [[-q.a / 2, q.a / 2, sc.walls], [H.door, [lintel]], [H.out, [outC]], [H.in, [inC]]].map(z => z.length === 3 ? z : (k => k && [k[0], k[1], z[1]])(above(q, z[0]))).filter(Boolean) }; }), cs = Array.from({ length: nT }, (_, i) => [Math.cos(i * dth * R), Math.sin(i * dth * R)]);
    const cells = new Map(), key = (p, i, j) => (p * nT + i) * nY + j, get = (p, i, j) => { const k = key(p, i, j); let f = cells.get(k); if (f) return f; const cut = [], [c, s] = cs[i], y = j * dy; for (const [u0, u1, ws] of S[p].parts) for (const w of ws) { const h = hitRange(u0, u1, W, c, s, y, w); if (h) cut.push(h); } cut.sort((a, b) => a[0] - b[0]); f = []; let at = X0; for (const [l, r] of cut) { if (l > at) f.push([at, Math.min(l, X1)]); at = Math.max(at, r); if (at >= X1) break; } if (at < X1) f.push([at, X1]); cells.set(k, f); return f; };
    const from = new Map(), q = [], id = (p, i, j, k) => key(p, i, j) * 8 + k, hy = (p, i) => (S[p].a * Math.abs(cs[i][1]) + W * Math.abs(cs[i][0])) / 2;
    // 시작: 문 왼쪽 멀리, 복도 가운데, 눕히거나 세운 채
    for (const p of [0, nP - 1]) for (let i = 0; i < nT; i += Math.round(90 / dth)) { const j = Math.round(sc.A / 2 / dy); get(p, i, j).forEach(([l], k) => { if (l <= X0 + 1) { from.set(id(p, i, j, k), -1); q.push([p, i, j, k]); } }); }
    let goal = null; const N = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (a || b || c) N.push([a, b, c]);
    for (let n = 0; n < q.length; n++) { const [p, i, j, k] = q[n], I = get(p, i, j)[k], me = id(p, i, j, k); if (j * dy - hy(p, i) >= sc.y - 1e-6) { goal = me; break; } for (const [a, b, c] of N) { const p2 = p + a, i2 = (i + b + nT) % nT, j2 = j + c; if (p2 < 0 || p2 >= nP || j2 < 0 || j2 >= nY) continue; const f = get(p2, i2, j2); for (let k2 = 0; k2 < f.length; k2++) { const m = id(p2, i2, j2, k2); if (Math.min(f[k2][1], I[1]) - Math.max(f[k2][0], I[0]) > .4 && !from.has(m)) { from.set(m, me); q.push([p2, i2, j2, k2]); } } } }
    const out = { ok: goal !== null, seen: from.size }; if (!path || goal === null) return out;
    const seq = []; for (let m = goal; m !== -1; m = from.get(m)) { const k = m % 8, r = Math.floor(m / 8), j = r % nY, t = Math.floor(r / nY); seq.push({ ph: Math.floor(t / nT) * dph, th: (t % nT) * dth, y: j * dy, I: get(Math.floor(t / nT), t % nT, j)[k] }); } seq.reverse();
    const P = []; let turn = 0, x = seq[0].I[0] + 1; seq.forEach((n, i) => { if (i) { const o = seq[i - 1], d = n.th - o.th; const l = Math.max(n.I[0], o.I[0]), r = Math.min(n.I[1], o.I[1]), pad = Math.min(2, (r - l) / 2); x = Math.min(r - pad, Math.max(l + pad, x)); P.push({ x, y: o.y, th: o.th + turn, ph: o.ph }); if (d > 180) turn -= 360; if (d < -180) turn += 360; } P.push({ x, y: n.y, th: n.th + turn, ph: n.ph }); });
    out.path = smooth(sc, L, W, T, H, P); return out;
  }
  const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, th: p.th + (q.th - p.th) * k, ph: p.ph + (q.ph - p.ph) * k });
  // 따로 짠 3차원 겹침 검사(분리축 15개). 가구 상자의 꼭짓점 8개와 벽 상자. 깊이(cm)를 돌려준다. 0이면 닿지 않는다
  function solid(L, W, T, p) { const c = Math.cos(p.th * R), s = Math.sin(p.th * R), S = side(L, T, p.ph), V = []; for (const [u, z] of S.P) for (const v of [-W / 2, W / 2]) V.push([p.x + u * c - v * s, p.y + u * s + v * c, z]); const cp = Math.cos(p.ph * R), sp = Math.sin(p.ph * R); return { V, A: [[c * cp, s * cp, sp], [-s, c, 0], [-c * sp, -s * sp, cp]] }; }
  function boxes(sc, H) { return [...sc.walls.map(w => [...w, -10, 1e3]), [-sc.D / 2, sc.D / 2, sc.A, sc.y, H.door, 1e3], [-BIG, BIG, -BIG, sc.A, H.out, 1e3], [-BIG, BIG, sc.y, BIG, H.in, 1e3]]; }
  function depth(B, S) { let worst = 0; const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (const b of B) { const Q = []; for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) Q.push([x, y, z]); let m = 1e9; const ax = [...E, ...S.A]; for (const e of E) for (const a of S.A) { const n = [e[1] * a[2] - e[2] * a[1], e[2] * a[0] - e[0] * a[2], e[0] * a[1] - e[1] * a[0]], l = Math.hypot(...n); if (l > 1e-6) ax.push(n.map(v => v / l)); } for (const n of ax) { const d = v => v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const v of S.V) { const t = d(v); if (t < a0) a0 = t; if (t > a1) a1 = t; } for (const v of Q) { const t = d(v); if (t < b0) b0 = t; if (t > b1) b1 = t; } m = Math.min(m, a1 - b0, b1 - a0); if (m <= 0) break; } if (m > worst) worst = m; } return worst; }
  function smooth(sc, L, W, T, H, P) {
    const B = boxes(sc, H), far = (p, q) => Math.max(Math.hypot(q.x - p.x, q.y - p.y), Math.abs(q.th - p.th) * R * L / 2, Math.abs(q.ph - p.ph) * R * L), clear = (p, q) => { const n = Math.ceil(far(p, q) / 2); for (let i = 1; i < n; i++) if (depth(B, solid(L, W, T, lerp(p, q, i / n))) > .3) return false; return true; };
    const S = [P[0]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 120); while (j > i + 1 && !clear(P[i], P[j])) j = i + Math.max(1, Math.floor((j - i) * .6)); S.push(P[j]); i = j; } const out = [S[0]]; for (let k = 1; k < S.length; k++) { const n = Math.max(1, Math.ceil(far(S[k - 1], S[k]) / 2)); for (let m = 1; m <= n; m++) out.push(lerp(S[k - 1], S[k], m / n)); } return out;
  }
  const api = { side, above, plan, solid, boxes, depth }; if (typeof module !== 'undefined') module.exports = api; else g.TILT = api;
};
TILT_FN(typeof self !== 'undefined' ? self : this);
