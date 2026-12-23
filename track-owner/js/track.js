// Track geometry, drawing and race animation
const Track = (() => {
  function stadium(L, R) {
    const pts = [], n = 40;
    for (let i = 0; i < n; i++) pts.push([-L + 2 * L * i / n, -R]);
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; pts.push([L + R * Math.cos(a), R * Math.sin(a)]); }
    for (let i = 0; i < n; i++) pts.push([L - 2 * L * i / n, R]);
    for (let i = 0; i < n; i++) { const a = Math.PI / 2 + Math.PI * i / n; pts.push([-L + R * Math.cos(a), R * Math.sin(a)]); }
    return pts;
  }
  function chaikin(p, it) {
    for (let k = 0; k < it; k++) {
      const q = [];
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length];
        q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
      p = q;
    }
    return p;
  }
  function ovalPoly(shape) {
    let L = 1, R = 1, p;
    if (shape === 'paperclip') { L = 2.2; R = 0.7; }
    p = stadium(L, R);
    p = p.map(([x, y]) => {
      if (y > 0 && Math.abs(x) <= L) {
        if (shape === 'd') y += 0.45 * R * Math.sin(Math.PI * (x + L) / (2 * L));
        if (shape === 'tri') y += 0.75 * R * (1 - Math.abs(x) / L);
      }
      if (shape === 'egg' && x > 0) y *= 1 - 0.38 * x / (L + R);
      return [x, y];
    });
    if (shape === 'd' || shape === 'tri') p = chaikin(p, 2);
    return p;
  }
  function catmull(pts, seg = 14) {
    const out = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let s = 0; s < seg; s++) { const t = s / seg, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3))); }
    }
    return out;
  }
  function perim(p) { let d = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; d += Math.hypot(b[0] - a[0], b[1] - a[1]); } return d; }
  function resample(p, N) {
    const total = perim(p), step = total / N, out = [p[0]]; let acc = 0, i = 0, cur = p[0];
    while (out.length < N && i < p.length * 2) {
      const nx = p[(i + 1) % p.length], d = Math.hypot(nx[0] - cur[0], nx[1] - cur[1]);
      if (acc + d >= step) { const t = (step - acc) / d; cur = [cur[0] + (nx[0] - cur[0]) * t, cur[1] + (nx[1] - cur[1]) * t]; out.push(cur); acc = 0; }
      else { acc += d; cur = nx; i++; }
    }
    return out;
  }
  function turnAngles(p) {
    const n = p.length, k = [];
    for (let i = 0; i < n; i++) { const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n];
      let d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; k.push(d); }
    return k;
  }
  function countCorners(k) {
    let corners = 0, sum = 0, sign = 0;
    const flush = () => { if (Math.abs(sum) > 0.35) corners++; sum = 0; sign = 0; };
    for (const d of k) {
      if (Math.abs(d) > 0.02) { const s = Math.sign(d); if (sign && s !== sign) flush(); sign = s; sum += d; }
      else flush();
    }
    flush();
    return corners;
  }
  // geometry from a track definition
  function geometry(t) {
    let poly, length, turns;
    if (t.kind === 'oval') { poly = resample(ovalPoly(t.shape), 240); length = t.length; turns = 4; }
    else { const raw = catmull(t.points); poly = resample(raw, 240); length = perim(raw) * t.mpu; turns = countCorners(turnAngles(poly)); }
    return { poly, length, turns, k: turnAngles(poly) };
  }
  function setup(cv) {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 300, h = cv.clientHeight || 150;
    cv.width = w * dpr; cv.height = h * dpr; const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  function fitT(poly, w, h, map, pad = 22) {
    if (map) { const s = Math.min(w / 200, h / 100); return { s, ox: (w - 200 * s) / 2, oy: (h - 100 * s) / 2 }; }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (y1 - y0));
    return { s, ox: (w - (x1 - x0) * s) / 2 - x0 * s, oy: (h - (y1 - y0) * s) / 2 - y0 * s };
  }
  const P = (T, p) => [T.ox + p[0] * T.s, T.oy + p[1] * T.s];
  function path(ctx, T, poly) { ctx.beginPath(); poly.forEach((p, i) => { const [x, y] = P(T, p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); }
  // ---- helpers for the extra styles ----
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function centroid(T, poly) { let x = 0, y = 0; poly.forEach(p => { x += p[0]; y += p[1]; }); return P(T, [x / poly.length, y / poly.length]); }
  function frame(T, geo, i) { // screen point, tangent angle, outward unit normal
    const N = geo.poly.length, p = P(T, geo.poly[i]), a = P(T, geo.poly[(i - 1 + N) % N]), b = P(T, geo.poly[(i + 1) % N]), c = centroid(T, geo.poly);
    const tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1; let nx = -ty / L, ny = tx / L;
    if (nx * (p[0] - c[0]) + ny * (p[1] - c[1]) < 0) { nx = -nx; ny = -ny; }
    return { p, ang: Math.atan2(ty, tx), nx, ny };
  }
  function straights(geo) { // runs of near-zero curvature, longest first
    const N = geo.poly.length, flat = geo.k.map(v => Math.abs(v) < 0.012), runs = []; let s0 = flat.findIndex(v => !v); if (s0 < 0) return [[0, N - 1]];
    let st = -1; for (let j = 1; j <= N; j++) { const i = (s0 + j) % N; if (flat[i] && st < 0) st = j; if ((!flat[i] || j === N) && st >= 0) { runs.push([(s0 + st) % N, (s0 + j - 1 + N) % N, j - st]); st = -1; } }
    return runs.sort((a, b) => b[2] - a[2]);
  }
  function midOf(run, N) { return (run[0] + Math.floor(((run[1] - run[0] + N) % N) / 2)) % N; }
  function box(ctx, f, off, len, dep, draw) { ctx.save(); ctx.translate(f.p[0] + f.nx * (off + dep / 2), f.p[1] + f.ny * (off + dep / 2)); ctx.rotate(Math.atan2(f.ny, f.nx) - Math.PI / 2); draw(ctx, len, dep); ctx.restore(); }
  function noise(ctx, w, h, n, cols, seed, sz = 1.4) { const r = rng(seed); for (let i = 0; i < n; i++) { ctx.fillStyle = cols[(r() * cols.length) | 0]; ctx.fillRect(r() * w, r() * h, sz, sz); } }
  const patCache = {};
  function dots(ctx, col, step, rad, key) { // halftone dot pattern
    if (!patCache[key]) { const c = document.createElement('canvas'); c.width = c.height = step; const x = c.getContext('2d'); x.fillStyle = col;
      x.beginPath(); x.arc(step / 4, step / 4, rad, 0, 7); x.arc(step * .75, step * .75, rad, 0, 7); x.fill(); patCache[key] = c; }
    return ctx.createPattern(patCache[key], 'repeat');
  }
  function grain(ctx, T, geo, lw, cols, seed, per) { const r = rng(seed); geo.poly.forEach(q => { const [x, y] = P(T, q); for (let k = 0; k < per; k++) { const a = r() * 6.283, d = r() * lw * 0.46; ctx.fillStyle = cols[(r() * cols.length) | 0]; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.3, 1.3); } }); }
  // Satellite: grass, stands, pit buildings
  function satPre(ctx, w, h, T, geo, lw) {
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#3b5f2c'); g.addColorStop(1, '#2f5225'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.035)'; for (let x = -h; x < w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x + 14 + h * .5, h); ctx.lineTo(x + h * .5, h); ctx.fill(); }
    noise(ctx, w, h, w * h / 30, ['rgba(20,40,15,.35)', 'rgba(120,150,80,.25)', 'rgba(60,90,40,.4)'], 7);
    const N = geo.poly.length, runs = straights(geo), off = lw / 2 + 7;
    const stand = (ctx, len, dep) => { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-len / 2 + 3, -dep / 2 + 3, len, dep);
      ctx.fillStyle = '#6b7078'; ctx.fillRect(-len / 2, -dep / 2, len, dep); ctx.fillStyle = '#9aa0a8';
      for (let y = -dep / 2 + 2; y < dep / 2 - 1; y += 3) ctx.fillRect(-len / 2 + 2, y, len - 4, 1.2);
      ctx.fillStyle = '#d9dcdf'; ctx.fillRect(-len / 2, dep / 2 - 3, len, 3);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let x = -len / 2 + 14; x < len / 2; x += 14) ctx.fillRect(x, -dep / 2, 1, dep); };
    const spanPx = run => { const a = P(T, geo.poly[run[0]]), b = P(T, geo.poly[run[1]]); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    const main = runs[0], fm = frame(T, geo, midOf(main, N)), L0 = Math.max(40, spanPx(main) * .8);
    box(ctx, fm, off, L0, 18, stand);
    // parking lot behind main stands
    box(ctx, fm, off + 24, L0 * .9, 16, (ctx, len, dep) => { ctx.fillStyle = '#55575b'; ctx.fillRect(-len / 2, -dep / 2, len, dep); const r = rng(3);
      for (let x = -len / 2 + 3; x < len / 2 - 3; x += 5) for (let y = -dep / 2 + 2; y < dep / 2 - 3; y += 6) if (r() > .35) { ctx.fillStyle = ['#c33', '#ddd', '#36c', '#222', '#eb3'][(r() * 5) | 0]; ctx.fillRect(x, y, 3, 4); } });
    if (runs[1] && runs[1][2] > 8) { const f2 = frame(T, geo, midOf(runs[1], N)); box(ctx, f2, off, Math.max(30, spanPx(runs[1]) * .45), 12, stand); }
  }
  function satIn(ctx, w, h, T, geo, lw) { ctx.fillStyle = 'rgba(70,110,45,.55)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let x = -h; x < w; x += 18) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 9, 0); ctx.lineTo(x + 9 + h * .5, h); ctx.lineTo(x + h * .5, h); ctx.fill(); }
    noise(ctx, w, h, w * h / 40, ['rgba(30,60,20,.4)', 'rgba(150,180,100,.25)'], 11);
    // pit lane + garages on the inside of the main straight
    const N = geo.poly.length, main = straights(geo)[0], fm = frame(T, geo, midOf(main, N)), a = P(T, geo.poly[main[0]]), b = P(T, geo.poly[main[1]]), L0 = Math.max(40, Math.hypot(b[0] - a[0], b[1] - a[1]) * .8);
    const fi = { p: fm.p, nx: -fm.nx, ny: -fm.ny }, pl = L0 * .85;
    box(ctx, fi, lw / 2 + 3, pl, 6, (ctx, len, dep) => { ctx.fillStyle = '#4a4c50'; ctx.fillRect(-len / 2, -dep / 2, len, dep); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-len / 2, -dep / 2, len, .8); });
    box(ctx, fi, lw / 2 + 11, pl * .8, 11, (ctx, len, dep) => { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-len / 2 + 3, -dep / 2 + 3, len, dep);
      ctx.fillStyle = '#e8e8e4'; ctx.fillRect(-len / 2, -dep / 2, len, dep); ctx.fillStyle = '#b9bcbf'; for (let x = -len / 2 + 6; x < len / 2; x += 8) ctx.fillRect(x, -dep / 2, 1, dep);
      ctx.fillStyle = '#c33'; ctx.fillRect(-len / 2, -dep / 2, 7, dep); });
  
  }
  function satMid(ctx, w, h, T, geo, lw, t) { const dirt = t.cat === 'dirt'; grain(ctx, T, geo, lw, dirt ? ['rgba(90,40,15,.55)', 'rgba(230,170,110,.35)', 'rgba(60,30,10,.4)'] : ['rgba(0,0,0,.35)', 'rgba(255,255,255,.12)', 'rgba(90,90,95,.5)'], 5, 9);
    if (dirt) { ctx.save(); path(ctx, T, geo.poly); ctx.strokeStyle = 'rgba(60,25,8,.28)'; ctx.lineWidth = lw * .3; ctx.stroke(); ctx.restore(); } }
  // Vintage program: paper, halftone, title cartouche
  function vinPre(ctx, w, h) { ctx.fillStyle = '#f0e4c6'; ctx.fillRect(0, 0, w, h); noise(ctx, w, h, w * h / 25, ['rgba(120,90,40,.10)', 'rgba(255,255,255,.25)', 'rgba(90,60,20,.06)'], 5, 2);
    ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 2; ctx.strokeRect(4, 4, w - 8, h - 8); ctx.lineWidth = .8; ctx.strokeRect(8, 8, w - 16, h - 16); }
  function vinIn(ctx, w, h) { ctx.fillStyle = dots(ctx, 'rgba(200,38,43,.35)', 8, 1.3, 'vinRed2'); ctx.fillRect(0, 0, w, h); }
  function vinMid(ctx, w, h, T, geo, lw) { path(ctx, T, geo.poly); ctx.strokeStyle = dots(ctx, 'rgba(29,26,23,.6)', 5, 1.1, 'vinBlk'); ctx.lineWidth = lw; ctx.stroke();
    path(ctx, T, geo.poly); ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]); }
  function vinPost(ctx, w, h, T, geo, lw, t) {
    ctx.fillStyle = '#c8262b'; ctx.font = 'italic bold 15px Georgia,"Times New Roman",serif'; ctx.textAlign = 'center'; ctx.fillText('Official Track Map', w / 2, h / 2 - 2);
    ctx.fillStyle = '#1d1a17'; ctx.font = 'bold 10px Georgia,serif'; ctx.fillText(`${geo.length.toFixed(2)} MILE · ${geo.turns} TURNS`, w / 2, h / 2 + 12);
    const cx = w - 22, cy = 26; ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 7); ctx.stroke();
    ctx.fillStyle = '#c8262b'; ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx - 4, cy); ctx.fill(); ctx.fillStyle = '#1d1a17'; ctx.font = 'bold 9px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillText('N', cx, cy + 9); }
  // Pixel 8-bit: render, then snap to a coarse pixel grid
  function pixPost(ctx, w, h, T, geo, lw, t, cv) { const k = 3, sw = Math.ceil(w / k), sh = Math.ceil(h / k), o = document.createElement('canvas'); o.width = sw; o.height = sh;
    const ox = o.getContext('2d'); ox.imageSmoothingEnabled = true; ox.drawImage(cv, 0, 0, sw, sh);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(o, 0, 0, sw, sh, 0, 0, sw * k * (cv.width / w), sh * k * (cv.height / h)); ctx.restore(); ctx.imageSmoothingEnabled = true; }
  function pixPre(ctx, w, h) { ctx.fillStyle = '#0a5c1e'; for (let y = 0; y < h; y += 12) for (let x = (y / 12 % 2) * 12; x < w; x += 24) ctx.fillRect(x, y, 12, 12); }
  // Cartoon: puffy trees and a comic shine
  function cartPre(ctx, w, h, T, geo, lw) { const r = rng(9), c = centroid(T, geo.poly);
    for (let i = 0; i < 40; i++) { const x = 16 + r() * (w - 32), y = 16 + r() * (h - 32); let near = false; for (let j = 0; j < geo.poly.length; j += 6) { const [px, py] = P(T, geo.poly[j]); if (Math.hypot(px - x, py - y) < lw / 2 + 20) { near = true; break; } } if (near) continue;
      const R = 8 + r() * 6; ctx.fillStyle = '#2f9e3a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(x - R * .35, y - R * .35, R * .3, 0, 7); ctx.fill(); } }
  function cartMid(ctx, w, h, T, geo, lw) { ctx.save(); ctx.translate(-lw * .14, -lw * .14); path(ctx, T, geo.poly); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(2, lw * .12); ctx.stroke(); ctx.restore();
    path(ctx, T, geo.poly); ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.stroke(); }
  const brighten = c => ({ '#b5602b': '#f08a3c', '#a0703f': '#e9a75a', '#3a3c41': '#5b6170', '#6b6d70': '#9aa3ad', '#4a4a4e': '#6a6f7a', '#38393d': '#555b66' }[c] || c);
  // Visual themes. 'classic' reproduces the original look exactly.
  const THEMES = {
    classic: { name: 'Classic', bg: '#1b2418', infield: '#24331f', edge: '#e8e8e8', edgeStreet: '#8a8a8a', edgeW: 4, bankRGB: '255,210,31', sf: '#fff', pt: 'rgba(166,226,46,.85)', ptSel: '#ffd21f', ptText: '#111', join: 'round' },
    retro: { name: 'Retro Broadcast', bg: '#1f5a2a', infield: '#2e7a36', edge: '#f4f1e8', edgeStreet: '#c9c4b5', edgeW: 6, lwMul: 1.35, bankRGB: '255,190,0', sf: '#fff', checker: true, curbs: ['#e02020', '#ffffff'], scan: true, pt: '#ffcc00', ptSel: '#ff3b3b', ptText: '#000', join: 'miter' },
    pitwall: { name: 'Clean Pit Wall', bg: '#eef0f2', infield: '#e2e5e8', edge: '#1a1c20', edgeStreet: '#1a1c20', edgeW: 2, lwMul: 0.7, surface: () => '#c9cdd2', bankRGB: '0,120,255', bankMax: 0.25, sf: '#d0021b', racing: '#d0021b', pt: '#1a1c20', ptSel: '#d0021b', ptText: '#fff', join: 'round' },
    neon: { name: 'Night Race Neon', bg: '#070b1f', infield: '#0c1433', edge: '#29f0ff', edgeStreet: '#29f0ff', edgeW: 3, glow: 14, surface: () => '#141a33', bankRGB: '255,61,200', bankMax: 0.55, sf: '#ff3dc8', lights: '#fff6b0', pt: '#29f0ff', ptSel: '#ff3dc8', ptText: '#000', join: 'round' },
    blueprint: { name: 'Blueprint', bg: '#0f3d73', infield: null, edge: '#e8f1ff', edgeStreet: '#e8f1ff', edgeW: 3, outline: true, grid: true, dims: true, centre: 'rgba(232,241,255,.7)', bankRGB: '255,255,255', bankMax: 0.18, sf: '#ffd21f', pt: 'rgba(232,241,255,.95)', ptSel: '#ffd21f', ptText: '#0f3d73', carStyle: 'outline', join: 'round' },
    satellite: { name: 'Satellite', pad: 56, bg: '#355a28', infield: '#3d6a2c', inFx: satIn, pre: satPre, mid: satMid, edge: '#d9d8d0', edgeStreet: '#bdbcb4', edgeW: 3, bankRGB: '0,0,0', bankMax: 0.18, sf: '#fff', checker: true, pt: 'rgba(255,255,255,.9)', ptSel: '#f0c419', ptText: '#111', ptStroke: '#111', join: 'round' },
    pixel: { name: 'Pixel 8-Bit', bg: '#0b6b24', infield: '#38b764', pre: pixPre, post: pixPost, edge: '#ffffff', edgeStreet: '#ffffff', edgeW: 6, lwMul: 1.2, curbs: ['#f83800', '#ffffff'], surface: c => ({ '#b5602b': '#c84c0c', '#a0703f': '#ac7c00' }[c] || '#5a5a6e'), bankRGB: '252,224,168', bankMax: 0.35, checker: true, pt: '#fce020', ptSel: '#f83800', ptText: '#000', ptSquare: true, ptFont: 'bold 12px "Courier New",monospace', join: 'miter' },
    vintage: { name: 'Vintage Program', bg: '#f0e4c6', infield: '#efe2c2', pre: vinPre, inFx: vinIn, mid: vinMid, post: vinPost, edge: '#1d1a17', edgeStreet: '#1d1a17', edgeW: 5, surface: () => '#e6d5ab', bankRGB: '200,38,43', bankMax: 0.45, sf: '#c8262b', pt: '#1d1a17', ptSel: '#c8262b', ptText: '#f0e4c6', ptFont: 'bold 11px Georgia,serif', join: 'round' },
    cartoon: { name: 'Cartoon', pad: 30, bg: '#7fd858', infield: '#a6ea6c', pre: cartPre, mid: cartMid, edge: '#111111', edgeStreet: '#111111', edgeW: 10, curbW: 4, lwMul: 1.15, curbs: ['#ff3b30', '#ffe14d'], surface: brighten, bankRGB: '255,255,255', bankMax: 0.22, checker: true, pt: '#ffe14d', ptSel: '#ff3b30', ptText: '#111', ptStroke: '#111', ptStrokeW: 3, ptFont: 'bold 12px "Comic Sans MS","Comic Neue",cursive,sans-serif', join: 'round' }
  };
  let cur = 'blueprint';
  try { const v = localStorage.getItem('trackowner_theme'); if (THEMES[v]) cur = v; } catch (e) {}
  function setTheme(id) { if (!THEMES[id]) id = 'classic'; cur = id; try { localStorage.setItem('trackowner_theme', id); } catch (e) {} return id; }
  function strokeSeg(ctx, T, poly, i, color, w) { const a = P(T, poly[i]), b = P(T, poly[(i + 1) % poly.length]); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  function draw(cv, t, geo, opt = {}) {
    const { ctx, w, h } = setup(cv), th = THEMES[cur], N = geo.poly.length;
    ctx.fillStyle = th.bg; ctx.fillRect(0, 0, w, h);
    if (th.grid) { ctx.lineWidth = 1; for (let g = 0; g < Math.max(w, h); g += 12) { ctx.strokeStyle = g % 60 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.moveTo(g + .5, 0); ctx.lineTo(g + .5, h); ctx.moveTo(0, g + .5); ctx.lineTo(w, g + .5); ctx.stroke(); } }
    const T = fitT(geo.poly, w, h, t.kind === 'spline', th.pad);
    const lw = Math.max(6, Math.min(20, (t.width / 50) * Math.min(w, h) * 0.06)) * (th.lwMul || 1);
    if (th.pre) th.pre(ctx, w, h, T, geo, lw, t);
    const surf = (CATEGORIES[t.cat].surfaces.find(s => s.id === t.surface) || CATEGORIES[t.cat].surfaces[0]);
    ctx.lineJoin = th.join; ctx.lineCap = th.join === 'miter' ? 'butt' : 'round';
    if (t.kind === 'oval' && th.infield) { path(ctx, T, geo.poly); ctx.fillStyle = th.infield; ctx.fill();
      if (th.inFx) { ctx.save(); path(ctx, T, geo.poly); ctx.clip(); th.inFx(ctx, w, h, T, geo, lw, t); ctx.restore(); } }
    const edgeCol = t.kind === 'spline' && t.cat === 'street' ? th.edgeStreet : th.edge;
    if (th.glow) { ctx.shadowColor = edgeCol; ctx.shadowBlur = th.glow; }
    path(ctx, T, geo.poly); ctx.strokeStyle = edgeCol; ctx.lineWidth = lw + th.edgeW; ctx.stroke();
    ctx.shadowBlur = 0;
    const bank = t.kind === 'oval' ? t.banking : 8, thr = t.kind === 'oval' ? 0.02 : 0.035;
    if (th.curbs) for (let i = 0; i < N; i++) if (Math.abs(geo.k[i]) > thr) strokeSeg(ctx, T, geo.poly, i, th.curbs[(i >> 1) % 2], lw + (th.curbW ?? th.edgeW));
    path(ctx, T, geo.poly); ctx.strokeStyle = th.outline ? th.bg : th.surface ? th.surface(surf.color) : surf.color; ctx.lineWidth = th.outline ? lw - th.edgeW : lw; ctx.stroke();
    if (th.outline && th.grid) { ctx.save(); path(ctx, T, geo.poly); ctx.lineWidth = lw - th.edgeW; ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.stroke(); ctx.restore(); }
    if (th.mid) th.mid(ctx, w, h, T, geo, lw, t);
    // banking / corner shading
    for (let i = 0; i < N; i++) if (Math.abs(geo.k[i]) > thr) strokeSeg(ctx, T, geo.poly, i, `rgba(${th.bankRGB},${Math.min(th.bankMax || 0.4, 0.05 + bank / 90)})`, lw * 0.35);
    if (th.centre) { ctx.setLineDash([10, 4, 2, 4]); path(ctx, T, geo.poly); ctx.strokeStyle = th.centre; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
    if (th.racing) { // racing line: drifts to the inside through corners
      const sk = geo.k.map((_, i) => { let s = 0; for (let j = -8; j <= 8; j++) s += geo.k[(i + j + N) % N]; return s; });
      ctx.beginPath(); geo.poly.forEach((p, i) => { const pa = geo.poly[(i - 1 + N) % N], pb = geo.poly[(i + 1) % N], tx = pb[0] - pa[0], ty = pb[1] - pa[1], L = Math.hypot(tx, ty) || 1;
        const off = Math.max(-0.32, Math.min(0.32, sk[i] * 0.6)) * lw; const [x, y] = P(T, p); const px = x - ty / L * off, py = y + tx / L * off; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.closePath(); ctx.strokeStyle = th.racing; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]); }
    if (th.lights) { let cx = 0, cy = 0; geo.poly.forEach(p => { cx += p[0]; cy += p[1]; }); const c = P(T, [cx / N, cy / N]);
      ctx.shadowColor = th.lights; ctx.shadowBlur = 8; ctx.fillStyle = th.lights;
      for (let i = 0; i < N; i += 12) { const [x, y] = P(T, geo.poly[i]), dx = x - c[0], dy = y - c[1], L = Math.hypot(dx, dy) || 1;
        ctx.beginPath(); ctx.arc(x + dx / L * (lw * 0.5 + 9), y + dy / L * (lw * 0.5 + 9), 2.2, 0, 7); ctx.fill(); }
      ctx.shadowBlur = 0; }
    // start/finish
    const a = P(T, geo.poly[0]), b = P(T, geo.poly[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
    if (th.checker) { const r = lw * .7 + th.edgeW / 2, n = 6, sq = 2 * r / n, ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; const ox = a[0] + ux * (-r + i * sq) + vx * (j - 1) * sq, oy = a[1] + uy * (-r + i * sq) + vy * (j - 1) * sq;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + ux * sq, oy + uy * sq); ctx.lineTo(ox + ux * sq + vx * sq, oy + uy * sq + vy * sq); ctx.lineTo(ox + vx * sq, oy + vy * sq); ctx.fill(); } }
    else { if (th.glow) { ctx.shadowColor = th.sf; ctx.shadowBlur = 10; } ctx.strokeStyle = th.sf; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(a[0] + Math.cos(ang) * lw * .7, a[1] + Math.sin(ang) * lw * .7); ctx.lineTo(a[0] - Math.cos(ang) * lw * .7, a[1] - Math.sin(ang) * lw * .7); ctx.stroke(); ctx.shadowBlur = 0; }
    if (th.dims) { // technical-drawing dimension marks: track width at S/F + overall length label
      const ux = Math.cos(ang), uy = Math.sin(ang), r = lw / 2, ex = a[0] + ux * (r + 16), ey = a[1] + uy * (r + 16);
      ctx.strokeStyle = th.sf; ctx.fillStyle = th.sf; ctx.lineWidth = 1; ctx.beginPath();
      const bx = b[0] - a[0], by = b[1] - a[1], bl = Math.hypot(bx, by) || 1, tx = bx / bl * 14, ty = by / bl * 14;
      const p1 = [a[0] - ux * r + tx, a[1] - uy * r + ty], p2 = [a[0] + ux * r + tx, a[1] + uy * r + ty];
      ctx.moveTo(a[0] - ux * r, a[1] - uy * r); ctx.lineTo(p1[0] + bx / bl * 4, p1[1] + by / bl * 4); ctx.moveTo(a[0] + ux * r, a[1] + uy * r); ctx.lineTo(p2[0] + bx / bl * 4, p2[1] + by / bl * 4);
      ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
      [[p1, 1], [p2, -1]].forEach(([p, sg]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(p[0] + sg * ux * 5 + by / bl * 2.5, p[1] + sg * uy * 5 - bx / bl * 2.5); ctx.lineTo(p[0] + sg * ux * 5 - by / bl * 2.5, p[1] + sg * uy * 5 + bx / bl * 2.5); ctx.fill(); });
      ctx.font = 'bold 11px ui-monospace,Menlo,Consolas,monospace'; ctx.textAlign = 'left'; { const lbl = `${t.width} FT`, lx = Math.max(p1[0], p2[0]) + 6, ly = (p1[1] + p2[1]) / 2 + 4, tw = ctx.measureText(lbl).width; ctx.fillStyle = th.bg; ctx.fillRect(lx - 2, ly - 10, tw + 4, 13); ctx.fillStyle = th.sf; ctx.fillText(lbl, lx, ly); }
      ctx.fillStyle = 'rgba(232,241,255,.9)'; ctx.textAlign = 'right'; ctx.fillText(`L = ${geo.length.toFixed(2)} MI · ${geo.turns} T`, w - 8, h - 8);
      ctx.textAlign = 'left'; ctx.fillText('DWG TO-01', 8, 16); }
    if (th.post) th.post(ctx, w, h, T, geo, lw, t, cv);
    if (opt.points && t.points) {
      t.points.forEach((p, i) => { const [x, y] = P(T, p); ctx.beginPath(); if (th.ptSquare) ctx.rect(x - 11, y - 11, 22, 22); else ctx.arc(x, y, 11, 0, 7);
        ctx.fillStyle = i === opt.sel ? th.ptSel : th.pt; ctx.fill(); if (th.ptStroke) { ctx.strokeStyle = th.ptStroke; ctx.lineWidth = th.ptStrokeW || 1.5; ctx.stroke(); } ctx.fillStyle = th.ptText; ctx.font = th.ptFont || 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(i + 1, x, y + 4); });
    }
    if (th.scan) { ctx.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1); }
    return { T, ctx, w, h, lw };
  }
  function toMap(cv, ev) { const r = cv.getBoundingClientRect(), w = r.width, h = r.height, s = Math.min(w / 200, h / 100);
    return [(ev.clientX - r.left - (w - 200 * s) / 2) / s, (ev.clientY - r.top - (h - 100 * s) / 2) / s, s]; }
  // Blueprint race markers: outlined numbered circles, drafting leader-line callout for P1
  function bpCars(ctx, d, th, cars, pos, leader, rank, prog) {
    const mono = 'ui-monospace,Menlo,Consolas,monospace', R = 8.5, order = prog.map((p, i) => i).sort((a, b) => prog[a] - prog[b]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    order.forEach(i => { const [x, y] = pos[i], lead = i === leader;
      ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fillStyle = th.bg; ctx.fill();
      ctx.lineWidth = lead ? 2 : 1.25; ctx.strokeStyle = lead ? th.sf : th.edge; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, R + 2.5, -2.2, -0.9); ctx.strokeStyle = cars[i].color; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = lead ? th.sf : th.edge; ctx.font = `bold ${cars[i].num > 9 ? 9 : 10}px ${mono}`; ctx.fillText(cars[i].num, x, y + .5); });
    // callout: leader line from P1 marker to a label box, kept inside the sheet
    const [x, y] = pos[leader], cx = d.w / 2, cy = d.h / 2, dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy) || 1;
    let lx = x + dx / L * 34, ly = y + dy / L * 26; const lbl = `P1 · #${cars[leader].num}`;
    ctx.font = `bold 11px ${mono}`; const tw = ctx.measureText(lbl).width + 10;
    lx = Math.max(6, Math.min(d.w - tw - 6, lx - (dx < 0 ? tw : 0))); ly = Math.max(26, Math.min(d.h - 30, ly));
    const ax = lx + (dx < 0 ? tw : 0);
    ctx.strokeStyle = th.sf; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + dx / L * (R + 1), y + dy / L * (R + 1)); ctx.lineTo(ax, ly); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + dx / L * (R + 1), y + dy / L * (R + 1), 1.8, 0, 7); ctx.fillStyle = th.sf; ctx.fill();
    ctx.fillStyle = th.bg; ctx.fillRect(lx, ly - 8, tw, 16); ctx.strokeRect(lx + .5, ly - 7.5, tw - 1, 15);
    ctx.fillStyle = th.sf; ctx.textAlign = 'left'; ctx.fillText(lbl, lx + 5, ly + .5); ctx.textBaseline = 'alphabetic';
  }
  // top-down race view: cars finish in `order` (array of car indexes by finish)
  function animate(cv, t, geo, cars, order, laps, onTick, onDone) {
    const dur = 16000, start = performance.now(), N = geo.poly.length, shownLaps = Math.min(laps, 12);
    const rank = []; order.forEach((ci, r) => rank[ci] = r);
    const wob = cars.map(() => [(Math.random() - .5) * 0.5, Math.random() * 6]);
    let raf, stopped = false;
    function frame(now) {
      if (stopped) return;
      const tt = Math.min(1, (now - start) / dur), d = draw(cv, t, geo), { ctx, T } = d, th = THEMES[cur], pos = [];
      const prog = cars.map((c, i) => Math.max(0, (shownLaps - rank[i] * 0.045) * tt + wob[i][0] * Math.sin(Math.PI * tt) * Math.sin(tt * 9 + wob[i][1])));
      prog.forEach((p, i) => { const f = (p % 1) * N, i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, u = f - Math.floor(f);
        const q = [geo.poly[i0][0] * (1 - u) + geo.poly[i1][0] * u, geo.poly[i0][1] * (1 - u) + geo.poly[i1][1] * u]; const [x, y] = P(T, q);
        pos[i] = [x, y];
        if (th.carStyle === 'outline') return;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = cars[i].color; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke(); });
      const leader = prog.indexOf(Math.max(...prog));
      if (th.carStyle === 'outline') bpCars(ctx, d, th, cars, pos, leader, rank, prog);
      onTick && onTick(Math.min(laps, Math.ceil(Math.max(...prog) / shownLaps * laps)), leader);
      if (tt < 1) raf = requestAnimationFrame(frame); else onDone && onDone();
    }
    raf = requestAnimationFrame(frame);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }
  return { geometry, draw, toMap, animate, THEMES, setTheme, get theme() { return cur; } };
})();
