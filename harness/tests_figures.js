/* V43.14: can the figures be relied on? Everything is worked out a second time by recalc.js, from the raw
   SharePoint lists and the written rules (no tracker code), and compared: every pupil in every subject at every
   drop, the pages' headline figures, and the pupils each figure opens. Then again for awkward made-up schools.
   Run: TRACKER_DIR=../out/current node tests_figures.js [seed,seed] */
"use strict";
process.env.TZ = process.env.TZ || "Europe/London";
const E = require("./env"), L = E.L, recalc = require("./recalc"), fixture = require("./fixture");
let fails = 0, checks = 0;
const eq = (a, b, what) => { checks++; const A = JSON.stringify(a), B = JSON.stringify(b); if(A !== B){ fails++; if(fails <= 40) console.log("  ✗ " + what + ": the page has " + A + ", the raw results give " + B); } };
const pct = (a, b) => b ? Math.round(a / b * 100) : null;
const rate = (v) => v == null ? "—" : (Math.round(v * 100) / 100).toFixed(2);

function awkward(seed){
  const m = fixture.make({seed, pupils:90}), r = (() => { let s = seed * 7919; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  m.pupils.forEach((p) => { if(r() < 0.1) p.dob = ""; });
  const sci = "su_science";
  m.curResults = m.curResults.filter((x) => r() > 0.12);                                  /* gaps */
  m.curResults.forEach((x) => { const y = r(); if(x.kind === "level"){ if(y < 0.04) x.value = "FLS" + (1 + Math.floor(r() * 10)); else if(y < 0.06) x.value = x.value[0]; } else if(x.kind === "predicted"){ if(y < 0.08) x.value = "U"; else if(y < 0.3) x.value = x.value + "EDS"[Math.floor(r() * 3)]; } });
  const last = m.settings.dataPoints[m.settings.dataPoints.length - 1].id;
  m.curResults.filter((x) => x.kind === "predicted" && r() < 0.05).forEach((x, i) => m.curResults.push({id:"xl_" + i, pupilId:x.pupilId, subjectId:x.subjectId, dataPointId:x.dataPointId, kind:"level", value:"5D"}));   /* an old level under a grade */
  m.pupils.filter((p) => p.year === 11).slice(0, 4).forEach((p) => m.curResults.push({id:"ac_" + p.id, pupilId:p.id, subjectId:"su_history", dataPointId:last, kind:"actual", value:"5"}));
  if(seed % 2) m.results = m.results.filter((x) => x.dataPointId !== last);                /* levels in, tests not yet */
  if(seed % 3 === 0){ m.settings.cur.ks4Rate = 0.5; m.settings.cur.tolSteps = 1; m.settings.cur.rate = 1; }
  m.assessments.push({id:"as_sas", name:"Made-up SAS", subject:"English", type:"sas", active:true, cfg:{concernBelow:85, watchBelow:90, declineBy:6}}, {id:"as_num", name:"Made-up errors", subject:"English", type:"number", active:true, cfg:{direction:"lower", concernAt:20, watchAt:10, declineBy:3, unit:""}},
    {id:"as_raw", name:"Made-up check", subject:"Maths", type:"rawmark", active:true, cfg:{maxMark:40, passMark:32, watchMargin:3}});
  m.pupils.forEach((p, i) => m.settings.dataPoints.slice(-4).forEach((d, k) => { const add = (a, v) => { if(r() < 0.5) m.results.push({id:"rx_" + i + k + a, pupilId:p.id, assessmentId:a, dataPointId:d.id, value:String(v)}); }; add("as_sas", 70 + Math.floor(r() * 40)); add("as_num", Math.floor(r() * 30)); add("as_raw", 25 + Math.floor(r() * 16)); add("as_ta", ["Well below","Below","Working towards","Expected","Above"][Math.floor(r() * 5)]); }));
  m.baselines.push(...m.pupils.slice(30, 60).map((p, i) => ({id:"bx_" + i, pupilId:p.id, subjectId:"su_maths", value:"FLS" + (1 + i % 10), date:"2025-09-0" + (1 + i % 9), source:"manual"})));
  return m;
}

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
  const pairs = R.pupils.map((p) => { const ms = R.subjects.map((s) => M[p.id + "|" + s.id]).filter((m) => m && m.here != null && m.before != null); return ms.length ? {b:R.mean(ms.map((m) => m.before)), h:R.mean(ms.map((m) => m.here))} : null; }).filter(Boolean);
  eq(home.includes("before joining " + rate(R.mean(pairs.map((x) => x.b)))), true, "Home pace before joining " + rate(R.mean(pairs.map((x) => x.b))) + " (same pupils and subjects both sides)");
  eq(home.includes(rate(R.mean(pairs.map((x) => x.h))) + " levels/yr"), true, "Home pace here " + rate(R.mean(pairs.map((x) => x.h))));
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
    if(/^\d+$/.test(x.text) && !/^\d+ (results?|still to enter) /.test(x.t) && !/changed since/.test(x.t)) eq(x.n, +x.text, page + ": " + x.t + " shows " + x.text);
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
  const rs = t.ev(`document.getElementById("rmsStats").textContent`);
  if(bv.length){ eq(rs.startsWith(rate(R.mean(bv.map((x) => x.b))) + "Levels a year"), true, "Before joining " + rate(R.mean(bv.map((x) => x.b))) + ", page: " + rs.slice(0, 40)); eq(rs.includes(rate(R.mean(bv.map((x) => x.h))) + "Levels a year"), true, "Since joining " + rate(R.mean(bv.map((x) => x.h))));
    eq(rs.includes("(" + bv.filter((x) => x.h > x.b * 1.1).length + " of " + bv.length + ")"), true, "Faster since joining " + bv.filter((x) => x.h > x.b * 1.1).length + " of " + bv.length); }
  /* 8. Governors report, every drop */
  for(const d of R.drops.slice(-6)){ const g = share(d); if(!g.n) continue; t.ev(`govDp = ${JSON.stringify(d.id)}; govYear = ""; switchTab("govrep"); renderGovReport()`); eq(t.ev(`document.querySelector("#govBody .stats").textContent`).includes(g.pct + "%Pupil-subjects making expected progress"), true, "Governors report " + d.name + " " + g.pct + "%"); }
  /* 9. the older pages: click each count and see that many open */
  t.ev(`switchTab("dashboard"); renderDashboard()`);
  const drill = j(`const out = []; const n = document.querySelectorAll("#tab-dashboard [data-drill]").length;
    for(let i = 0; i < n; i++){ const b = document.querySelectorAll("#tab-dashboard [data-drill]")[i]; const m = /^\\s*(\\d+)/.exec((b.querySelector(".n") || b).textContent); if(!m) continue; currentDrill = null; b.click(); out.push([+m[1], document.querySelectorAll("#dashDrill tbody tr").length, b.getAttribute("data-drill").slice(0, 90)]); } currentDrill = null; renderDrill(); return JSON.stringify(out);`);
  drill.forEach((x) => eq(x[1], x[0], "Home, tests: " + x[2]));
  t.ev(`switchTab("entryprog")`);
  j(`const out = []; document.querySelectorAll("#homeEntry [data-ep-miss]").forEach(function(b, i){ if(i % 9) return; const m = /^\\s*(\\d+) to enter/.exec(b.textContent); if(!m) return; b.click(); const dl = document.querySelector("#modalScrim, .modal, dialog[open]"); out.push([+m[1], document.querySelectorAll("#modalBody tbody tr").length]); closeModal(); }); return JSON.stringify(out);`).forEach((x) => eq(x[1], x[0], "Entry progress still to enter"));
  t.close();
  console.log((fails === was ? "ok   " : "FAIL ") + name + " (" + drill.length + " counts clicked)");
}
(async () => {
  const seeds = process.argv[2] ? process.argv[2].split(",").map(Number) : [0, 1, 2, 3];
  for(const s of seeds) await school(s ? "awkward school " + s : "ordinary school", s ? {model:awkward(s)} : {});
  console.log(checks + " figures and lists checked, " + fails + " differences"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
