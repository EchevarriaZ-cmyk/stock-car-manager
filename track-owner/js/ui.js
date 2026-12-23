// Screens, editor, save/export, tutorial
(() => {
  const KEY = 'trackowner_save';
  const $ = s => document.querySelector(s), M = n => Sim.money(n);
  let S = null, screen = 'new', draft = null, sel = -1, stopAnim = null;
  const RAIL = [['hq', '🏁', 'HQ'], ['track', '🛣️', 'Track'], ['contracts', '📜', 'Contracts'], ['calendar', '📅', 'Calendar'], ['finance', '💰', 'Finance'], ['menu', '☰', 'Menu']];

  function save() { if (S) localStorage.setItem(KEY, JSON.stringify(S)); }
  function load() { try { return Sim.migrate(JSON.parse(localStorage.getItem(KEY))); } catch (e) {} return null; }
  const exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  function importCode(code) { const s = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); const m = Sim.migrate(s); if (!m) throw new Error('bad'); return m; }

  function topbar() {
    if (!S) return `<button class="home" data-a="home" aria-label="Back to Stock Car Manager main menu">◀ MAIN MENU</button><div class="brand">TRACK <b>OWNER</b></div><div class="spacer"></div><span class="stat">v${VERSION}</span>`;
    const r = Sim.ratings(S);
    return `<button class="home" data-a="home" aria-label="Back to Stock Car Manager main menu">◀ MAIN MENU</button><div class="brand">TRACK <b>OWNER</b></div>
      <span class="stat cash ${S.cash < 0 ? 'neg' : ''}">Cash <b>${M(S.cash)}</b></span>
      <span class="stat">S${S.season} <b>Wk ${S.week}/${SEASON_WEEKS}</b></span>
      <span class="stat">Prestige <b>${Math.round(S.prestige)}</b></span>
      <span class="stat hide-sm">Rating <b>${r.overall}</b></span>
      <div class="spacer"></div><button class="pri" data-a="next" id="nextBtn">${S.cal[S.week] ? (Sim.weekStatus(S)[Sim.absWeek(S)] === 'closed' ? '🚧 NEXT WEEK ▶' : 'RACE DAY ▶') : 'NEXT WEEK ▶'}</button>`;
  }
  function rail() { return RAIL.map(([id, ic, nm]) => `<button data-a="nav" data-v="${id}" class="${screen === id || ((screen === 'editor' || screen === 'history') && id === 'track') ? 'on' : ''}"><i>${ic}</i>${nm}</button>`).join(''); }
  const bar = (n, v) => `<div class="bar"><span>${n}</span><div class="meter"><i style="width:${v}%"></i></div><b>${v}</b></div>`;
  const ratingBars = r => bar('Safety', r.safety) + bar('Facilities', r.facilities) + bar('Capacity', r.capacity) + bar('Race Quality', r.surface) + bar('Prestige', r.prestige);

  const screens = {
    new() {
      const st = STARTER, saved = load();
      return `<h2>Start your career</h2><div class="cols"><div class="card"><h3>Your first track</h3><canvas class="prev" id="startCv" style="aspect-ratio:3/1"></canvas>
        <div class="big" style="margin-top:4px">${st.name}</div><small class="stat">${st.length}-mile dirt oval · ${st.banking}° banking · ${SEATS[0].toLocaleString()}-seat grandstand · cash ${M(st.cash)}</small>
        <div class="row" style="margin-top:6px"><button class="go" data-a="start">🏁 Buy ${st.name}</button>${saved ? '<button data-a="continue">Continue saved game</button>' : ''}</div></div>
        <div class="card"><h3>Grow into</h3><small class="stat" style="white-space:normal">Every owner starts at a small dirt bullring. Other track types unlock with prestige, seasons owned and cash — then take months to build.</small>
        ${Object.entries(UNLOCKS).filter(([id]) => id !== 'dirt').map(([id, u]) => `<div class="lock"><b>🔒 ${CATEGORIES[id].name}</b><small class="stat">Prestige ${u.prestige} · ${u.seasons} seasons · ~${u.weeks} wk build</small></div>`).join('')}</div></div>`;
    },
    hq() {
      const r = Sim.ratings(S), up = [];
      for (let w = S.week; w <= SEASON_WEEKS && up.length < 3; w++) if (S.cal[w]) up.push(`Wk ${w}: ${Sim.contractById(S, S.cal[w]).name}`);
      const l = S.last && S.last.event;
      return `<div class="cols"><div class="card"><div class="row" style="justify-content:space-between"><div><h2>${S.track.name}</h2><small class="stat">${CATEGORIES[S.cat].name} · ${r.geo.length.toFixed(2)} mi · ${SEATS[S.fac.seats].toLocaleString()} seats</small></div>
        <div style="text-align:center"><div class="overall">${r.overall}</div><small class="stat">TRACK RATING</small></div></div>${ratingBars(r)}</div>
        <div class="card"><h3>Upcoming</h3>${up.length ? up.map(u => `<div>${u}</div>`).join('') : '<div class="stat">No events booked. Go to Contracts and sign a series.</div>'}
        ${l ? `<h3>Last event</h3><div>${l.name}: ${l.rainout ? 'rained out' : l.attend.toLocaleString() + ' fans'}, net <b class="${l.net >= 0 ? 'pos' : 'neg'}">${M(l.net)}</b>${l.rainout ? '' : ', winner ' + l.results[0].name}</div>` : ''}
        ${S.projects.length ? `<h3>Construction</h3>${queueHTML(true)}` : ''}<h3>News</h3><div class="log">${S.log.slice(0, 12).map(x => `<div>${x}</div>`).join('')}</div></div></div>`;
    },
    track() {
      const r = Sim.ratings(S), t = S.track, busy = Sim.trackBusy(S);
      return `<div class="card"><div class="row" style="justify-content:space-between"><h2>${t.name}</h2><div class="row"><button data-a="nav" data-v="history">📜 Track History</button><button class="pri" data-a="edit" ${busy ? 'disabled' : ''}>${busy ? '🚧 Under construction' : '✏️ Reshape track'}</button></div></div>
        <canvas class="prev wide" id="trackCv"></canvas><small class="stat">${CATEGORIES[S.cat].name} · ${r.geo.length.toFixed(2)} mi · ${r.geo.turns} turns · ${t.banking != null ? t.banking + '° banking · ' : ''}${t.width} ft wide · value ${M(Sim.trackValue(t))}</small></div>
        <div class="cols" style="margin-top:10px"><div class="card"><h3>Construction queue</h3>${queueHTML(false)}
        <div class="row" style="margin-top:6px;justify-content:space-between"><small class="stat">Build crews: <b>${S.crews}</b>/2${S.crews > 1 ? ' · wages ' + M(CREW_WEEKLY) + '/wk' : ''}</small>${S.crews < 2 ? `<button data-a="crew" ${S.cash < CREW2_COST ? 'disabled' : ''}>+ 2nd crew ${M(CREW2_COST)}</button>` : ''}</div>
        <h3>New track types</h3>${convertHTML()}</div>
        <div class="card"><h3>Facilities</h3><small class="stat">Facility work keeps the track open at 75% seating.</small>${Object.entries(FACILITIES).map(([k, f]) => { const lv = S.fac[k], mx = lv >= f.max, pl = Sim.facPlan(S, k), q = S.projects.find(p => p.key === k);
          const btn = mx ? '<button disabled>MAX</button>' : q ? `<button disabled>🚧 ${q.left}w</button>` : `<button data-a="up" data-v="${k}" ${S.cash < pl.cost ? 'disabled' : ''}>▲ ${M(pl.cost)} · ${pl.weeks}w</button>`;
          return `<div class="row frow"><div><b>${f.name}</b> Lv${lv}/${f.max}<br><small class="stat">${k === 'seats' ? SEATS[lv].toLocaleString() + ' seats' : f.desc}</small></div>${btn}</div>`; }).join('')}</div></div>`;
    },
    history() {
      const H = S.history || [];
      return `<div class="row" style="justify-content:space-between"><h2>Track History — ${S.track.name}</h2><button data-a="nav" data-v="track">◀ Track</button></div>
        <small class="stat" style="white-space:normal">A snapshot is saved every time a project finishes. Oldest first.</small>
        <div class="hist">${H.map((e, i) => `<div class="card hcard${i === H.length - 1 ? ' now' : ''}"><canvas class="hcv" data-h="${i}"></canvas><div class="hl"><b>S${e.season} W${e.week}</b> – ${e.label}</div><small class="stat">${CATEGORIES[e.cat].name} · ${SEATS[e.fac.seats].toLocaleString()} seats</small></div>`).join('')}</div>`;
    },
    editor() {
      const C = CATEGORIES[S.cat], t = draft, r = Sim.ratings(S, t), cost = Sim.buildCost(S, t), okLen = r.geo.length >= C.len[0] - 1e-6 && r.geo.length <= C.len[1] + 1e-6;
      const sl = (id, nm, min, max, step, v, unit) => `<div class="ctl"><label>${nm}<b id="lbl_${id}">${v}${unit}</b></label><input type="range" data-in="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
      let ctl = `<div class="ctl"><label>Name</label><input data-in="name" value="${t.name.replace(/"/g, '')}" style="width:100%;height:44px;background:#111;color:#eee;border:1px solid #3a3d44;border-radius:6px;padding:0 8px;font-size:15px"></div>`;
      if (t.kind === 'oval') {
        ctl += `<div class="row">${SHAPES.map(([id, nm]) => `<button data-a="shape" data-v="${id}" class="${t.shape === id ? 'sel' : ''}">${nm}</button>`).join('')}</div>`;
        ctl += sl('length', 'Length', C.len[0], C.len[1], 0.005, t.length, ' mi') + sl('banking', 'Banking', 0, C.bankMax, 1, t.banking, '°');
      } else {
        ctl += `<div class="row"><button data-a="addpt">+ Point</button><button data-a="delpt" ${sel < 0 || t.points.length <= 5 ? 'disabled' : ''}>− Point</button><small class="stat">Drag points on the map</small></div>`;
        ctl += sl('mpu', 'Map scale', 0.002, 0.016, 0.0001, +t.mpu.toFixed(4), ' mi/u');
      }
      ctl += sl('width', 'Width', 34, 80, 1, t.width, ' ft');
      if (C.surfaces.length > 1) ctl += `<div class="row">${C.surfaces.map(s => `<button data-a="surf" data-v="${s.id}" class="${t.surface === s.id ? 'sel' : ''}">${s.name}</button>`).join('')}</div>`;
      return `<div class="editor"><div><canvas id="edCv"></canvas><div id="edStats" class="stat" style="margin-top:4px">${edStats(r, cost, okLen)}</div>
        <div class="row" style="margin-top:6px"><button class="go" data-a="saveTrack" id="saveTrack">🚧 Plan construction</button><button data-a="cancelEdit">Cancel</button></div></div>
        <div class="card">${ctl}</div></div>`;
    },
    contracts() {
      const L = LADDERS[S.cat];
      return `<h2>Contract ladder — ${CATEGORIES[S.cat].name}</h2><small class="stat">Local deals sign instantly. Bigger series take a bid; a lost bid locks that series for 2 weeks. Series deals last one season.</small>${closedNote()}
        <div style="margin-top:6px">${L.map(c => { const un = Sim.unmet(S, c), have = S.contracts.includes(c.id), cd = S.cooldown[c.id] && S.cooldown[c.id] > Sim.absWeek(S), late = !Sim.canStartNow(S, c);
          let btn;
          if (have) btn = `<button disabled>✔ Signed</button>`;
          else if (un.length) btn = `<button disabled>Locked</button>`;
          else if (late) btn = `<button disabled>Next season</button>`;
          else if (c.tier === 0) btn = `<button class="go" data-a="accept" data-v="${c.id}">Sign</button>`;
          else if (cd) btn = `<button disabled>Cooldown</button>`;
          else btn = `<button class="pri" data-a="bid" data-v="${c.id}">Bid ${Sim.bidChance(S, c)}%</button>`;
          return `<div class="card contract t${c.tier}"><div><div class="nm">${c.name}</div><small>${TIER_NAMES[c.tier]} · ${c.tier === 0 ? 'every ' + (c.freq === 1 ? 'week' : c.freq + ' weeks') : c.events + ' event' + (c.events > 1 ? 's' : '')} · fee+purse ${M(c.cost)} · draw ~${c.draw.toLocaleString()} · ticket $${c.ticket}${c.tv ? ' · TV ' + M(c.tv) : ''}</small>
            <div>${reqTags(c)}</div></div>${btn}</div>`; }).join('')}</div>`;
    },
    calendar() {
      let h = ''; const ws = Sim.weekStatus(S), base = (S.season - 1) * SEASON_WEEKS;
      for (let w = 1; w <= SEASON_WEEKS; w++) { const id = S.cal[w], c = id && Sim.contractById(S, id), st = w >= S.week ? ws[base + w] : null;
        h += `<div class="wk ${w === S.week ? 'now' : ''} ${w < S.week ? 'past' : ''} ${c ? 'ev' : ''} ${st || ''}"><b>Week ${w}${st === 'closed' ? ' · 🚧 CLOSED' : st === 'partial' ? ' · 🚧 75%' : ''}</b>${c ? c.name : '<span class="stat">—</span>'}</div>`; }
      return `<h2>Season ${S.season} calendar</h2><div class="weeks">${h}</div>`;
    },
    finance() {
      const st = S.set, l = S.last, ev = l && l.event, sl = (id, nm, min, max, step, v, txt) => `<div class="ctl"><label>${nm}<b id="lbl_${id}">${txt}</b></label><input type="range" data-in="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
      return `<div class="cols"><div class="card"><h3>Race-day settings</h3>
        ${sl('ticket', 'Ticket price', 0.5, 2, 0.05, st.ticket, Math.round(st.ticket * 100) + '% of series price')}
        ${sl('conc', 'Concession prices', 0.6, 1.8, 0.05, st.conc, Math.round(st.conc * 100) + '%')}
        <div class="ctl"><label>Staffing</label><div class="row">${['Lean', 'Normal', 'Full'].map((n, i) => `<button data-a="staff" data-v="${i + 1}" class="${st.staff === i + 1 ? 'sel' : ''}">${n}</button>`).join('')}</div></div>
        ${sl('mkt', 'Marketing / week', 0, 100000, 500, st.mkt, M(st.mkt))}</div>
        <div class="card"><h3>Last week</h3>${l ? `<table>${ev ? `<tr><td>Tickets (${ev.attend.toLocaleString()} × $${ev.price})</td><td class="r pos">${M(ev.tickets)}</td></tr><tr><td>Concessions</td><td class="r pos">${M(ev.conc)}</td></tr>${ev.spons ? `<tr><td>Scoreboard sponsors</td><td class="r pos">${M(ev.spons)}</td></tr>` : ''}${ev.tv ? `<tr><td>TV / media</td><td class="r pos">${M(ev.tv)}</td></tr>` : ''}
          <tr><td>Sanction + purse</td><td class="r neg">-${M(ev.cost)}</td></tr><tr><td>Staffing</td><td class="r neg">-${M(ev.staff)}</td></tr><tr><td>Marketing</td><td class="r neg">-${M(ev.mkt)}</td></tr>` : '<tr><td colspan=2 class="stat">No event</td></tr>'}
          <tr><td>Upkeep</td><td class="r neg">-${M(l.upkeep)}</td></tr>${l.interest ? `<tr><td>Loan interest</td><td class="r neg">-${M(l.interest)}</td></tr>` : ''}</table>` : '<div class="stat">Nothing yet.</div>'}
        <h3>Loans</h3><div class="stat">Owed ${M(S.loan)} · 0.15%/week interest</div><div class="row" style="margin-top:4px"><button data-a="loan" data-v="250000">+ $250K</button><button data-a="loan" data-v="1000000">+ $1M</button><button data-a="repay" ${S.loan && S.cash > 0 ? '' : 'disabled'}>Repay</button></div></div></div>`;
    },
    menu() {
      return `<div class="cols"><div class="card"><h3>Stock Car Manager</h3><div class="row"><button class="pri home" data-a="home">◀ TEAM HQ · MAIN MENU</button></div><small class="stat" style="white-space:normal">Your team career and this track are saved separately.</small><h3>Save</h3><div class="row"><button class="go" data-a="save">💾 Save now</button><button data-a="export">Export code</button><button data-a="import">Import code</button></div>
        <textarea id="code" placeholder="Export code appears here — or paste one and press Import"></textarea>
        <div class="row" style="margin-top:6px"><button data-a="tutorial">Replay tutorial</button><button class="clay" data-a="newgame">New game</button></div><div id="menuMsg" class="stat"></div></div>
        <div class="card"><h3>Style (preview)</h3><div class="row">${Object.entries(Track.THEMES).map(([id, th]) => `<button data-a="theme" data-v="${id}" class="${Track.theme === id ? 'sel' : ''}">${th.name}</button>`).join('')}</div></div>
        <div class="card"><h3>Track Owner v${VERSION}</h3>${CHANGELOG.map(c => `<div class="stat">${c}</div>`).join('')}<p class="stat">Series names are real for flavor; drivers are made up. Not affiliated with any sanctioning body.</p></div></div>`;
    }
  };
  function reqTags(c) {
    const q = c.req, r = Sim.ratings(S), len = r.geo.length, tags = [];
    if (q.seats) tags.push([SEATS[S.fac.seats] >= q.seats, q.seats.toLocaleString() + ' seats']);
    ['lights', 'safety', 'pits'].forEach(k => q[k] && tags.push([S.fac[k] >= q[k], FACILITIES[k].name + ' Lv' + q[k]]));
    if (q.fac) tags.push([r.facilities >= q.fac, 'Facilities ' + q.fac]);
    if (q.prestige) tags.push([S.prestige >= q.prestige, 'Prestige ' + q.prestige]);
    if (q.rating) tags.push([r.overall >= q.rating, 'Rating ' + q.rating]);
    if (q.minLen) tags.push([len >= q.minLen, '≥' + q.minLen + ' mi']);
    if (q.maxLen) tags.push([len <= q.maxLen, '≤' + q.maxLen + ' mi']);
    return tags.map(([ok, t]) => `<span class="tag ${ok ? 'ok' : 'bad'}">${t}</span>`).join('');
  }
  function queueHTML(compact) {
    if (!S.projects.length) return '<div class="stat">No construction. Start a facility upgrade or reshape the track.</div>';
    const tl = Sim.timeline(S);
    return tl.map(({ p, start }, i) => { const active = start <= Sim.absWeek(S), pct = Math.round((p.weeks - p.left) / p.weeks * 100);
      return `<div class="proj ${p.mode}"><div class="pt"><b>${p.mode === 'closed' ? '🚧 ' : '🏗️ '}${p.name}</b><span class="stat">${active ? p.left + ' wk left' : 'waiting for crew · ' + p.left + ' wk'}</span></div>
        <div class="row" style="flex-wrap:nowrap"><div class="meter" style="flex:1"><i style="width:${pct}%"></i></div>${!compact && !active ? `<button data-a="cancelProj" data-v="${p.id}" title="Cancel and refund">✕</button>` : ''}</div>
        ${compact ? '' : `<small class="stat">${p.mode === 'closed' ? 'Track CLOSED — no races' : 'Open at 75% seating'} · paid ${M(p.cost)}</small>`}</div>`; }).join('');
  }
  function convertHTML() {
    const out = Object.keys(UNLOCKS).map(id => Sim.convertPlan(S, id)).filter(Boolean);
    if (!out.length) return '<div class="stat">No conversions from this track type.</div>';
    return out.map(pl => { const ok = !pl.why.length;
      return `<div class="row lock" style="justify-content:space-between;flex-wrap:nowrap"><div><b>${ok ? '' : '🔒 '}${CATEGORIES[pl.cat].name}</b><br><small class="stat">${UNLOCKS[pl.cat].desc} · ${M(pl.cost)} · ${pl.weeks} wk</small><div>${ok ? '' : pl.why.map(w => `<span class="tag bad">${w}</span>`).join('')}</div></div>
        <button ${ok ? `class="clay" data-a="convert" data-v="${pl.cat}"` : 'disabled'}>${ok ? 'Plan' : 'Locked'}</button></div>`; }).join('');
  }
  function closedNote() {
    const ws = Sim.weekStatus(S), base = (S.season - 1) * SEASON_WEEKS, cl = [];
    for (let w = S.week; w <= SEASON_WEEKS; w++) if (ws[base + w] === 'closed') cl.push(w);
    return cl.length ? `<div class="tag bad" style="margin-top:4px">🚧 Track closed weeks ${cl[0]}–${cl[cl.length - 1]}: events in those weeks will be missed.</div>` : '';
  }
  let pending = null;
  function confirmPlan(pl) {
    pending = pl; const im = Sim.impact(S, pl), wk = x => `S${x.season} W${x.week}`, short = S.cash < pl.cost;
    modal(`<h2>Construction plan</h2><div class="cols"><div><table>
      <tr><td>Project</td><td class="r"><b>${pl.name}</b></td></tr>${(pl.parts || []).map(([n, w]) => `<tr><td class="stat">· ${n}</td><td class="r">${w} wk</td></tr>`).join('')}
      <tr><td>Cost</td><td class="r ${short ? 'neg' : ''}"><b>${M(pl.cost)}</b></td></tr><tr><td>Duration</td><td class="r"><b>${pl.weeks} weeks</b></td></tr>
      <tr><td>Schedule</td><td class="r">${wk(im.start)} → ${wk(im.end)}${im.waits ? ' (after queue)' : ''}</td></tr></table>
      <div class="warn">⚠ Track CLOSED for the whole build — no races, no ticket income.${im.intoNext ? ' Runs into next season: local shows then are missed too.' : ''}</div></div>
      <div><h3>Booked events hit</h3>${im.hits.length ? `<table>${im.hits.map(h => `<tr><td>W${h.week} ${h.name}</td><td class="r neg">${h.fine ? '-' + M(h.fine) + ' · ' : ''}-${h.dp} prest.</td></tr>`).join('')}
        <tr><th>Penalties</th><th class="r neg">${im.fine ? '-' + M(im.fine) + ' · ' : ''}-${im.dp} prestige</th></tr></table>` : '<div class="stat">No booked events in the closure.</div>'}
        ${short ? `<div class="warn">Not enough cash (${M(S.cash)}).</div>` : ''}</div></div>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button data-a="close">Cancel</button><button class="go" data-a="confirmPlan" ${short ? 'disabled' : ''}>✔ Confirm & start</button></div>`, 'plan');
  }
  function edStats(r, cost, okLen) {
    return `<b>${r.geo.length.toFixed(2)} mi</b> · ${r.geo.turns} turns · Race Quality <b>${r.surface}</b> · Safety <b>${r.safety}</b> · Cost <b class="${S.cash >= cost ? 'pos' : 'neg'}">${M(cost)}</b> · Build <b>${Sim.reshapePlan(S, draft).weeks} wk</b> closed${okLen ? '' : ' · <span class="neg">length out of range</span>'}`;
  }
  function render() {
    $('#app').classList.toggle('norail', !S || screen === 'new');
    $('#top').innerHTML = topbar(); $('#rail').innerHTML = rail(); $('#main').innerHTML = screens[screen]();
    requestAnimationFrame(after);
  }
  function after() {
    if (screen === 'new') { const st = STARTER, t = { cat: st.cat, kind: 'oval', name: st.name, shape: st.shape, length: st.length, banking: st.banking, width: st.width, surface: st.surface }; const cv = $('#startCv'); if (cv) Track.draw(cv, t, Track.geometry(t), { fac: st.fac }); }
    if (screen === 'track') Track.draw($('#trackCv'), S.track, Track.geometry(S.track), { fac: S.fac, projects: projView() });
    if (screen === 'history') document.querySelectorAll('canvas.hcv').forEach(cv => { const e = S.history[+cv.dataset.h]; if (e) Track.draw(cv, e.track, Track.geometry(e.track), { fac: e.fac, mini: true }); });
    if (screen === 'editor') drawEditor();
  }
  // construction queue for the track drawing: each project with whether a crew is on it
  function projView() { const now = Sim.absWeek(S); return Sim.timeline(S).map(({ p, start }) => Object.assign({}, p, { active: start <= now })); }
  function drawEditor() { const cv = $('#edCv'); if (cv) Track.draw(cv, draft, Track.geometry(draft), { points: draft.kind === 'spline', sel }); }
  function refreshEdStats() {
    const C = CATEGORIES[S.cat], r = Sim.ratings(S, draft), g = r.geo;
    $('#edStats').innerHTML = edStats(r, Sim.buildCost(S, draft), g.length >= C.len[0] - 1e-6 && g.length <= C.len[1] + 1e-6);
  }
  function modal(html, cls = '') { $('#modal').innerHTML = `<div class="box ${cls}">${html}</div>`; $('#modal').classList.remove('hidden'); }
  function closeModal() { if (stopAnim) { stopAnim(); stopAnim = null; } $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
  function toast(msg) { modal(`<div>${msg}</div><div class="row" style="margin-top:8px;justify-content:flex-end"><button class="pri" data-a="close">OK</button></div>`); }

  let lastEvent = null;
  function showResults(rep) {
    const e = rep.event; lastEvent = e;
    if (e.rainout) return toast(`🌧️ <b>${e.name}</b> was rained out. You still paid ${M(e.cost)} of the purse and ${M(e.staff + e.mkt)} staff/marketing.${(S.fac.drain || 0) < 3 ? ' Better drainage cuts rainouts.' : ''}${extraNews(rep)}`);
    modal(`<div class="row" style="justify-content:space-between"><h2 style="margin:0">🏁 ${e.name}</h2><div class="row"><button class="clay" data-a="watch">▶ Watch race</button><button class="pri" data-a="close">Continue</button></div></div>
      <div class="cols" style="margin-top:6px"><div><table class="res"><tr><th>Pos</th><th>#</th><th>Driver</th><th class="r">Laps</th><th></th></tr>
      ${e.results.slice(0, 10).map(x => `<tr><td>${x.pos}</td><td><span class="dot" style="color:${x.color}">●</span>${x.num}</td><td>${x.name}</td><td class="r">${x.laps}</td><td class="stat">${x.status}</td></tr>`).join('')}</table>
      <small class="stat">Margin ${e.margin}s · ${e.cautions} cautions · ${e.leadChanges} lead changes · ${e.field.length} starters</small></div>
      <div><table><tr><td>Attendance${e.partial ? ' 🚧' : ''}</td><td class="r">${e.attend.toLocaleString()} / ${e.seats.toLocaleString()}</td></tr><tr><td>Tickets</td><td class="r pos">${M(e.tickets)}</td></tr><tr><td>Concessions</td><td class="r pos">${M(e.conc)}</td></tr>
      ${e.spons ? `<tr><td>Sponsors</td><td class="r pos">${M(e.spons)}</td></tr>` : ''}${e.tv ? `<tr><td>TV / media</td><td class="r pos">${M(e.tv)}</td></tr>` : ''}<tr><td>Sanction + purse</td><td class="r neg">-${M(e.cost)}</td></tr><tr><td>Staff + marketing</td><td class="r neg">-${M(e.staff + e.mkt)}</td></tr>
      <tr><th>Event net</th><th class="r ${e.net >= 0 ? 'pos' : 'neg'}">${M(e.net)}</th></tr><tr><td>Fan satisfaction</td><td class="r">${e.sat}</td></tr><tr><td>Prestige</td><td class="r ${e.dPrest >= 0 ? 'pos' : 'neg'}">${e.dPrest >= 0 ? '+' : ''}${e.dPrest}</td></tr></table></div></div>
      <div class="tblock"><div><i>TITLE</i>RACE RESULTS — ${e.name}</div><div><i>TRACK</i>${S.track.name}</div><div><i>DATE</i>S${e.season} · W${e.week}</div><div><i>DWG NO.</i>TO-R${String(e.season).padStart(2, '0')}${String(e.week).padStart(2, '0')}</div><div><i>SHEET</i>1 / 1</div></div>`, 'results');
  }
  function watch() {
    const e = lastEvent, order = e.results.map(x => x.idx);
    modal(`<div class="watch"><div class="row" style="justify-content:space-between"><h3 id="watchInfo">Green flag!</h3><button class="pri" data-a="close">Skip / Close</button></div><canvas id="watchCv"></canvas><div class="tblock"><div><i>TITLE</i>RACE VIEW — ${e.name}</div><div><i>TRACK</i>${S.track.name}</div><div><i>LAPS</i>${e.laps}</div><div><i>FIELD</i>${e.field.length} CARS</div><div><i>SHEET</i>2 / 2</div></div></div>`, 'watchbox');
    requestAnimationFrame(() => {
      stopAnim = Track.animate($('#watchCv'), S.track, Track.geometry(S.track), e.field, order, e.laps,
        (lap, li) => { const el = $('#watchInfo'); if (el) el.textContent = `Lap ${lap}/${e.laps} · Leader #${e.field[li].num} ${e.field[li].name}`; },
        () => { const el = $('#watchInfo'); if (el) el.textContent = `🏁 Checkered flag — #${e.results[0].num} ${e.results[0].name} wins!`; },
        { fac: S.fac, projects: projView(), night: S.fac.lights > 0 });
    });
  }
  const TUT = [
    ['Welcome, owner!', 'You just bought a small dirt bullring. Fill the stands, keep it safe, and grow it — season by season — into a track the big series want.'],
    ['Track Rating', 'HQ shows your rating: Safety, Facilities, Capacity, Race Quality and Prestige. Higher ratings unlock bigger contracts.'],
    ['Building takes time', 'On the Track tab, every upgrade and reshape is a construction project measured in weeks. Reshaping closes the track; facility work runs at reduced capacity. A second crew builds two things at once.'],
    ['Contracts', 'Sign a Local contract first — it is instant. Regional and national series need a bid; your chance depends on prestige and rating.'],
    ['Race week', 'Set ticket prices, staffing and marketing in Finance, then press NEXT WEEK. Happy fans raise prestige. Good luck!']];
  const extraNews = rep => `${rep.done && rep.done.length ? '<br>✔ Finished: ' + rep.done.join(', ') + '.' : ''}${rep.seasonEnd ? '<br><b>New season!</b> Bid on series again.' : ''}`;
  function tutorial() { if (!S || S.tut >= TUT.length) return; const [h, b] = TUT[S.tut];
    modal(`<h2>${h}</h2><p>${b}</p><div class="row" style="justify-content:space-between"><small class="stat">${S.tut + 1}/${TUT.length}</small><div class="row"><button data-a="tutSkip">Skip</button><button class="pri" data-a="tutNext">Next</button></div></div>`, 'tut'); }

  function act(a, v) {
    switch (a) {
      case 'nav': screen = v; render(); $('#main').scrollTop = 0; return;
      case 'home': save(); location.href = '../'; return;
      case 'continue': S = load(); screen = 'hq'; break;
      case 'start': S = Sim.newState(); screen = 'hq'; save(); render(); tutorial(); return;
      case 'next': { const rep = Sim.nextWeek(S); save(); render(); if (rep.event) showResults(rep);
        else toast(`${rep.missed ? `🚧 <b>Missed ${rep.missed.name}</b> — track closed. ${rep.missed.fine ? 'Breach fee ' + M(rep.missed.fine) + ', ' : ''}prestige -${rep.missed.dp}.` : `Week ${rep.week} done. No event.`} Upkeep ${M(rep.upkeep)}${rep.interest ? ', interest ' + M(rep.interest) : ''}.${extraNews(rep)}`); return; }
      case 'edit': draft = JSON.parse(JSON.stringify(S.track)); sel = -1; screen = 'editor'; break;
      case 'cancelEdit': screen = 'track'; break;
      case 'shape': draft.shape = v; break;
      case 'surf': draft.surface = v; break;
      case 'addpt': { const p = draft.points; let bi = 0, bd = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > bd) { bd = d; bi = i; } });
        const a2 = p[bi], b2 = p[(bi + 1) % p.length]; p.splice(bi + 1, 0, [(a2[0] + b2[0]) / 2 + 4, (a2[1] + b2[1]) / 2 + 4]); sel = bi + 1; break; }
      case 'delpt': if (sel >= 0 && draft.points.length > 5) { draft.points.splice(sel, 1); sel = -1; } break;
      case 'saveTrack': { const C = CATEGORIES[S.cat], g = Track.geometry(draft), pl = Sim.reshapePlan(S, draft);
        if (g.length < C.len[0] - 1e-6 || g.length > C.len[1] + 1e-6) return toast(`Length must be ${C.len[0]}–${C.len[1]} mi for a ${C.name}.`);
        if (!pl.weeks) { S.track.name = draft.name; screen = 'track'; save(); break; }
        return confirmPlan(pl); }
      case 'convert': return confirmPlan(Sim.convertPlan(S, v));
      case 'confirmPlan': { if (!Sim.start(S, pending)) return toast('Could not start that project.'); pending = null; closeModal(); screen = 'track'; save(); break; }
      case 'cancelProj': Sim.cancel(S, +v); save(); break;
      case 'crew': Sim.hireCrew(S); save(); break;
      case 'up': if (!Sim.startFac(S, v)) return toast('Not enough cash.'); save(); break;
      case 'accept': Sim.accept(S, v); save(); break;
      case 'bid': { const r = Sim.bid(S, v); save(); render(); if (r.ok) toast(r.won ? `🏆 Bid won (${r.ch}% chance)! Check your calendar.` : `Bid lost (${r.ch}% chance). Try again in 2 weeks.`); return; }
      case 'staff': S.set.staff = +v; save(); break;
      case 'loan': S.loan += +v; S.cash += +v; save(); break;
      case 'repay': { const p = Math.min(S.loan, Math.max(0, S.cash)); S.loan -= p; S.cash -= p; save(); break; }
      case 'theme': applyTheme(Track.setTheme(v)); break;
      case 'save': save(); render(); $('#menuMsg').textContent = 'Saved.'; return;
      case 'export': render(); $('#code').value = exportCode(); $('#code').select(); return;
      case 'import': try { S = importCode($('#code').value); save(); screen = 'hq'; } catch (e) { $('#menuMsg').textContent = 'That code did not work.'; return; } break;
      case 'newgame': if (!confirm('Start a new game? Your current save will be replaced.')) return; localStorage.removeItem(KEY); S = null; screen = 'new'; break;
      case 'tutorial': S.tut = 0; render(); tutorial(); return;
      case 'tutNext': S.tut++; save(); closeModal(); tutorial(); return;
      case 'tutSkip': S.tut = TUT.length; save(); closeModal(); return;
      case 'close': closeModal(); return;
      case 'watch': watch(); return;
    }
    render();
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a, b.dataset.v); });
  document.addEventListener('input', e => {
    const k = e.target.dataset.in; if (!k) return; const v = e.target.value, lbl = $('#lbl_' + k);
    if (screen === 'editor') {
      if (k === 'name') { draft.name = v.slice(0, 40) || 'My Track'; return; }
      draft[k] = +v; if (lbl) lbl.textContent = v + { length: ' mi', banking: '°', width: ' ft', mpu: ' mi/u' }[k];
      drawEditor(); refreshEdStats(); return;
    }
    if (screen === 'finance') { S.set[k] = +v; if (lbl) lbl.textContent = k === 'mkt' ? M(+v) : Math.round(v * 100) + '%' + (k === 'ticket' ? ' of series price' : ''); save(); }
  });
  // drag editor points
  let drag = -1;
  document.addEventListener('pointerdown', e => {
    if (e.target.id !== 'edCv' || draft.kind !== 'spline') return;
    const [x, y, s] = Track.toMap(e.target, e); let best = -1, bd = 26 / s;
    draft.points.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } });
    drag = best; sel = best; e.target.setPointerCapture(e.pointerId); drawEditor();
    const del = document.querySelector('[data-a=delpt]'); if (del) del.disabled = sel < 0 || draft.points.length <= 5;
  });
  document.addEventListener('pointermove', e => { if (drag < 0 || e.target.id !== 'edCv') return; const [x, y] = Track.toMap(e.target, e);
    draft.points[drag] = [Sim.clamp(x, 4, 196), Sim.clamp(y, 4, 96)]; drawEditor(); refreshEdStats(); });
  document.addEventListener('pointerup', () => { drag = -1; });
  window.addEventListener('resize', () => requestAnimationFrame(after));
  function applyTheme(id) { document.body.className = document.body.className.replace(/\bth-\S+/g, '').trim(); if (id !== 'classic') document.body.classList.add('th-' + id); }
  // boot
  applyTheme(Track.theme);
  S = load(); screen = S ? 'hq' : 'new'; render(); if (S) tutorial();
  window.TO = { get S() { return S; }, act, save };
})();
