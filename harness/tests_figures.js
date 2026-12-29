/* V43.14: can the figures be relied on? Everything is worked out a second time by recalc.js, from the raw
   SharePoint lists and the written rules (no tracker code), and compared: every pupil in every subject at every
   drop, the pages' headline figures, and the pupils each figure opens. Then again for awkward made-up schools.
   Run: TRACKER_DIR=../out/current node tests_figures.js [seed,seed] */
"use strict";
process.env.TZ = process.env.TZ || "Europe/London";
const E = require("./env"), L = E.L, recalc = require("./recalc"), awkward = require("./awkward");
let fails = 0, checks = 0;
const eq = (a, b, what) => { checks++; const A = JSON.stringify(a), B = JSON.stringify(b); if(A !== B){ fails++; if(fails <= (+process.env.SHOW || 40)) console.log("  ✗ " + what + ": the page has " + A + ", the raw results give " + B); } };
const pct = (a, b) => b ? Math.round(a / b * 100) : null;
const rate = (v) => v == null ? "—" : (Math.round(v * 100) / 100).toFixed(2);

async function school(name, opts){
  const was = fails, site = await E.seededSite(opts), t = await E.openSlt(site.sp), R = recalc(site.sp.lists), D = R.lastDrop;
  const j = (code) => JSON.parse(t.ev(`(function(){ ${code} })()`));
  /* 1. every pupil, subject and drop */
  const app = j(`const idx = curIndex(), st = {}, m = {}; state.subjects.forEach(function(su){ orderedDataPoints().forEach(function(d){ subjectRows(su, d, idx).forEach(function(r){ st[r.p.id + "|" + su.id + "|" + d.id] = r.status; }); });
    state.pupils.forEach(function(p){ const x = subjectMetrics(p, su, idx); if(x.last){ const c = coreCell(p, su, idx); m[p.id + "|" + su.id] = {behind:x.behindNow, gap:x.gapChange, here:x.rmsRate, before:x.preRate, likely:c.likely == null ? null : (c.likely === "U" ? 0 : +c.likely)}; } }); });
    return JSON.stringify({st:st, m:m});`);
  const S = {}, M = {};
  R.pupils.forEach((p) => R.subjects.forEach((s) => {
    R.drops.forEach((d) => { const v = R.status(p, s, d); if(v) S[p.id + "|" + s.id + "|" + d.id] = v; eq(app.st[p.id + "|" + s.id + "|" + d.id] || null, v || null, [p.id, "Year " + p.year, s.name, d.name].join(" ")); });
    const a = app.m[p.id + "|" + s.id], b = M[p.id + "|" + s.id] = R.measure(p, s); eq(!!a, !!b, "has results " + p.id + s.name);
    if(a && b) ["behind", "gap", "here", "before", "likely"].forEach((k) => { const x = a[k] == null ? null : a[k], y = b[k] == null ? null : b[k]; checks++; if((x == null) !== (y == null) || (x != null && Math.abs(x - y) > 0.004)) eq(x, y, k + " " + [p.id, "Year " + p.year, s.name].join(" ")); });
  }));
  const at = (d, s) => R.pupils.map((p) => ({p, st:S[p.id + "|" + s.id + "|" + d.id]})).filter((x) => R.JUDGED.includes(x.st));
  const on = (l) => l.filter((x) => x.st === "ahead" || x.st === "ontrack").length;
  const share = (d) => { const l = [].concat(...R.subjects.map((s) => at(d, s))); return {on:on(l), n:l.length, pct:pct(on(l), l.length)}; };
  const now = share(D);
  /* 2. Home */
  t.ev(`switchTab("dashboard"); heroRev = -1; renderHomeHero()`); await L.until(() => t.ev(`!!document.querySelector("#homeHero .homeband")`), 20000);
  const home = t.ev(`document.querySelector("#homeHero .homeband").textContent`);
  eq(home.includes(now.on + " of " + now.n + " pupil-subjects"), true, "Home on track " + now.on + " of " + now.n);
  eq(home.includes(now.pct + "% on track this year"), true, "Home headline " + now.pct + "%");
  const att = j(`const f = {}, s = pupilSummaries(buildFlagRows()); return JSON.stringify({rows:buildFlagRows().map(function(x){ return x.pupil.id + x.assessment.id + x.eval.status.replace("na", "none") + (x.cmp.status === "decline" ? " down" : ""); }).sort(), pri:Object.keys(s).filter(function(k){ return s[k].priority; }).sort(), list:attentionList.map(function(x){ return x.p.id; }).sort()});`);
  const mine = R.tests.map((x) => x.pid + x.a + x.st + (x.drop ? " down" : "")).sort(); eq(att.rows.length, mine.length, "test results"); mine.forEach((x, i) => eq(att.rows[i], x, "test status")); eq(att.pri, R.priority.slice().sort(), "priority pupils");
  const need = R.pupils.filter((p) => R.priority.includes(p.id) || R.subjects.filter((s) => S[p.id + "|" + s.id + "|" + D.id] === "well").length >= 2).map((p) => p.id).sort(); eq(att.list, need, "who needs attention"); eq(home.includes("Need attention"), true, "Home tile"); eq(t.ev(`[].filter.call(document.querySelectorAll("#homeHero .kpi"), function(k){ return /Need attention/.test(k.textContent); })[0].querySelector(".kpin").textContent`), String(need.length), "Home need attention");
  const ED = R.drops.filter((d) => d.date <= new Date().toISOString().slice(0, 10) && R.ayOf(d.date) === R.now).pop();
  let done = 0; R.pupils.forEach((p) => R.subjects.forEach((s) => { if(R.entered(p, s, ED)) done++; }));
  eq(home.includes(done + " of " + R.pupils.length * R.subjects.length), true, "Home entered " + done);
  const avg = (p, k, subs) => R.mean(subs.map((s) => M[p.id + "|" + s.id]).filter((m) => m && m[k] != null).map((m) => m[k]));
  /* the pace here is every pupil's, over all their subjects; before joining is set beside the pace here in the same subjects */
  const PP = {}; R.pupils.forEach((p) => { PP[p.id] = R.pupilPace(p); }); const r3 = (v) => v == null ? null : Math.round(v * 1000) / 1000;
  const appPace = j(`const o = {}, idx = curIndex(); state.pupils.forEach(function(p){ const m = pupilMetrics(p, idx); o[p.id] = [m.rmsRate, m.rmsPair != null ? m.preRate : null, m.rmsPair]; }); return JSON.stringify(o);`);
  R.pupils.forEach((p) => eq(appPace[p.id].map(r3), [PP[p.id].here, PP[p.id].before, PP[p.id].beside].map(r3), "pace here, before joining and here in the same subjects, " + p.id));
  const pairs = R.pupils.map((p) => PP[p.id]).filter((x) => x.before != null).map((x) => ({b:x.before, h:x.beside}));
  eq(home.includes((pairs.length === 1 ? "1 pupil" : pairs.length + " pupils") + " compared: before joining " + rate(R.mean(pairs.map((x) => x.b))) + " (estimated), here " + rate(R.mean(pairs.map((x) => x.h)))), !!pairs.length, "Home says how many pupils are compared");
  eq(home.includes("before joining " + rate(R.mean(pairs.map((x) => x.b)))), true, "Home pace before joining " + rate(R.mean(pairs.map((x) => x.b))) + " (same pupils and subjects both sides)");
  const hereAll = R.mean(R.pupils.map((p) => PP[p.id].here).filter((v) => v != null)); eq(home.includes(rate(hereAll) + " levels/yr"), true, "Home pace here " + rate(hereAll));
  /* 3. Subjects: the pupils behind each colour */
  const lists = (host) => j(`return JSON.stringify([].map.call(document.querySelectorAll(${JSON.stringify(host + " [data-who]")}), function(b){ const W = WHO[b.getAttribute("data-who")]; return {t:W.title, n:W.list.length, u:Object.keys(W.list.reduce(function(m, x){ m[x.p.id] = 1; return m; }, {})).length, ids:W.list.map(function(x){ return x.p.id; }).sort(), st:W.list.map(function(x){ return x.r ? x.r.status : null; }), text:b.textContent.trim(), sum:W.list.reduce(function(n, x){ return n + (parseInt(x.v, 10) || 0); }, 0)}; }))`);
  const WORD = {"well behind":"well", behind:"behind", "on track":"ontrack", ahead:"ahead"};
  t.ev(`curSubject = ""; switchTab("cur")`);
  const cur = lists("#tab-cur");
  R.subjects.forEach((s) => { const l = at(D, s); if(!l.length) return;
    Object.keys(WORD).forEach((w) => { const ids = l.filter((x) => x.st === WORD[w]).map((x) => x.p.id).sort(); if(!ids.length) return; const f = cur.find((x) => x.t === s.name + ": " + ids.length + " " + w); eq(f ? f.ids : "no list", ids, "Subjects " + s.name + " " + w); });
    const p = pct(on(l), l.length); eq(!!cur.find((x) => x.t === s.name + ": " + p + "% on track"), true, "Subjects " + s.name + " " + p + "%"); });
  /* 4. every list opened from the three pages: the figure in its title is what it holds, nobody twice */
  const honest = (page, ls) => ls.forEach((x) => {
    eq(x.u, x.n, page + ": nobody listed twice in " + x.t);
    let m = /: (\d+) (well behind|behind|on track|ahead)$/.exec(x.t); if(m) eq(x.n, +m[1], page + ": " + x.t);
    m = /(\d+)% on track(, (\d+) pupils?)?$/.exec(x.t); if(m && x.st.every(Boolean)) eq(pct(x.st.filter((s) => s === "ahead" || s === "ontrack").length, x.n), +m[1], page + ": " + x.t);
    m = /: (\d+) results? (well behind|behind|on track|ahead)$/.exec(x.t); if(m) eq(x.sum, +m[1], page + ": " + x.t + " (each pupil's subjects add up)");
    m = /^(\d+) (newly well behind|still to enter)/.exec(x.t); if(m) eq(x.sum || x.n, +m[1], page + ": " + x.t);
    m = /, (\d+) pupils?$/.exec(x.t); if(m) eq(x.n, +m[1], page + ": " + x.t);
    m = /: (\d+) across (\d+) pupils?$/.exec(x.t); if(m){ eq([x.sum, x.n], [+m[1], +m[2]], page + ": " + x.t); return; }
    if(/^\d+$/.test(x.text) && !/: \d+ results?( (well )?behind)?$/.test(x.t) && !/^\d+ (results?|still to enter) /.test(x.t) && !/changed since/.test(x.t)) eq(x.n, +x.text, page + ": " + x.t + " shows " + x.text);
    m = /^(\d+) of \d+/.exec(x.text); if(m && !/GCSE against target|likely GCSE/i.test(x.t)) eq([+m[1], +(/of (\d+)/.exec(x.text)[1])].includes(x.n), true, page + ": " + x.t + " shows " + x.text + ", lists " + x.n);
  });
  honest("Subjects", cur);
  t.ev(`switchTab("dashboard"); heroRev = -1; drawHomeHero(); drawGlance(); switchTab("entryprog")`); const hl = lists("#tab-dashboard"); eq(hl.length > 20, true, "Home opens lists"); honest("Home", hl);
  /* 5. Subject dashboard, every subject */
  for(const s of R.subjects){ const l = at(D, s); if(!l.length) continue;
    t.ev(`sdSubject = ${JSON.stringify(s.id)}; switchTab("subjdash"); renderSubjDash()`);
    const dNow = t.ev(`(document.getElementById("sdDrop") || {}).value`), d = R.drops.find((x) => x.id === dNow) || D, k = at(d, s), body = t.ev(`document.getElementById("sdBody").textContent`);
    eq(body.includes(pct(on(k), k.length) + "%"), true, "Subject dashboard " + s.name + " " + pct(on(k), k.length) + "%");
    const e = R.pupils.filter((p) => R.entered(p, s, d)).length; eq(body.includes(e + " of " + R.pupils.length), true, "Subject dashboard " + s.name + " entered " + e);
    honest("Subject dashboard " + s.name, lists("#tab-subjdash")); }
  /* 6. Core subjects */
  t.ev(`coreYear = ""; corePw = ""; switchTab("core")`);
  const core = t.ev(`document.getElementById("tab-core").textContent`), three = R.subjects.filter((s) => /^(English|Maths|Science)$/.test(s.name));
  three.forEach((s) => { const g = R.pupils.map((p) => M[p.id + "|" + s.id]).filter((m) => m && m.likely != null); eq(core.includes(pct(g.filter((m) => m.likely >= 4).length, g.length) + "%" + s.name + " likely GCSE 4+"), true, "Core " + s.name + " likely 4+ " + pct(g.filter((m) => m.likely >= 4).length, g.length) + "%"); });
  honest("Core subjects", lists("#tab-core"));
  /* 7. Before and after joining, core subjects: same subjects both sides */
  t.ev(`rmsYear = ""; rmsPw = ""; rmsSub = "core"; switchTab("rms")`);
  const bv = R.pupils.map((p) => { const ms = three.map((s) => M[p.id + "|" + s.id]).filter((m) => m && m.here != null && m.before != null); return ms.length ? {b:R.mean(ms.map((m) => m.before)), h:R.mean(ms.map((m) => m.here))} : null; }).filter(Boolean);
  const rs = t.ev(`document.querySelector("#rmsBody .panel").textContent`);
  if(bv.length){ eq(rs.includes(rate(R.mean(bv.map((x) => x.b))) + " before they joined"), true, "Before joining " + rate(R.mean(bv.map((x) => x.b))) + ", page: " + rs.slice(0, 40)); eq(rs.includes("Pupils move " + rate(R.mean(bv.map((x) => x.h))) + " levels a year"), true, "Since joining " + rate(R.mean(bv.map((x) => x.h))));
    eq(rs.includes(bv.filter((x) => x.h > x.b * 1.1).length + " of " + bv.length + " are moving faster here"), true, "Faster since joining " + bv.filter((x) => x.h > x.b * 1.1).length + " of " + bv.length); }
  honest("Before vs at", lists("#tab-rms"));
  /* 8. Governors report, every drop */
  for(const d of R.drops.slice(-6)){ const g = share(d); if(!g.n) continue; t.ev(`govDp = ${JSON.stringify(d.id)}; govYear = ""; switchTab("govrep"); renderGovReport()`); eq(t.ev(`document.querySelector("#govBody .stats").textContent`).includes(g.pct + "%Pupil-subjects on track (at least "), true, "Governors report " + d.name + " " + g.pct + "%"); }
  /* 9. the older pages: click each count and see that many open */
  t.ev(`switchTab("dashboard"); renderDashboard()`);
  const drill = j(`const out = []; const n = document.querySelectorAll("#tab-dashboard [data-drill]").length;
    for(let i = 0; i < n; i++){ const b = document.querySelectorAll("#tab-dashboard [data-drill]")[i]; const m = /^\\s*(\\d+)/.exec((b.querySelector(".n") || b).textContent); if(!m) continue; currentDrill = null; b.click(); out.push([+m[1], document.querySelectorAll("#dashDrill tbody tr").length, b.getAttribute("data-drill").slice(0, 90)]); } currentDrill = null; renderDrill(); return JSON.stringify(out);`);
  drill.forEach((x) => eq(x[1], x[0], "Home, tests: " + x[2]));
  t.ev(`switchTab("entryprog")`);
  j(`const out = []; document.querySelectorAll("#homeEntry [data-ep-miss]").forEach(function(b, i){ if(i % 9) return; const m = /^\\s*(\\d+) to enter/.exec(b.textContent); if(!m) return; b.click(); const dl = document.querySelector("#modalScrim, .modal, dialog[open]"); out.push([+m[1], document.querySelectorAll("#modalBody tbody tr").length]); closeModal(); }); return JSON.stringify(out);`).forEach((x) => eq(x[1], x[0], "Entry progress still to enter"));
  /* 10. AAA & progress: pathways, moves, and the figures for each */
  const A = j(`const idx = curIndex(), o = {at:{}, mv:{}, cur:{}, tests:{}}; state.pupils.forEach(function(p){ o.at[p.id] = orderedDataPoints().map(function(d){ return pathwayAt(p.id, d.date) || ""; }).concat([pathwayAt(p.id, currentAY().slice(0, 4) + "-09-01") || "", p.pathway || ""]); const s = pupilCurStats(p, idx); o.cur[p.id] = [s.judged, s.ahead + s.ontrack, s.well, s.gN, s.gOn]; });
    state.pathwayLogs.filter(isRealMove).forEach(function(l){ const c = rateAround(l.pupilId, l.ts, idx); o.mv[l.id] = {up:moveDir(l) === "up", before:c.before, after:c.after, n:c.n, t:summativeAround(byId(state.pupils, l.pupilId), l.ts)}; }); return JSON.stringify(o);`);
  R.pupils.forEach((p) => { eq(A.at[p.id], R.drops.map((d) => R.pathAt(p, d.date)).concat([R.pathAt(p, R.now + "-09-01"), R.pathNow[p.id]]), "pathway of " + p.id + " at each drop");
    const l = R.subjects.map((s) => S[p.id + "|" + s.id + "|" + D.id]).filter((x) => R.JUDGED.includes(x)), g = R.subjects.map((s) => R.gcseAt(p, s, D)).filter((x) => x && R.JUDGED.includes(x.k)).map((x) => x.k), good = (x) => x.filter((y) => y === "ahead" || y === "ontrack").length;
    eq(A.cur[p.id], [l.length, good(l), l.filter((x) => x === "well").length, g.length, good(g)], "AAA & progress, Year " + p.year + " " + p.id + " (judged, on track, well behind, GCSE judged, GCSE on track)"); });
  eq(Object.keys(A.mv).sort(), R.moves.map((x) => x.id).sort(), "pathway moves");
  R.moves.forEach((x) => { const a = A.mv[x.id] || {}, p = R.pupils.find((q) => q.id === x.pid), b = R.around(p, x.d), z = (v) => v == null ? null : Math.round(v * 1000) / 1000; eq([a.up, z(a.before), z(a.after), a.n || 0], [x.up, z(b.before), z(b.after), b.n || 0], "move " + x.id + " " + x.d + " (up, before, since, subjects)"); eq(a.t, R.testsAround(p, x.d), "move " + x.id + " tests since"); });
  /* 11. Qualifications, at the last few drops */
  for(const d of R.drops.slice(-4)){
    const Q = j(`const dp = byId(state.settings.dataPoints, ${JSON.stringify(d.id)}), G = gcseQualData(dp, state.pupils), S = qualSummary(dp.id, state.pupils), c = {}; G.rows.forEach(function(r){ Object.keys(r.cells).forEach(function(s){ const x = r.cells[s]; c[r.p.id + "|" + s] = x.qual ? "qual" : x.key + (x.v == null ? "" : " " + x.v); }); }); return JSON.stringify({c:c, T:G.T, S:{live:S.live, pl:Object.keys(S.pupilsLive).length, on:S.ontrack, risk:S.atrisk, won:S.achievedAy, certs:S.certs, by:S.byQual.map(function(r){ return [r.q.id, r.on, r.by, r.achieved]; })}});`);
    const c = {}; R.pupils.forEach((p) => R.subjects.forEach((s) => { const x = R.gcseAt(p, s, d); if(x) c[p.id + "|" + s.id] = x.k + (x.v == null ? "" : " " + x.v); }));
    [...new Set(Object.keys(c).concat(Object.keys(Q.c)))].forEach((k) => eq(Q.c[k] || null, c[k] || null, "GCSE " + k + " at " + d.name));
    const v = Object.values(c), jd = v.map((x) => x.split(" ")[0]).filter((x) => R.JUDGED.includes(x)), gr = v.map((x) => x.split(" ")[1]).filter((x) => x != null).map(Number); eq([Q.T.judged, Q.T.ontrack, Q.T.graded, Q.T.g4], [jd.length, jd.filter((x) => x === "ahead" || x === "ontrack").length, gr.length, gr.filter((x) => x >= 4).length], "GCSE totals at " + d.name);
    const EM = R.subjects.filter((s) => /^(English|Maths)$/.test(s.name)), em = R.pupils.map((p) => EM.map((s) => c[p.id + "|" + s.id])).filter((x) => x.every((y) => y && / \d/.test(y))); eq([Q.T.em, Q.T.emOf], [em.filter((x) => x.every((y) => +y.split(" ")[1] >= 4)).length, em.length], "English and maths 4+ at " + d.name);
    const q = R.qualsAt(d), inn = q.filter((x) => x.st !== "withdrawn"), by = {}; q.forEach((x) => { const b = by[x.q] = by[x.q] || [x.q, 0, {}, 0]; if(x.st !== "withdrawn") b[1]++; b[2][x.st] = (b[2][x.st] || 0) + 1; if(x.st === "achieved") b[3]++; });
    const f = (k) => q.filter(k).length, norm = (l) => l.map((x) => [x[0], x[1], Object.keys(x[2]).sort().map((k) => k + x[2][k]).join(), x[3]]).sort();
    eq({live:Q.S.live, pl:Q.S.pl, on:Q.S.on, risk:Q.S.risk, won:Q.S.won, certs:Q.S.certs}, {live:f((x) => x.live), pl:new Set(inn.filter((x) => x.live).map((x) => x.p)).size, on:f((x) => x.st === "ontrack" || x.st === "entered"), risk:f((x) => x.st === "atrisk"), won:f((x) => x.won === R.ayOf(d.date)), certs:f((x) => x.st === "achieved" && !x.cert)}, "Qualification totals at " + d.name);
    eq(norm(Q.S.by), norm(Object.values(by).filter((x) => x[1])), "each qualification at " + d.name);
  }
  /* 12. the figures as the two pages show them, and the pupils each opens */
  t.ev(`progYear = ""; progPw = ""; switchTab("aaaprog"); document.querySelectorAll("#progBody details").forEach(function(d){ d.open = true; })`);
  const al = lists("#tab-aaaprog"), NAMES = {attain:"Attain", attune_learn:"Attune to Learn", attune_school:"Attune to School", attend:"Attend", "":"No pathway"}, find = (l, t) => l.find((x) => x.t === t);
  honest("AAA & progress", al);
  const P = (n, w) => n + " " + (n === 1 ? w : w + "s");
  Object.keys(NAMES).forEach((k) => { const ps = R.pupils.filter((p) => R.pathNow[p.id] === k), jd = [].concat(...ps.map((p) => R.subjects.map((s) => ({p:p.id, st:S[p.id + "|" + s.id + "|" + D.id]})))).filter((x) => R.JUDGED.includes(x.st)), N = NAMES[k] + ": "; if(!ps.length) return;
    eq((find(al, N + P(ps.length, "pupil")) || {}).ids, ps.map((p) => p.id).sort(), "AAA & progress: pupils on " + NAMES[k]);
    Object.keys(WORD).forEach((w) => { const l = jd.filter((x) => x.st === WORD[w]); if(l.length) eq((find(al, N + P(l.length, "result") + " " + w) || {}).ids, [...new Set(l.map((x) => x.p))].sort(), "AAA & progress: " + N + l.length + " " + w); });
    const hs = ps.map((p) => { return {p:p.id, v:PP[p.id].here}; }).filter((x) => x.v != null);
    if(hs.length) eq((find(al, N + rate(R.mean(hs.map((x) => x.v))) + " levels a year at Red Moor, " + P(hs.length, "pupil")) || {}).ids, hs.map((x) => x.p).sort(), "AAA & progress: " + N + "levels a year " + rate(R.mean(hs.map((x) => x.v))));
    const c = ps.filter((p) => R.tests.some((x) => x.pid === p.id && x.st === "concern")).map((p) => p.id).sort(), pr = ps.filter((p) => R.priority.includes(p.id)).map((p) => p.id).sort();
    if(c.length) eq((find(al, N + P(c.length, "pupil") + " with a summative concern") || {}).ids, c, "AAA & progress: " + N + "summative concerns"); if(pr.length) eq((find(al, N + P(pr.length, "priority pupil")) || {}).ids, pr, "AAA & progress: " + N + "priority pupils");
    const none = ps.filter((p) => !jd.some((x) => x.p === p.id)).map((p) => p.id).sort(); if(none.length) eq((find(al, N + "nothing to judge yet, " + P(none.length, "pupil")) || {}).ids, none, "AAA & progress: " + N + "nothing to judge"); });
  const st0 = R.now + "-09-01", go = R.pupils.map((p) => ({id:p.id, f:R.logs[p.id] ? R.pathAt(p, st0) : "", t:R.pathNow[p.id]})).filter((x) => x.f in R.RANK && x.t in R.RANK), upN = go.filter((x) => R.RANK[x.t] > R.RANK[x.f]).map((x) => x.id).sort(), dnN = go.filter((x) => R.RANK[x.t] < R.RANK[x.f]).map((x) => x.id).sort();
  if(upN.length) eq((find(al, "Moved towards Attain since September: " + P(upN.length, "pupil")) || {}).ids, upN, "moved towards Attain"); if(dnN.length) eq((find(al, "Moved away from Attain since September: " + P(dnN.length, "pupil")) || {}).ids, dnN, "moved away from Attain");
  const ab = j(`const D = aaaProgData(state.pupils, curIndex()), o = {t:{}, r:D.review.map(function(x){ return x.kind + x.p.id; }).sort()}; D.tests.forEach(function(x){ const c = o.t[x.a.id] = {}; Object.keys(x.cells).forEach(function(k){ const y = x.cells[k]; if(y.n) c[k] = [y.n, Math.round(y.sum * 10) / 10, y.conc]; }); }); return JSON.stringify(o);`);
  Object.keys(R.testsByPath).forEach((a) => Object.keys(R.testsByPath[a]).forEach((k) => { const c = R.testsByPath[a][k]; eq((ab.t[a] || {})[k], [c.n, Math.round(c.sum * 10) / 10, c.conc], "tests by pathway " + a + " " + k); }));
  const rev = []; R.pupils.forEach((p) => { const k = R.pathNow[p.id], l = R.subjects.map((s) => S[p.id + "|" + s.id + "|" + D.id]).filter((x) => R.JUDGED.includes(x)), bad = l.filter((x) => x === "behind" || x === "well").length, pr = R.priority.includes(p.id);
    const low = R.subjects.filter((s) => /^(English|Maths)$/.test(s.name)).some((s) => { const m = M[p.id + "|" + s.id]; return m && m.likely != null && m.likely < 4; });
    if(k === "attain" && ((l.length >= 2 && bad >= Math.max(2, l.length / 2)) || pr || low)) rev.push("down" + p.id);
    if(k && k !== "attain" && l.length >= 2 && (l.length - bad) / l.length >= .75 && !pr){ const g = R.gains(p); if(g == null || g.d * 3 >= -+R.set.curTolSteps - 1e-9) rev.push("up" + p.id); }
    const ac = (R.logs[p.id] || []).filter((x) => x.why === "academic_concern").pop(); if(ac && !R.anyAfter(p, ac.d)) rev.push("nodata" + p.id); });
  eq(ab.r, rev.sort(), "pathway and progress don't agree");
  t.ev(`switchTab("quals"); document.querySelectorAll("#qualsBody details").forEach(function(d){ d.open = true; })`);
  const ql = []; j(`return JSON.stringify([].map.call(document.querySelectorAll("#qualsBody .qln"), function(b){ return b.getAttribute("data-qlpick"); }));`).forEach((k) => { t.ev(`document.querySelector('.qln[data-qlpick="${k}"]').click()`); const l = lists("#tab-quals"); honest("Qualifications " + k, l); ql.push(...l);
    const sid = /^g:(.*)/.exec(k), q = /^q:(.*)/.exec(k), dq = R.drops.find((d) => d.id === t.ev(`document.getElementById("qlDrop").value`)), body = t.ev(`document.getElementById("qlOne").textContent`);
    if(sid){ const s = R.subjects.find((x) => x.id === sid[1]), l = R.pupils.map((p) => R.gcseAt(p, s, dq)).filter((x) => x && x.k !== "qual"), jd = l.filter((x) => R.JUDGED.includes(x.k)), g = l.filter((x) => x.v != null); if(jd.length) eq(body.includes(on(jd.map((x) => ({st:x.k}))) + " of " + jd.length + " judged"), true, "Qualifications " + s.name + " on track"); if(g.length) eq(body.includes(g.filter((x) => x.v >= 4).length + " of " + g.length + " at grade 4 or above"), true, "Qualifications " + s.name + " 4+"); }
    if(q){ const l = R.qualsAt(dq).filter((x) => x.q === q[1] && x.st !== "withdrawn"), good = l.filter((x) => /^(ontrack|entered|achieved)$/.test(x.st)).length, bad = l.filter((x) => /^(atrisk|notach)$/.test(x.st)).length; eq(body.includes("Pupil by pupil (" + l.length + ")"), true, "Qualifications " + q[1] + " pupils"); if(good + bad) eq(body.includes(good + " of " + (good + bad) + "."), true, "Qualifications " + q[1] + " on track"); } });
  /* 13. Curriculum: coverage, taught or not, and entered beside suggested */
  t.ev(`switchTab("fwcov")`);
  for(const f of Object.values(R.fws)){
    if(f.kind === "coverage"){ const T = R.taught(f), app = j(`const f = fwById(${JSON.stringify(f.id)}), o = {}; state.pupils.forEach(function(p){ const x = fwCovPupil(p, f); o[p.id] = [x.due, x.taught, x.overdue]; }); return JSON.stringify(o);`); R.pupils.forEach((p) => eq(app[p.id], T[p.id], f.name + " " + p.id + " (due, taught, overdue)"));
      t.ev(`fwcSel.fw = ${JSON.stringify(f.id)}; fwcSel.view = "cover"; fwcSel.year = ""; renderFwCov()`); const l = lists("#fwcBody"), od = R.pupils.filter((p) => T[p.id][2]); if(od.length) eq((find(l, f.name + ": overdue statements, " + P(od.length, "pupil")) || {}).ids, od.map((p) => p.id).sort(), "overdue pupils"); honest("Curriculum coverage", l); continue; }
    const C = R.cover(f), app = j(`const o = {}; fwCoverRows(fwById(${JSON.stringify(f.id)}), state.pupils).forEach(function(x){ if(x.pupils.length) x.rows.forEach(function(r){ o[r.s.id] = [r.n, r.assessed, r.secure, r.stale]; }); }); return JSON.stringify(o);`);
    [...new Set(Object.keys(C).concat(Object.keys(app)))].forEach((k) => eq(app[k] || null, C[k] || null, f.name + " " + k + " (working there, assessed, secure, to re-check)"));
    t.ev(`fwcSel.fw = ${JSON.stringify(f.id)}; fwcSel.view = "cover"; fwcSel.year = ""; renderFwCov()`); honest("Curriculum " + f.name, lists("#fwcBody")); }
  for(const d of R.drops.slice(-5)){ const Z = R.moderate(d), app = j(`fwcSel.drop = ${JSON.stringify(d.id)}; fwcSel.view = "mod"; fwcSel.only = false; renderFwCov(); const o = {}; fwModRows(state.pupils).forEach(function(r){ o[r.p.id + "|" + r.su.id] = r.flag + " " + (r.sg.none ? "" : r.sg.value); }); return JSON.stringify(o);`);
    [...new Set(Object.keys(Z).concat(Object.keys(app)))].forEach((k) => eq(app[k] || null, Z[k] || null, "entered beside suggested, " + k + " at " + d.name)); honest("Curriculum, entered beside suggested", lists("#fwcBody")); }
  /* 14. attendance and RPIs, for each pupil and as the governors report has them */
  const Y1 = R.now + "-" + String(R.now + 1).slice(2), Y0 = (R.now - 1) + "-" + String(R.now).slice(2), z1 = (v) => v == null ? null : Math.round(v * 1e6) / 1e6, aa = j(`const o = {}; state.pupils.forEach(function(p){ o[p.id] = ["${Y0}", "${Y1}"].map(function(y){ const a = pctxAttYear(p.id, y); return a ? a.v : null; }); }); return JSON.stringify(o);`);
  R.pupils.forEach((p) => eq(aa[p.id].map(z1), [z1(R.attend(p, Y0)), z1(R.attend(p, Y1))], "attendance of " + p.id));
  t.ev(`govDp = ${JSON.stringify(D.id)}; govYear = ""; switchTab("govrep"); renderGovReport()`); const gl = lists("#govBody"), att1 = R.pupils.map((p) => ({p:p.id, v:R.attend(p, Y1), n:R.holds(p, Y1, ["Autumn"])}));
  const have = att1.filter((x) => x.v != null), inv = att1.filter((x) => x.n > 0);
  eq([have.length > 20, inv.length > 3], [true, true], "the made-up school has attendance and RPIs");
  if(have.length){ const g = find(gl, "Attendance " + Y1 + " so far, " + P(have.length, "pupil")); eq([g && g.text, g && g.ids], [(Math.round(R.mean(have.map((x) => x.v)) * 10) / 10) + "%", have.map((x) => x.p).sort()], "Governors: attendance");
    const lw = have.filter((x) => x.v < 90).map((x) => x.p).sort(); if(lw.length) eq((find(gl, "Below 90% attendance, " + P(lw.length, "pupil")) || {}).ids, lw, "Governors: below 90%");
    [["95% or more", 95, 101], ["90 to 95%", 90, 95], ["80 to 90%", 80, 90], ["Below 80%", -1, 80]].forEach((b) => { const l = have.filter((x) => x.v >= b[1] && x.v < b[2]).map((x) => x.p).sort(); if(l.length) eq((find(gl, "Attendance " + b[0] + ", " + P(l.length, "pupil")) || {}).ids, l, "Governors: attendance " + b[0]); }); }
  if(inv.length) eq((find(gl, "RPIs " + Y1 + ": " + inv.reduce((n, x) => n + x.n, 0) + " across " + P(inv.length, "pupil")) || {}).ids, inv.map((x) => x.p).sort(), "Governors: RPIs");
  honest("Governors report", gl);
  R.subjects.forEach((s) => { const l = at(D, s), b = l.filter((x) => x.st === "behind").map((x) => x.p.id).sort(); if(b.length) eq((find(gl, s.name + ": " + b.length + " behind") || {}).ids, b, "Governors: " + s.name + " behind"); });
  /* 15. case studies: then and now, from joining and from a date */
  for(const from of ["", "2026-01-15"]){ const cf = j(`const o = {}; state.pupils.forEach(function(p){ const from = "${from}" || caseFrom(p), F = caseFacts(p, from), G = caseGapCore(p, F), s = {}, g = {}; F.subs.forEach(function(x){ if(x.steps != null) s[x.su.id] = x.steps; }); G.rows.forEach(function(x){ g[x.su.id] = Math.round(x.d * 1000) / 1000; }); o[p.id] = {from:from, att:F.attA ? [F.attA.r.num, F.attB.r.num] : null, rpi:F.rpiA ? [F.rpiA.r.num, F.rpiB.r.num] : null, sec:[F.secA, F.secZ], s:s, g:g}; }); return JSON.stringify(o);`);
    R.pupils.forEach((p) => { const a = cf[p.id], b = R.story(p, a.from); eq([a.att, a.rpi, a.sec], [b.att, b.rpi, b.sec], "case study " + p.id + " from " + a.from + " (attendance, RPIs, statements)"); R.subjects.forEach((s) => { eq(a.s[s.id] == null ? null : a.s[s.id], b.sub[s.id] == null ? null : b.sub[s.id], "case study " + p.id + " " + s.name + " steps from " + a.from); const x = a.g[s.id], y = b.gap[s.id]; if((x == null) !== (y == null) || (x != null && Math.abs(x - y) > 0.004)) eq(x == null ? null : x, y == null ? null : y, "case study " + p.id + " " + s.name + " gap to age from " + a.from); }); }); }
  /* 16. Compare and Missing results */
  t.ev(`cmpMode = "yg"; switchTab("compare"); cmpSel.yg.a = "ay:${Y1}"; renderCompare()`);
  const cl = lists("#cmpMain"), YR = R.yearOf(R.now); honest("Compare", cl);
  site.sp.lists.Assessments.filter((a) => a.IsActive !== false).forEach((a) => { const all = YR[a.Title]; [["", all]].concat([...new Set(all.map((x) => x.y))].map((y) => [y, all.filter((x) => x.y === y)])).forEach(([y, l]) => { ["concern", "secure"].forEach((k) => { const w = l.filter((x) => x.st === k), jd = l.filter((x) => x.st); if(!w.length) return; const g = find(cl, a.AssessmentName + (y === "" ? "" : ", Year " + y) + ", " + Y1 + ": " + k + ", " + P(w.length, "pupil")); eq([g && g.text, g && g.ids], [pct(w.length, jd.length) + "%", w.map((x) => x.p).sort()], "Compare: " + a.AssessmentName + " Year " + y + " " + k); }); }); });
  t.ev(`switchTab("gaps"); renderGaps()`); const ms = R.missing(), mt = Object.values(ms).reduce((n, x) => n + x, 0), gp = lists("#tab-gaps"); eq(t.ev(`document.querySelector("#gapStats .n").textContent`), String(mt), "Missing results"); if(mt) eq((find(gp, "Missing results: " + mt + " across " + P(Object.keys(ms).length, "pupil")) || {}).ids, Object.keys(ms).sort(), "Missing results: pupils"); honest("Missing results", gp);
  t.close();
  console.log((fails === was ? "ok   " : "FAIL ") + name + " (" + drill.length + " counts clicked)");
}
(async () => {
  const seeds = process.argv[2] ? process.argv[2].split(",").map(Number) : [0, 1, 2, 3];
  for(const s of seeds) await school(s ? "awkward school " + s : "ordinary school", s ? {model:awkward(s)} : {model:awkward.enrich(E.fixture.make(), 0)});
  console.log(checks + " figures and lists checked, " + fails + " differences"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
