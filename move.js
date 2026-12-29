// 네모난 가구가 문과 복도를 지나는 길 찾기. 길이는 cm, 위에서 본 평면이다
var MOVE_FN = function (g) { // 함수째 글자로 바꿔 작업자(Worker)에서도 돌린다
  const BIG = 1e4, R = Math.PI / 180;
  // 복도(가로, y 0~A) → 문(가운데 x=0, 너비 D, 두께 t) → 안쪽(너비 B, 깊이 depth). 가구는 왼쪽에서 온다
  // end: 문 오른쪽 끝에서 복도 막다른 벽까지. 막는 것은 모두 축에 나란한 네모 [x0, x1, y0, y1]
  function scene({ A, D, t, B, end, depth = BIG }) {
    const b = Math.max(B, D) / 2, d = D / 2, y = A + t;
    return { A, D, t, B: 2 * b, end, depth, y, walls: [[-BIG, BIG, -BIG, 0], [d + end, BIG, -BIG, BIG], [-BIG, -d, A, y], [d, BIG, A, y], [-BIG, -b, y, BIG], [b, BIG, y, BIG], [-BIG, BIG, y + depth, 2 * BIG]].filter(w => w[1] > w[0] && w[3] > w[2]) };
  }
  // 꺾어 오르는 계단. 왼쪽 계단(x 0~s)으로 올라와 계단참(깊이 Ld)에서 돌아 오른쪽 계단으로 나간다. 사이 간격 gap에는 난간. 두 계단은 높이가 달라 난간 너머로 바로 넘기는 길은 넣지 않는다
  function stairs({ s, gap, Ld, F }) { const W = 2 * s + gap; return { stairs: true, s, gap, Ld, F, W, walls: [[-BIG, 0, -BIG, BIG], [W, BIG, -BIG, BIG], [-BIG, BIG, F + Ld, BIG], [s, s + Math.max(gap, 1), -BIG, F]] }; }
  // 가구(a×b)를 th도 돌려 중심을 높이 y에 두었을 때, 벽에 닿지 않는 중심 x의 구간들
  function row(sc, a, b, th, y, x0, x1) {
    const c = Math.cos(th * R), s = Math.sin(th * R), C = Math.abs(c), Z = Math.abs(s), hx = (a * C + b * Z) / 2, hy = (a * Z + b * C) / 2, cutt = [];
    for (const w of sc.walls) {
      const ex = (w[1] - w[0]) / 2, ey = (w[3] - w[2]) / 2, cx = (w[0] + w[1]) / 2, dy = y - (w[2] + w[3]) / 2; if (Math.abs(dy) >= hy + ey - 1e-9) continue;
      let l = -hx - ex, r = hx + ex; const p = a / 2 + ex * C + ey * Z, q = b / 2 + ex * Z + ey * C;
      if (C > 1e-9) { const u = (-p - dy * s) / c, v = (p - dy * s) / c; l = Math.max(l, Math.min(u, v)); r = Math.min(r, Math.max(u, v)); } else if (Math.abs(dy * s) >= p) continue;
      if (Z > 1e-9) { const u = (-q + dy * c) / s, v = (q + dy * c) / s; l = Math.max(l, Math.min(u, v)); r = Math.min(r, Math.max(u, v)); } else if (Math.abs(dy * c) >= q) continue;
      if (r - l > 1e-9) cutt.push([cx + l, cx + r]);
    }
    cutt.sort((m, n) => m[0] - n[0]); const free = []; let at = x0; for (const [l, r] of cutt) { if (l > at) free.push([at, Math.min(l, x1)]); at = Math.max(at, r); if (at >= x1) break; } if (at < x1) free.push([at, x1]); return free;
  }
  // 각도 dth, 높이 dy 간격으로 구간들을 만들고 겹치는 이웃끼리 이어 간다. x는 구간이라 칸으로 나누지 않는다
  function plan(sc, a, b, { path = false, dth = .5, dy = .5 } = {}) {
    if (a <= 0 || b <= 0) return { ok: true }; const G = sc.stairs, diag = Math.hypot(a, b), X0 = G ? 0 : -sc.D / 2 - diag - 60, X1 = G ? sc.W : Math.max(sc.B / 2, sc.D / 2 + sc.end), top = G ? sc.F + sc.Ld : Math.min(sc.y + diag / 2 + 20, sc.y + sc.depth), nT = Math.round(180 / dth), nY = Math.floor(top / dy) + 1;
    const cells = new Array(nT * nY), from = new Map(), q = []; const get = (i, j) => cells[i * nY + j] ??= row(sc, a, b, i * dth, j * dy, X0, X1), hs = Array.from({ length: nT }, (_, i) => [(a * Math.abs(Math.cos(i * dth * R)) + b * Math.abs(Math.sin(i * dth * R))) / 2, (a * Math.abs(Math.sin(i * dth * R)) + b * Math.abs(Math.cos(i * dth * R))) / 2]);
    const id = (i, j, k) => (i * nY + j) * 8 + k;
    if (G) for (const i of [0, Math.round(nT / 2)]) { const j = Math.max(0, Math.floor((sc.F - hs[i][1] - 2) / dy)); get(i, j).forEach(([l, r], k) => { if (l + r < sc.W && hs[i][0] * 2 <= sc.s) { from.set(id(i, j, k), -1); q.push([i, j, k]); } }); }
    else for (const i of [0, Math.round(nT / 2)]) for (let j = 0; j < Math.min(nY, sc.A / dy); j++) if (Math.abs(j * dy - sc.A / 2) < 1.01 * dy) { get(i, j).forEach(([l], k) => { if (l + hs[i][0] <= -sc.D / 2 && l <= X0 + 1) { from.set(id(i, j, k), -1); q.push([i, j, k]); } }); }
    let best = null, far = -1, goal = null;
    for (let n = 0; n < q.length; n++) {
      const [i, j, k] = q[n], I = get(i, j)[k], me = id(i, j, k), low = j * dy - hs[i][1], up = j * dy + hs[i][1];
      if (G ? up <= sc.F - 1 && I[1] - hs[i][0] >= sc.s + sc.gap - 1e-6 && hs[i][0] * 2 <= sc.s + 1e-6 : low >= sc.y - 1e-6) { goal = me; break; } if (up > far && (G || I[1] > -sc.D / 2 - 5)) { far = up; best = me; }
      for (const [di, dj] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const i2 = (i + di + nT) % nT, j2 = j + dj; if (j2 < 0 || j2 >= nY) continue; get(i2, j2).forEach(([l, r], k2) => { const m = id(i2, j2, k2); if (l < I[1] && r > I[0] && !from.has(m)) { from.set(m, me); q.push([i2, j2, k2]); } }); }
    }
    const out = { ok: goal !== null }; if (!path) return out;
    const seq = []; for (let m = goal ?? best; m !== undefined && m !== -1 && m !== null; m = from.get(m)) seq.push(m); seq.reverse(); out.path = seq.length ? follow(sc, a, b, seq.map(m => { const k = m % 8, r = Math.floor(m / 8), i = Math.floor(r / nY), j = r % nY; return { th: i * dth, y: j * dy, I: get(i, j)[k] }; }), out.ok) : []; return out;
  }
  // 구간의 줄을 실제로 움직이는 자리들로 바꾼다. 앞뒤 구간에 함께 드는 x를 지나고, 각도는 180도를 넘어도 이어지게 편다
  function follow(sc, a, b, N, ok) {
    if (sc.stairs && ok) { const n = N.at(-1); N.push({ ...n, I: [Math.max(n.I[0], n.I[1] - 4), n.I[1]] }); }
    const P = []; let turn = 0, x = N[0].I[0] + 1; N.forEach((n, i) => { if (i) { const d = n.th - N[i - 1].th; if (d > 90) turn -= 180; if (d < -90) turn += 180; const l = Math.max(n.I[0], N[i - 1].I[0]), r = Math.min(n.I[1], N[i - 1].I[1]), pad = Math.min(2, (r - l) / 2); x = Math.min(r - pad, Math.max(l + pad, x)); P.push({ x, y: N[i - 1].y, th: N[i - 1].th + (d > 90 ? turn + 180 : d < -90 ? turn - 180 : turn) }); } P.push({ x, y: n.y, th: n.th + turn }); });
    if (!ok && !sc.stairs) { const n = N.at(-1), p = P.at(-1); p.x = Math.min(n.I[1], Math.max(n.I[0], 0)); }
    // 벽에 닿지 않는 만큼만 곧게 편다
    const free = p => hit(sc, a - .2, b - .2, p).length === 0, lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, th: p.th + (q.th - p.th) * k });
    const far = (p, q) => Math.max(Math.hypot(q.x - p.x, q.y - p.y), Math.abs(q.th - p.th) * R * Math.hypot(a, b) / 2), clear = (p, q) => { const n = Math.ceil(far(p, q) / 1); for (let i = 1; i < n; i++) if (!free(lerp(p, q, i / n))) return false; return true; };
    const S = [P[0]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 160); while (j > i + 1 && !clear(P[i], P[j])) j = i + Math.max(1, Math.floor((j - i) * .7)); S.push(P[j]); i = j; }
    const out = [S[0]]; for (let k = 1; k < S.length; k++) { const n = Math.max(1, Math.ceil(far(S[k - 1], S[k]) / 2)); for (let m = 1; m <= n; m++) out.push(lerp(S[k - 1], S[k], m / n)); } return out;
  }
  const corners = (a, b, p) => { const c = Math.cos(p.th * R), s = Math.sin(p.th * R); return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [p.x + u * a / 2 * c - v * b / 2 * s, p.y + u * a / 2 * s + v * b / 2 * c]); };
  // 길 찾기와 따로 짠 겹침 검사(분리축): 겹치는 벽 번호들
  function hit(sc, a, b, p) { const K = corners(a, b, p), c = Math.cos(p.th * R), s = Math.sin(p.th * R), o = []; sc.walls.forEach((w, i) => { const Q = [[w[0], w[2]], [w[1], w[2]], [w[1], w[3]], [w[0], w[3]]]; if (![[1, 0], [0, 1], [c, s], [-s, c]].some(([u, v]) => { const m = K.map(q => q[0] * u + q[1] * v), n = Q.map(q => q[0] * u + q[1] * v); return Math.min(...m) >= Math.max(...n) - 1e-7 || Math.min(...n) >= Math.max(...m) - 1e-7; })) o.push(i); }); return o; }
  // 걸리는 자리: 가구 모서리가 벽에, 벽 모서리가 가구에 near cm 안으로 닿은 점
  function touch(sc, a, b, p, near = 1.5) {
    const c = Math.cos(p.th * R), s = Math.sin(p.th * R), o = []; for (const k of corners(a, b, p)) if (sc.walls.some(w => k[0] > w[0] - near && k[0] < w[1] + near && k[1] > w[2] - near && k[1] < w[3] + near)) o.push(k);
    for (const w of sc.walls) for (const k of [[w[0], w[2]], [w[1], w[2]], [w[1], w[3]], [w[0], w[3]]]) { const x = k[0] - p.x, y = k[1] - p.y, u = Math.abs(x * c + y * s), v = Math.abs(-x * s + y * c); if (u < a / 2 + near && v < b / 2 + near && !o.some(q => Math.hypot(q[0] - k[0], q[1] - k[1]) < 3)) o.push(k); } return o;
  }
  // 여유: 가구의 두 변이 똑같이 e만큼 더 커도 지나가는 가장 큰 e(cm). 음수면 그만큼 작아야 지나간다
  // 성긴 격자로 어림한 뒤 촘촘한 격자로 좁힌다. 성긴 격자는 짜게만 틀리므로 답은 그 위에 있다
  function margin(sc, a, b, lo = -Math.min(a, b) + 1, hi = 40) {
    const go = (e, c) => plan(sc, a + e, b + e, c ? { dth: 1, dy: 1 } : {}).ok; if (go(hi, 1)) return hi; const low = lo; if (!go(lo, 1) && !go(lo)) return -Infinity;
    while (hi - lo > .5) { const m = (lo + hi) / 2; go(m, 1) ? lo = m : hi = m; } if (lo > 6 || lo < -8) return lo; /* 판단이 갈리지 않는 곳은 성긴 값으로 충분하다(짜게 1.8cm 안) */ hi = Math.min(40, lo + 2.5); while (hi - lo > .3) { const m = (lo + hi) / 2; go(m) ? lo = m : hi = m; } return lo;
  }
  const POSES = [{ id: 'flat', name: '놓인 그대로', up: 2, a: 0, b: 1 }, { id: 'front', name: '등받이 쪽으로 눕혀', up: 1, a: 0, b: 2 }, { id: 'stand', name: '길게 세워', up: 0, a: 1, b: 2 }];
  // 손으로 끌기: 1cm씩 옮기고 막히면 벽을 따라 미끄러진다. dth만 있으면 제자리에서 1도씩 돈다
  function nudge(sc, a, b, p, dx, dy, dth = 0) { let q = { ...p }; const ok = z => !hit(sc, a - .1, b - .1, z).length, n = Math.ceil(Math.max(Math.hypot(dx, dy), Math.abs(dth))); for (let i = 0; i < n; i++) { const t = { ...q, x: q.x + dx / n, y: q.y + dy / n, th: q.th + dth / n }; if (ok(t)) { q = t; continue; } if (dth) break; const u = { ...q, x: t.x }, v = { ...q, y: t.y }; if (Math.abs(dx) >= Math.abs(dy) ? ok(u) : !ok(v) && ok(u)) q = u; else if (ok(v)) q = v; else break; } return q; }
  const arrived = (sc, a, b, p) => { const K = corners(a, b, p); return sc.stairs ? K.every(k => k[1] <= sc.F && k[0] >= sc.s) : K.every(k => k[1] >= sc.y - .2); };
  const api = { nudge, arrived, stairs, scene, row, plan, corners, hit, touch, margin, POSES }; if (typeof module !== 'undefined') module.exports = api; else g.MOVE = api;
};
MOVE_FN(typeof self !== 'undefined' ? self : this);
