/* Do the measures mean the same in another school? New-school starting thresholds, the estimate before joining, the
   expected rate and what it means, no change announced from a handful of entries, small groups, and pages that don't
   apply. Made-up pupils only.
   Run: TRACKER_DIR=../out/next node tests_pub_measures.js */
"use strict";
process.env.TZ = process.env.TZ || "Europe/London";
const E = require("./env"), L = E.L;
let fails = 0, n = 0; const ok = (c, m) => { n++; if(!c) fails++; console.log((c ? "ok   " : "FAIL ") + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? "" : ": got " + JSON.stringify(a) + ", expected " + JSON.stringify(b)));
const near = (a, b, m) => ok(a != null && Math.abs(a - b) < 0.01, m + " (" + a + ")");
(async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp), j = (c) => JSON.parse(t.ev(`(function(){ ${c} })()`));
  const text = (sel) => t.ev(`(document.querySelector(${JSON.stringify(sel)}) || {textContent:""}).textContent`);
  /* 1. thresholds */
  let r = j(`const s = STANDARD_ASSESSMENTS.map(standardAssessment); return JSON.stringify(s.filter(function(a){ return /^Star/.test(a.name); }).map(function(a){ return [a.name, a.type, +a.cfg.concernBelow, +a.cfg.watchBelow]; }));`);
  eq(r, [["Star Reading percentile rank (PR)", "percentile", 11, 26], ["Star Maths percentile rank (PR)", "percentile", 11, 26]], "a new school's Star tests start as percentile ranks");
  r = j(`const p = state.pupils[0], ev = function(type, cfg, v){ return evaluate(p, {type:type, cfg:cfg}, {value:v}, {date:"2026-10-16"}); }, B = {concernBelow:"", watchBelow:"", declineBy:""};
    return JSON.stringify(["sas", "scaled", "percentile"].map(function(k){ const e = ev(k, B, "20"); return [e.status, e.detail]; }).concat([[ev("scaled", {concernBelow:400, watchBelow:500}, "450").status, ev("scaled", {concernBelow:400, watchBelow:500}, "700").status]]));`);
  eq(r, [["na", "No thresholds set"], ["na", "No thresholds set"], ["na", "No thresholds set"], ["watch", "secure"]], "with no thresholds a result is never called secure; with them it is judged as before");
  r = j(`const m = migrate(JSON.parse(JSON.stringify(Object.assign({}, state, {assessments:[{id:"a1", name:"Star Reading scaled score", type:"scaled", active:true, cfg:{concernBelow:300, watchBelow:350, declineBy:20}}, {id:"a2", name:"Old phonics check", type:"rawmark", active:true, cfg:{maxMark:40, passMark:32, watchMargin:3}},
      {id:"a3", name:"Old reading age", type:"age", active:true, cfg:{concernMonths:18, watchMonths:9}}, {id:"a4", name:"Cleared", type:"scaled", active:true, cfg:{concernBelow:"", watchBelow:"", declineBy:""}}]})))).assessments;
    return JSON.stringify([m[0].cfg.concernBelow, m[0].cfg.watchBelow, m[0].cfg.declineBy, m[1].cfg.passMark, num(m[2].cfg.declineBy), num(m[3].cfg.concernBelow)].map(function(x){ return x == null ? null : +x; }));`);
  eq(r, [300, 350, 20, 32, null, null], "saved tests keep their thresholds, their pass mark and their rule for a fall");
  eq(j(`return JSON.stringify([SCORE_TYPES.rawmark.defaults.passMark, /31 in 2026/.test(SCORE_TYPES.rawmark.hint)]);`), [31, true], "a new phonics check starts at 31 and says the mark can change");
  r = j(`const p = state.pupils[0], c = function(cfg, a, b, type){ const x = compare(p, {type:type || "age", cfg:cfg}, {value:a}, {value:b}, {name:"Spring", date:"2026-03-01"}, {name:"Summer", date:"2026-07-01"}); return [x.status, x.detail]; };
    return JSON.stringify([c({concernMonths:18, watchMonths:9, expectedGain:0.5, declineBy:6}, "9.06", "9.05")[0], c({concernMonths:18, watchMonths:9, expectedGain:0.5, declineBy:6}, "9.06", "9.00")[0], c({concernMonths:18, watchMonths:9, expectedGain:0.5}, "9.06", "9.05")[0], c({maxMark:40, passMark:31, watchMargin:3}, "26", "5", "rawmark")[1], c({declineBy:6}, "90", "89", "sas")[1]]);`);
  eq(r, ["stalled", "decline", "decline", "Down 21 points, no decline rule set", "Down 1 point, within normal variation"], "a one-month dip isn't a decline in a new reading-age test, and a fall with no rule says so");
  /* 2. the estimate before joining */
  const one = (year, start, date, level) => j(`const p = Object.assign({}, state.pupils[0], {id:"t1", year:${JSON.stringify(String(year))}, startDate:${JSON.stringify(start)}}); const b = {source:"set", date:${JSON.stringify(date)}, value:${JSON.stringify(level)}};
    const y1 = yearOneStart(p); return JSON.stringify([beforeWhyNot(p, b), y1]);`);
  eq(one(7, "2026-09-02", "2026-10-16", "7E"), ["", "2020-09-01"], "Year 7 now: Year 1 began in September 2020");
  eq([one(7, "", "2026-10-16", "7E")[0], one(7, "2024-09-02", "2026-10-16", "7E")[0], one(7, "2026-09-02", "2026-10-16", "FLS5")[0], one(1, "2026-09-02", "2026-10-16", "1E")[0]],
    ["No start date", "First level is more than half a year from their start date", "Started below 1E", "Under half a year of schooling before they joined"], "no estimate without a start date, long after it, from FLS steps or with hardly any schooling");
  r = j(`const keep = state.curResults, kb = state.baselines, p = state.pupils.filter(function(x){ return +x.year === 7; })[0], su = state.subjects.filter(function(s){ return s.name === "English"; })[0], old = p.startDate;
    p.startDate = "2024-09-04"; state.baselines = []; state.curResults = [["dp_2024_0", "5E"], ["dp_2024_3", "5D"], ["dp_2024_5", "5S"], ["dp_2025_0", "6E"], ["dp_2025_3", "6D"], ["dp_2025_5", "6S"], ["dp_2026_0", "7E"]].map(function(x, i){ return {id:"q" + i, pupilId:p.id, subjectId:su.id, dataPointId:x[0], kind:"level", value:x[1]}; });
    markDirty(); const m = subjectMetrics(p, su, curIndex()), o = [m.preRate, m.rmsRate, paceWord(m.rmsRate)]; state.settings.school = Object.assign({}, SCHOOL_DEFAULTS, {before:false}); markDirty(); o.push(subjectMetrics(p, su, curIndex()).preRate == null); state.settings.school = null;
    state.curResults = keep; state.baselines = kb; p.startDate = old; markDirty(); return JSON.stringify(o);`);
  near(r[0], 4 / 4.13, "a pupil at age all the way through is about 1 level a year before joining, not more");
  ok(r[1] > 0.85 && r[2] !== "gap still widening", "and here is called " + r[2]);
  ok(r[3], "with the comparison switched off nothing is estimated");
  /* 3. nothing announced until most of the drop is in */
  const home = async () => { t.ev(`switchTab("dashboard"); document.getElementById("homeHero").innerHTML = ""; heroRev = -1; renderHomeHero()`); await L.until(() => t.ev(`!!document.querySelector("#homeHero .homeband")`), 20000); return text("#homeHero .homelead") + "|" + text("#homeHero .kpid"); };
  let h = await home();
  ok(/on latest results\. Autumn 2026 is \d+% entered, too soon to compare/.test(h) && !/points? since|pts/.test(h), "Home announces no change while a third of the drop is in");
  t.ev(`curSubject = ""; switchTab("cur")`);
  const cur = text("#curBody"); ok(/Autumn 2026 is \d+% entered\. The change since the drop before shows/.test(cur) && t.ev(`document.querySelectorAll("#curBody .sjpc span.up, #curBody .sjpc span.down").length`) === 0, "Subjects shows no arrows and says how much is entered");
  t.ev(`switchTab("subjdash"); renderSubjDash()`); ok(/% entered, too soon to compare with/.test(text("#sdBody .povheadline")) && /too soon to compare/.test(text("#sdBody .povk")), "One subject says the same");
  /* fill the drop: every missing entry repeats the last one */
  t.ev(`(function(){ const idx = curIndex(), d = latestDataDrop(), subs = state.subjects.filter(isLevelSubjT); state.pupils.forEach(function(p){ subs.forEach(function(su){ if(entryDone(idx, p, su, d)) return; const g = +p.year >= 10; state.curResults.push({id:"f" + p.id + su.id, pupilId:p.id, subjectId:su.id, dataPointId:d.id, kind:g ? "predicted" : "level", value:g ? "4" : "5E"}); }); }); markDirty(); })()`);
  h = await home(); ok(!/too soon/.test(h) && /(since|the same as at) Aut1 2026/.test(h), "once it is in, the change is announced");
  t.ev(`switchTab("cur")`); ok(t.ev(`document.querySelectorAll("#curBody .sjpc span.up, #curBody .sjpc span.down, #curBody .sjpc span.same").length`) > 0, "and the arrows are back");
  /* 4. the rate the school chose is the rate it reads */
  t.ev(`switchTab("data"); [["curRate", "1"], ["curTol", "1"]].forEach(function(x){ const b = document.getElementById(x[0]); b.value = x[1]; b.dispatchEvent(new Event("input", {bubbles:true})); }); switchTab("cur")`);
  ok(/against a level a year from each/.test(text("#tab-cur .pagehead")), "Subjects names the school's own rate");
  t.ev(`switchTab("core")`); ok(!/0\.8 a year/.test(text("#coreBody")) && /1 a year →/.test(text("#coreBody")), "so does Core");
  t.ev(`openHelp()`); ok(/at least a level a year/.test(text("#helpList")) && !/0\.8|\{/.test(text("#helpList")) && /not a prediction from exam data/.test(text("#helpList")), "and Help"); t.ev(`closeModal(true)`);
  t.ev(`switchTab("data"); renderCurSettings()`); ok(/keeps pace with age/.test(text("#curRateHint")) && /rule of thumb, not a DfE table/.test(text("#tab-data")) && !/transition matrices/.test(text("#tab-data")), "Settings explains the rate and what the GCSE table is");
  t.ev(`state.settings.cur.rate = 0.8; state.settings.cur.tolSteps = 0.5; markDirty()`);
  /* 5. Before vs at: worded as an estimate, and can be switched off */
  t.ev(`switchTab("rms")`); ok(/before they joined \(estimated\)/.test(text("#rmsBody")) && /It does not show what caused the change/.test(text("#rmsBody")), "Before vs at is worded as an estimate, with a caution");
  const tabs = () => j(`return JSON.stringify([visibleTabs(NAV_GROUPS.filter(function(g){ return g.id === "progress"; })[0]).some(function(x){ return x[0] === "rms"; }), document.body.classList.contains("no-before")]);`);
  eq(tabs(), [true, false], "a school that has never chosen keeps the page");
  t.ev(`setSchool("before", false)`); eq(tabs(), [false, true], "it can be switched off in Settings");
  h = await home(); ok(!/before joining/.test(text("#homeHero")), "and Home says nothing of it");
  eq(j(`return JSON.stringify([spRecords(state).Settings.schBefore.SettingValue, migrate(JSON.parse(JSON.stringify(state))).settings.school.before]);`), ["0", false], "the choice is saved and read back");
  ok(!t.ev(`cmdItems().some(function(x){ return /Before vs at/.test(x.label); })`), "search doesn't offer it either");
  t.ev(`setSchool("before", true)`);
  /* 6. Compare: small groups in grey, and whose results they are */
  t.ev(`cmpMode = "ay"; switchTab("compare"); renderCompare()`); r = text("#cmpMain") + text("#cmpDetail");
  ok(/the pupils may differ between periods/.test(r), "Compare says the two periods may hold different pupils");
  r = j(`const bad = []; let few = 0; [].forEach.call(document.querySelectorAll("#cmpMain tbody tr, #cmpDetail tbody tr"), function(tr){ const q = /(\\d+) · (\\d+)/.exec(tr.children[1].textContent); if(!q || Math.min(+q[1], +q[2]) >= 10) return; few++; if(tr.querySelector(".delta.good, .delta.bad")) bad.push(tr.textContent); }); return JSON.stringify([few > 0, bad.length]);`);
  eq(r, [true, 0], "changes from fewer than 10 pupils carry no colour");
  t.ev(`document.getElementById("cmpMatched").checked = true; renderCompare()`); ok(!/the pupils may differ between periods/.test(text("#cmpMain")), "with Same pupils only ticked the note goes"); t.ev(`document.getElementById("cmpMatched").checked = false`);
  /* 7. a primary: no GCSE panels, no pathway menus */
  ok(/Likely GCSE grades/.test((t.ev(`switchTab("core")`), text("#coreBody"))), "a secondary sees the GCSE panels");
  t.ev(`state.pupils.forEach(function(p, i){ p.year = String(1 + i % 6); }); state.curResults = state.curResults.filter(function(r){ return r.kind === "level"; }); state.gcseEarly = {}; state.gcseBySub = {}; state.settings.school = Object.assign({}, SCHOOL_DEFAULTS, {preset:"standard", aaa:false}); markDirty(); applySchool(); renderAll(); switchTab("core")`);
  ok(!/GCSE|likely|4\+/i.test(text("#coreStats") + text("#coreBody")) && /at or above age/.test(text("#coreStats")), "a primary sees attainment against age instead");
  ok(t.ev(`document.body.classList.contains("no-gcse") && document.body.classList.contains("no-aaa") && !!document.getElementById("corePwSel").closest(".aaa-only") && !!document.getElementById("rmsPw").closest(".aaa-only")`), "and no pathway menus");
  /* 8. one of anything */
  t.ev(`state.pupils = state.pupils.slice(0, 1); markDirty(); renderAll()`);
  ok(!/\b1 pupils\b/.test(text("body")), "one pupil is 1 pupil");
  eq(j(`return JSON.stringify([plusSteps(1), plusSteps(-1), plusSteps(2.3)]);`), ["+1 step", "-1 step", "+2.3 steps"], "one step is 1 step");
  /* 9. setting up */
  const wizard = (preset) => { t.ev(`state.pupils = []; state.results = []; state.curResults = []; state.settings.school = null; state.settings.cur = Object.assign({}, CUR_DEFAULTS); markDirty(); openSetupWizard(); wiz.step = 3; drawWizard();`);
    const first = t.ev(`document.getElementById("wzRate").value`), hint = text("#modalScrim"); t.ev(`(function(){ const r = document.querySelector('input[name=wzPreset][value=${preset}]'); r.checked = true; r.dispatchEvent(new Event("change", {bubbles:true})); })()`);
    const o = [first, t.ev(`document.getElementById("wzRate").value`), /keeps pace with age/.test(hint)]; t.ev(`wizRead(); wiz.source = activeSourceId(); wizFinish()`); return o.concat(j(`return JSON.stringify([state.settings.cur.rate, state.settings.cur.tolSteps, state.settings.school.before, aaaOn()]);`)); };
  eq(wizard("standard").slice(1), ["1", true, 1, 1, false, false], "Standard starts at 1.0 with a one-step margin and no Before vs at");
  eq(wizard("redmoor").slice(1), ["0.8", true, 0.8, 0.5, true, true], "Specialist starts at 0.8 with half a step and keeps it");
  t.ev(`state.settings.cur.rate = 0.9; state.settings.school = null; markDirty(); openSetupWizard(); wiz.step = 3; drawWizard()`);
  eq(t.ev(`document.getElementById("wzRate").value`), "0.9", "a school that chose its own rate keeps it when set-up is run again"); t.ev(`closeModal(true)`);
  eq(j(`return JSON.stringify([CUR_DEFAULTS.rate, CUR_DEFAULTS.tolSteps]);`), [0.8, 0.5], "nothing changes for a school already set up");
  t.close();
  console.log(n - fails + " passed, " + fails + " failed"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
