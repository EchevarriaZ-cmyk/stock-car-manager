// Ratings, economy, contracts and race-day simulation
const Sim = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };

  function makeTrack(cat, tpl) {
    const C = CATEGORIES[cat], t = { cat, kind: C.kind, name: tpl.name, width: tpl.width, surface: tpl.surface };
    if (C.kind === 'oval') Object.assign(t, { shape: tpl.shape, length: tpl.length, banking: tpl.banking });
    else { t.points = tpl.points.map(p => p.slice()); t.mpu = 1; t.mpu = tpl.length / Track.geometry(t).length; }
    return t;
  }
  function newState() {
    const st = STARTER, track = { cat: st.cat, kind: 'oval', name: st.name, shape: st.shape, length: st.length, banking: st.banking, width: st.width, surface: st.surface };
    const S = { v: VERSION, cat: st.cat, track, fac: Object.assign({}, st.fac), cash: st.cash, week: 1, season: 1, prestige: st.prestige,
      contracts: [], cal: {}, cooldown: {}, set: { ticket: 1, conc: 1, staff: 2, mkt: 1000 }, loan: 0, log: [], last: null, tut: 0, events: 0,
      projects: [], crews: 1, pseq: 0, missed: 0, history: [] };
    snap(S, `${track.name} opened`);
    S.log.unshift(`Season 1: you bought ${track.name}, a ${track.length}-mile dirt bullring with ${SEATS[0].toLocaleString()} seats. Cash ${money(st.cash)}.`);
    return S;
  }
  // Track History: small data snapshots (not images) taken whenever a project finishes
  function snap(S, label) { S.history = S.history || []; S.history.push({ season: S.season, week: S.week, label, cat: S.cat, track: JSON.parse(JSON.stringify(S.track)), fac: Object.assign({}, S.fac) });
    if (S.history.length > 80) S.history.splice(1, 1); }
  function milestone(p, S) {
    if (p.type === 'fac') { if (p.key === 'seats') return `Grandstands: ${SEATS[p.level].toLocaleString()} seats`;
      if (p.key === 'lights') return p.level === 1 ? 'Lights installed' : 'TV lighting installed';
      if (p.key === 'pits' && p.level === 1) return 'Pit road opened';
      return `${FACILITIES[p.key].name} Lv${p.level}`; }
    if (p.type === 'convert') return `Grand opening: ${CATEGORIES[p.cat].name}`;
    return 'Track rebuilt';
  }
  // Older saves (v0.1) keep their track; they just gain the construction system.
  function migrate(S) {
    if (!S || !S.cat || !S.track) return null;
    S.fac = Object.assign({ board: 0, drain: 0 }, S.fac);
    if (!Array.isArray(S.projects)) S.projects = [];
    if (!S.crews) S.crews = 1; if (!S.pseq) S.pseq = 0; if (!S.missed) S.missed = 0;
    if (!Array.isArray(S.history) || !S.history.length) { S.history = []; snap(S, 'Track history begins'); }
    if (S.v !== VERSION) { S.log = S.log || []; S.log.unshift(`Save upgraded to v${VERSION}: ${S.v === '0.1' ? 'building now takes time.' : 'your facilities now show on the track map.'}`); S.v = VERSION; }
    return S;
  }
  function money(n) { const a = Math.abs(n), s = n < 0 ? '-' : ''; return s + '$' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? Math.round(a / 1e3) + 'K' : Math.round(a).toLocaleString()); }

  function trackValue(t) {
    const C = CATEGORIES[t.cat], g = Track.geometry(t), surf = C.surfaces.find(s => s.id === t.surface) || C.surfaces[0];
    return Math.round(g.length * C.cpm * (1 + (t.banking || 0) / 25) * (t.width / 50) * surf.cost);
  }
  function facValue(S) { let v = 0; for (const k in S.fac) for (let l = 1; l <= S.fac[k]; l++) v += facCost(S.cat, k, l); return v; }
  function raceQuality(t, g) {
    const C = CATEGORIES[t.cat], surf = C.surfaces.find(s => s.id === t.surface) || C.surfaces[0];
    let q = 40 + surf.q + clamp((t.width - 38) / 2, 0, 12);
    if (t.kind === 'oval') {
      const [a, b] = C.bankSweet; q += 20 - (t.banking < a ? (a - t.banking) * 1.5 : t.banking > b ? (t.banking - b) * 2 : 0);
      q += { oval: 0, d: 5, tri: 5, paperclip: -4, egg: 4 }[t.shape] || 0;
      const mid = (C.len[0] + C.len[1]) / 2; q += 6 - Math.abs(g.length - mid) / (C.len[1] - C.len[0]) * 12;
    } else {
      const [a, b] = C.corners; q += 22 - (g.turns < a ? (a - g.turns) * 4 : g.turns > b ? (g.turns - b) * 3 : 0);
      const [la, lb] = C.lenSweet; q += 10 - (g.length < la ? (la - g.length) * 8 : g.length > lb ? (g.length - lb) * 5 : 0);
      if (g.length < C.len[0] || g.length > C.len[1]) q -= 25;
    }
    return Math.round(clamp(q, 0, 100));
  }
  function ratings(S, t = S.track) {
    const g = Track.geometry(t), f = S.fac;
    const r = {
      safety: Math.round(clamp(10 + f.safety * 16 + (t.width - 40) / 4, 0, 100)),
      facilities: Math.round((f.conc + f.parking + f.suites + f.pits) / 20 * 100),
      capacity: Math.round(f.seats / 6 * 100),
      surface: raceQuality(t, g),
      prestige: Math.round(S.prestige)
    };
    r.overall = Math.round((r.safety + r.facilities + r.capacity + r.surface + r.prestige) / 5);
    r.geo = g; return r;
  }
  function unmet(S, c) {
    const r = ratings(S), q = c.req, out = [], len = r.geo.length;
    if (q.seats && SEATS[S.fac.seats] < q.seats) out.push(`${q.seats.toLocaleString()} seats`);
    for (const k of ['lights', 'safety', 'pits']) if (q[k] && S.fac[k] < q[k]) out.push(`${FACILITIES[k].name} Lv${q[k]}`);
    if (q.fac && r.facilities < q.fac) out.push(`Facilities ${q.fac}`);
    if (q.prestige && S.prestige < q.prestige) out.push(`Prestige ${q.prestige}`);
    if (q.rating && r.overall < q.rating) out.push(`Rating ${q.rating}`);
    if (q.minLen && len < q.minLen) out.push(`Length ≥${q.minLen} mi`);
    if (q.maxLen && len > q.maxLen) out.push(`Length ≤${q.maxLen} mi`);
    return out;
  }
  function bidChance(S, c) {
    const r = ratings(S);
    return Math.round(clamp(45 + (S.prestige - (c.req.prestige || 0)) * 0.6 + (r.overall - 50) * 0.4 - c.tier * 3, 20, 95));
  }
  function contractById(S, id) { return LADDERS[S.cat].find(c => c.id === id); }
  function schedule(S, c) {
    const from = S.week;
    if (c.tier === 0) { for (let w = from; w <= SEASON_WEEKS; w += c.freq) if (!S.cal[w]) S.cal[w] = c.id; return; }
    const left = SEASON_WEEKS - from - 1, gap = Math.max(1, Math.floor(left / c.events));
    for (let k = 0; k < c.events; k++) { const w = Math.min(SEASON_WEEKS, from + 2 + k * gap); S.cal[w] = c.id; }
  }
  function canStartNow(S, c) { return c.tier === 0 || SEASON_WEEKS - S.week >= 2; }
  function accept(S, id) {
    const c = contractById(S, id);
    if (unmet(S, c).length || S.contracts.includes(id) || c.tier !== 0) return { ok: false };
    S.contracts.push(id); schedule(S, c); S.log.unshift(`W${S.week}: signed ${c.name}.`); return { ok: true };
  }
  function bid(S, id) {
    const c = contractById(S, id);
    if (unmet(S, c).length || S.contracts.includes(id) || (S.cooldown[id] && S.cooldown[id] > absWeek(S))) return { ok: false };
    const ch = bidChance(S, c), won = Math.random() * 100 < ch;
    if (won) { S.contracts.push(id); schedule(S, c); S.log.unshift(`W${S.week}: WON the bid for ${c.name} (${ch}%).`); }
    else { S.cooldown[id] = absWeek(S) + 2; S.log.unshift(`W${S.week}: lost the bid for ${c.name} (${ch}%). Retry in 2 weeks.`); }
    return { ok: true, won, ch };
  }
  const absWeek = S => (S.season - 1) * SEASON_WEEKS + S.week;

  function drivers(c, season, n) {
    const R = rng(hash(c.id) + season * 7), list = [], used = new Set();
    while (list.length < n) { const nm = FIRST[Math.floor(R() * FIRST.length)] + ' ' + LAST[Math.floor(R() * LAST.length)]; if (used.has(nm)) continue; used.add(nm);
      list.push({ name: nm, num: 1 + Math.floor(R() * 98), skill: 60 + R() * 40, color: CAR_COLORS[list.length % CAR_COLORS.length] }); }
    return list;
  }
  function raceDay(S, c, partial) {
    const r = ratings(S), set = S.set, seats = Math.round(SEATS[S.fac.seats] * (partial ? 0.75 : 1));
    if (Math.random() < 0.09 - 0.025 * (S.fac.drain || 0)) { // rainout
      const cost = Math.round(c.cost * 0.35), staff = 1500;
      return { rainout: true, contract: c.id, name: c.name, week: S.week, season: S.season, attend: 0, seats, price: 0, tickets: 0, conc: 0, tv: 0, spons: 0, cost, staff, mkt: set.mkt,
        net: -(cost + staff + set.mkt), sat: 50, dPrest: -0.5, cautions: 0, margin: '0', leadChanges: 0, laps: 0, field: [], results: [] };
    }
    const price = Math.round(c.ticket * set.ticket);
    const priceMult = clamp(Math.pow(1 / set.ticket, 1.3), 0.2, 1.8);
    const mktMult = 1 + 0.18 * Math.log10(1 + set.mkt / 500);
    const weather = 0.8 + Math.random() * 0.35;
    const demand = c.draw * (0.6 + S.prestige / 120) * (0.7 + r.facilities / 300) * (0.8 + r.surface / 250) * priceMult * mktMult * weather;
    const attend = Math.round(Math.min(seats, demand));
    const tickets = attend * price;
    const buy = clamp(1.15 - 0.55 * set.conc, 0.25, 1);
    const conc = Math.round(attend * buy * c.ticket * 0.35 * (0.6 + S.fac.conc * 0.12) * set.conc);
    const staff = Math.round(1500 + attend * [1.2, 2, 3][set.staff - 1]);
    const tv = (c.tv || 0) * (S.fac.suites >= 2 ? 1 : 0.85);
    const spons = Math.round((S.fac.board || 0) * (800 + c.draw * 0.4));
    const net = tickets + conc + tv + spons - c.cost - staff - set.mkt;
    const crowd = attend / seats;
    let sat = 45 + r.facilities * 0.15 + r.surface * 0.2 + (set.staff - 2) * 8 - (set.ticket - 1) * 30 - (set.conc - 1) * 15 + (r.safety - 50) * 0.08 + (S.fac.board || 0) * 2 - (partial ? 3 : 0);
    if (crowd > 0.97 && demand > seats * 1.3) sat -= 4; // turned fans away
    sat = Math.round(clamp(sat + (Math.random() * 10 - 5), 0, 100));
    let dp = ((sat - 52) / PREST_DIV) * (1 + c.tier * 0.6);
    if (dp > 0) dp *= Math.max(0.1, 1 - S.prestige / (38 + c.tier * 22)); // small shows can only make you so famous
    const dPrest = +dp.toFixed(1);
    // race
    const field = drivers(c, S.season, c.field);
    const cautions = Math.max(0, Math.round((100 - r.safety) / 25 + Math.random() * 4 - 1 + (S.track.kind === 'oval' ? 1 : 0)));
    const scored = field.map((d, i) => ({ i, d, s: d.skill + Math.random() * (30 + r.surface * 0.2) }));
    scored.sort((a, b) => b.s - a.s);
    const dnfN = Math.min(field.length - 3, Math.round(cautions * 0.7 + Math.random() * 2));
    const results = scored.map((x, pos) => {
      const out = pos >= field.length - dnfN;
      return { pos: pos + 1, idx: x.i, name: x.d.name, num: x.d.num, color: x.d.color,
        status: out ? (Math.random() < .5 ? 'Crash' : 'Mechanical') : pos === 0 ? 'Winner' : '', laps: out ? Math.floor(c.laps * (0.2 + Math.random() * 0.7)) : c.laps };
    });
    const margin = (0.05 + Math.random() * (r.surface > 60 ? 1.2 : 3)).toFixed(3);
    const leadChanges = Math.round(1 + r.surface / 12 + Math.random() * 5);
    return { partial: !!partial, contract: c.id, name: c.name, week: S.week, season: S.season, attend, seats, price, tickets, conc, tv, spons, cost: c.cost, staff, mkt: set.mkt, net,
      sat, dPrest, cautions, margin, leadChanges, laps: c.laps, field, results };
  }
  function nextWeek(S) {
    const rep = { week: S.week, season: S.season, event: null, done: [], missed: null };
    const active = S.projects.slice(0, S.crews), closed = active.some(p => p.mode === 'closed'), partial = active.some(p => p.mode === 'partial');
    const id = S.cal[S.week];
    if (id && closed) { const c = contractById(S, id), pen = missPenalty(c); rep.missed = { name: c.name, fine: pen.fine, dp: pen.dp };
      S.cash -= pen.fine; S.prestige = clamp(S.prestige - pen.dp, 0, 100); S.missed++;
      S.log.unshift(`W${S.week}: MISSED ${c.name} — track closed for construction. ${pen.fine ? 'Breach fee ' + money(pen.fine) + ', ' : ''}prestige -${pen.dp}.`); }
    else if (id) { const c = contractById(S, id); const ev = raceDay(S, c, partial); rep.event = ev;
      S.cash += ev.net; S.prestige = clamp(S.prestige + ev.dPrest, 0, 100); S.events++;
      S.log.unshift(ev.rainout ? `W${S.week}: ${c.name} RAINED OUT — lost ${money(-ev.net)}.` : `W${S.week}: ${c.name} — ${ev.attend.toLocaleString()} fans${partial ? ' (construction: 75% seats)' : ''}, net ${money(ev.net)}, prestige ${ev.dPrest >= 0 ? '+' : ''}${ev.dPrest}.`); }
    else if (S.prestige > 5) S.prestige = Math.max(0, S.prestige - 0.2);
    active.forEach(p => { p.left--; if (p.left <= 0) { complete(S, p); rep.done.push(p.name); } });
    S.projects = S.projects.filter(p => p.left > 0);
    const value = trackValue(S.track) + facValue(S);
    rep.upkeep = Math.round(value * 0.002 + 1500) + (S.crews - 1) * CREW_WEEKLY;
    rep.interest = Math.round(S.loan * 0.0015);
    S.cash -= rep.upkeep + rep.interest;
    S.week++;
    if (S.week > SEASON_WEEKS) {
      S.week = 1; S.season++; S.cal = {}; S.cooldown = {};
      S.contracts = S.contracts.filter(cid => contractById(S, cid).tier === 0);
      S.contracts.forEach(cid => schedule(S, contractById(S, cid)));
      rep.seasonEnd = true; S.log.unshift(`Season ${S.season} begins. Local contracts renewed; series contracts expired — bid again.`);
    }
    S.last = rep; S.log = S.log.slice(0, 60);
    return rep;
  }
  function buildCost(S, t) {
    const dv = trackValue(t) - trackValue(S.track);
    return Math.round(Math.max(0, dv) + 25000 * CATEGORIES[S.cat].scale);
  }
  // ===== Construction =====
  const PREST_DIV = 11;
  function missPenalty(c) { return c.tier === 0 ? { fine: 0, dp: 0.5 } : { fine: Math.round(c.cost * 0.3), dp: 3 + c.tier * 2 }; }
  // Crews work the queue in order; returns each project's [start, end) absolute weeks.
  function timeline(S, extra) {
    const list = S.projects.concat(extra ? [extra] : []), free = Array(S.crews).fill(0), now = absWeek(S);
    return list.map(p => { let i = 0; free.forEach((f, j) => { if (f < free[i]) i = j; });
      const start = free[i], end = start + (p.left != null ? p.left : p.weeks); free[i] = end; return { p, start: now + start, end: now + end }; });
  }
  function weekStatus(S) { // abs week -> 'closed' | 'partial'
    const m = {}; timeline(S).forEach(({ p, start, end }) => { for (let w = start; w < end; w++) if (m[w] !== 'closed') m[w] = p.mode; }); return m;
  }
  function impact(S, plan) { // what a new project would do to booked events
    const tl = timeline(S, plan), me = tl[tl.length - 1], hits = [];
    if (plan.mode === 'closed') for (let w = S.week; w <= SEASON_WEEKS; w++) { const a = (S.season - 1) * SEASON_WEEKS + w;
      if (a >= me.start && a < me.end && S.cal[w]) { const c = contractById(S, S.cal[w]); hits.push(Object.assign({ week: w, name: c.name }, missPenalty(c))); } }
    const toWk = a => ({ season: Math.floor((a - 1) / SEASON_WEEKS) + 1, week: (a - 1) % SEASON_WEEKS + 1 });
    return { start: toWk(me.start), end: toWk(me.end - 1), hits, fine: hits.reduce((t, h) => t + h.fine, 0), dp: +hits.reduce((t, h) => t + h.dp, 0).toFixed(1),
      intoNext: me.end - 1 > S.season * SEASON_WEEKS, waits: me.start > absWeek(S) };
  }
  const trackBusy = S => S.projects.some(p => p.mode === 'closed');
  function addProject(S, p) { S.cash -= p.cost; p.id = ++S.pseq; p.left = p.weeks; S.projects.push(p);
    S.log.unshift(`W${S.week}: started ${p.name} — ${money(p.cost)}, ${p.weeks} weeks.`); return p; }
  function facPlan(S, key) {
    const lv = S.fac[key] + 1; if (lv > FACILITIES[key].max || S.projects.some(p => p.key === key)) return null;
    return { type: 'fac', key, level: lv, name: `${FACILITIES[key].name} Lv${lv}`, cost: facCost(S.cat, key, lv), weeks: facWeeks(key, lv), mode: 'partial' };
  }
  function startFac(S, key) { const p = facPlan(S, key); if (!p || S.cash < p.cost) return false; addProject(S, p); return true; }
  const SURF_WEEKS = { clay: 3, sandclay: 3, asphalt: 12, concrete: 16, streets: 6, repaved: 10 };
  function reshapePlan(S, t) {
    const o = S.track, C = CATEGORIES[S.cat], parts = [], go = Track.geometry(o), gn = Track.geometry(t), dl = Math.abs(gn.length - go.length);
    if (o.kind === 'oval') {
      if (t.shape !== o.shape || Math.abs(t.length - o.length) > 0.001) parts.push(['Re-route / change length', 8 + Math.min(8, Math.round(dl / (C.len[1] - C.len[0]) * 16) + (t.shape !== o.shape ? 3 : 0))]);
      if (t.banking !== o.banking) parts.push(['Reprofile banking', 3 + Math.min(3, Math.round(Math.abs(t.banking - o.banking) / 5))]);
    } else if (JSON.stringify(t.points) !== JSON.stringify(o.points) || t.mpu !== o.mpu) parts.push(['Re-route layout', 8 + Math.min(8, Math.round(dl * 6) + (t.points.length !== o.points.length ? 2 : 0))]);
    if (t.width !== o.width) parts.push([t.width > o.width ? 'Widen racing surface' : 'Narrow racing surface', 3 + Math.min(4, Math.round(Math.abs(t.width - o.width) / 6))]);
    if (t.surface !== o.surface) parts.push(['Resurface', SURF_WEEKS[t.surface] || 6]);
    if (!parts.length) return { parts, weeks: 0, cost: 0 };
    const ws = parts.map(p => p[1]), mx = Math.max(...ws), sum = ws.reduce((a, b) => a + b, 0);
    return { type: 'reshape', name: `Rebuild: ${parts.map(p => p[0].toLowerCase()).join(', ')}`, parts, track: t, cost: buildCost(S, t), weeks: mx + Math.floor((sum - mx) / 2), mode: 'closed' };
  }
  function convertPlan(S, cat) {
    const U = UNLOCKS[cat], C = CATEGORIES[cat], why = [];
    if (!U || cat === S.cat || !U.from.includes(S.cat)) return null;
    const owned = S.season - 1;
    if (S.prestige < U.prestige) why.push(`Prestige ${U.prestige}`);
    if (owned < U.seasons) why.push(`${U.seasons} seasons owned (${owned})`);
    if (trackBusy(S)) why.push('Track already under construction');
    let t;
    if (C.kind === 'oval' && S.track.kind === 'oval' && (cat === 'short' || cat === 'dirt')) { // re-use the layout
      t = JSON.parse(JSON.stringify(S.track)); t.cat = cat; t.surface = C.surfaces[0].id; t.length = clamp(t.length, C.len[0], C.len[1]); t.banking = Math.min(t.banking, C.bankMax);
    } else { t = makeTrack(cat, C.templates[U.tpl]); t.name = S.track.name; }
    t.cat = cat;
    const nv = Math.round(Track.geometry(t).length * C.cpm * (1 + (t.banking || 0) / 25) * (t.width / 50) * (C.surfaces.find(s => s.id === t.surface) || C.surfaces[0]).cost);
    const cost = Math.round(Math.max(nv * 0.6, nv - trackValue(S.track) * 0.3) + 50000 * C.scale);
    return { type: 'convert', cat, name: `${U.desc} (${C.name})`, track: t, cost, weeks: U.weeks, mode: 'closed', why };
  }
  function start(S, plan) { if (!plan || S.cash < plan.cost || (plan.why && plan.why.length)) return false; addProject(S, plan); return true; }
  function cancel(S, id) { // only projects no crew has touched yet
    const i = S.projects.findIndex(p => p.id === id), p = S.projects[i];
    if (!p || p.left !== p.weeks || i < S.crews) return false;
    S.projects.splice(i, 1); S.cash += p.cost; S.log.unshift(`W${S.week}: cancelled ${p.name}, refunded ${money(p.cost)}.`); return true;
  }
  function hireCrew(S) { if (S.crews >= 2 || S.cash < CREW2_COST) return false; S.cash -= CREW2_COST; S.crews = 2;
    S.log.unshift(`W${S.week}: hired a second build crew (${money(CREW2_COST)}, ${money(CREW_WEEKLY)}/week).`); return true; }
  function complete(S, p) {
    if (p.type === 'fac') { S.fac[p.key] = p.level; S.log.unshift(`W${S.week}: ✔ finished ${p.name}.`); }
    else if (p.type === 'reshape') { p.track.name = S.track.name; S.track = p.track; S.log.unshift(`W${S.week}: ✔ track rebuild finished — reopened.`); }
    else if (p.type === 'convert') {
      p.track.name = S.track.name; S.cat = p.cat; S.track = p.track; S.contracts = []; S.cooldown = {};
      for (const w in S.cal) if (+w > S.week) delete S.cal[w];
      S.prestige = Math.round(S.prestige * 0.85);
      S.log.unshift(`W${S.week}: ✔ grand opening — you now run a ${CATEGORIES[p.cat].name}! Sign new contracts.`);
    }
    snap(S, milestone(p, S));
  }
  return { snap, migrate, timeline, weekStatus, impact, trackBusy, facPlan, startFac, reshapePlan, convertPlan, start, cancel, hireCrew, missPenalty, newState, ratings, unmet, bidChance, accept, bid, nextWeek, buildCost, trackValue, facValue, money, contractById, canStartNow, absWeek, makeTrack, clamp };
})();
