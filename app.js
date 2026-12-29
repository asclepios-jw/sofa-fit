{
  const $ = i => document.getElementById(i), M = MOVE, KEY = 'sofa-move-1', NUM = ['w', 'd', 'h', 'ew', 'eh', 'cw', 'cd', 'A', 'Ae', 'fw', 'fh', 'B', 'Be', 'rw', 'rh'];
  const KINDS = [['3인용 소파', 195, 90, 83], ['4인용 소파', 280, 100, 85], ['퀸 매트리스', 200, 150, 30], ['양문형 냉장고', 91, 92, 179], ['장롱 한 짝', 90, 60, 220], ['책상', 140, 70, 73]];
  const base = { kind: 0, w: 195, d: 90, h: 83, lift: true, ew: 90, eh: 210, cw: 160, cd: 150, A: 150, Ae: 60, fw: 95, fh: 205, B: 120, Be: 40, rw: 85, rh: 203 };
  let v = { ...base }, res = [], at = 0, pose = null, path = [], pathOk = false, k = 0, raf = 0, job = 0;
  try { const o = JSON.parse(localStorage.getItem(KEY)); for (const q in v) if (o && typeof o[q] === typeof v[q] && (typeof v[q] !== 'number' || isFinite(o[q]))) v[q] = o[q]; } catch { }
  const stages = () => [v.lift && { id: 'lift', name: '엘리베이터', to: '엘리베이터를', from: '엘리베이터 앞', inn: '엘리베이터 안', H: v.eh, sc: M.scene({ A: Math.max(v.A, 100), D: v.ew, t: 10, B: v.cw, end: 100, depth: v.cd }) }, { id: 'front', name: '현관문', from: '문 앞 복도', inn: '집 안 복도', H: v.fh, sc: M.scene({ A: v.A, D: v.fw, t: 20, B: v.B, end: v.Ae }) }, { id: 'room', name: '방문', from: '집 안 복도', inn: '방', H: v.rh, sc: M.scene({ A: v.B, D: v.rw, t: 12, B: 400, end: v.Be }) }].filter(Boolean);
  const dims = p => { const q = [v.w, v.d, v.h]; return [q[p.a], q[p.b], q[p.up]]; }, cm = e => e === -Infinity ? '한참 모자람' : e >= 40 ? '40cm 넘게' : e >= 1 ? `${Math.floor(e)}cm` : e >= 0 ? '딱 맞음' : `${Math.floor(e)}cm`;
  const tight = e => e >= 1 ? `여유 ${cm(e)}` : e >= 0 ? '딱 맞음' : e === -Infinity ? '한참 모자람' : `${-Math.floor(e)}cm 모자람`, name = () => v.kind >= 0 ? KINDS[v.kind][0] : '이 가구';
  const josa = (s, a, b) => s + ((s.charCodeAt(s.length - 1) - 44032) % 28 ? a : b);
  const pause = () => new Promise(r => setTimeout(r));
  // 곳과 자세마다 여유를 구한다. 한 번에 하나씩 하고 화면에 자리를 내준다
  async function solve() {
    const me = ++job, S = stages(), out = []; if (at >= S.length) at = 0; $('say').style.opacity = .55; $('view').setAttribute('aria-busy', 'true');
    for (const s of S) { const r = { ...s, poses: [] }; for (const p of M.POSES) { await pause(); if (me !== job) return; const [a, b, z] = dims(p), high = s.H - z; r.poses.push({ ...p, a, b, z, high, flat: M.margin(s.sc, a, b), get e() { return Math.min(this.flat, this.high); } }); } r.best = r.poses.reduce((x, y) => y.e > x.e ? y : x); out.push(r); }
    res = out; const bad = res.findIndex(r => r.best.e < 0), low = res.reduce((x, y) => y.best.e < x.best.e ? y : x); if (at < 0 || first) at = bad >= 0 ? bad : res.indexOf(low); first = false;
    $('say').textContent = bad >= 0 ? `${josa(name(), '은', '는')} ${res[bad].name}에서 막힙니다. ${res[bad].best.e === -Infinity ? '많이 모자랍니다' : `${-Math.floor(res[bad].best.e)}cm 모자랍니다`}` : `${josa(name(), '은', '는')} 들어갑니다. 가장 빠듯한 ${low.name}에서 ${low.best.e >= 40 ? '40cm 넘게 남습니다' : low.best.e < 1 ? '딱 맞습니다' : `${Math.floor(low.best.e)}cm 남습니다`}`;
    $('say').style.opacity = ''; $('view').removeAttribute('aria-busy'); pose = null; steps(); pick(); window.__ready = (window.__ready || 0) + 1;
  }
  let first = true;
  const steps = () => { $('steps').innerHTML = res.map((r, i) => `<button type="button" data-i="${i}" aria-pressed="${i === at}"><b>${r.name}</b><span class="${r.best.e < 0 ? 'no' : ''}">${tight(r.best.e)}</span></button>`).join(''); };
  function pick() {
    const r = res[at], p = r.poses.find(q => q.id === pose) || r.best; pose = p.id; const o = M.plan(r.sc, p.a, p.b, { path: true }); path = o.path; pathOk = o.ok; k = pathOk ? 0 : 1;
    const why = p.high < 0 ? `높이가 ${Math.ceil(-p.high)}cm 넘어 문에 걸립니다` : pathOk ? `${p.name} 두고 지나갑니다. ${tight(p.e)}` : `${p.name} 두면 빨간 자리에서 걸립니다. ${tight(p.e)}`; $('note').textContent = `${r.name}: ${why}`;
    $('poses').innerHTML = r.poses.map(q => `<button type="button" data-p="${q.id}" aria-pressed="${q.id === pose}">${box(q)}${q.name}<span class="${q.e < 0 ? 'no' : ''}">${q.high < q.flat && q.high < 0 ? '높이가 ' : ''}${tight(q.e)}</span></button>`).join(''); frame(); draw();
  }
  // 자세 그림: 비스듬히 본 상자. 짙은 면이 등받이
  function box(q) { const c = .82, s = .42, z = q.z, a = q.a, b = q.b, P = (x, y, h) => [x * c + y * s, -h + x * .18 - y * .38], F = (l, f) => `<polygon points="${l.map(p => P(...p).map(n => n.toFixed(1)).join()).join(' ')}" fill="${f}"/>`, W = a * c + b * s, H = z + a * .18 + b * .38, m = 285; const u = Math.max(W, H, m * .55);
    return `<svg viewBox="${(W - u * 1.5) / 2} ${a * .18 - H - (u - H) / 2} ${u * 1.5} ${u}" aria-hidden="true">${F([[0, 0, 0], [a, 0, 0], [a, 0, z], [0, 0, z]], '#2a9290')}${F([[a, 0, 0], [a, b, 0], [a, b, z], [a, 0, z]], '#155c5a')}${F([[0, 0, z], [a, 0, z], [a, b, z], [0, b, z]], '#4fb8b3')}</svg>`; }
  let vb = [0, 0, 1, 1];
  function frame() { const r = res[at], s = r.sc, p = r.poses.find(q => q.id === pose), L = Math.max(p.a, p.b), x0 = -s.D / 2 - L - 50, x1 = Math.max(Math.min(s.B, s.D + 260) / 2, s.D / 2 + Math.min(s.end, 110)) + 22, y1 = s.y + Math.min(s.depth, L + 25) + (s.depth < L + 25 ? 18 : 0); vb = [x0, -y1, x1 - x0, y1 + 18]; }
  function furn(p, c) {
    const a = p.a, b = p.b, on = pose === 'flat' && v.kind <= 1 && v.kind >= 0, F = '#1f7a78', D = '#125351', Lt = '#3a9d99'; let g = `<rect x="${-a / 2}" y="${-b / 2}" width="${a}" height="${b}" rx="3" fill="${F}"/>`;
    if (on) { const n = v.kind + 3, arm = a * .08, back = b * .24, w = (a - 2 * arm) / n; g += `<rect x="${-a / 2}" y="${-b / 2}" width="${a}" height="${back}" rx="3" fill="${D}"/>` + [-a / 2, a / 2 - arm].map(x => `<rect x="${x}" y="${-b / 2}" width="${arm}" height="${b}" rx="3" fill="${D}"/>`).join(''); for (let i = 0; i < n; i++) g += `<rect x="${-a / 2 + arm + w * i + 1.5}" y="${-b / 2 + back + 1.5}" width="${w - 3}" height="${b - back - 5}" rx="5" fill="${Lt}"/>`; }
    else g += `<path d="M${-a / 2} 0H${a / 2}M0 ${-b / 2}V${b / 2}" stroke="${Lt}" stroke-width="${Math.min(a, b) * .12}"/>`;
    return `<g transform="translate(${c.x} ${-c.y}) rotate(${-c.th})">${g}</g>`;
  }
  function draw() {
    const r = res[at], s = r.sc, p = r.poses.find(q => q.id === pose), u = vb[2] / Math.max(300, $('plan').clientWidth), f = 14 * u, X = (n, a, b) => Math.min(b, Math.max(a, n)); if (!path.length) return;
    const q = k * (path.length - 1), i = Math.floor(q), A = path[i], B = path[Math.min(i + 1, path.length - 1)], m = q - i, c = { x: A.x + (B.x - A.x) * m, y: A.y + (B.y - A.y) * m, th: A.th + (B.th - A.th) * m };
    const wall = s.walls.map(w => { const a = X(w[0], vb[0] - 5, vb[0] + vb[2] + 5), b = X(w[1], vb[0] - 5, vb[0] + vb[2] + 5), lo = X(w[2], -40, -vb[1] + 5), hi = X(w[3], -40, -vb[1] + 5); return `<rect x="${a}" y="${-hi}" width="${Math.max(0, b - a)}" height="${Math.max(0, hi - lo)}" fill="#2a2320" shape-rendering="crispEdges"/>`; }).join('');
    const T = (x, y, t, an = 'middle', col = '#5a4c43') => `<text x="${x}" y="${-y}" text-anchor="${an}" fill="${col}" font-size="${f}" font-family="Body,sans-serif" stroke="${col === '#ffe08a' ? '#2a2320' : '#ece5dc'}" stroke-width="${3.5 * u}" stroke-linejoin="round" paint-order="stroke">${t}</text>`, arrow = (x1, y1, x2, y2) => `<path d="M${x1} ${-y1}L${x2} ${-y2}" stroke="#8d7a6d" stroke-width="${1.2 * u}" stroke-dasharray="${4 * u} ${3 * u}"/>`;
    const lx = vb[0] + 10 * u, ax = vb[0] + 6 * u, trail = [.0, .25, .5, .75, 1].map(e => path[Math.round(e * (path.length - 1))]).map(o => `<polygon points="${M.corners(p.a, p.b, o).map(z => `${z[0].toFixed(1)},${(-z[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="#1f7a78" stroke-opacity=".3" stroke-width="${1.2 * u}"/>`).join('');
    const hits = !pathOk && k > .995 ? M.touch(s, p.a, p.b, path.at(-1)).map(z => `<circle cx="${z[0]}" cy="${-z[1]}" r="${11 * u}" fill="#e0243f" fill-opacity=".3"/><circle cx="${z[0]}" cy="${-z[1]}" r="${5 * u}" fill="#e0243f" stroke="#fff" stroke-width="${1.5 * u}"/>`).join('') : '';
    const top = Math.min(s.y + s.depth, -vb[1]);
    $('plan').setAttribute('viewBox', vb.join(' ')); $('plan').innerHTML = `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#ece5dc"/><rect x="${vb[0]}" y="${-s.A}" width="${vb[2]}" height="${s.A}" fill="#ddd3c7"/>${trail}${wall}${arrow(ax, 1, ax, s.A - 1)}${arrow(-s.D / 2, s.A + s.t / 2, s.D / 2, s.A + s.t / 2)}${furn(p, c)}${hits}${T(lx, s.A - f * 1.15, `${r.from} ${Math.round(s.A)}`, 'start')}${T(-s.D / 2 - 6 * u, s.A + s.t / 2 - f * .36, `문 ${s.D}`, 'end', '#ffe08a')}${T(s.B > vb[2] ? 0 : 0, top - f * 1.3, `${r.inn}${r.id === 'room' ? '' : ' ' + s.B}`)}`;
    $('seek').value = Math.round(k * 1000);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; $('play').textContent = '움직여 보기'; };
  $('play').onclick = () => { if (raf) return stop(); if (k >= .999) k = 0; $('play').textContent = '멈추기'; let t0 = 0; const T = Math.max(2500, path.length * 14), go = t => { if (t0) k = Math.min(1, k + (t - t0) / T); t0 = t; draw(); if (k >= 1) return stop(); raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); };
  $('seek').oninput = e => { stop(); k = e.target.value / 1000; draw(); };
  $('steps').onclick = e => { const b = e.target.closest('button'); if (!b) return; stop(); at = +b.dataset.i; pose = null; steps(); pick(); $('steps').children[at].focus({ preventScroll: true }); };
  $('poses').onclick = e => { const b = e.target.closest('button'); if (!b) return; stop(); pose = b.dataset.p; pick(); document.querySelector(`#poses [data-p=${pose}]`).focus({ preventScroll: true }); };
  function form() { for (const q of NUM) $(q).value = v[q]; $('lift').checked = v.lift; $('liftBox').hidden = !v.lift; $('kinds').innerHTML = KINDS.map(([n], i) => `<button type="button" data-k="${i}" aria-pressed="${i === v.kind}">${n}</button>`).join(''); }
  const go = () => { stop(); form(); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { } first = true; solve(); };
  $('kinds').onclick = e => { const i = e.target.dataset.k; if (i === undefined) return; v.kind = +i;[, v.w, v.d, v.h] = KINDS[i]; go(); $('kinds').children[i].focus({ preventScroll: true }); };
  $('form').addEventListener('change', e => { const q = e.target.id; if (q === 'lift') v.lift = e.target.checked; else if (NUM.includes(q)) { const n = parseFloat(e.target.value); if (isFinite(n)) v[q] = Math.min(+e.target.max, Math.max(+e.target.min, n)); if ('wdh'.includes(q) && v.kind >= 0 && KINDS[v.kind]['wdh'.indexOf(q) + 1] !== v[q] && Math.abs(KINDS[v.kind]['wdh'.indexOf(q) + 1] - v[q]) > 40) v.kind = -1; } go(); });
  $('form').onsubmit = e => e.preventDefault(); $('reset').onclick = () => { v = { ...base }; go(); };
  const ro = new ResizeObserver(() => res.length && draw()); ro.observe($('view')); form(); solve(); window.__s = () => ({ v: { ...v }, at, pose, k, ok: pathOk, res: res.map(r => ({ id: r.id, poses: r.poses.map(p => [p.id, +p.e.toFixed(1), +p.flat.toFixed(1), p.high]) })) });
}
