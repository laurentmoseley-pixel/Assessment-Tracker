/* V42.8: the Case studies page. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_cases.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
/* a made-up pupil with levels at several data drops, a unique name, and attendance and RPI figures */
const setup = (t) => JSON.parse(t.ev(`(function(){
  const cnt = {}; state.pupils.forEach(function(x){ cnt[x.name] = (cnt[x.name] || 0) + 1; });
  const drops = orderedDataPoints();
  const p = state.pupils.filter(function(x){ return cnt[x.name] === 1 && (state.curResults || []).filter(function(r){ return r.pupilId === x.id && r.kind === "level" && r.value; }).length >= 6; })[0];
  pctxSet(p.id, "att", "2025-26", "Aut1", 79, null); pctxSet(p.id, "att", "2025-26", "Spr1", 84, null); pctxSet(p.id, "att", "2026-27", "Aut1", 91.5, null);
  pctxSet(p.id, "rpi", "2025-26", "Autumn", 6, null); pctxSet(p.id, "rpi", "2025-26", "Spring", 4, null); pctxSet(p.id, "rpi", "2026-27", "Autumn", 1, null);
  markDirty();
  return JSON.stringify({id:p.id, name:p.name, drops:drops.map(function(d){ return [d.id, d.date]; })}); })()`));
const body = (t) => t.ev(`document.getElementById("caseBody").textContent`);

test("Start a case study on its own page, and see progress since the start: attendance, RPIs, levels (checked against the raw results), curriculum and charts", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const P = setup(t);
  t.ev(`(function(){ switchTab("cases"); const s = document.getElementById("casePupil"); s.value = ${JSON.stringify(P.id)}; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.ok(/No case study yet/.test(body(t)));
  t.ev(`(function(){ document.getElementById("caseStartFrom").value = "2025-09-01"; document.querySelector("[data-case-start]").click(); })()`);
  const b = body(t);
  assert.ok(/Progress since 01\/09\/2025/.test(b), b.slice(0, 200));
  assert.ok(/91\.5%/.test(b) && /▲ 12\.5 pts from 79%/.test(b) && /Aut1 2025-26 → Aut1 2026-27/.test(b), "attendance from the first figure after the start to the latest: " + b.slice(0, 600));
  assert.ok(/▼ 5 from 6/.test(b) && /Autumn 2025-26 → Autumn 2026-27/.test(b), "RPIs");
  /* V43.1: the case in one line, worked out from the same figures */
  assert.ok(/Attendance is up, restrictive physical interventions \(RPIs\) are down/.test(t.ev(`document.querySelector("#caseBody .cband .povheadline").textContent`)), "headline");
  /* levels: the start is the latest level on or before 1 Sep 2025, worked out here from the raw results */
  const raw = JSON.parse(t.ev(`JSON.stringify((state.curResults || []).filter(function(r){ return r.pupilId === ${JSON.stringify(P.id)} && r.kind === "level" && r.value; }).map(function(r){ return [r.subjectId, r.dataPointId, r.value]; }))`));
  const dd = {}; P.drops.forEach((d) => { dd[d[0]] = d[1]; });
  const bySub = {};
  raw.forEach((r) => { (bySub[r[0]] = bySub[r[0]] || []).push({d:dd[r[1]], v:r[2]}); });
  const rows = JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#caseBody table.compact tbody tr"), function(tr){ return Array.prototype.map.call(tr.children, function(td){ return td.textContent.trim(); }); }))`));
  const names = JSON.parse(t.ev(`JSON.stringify((function(){ const o = {}; state.subjects.forEach(function(s){ o[s.name] = s.id; }); return o; })())`));
  let checked = 0;
  rows.forEach((r) => {
    const sid = names[r[0]]; if(!sid || !bySub[sid]) return;
    const list = bySub[sid].filter((x) => x.d).sort((a, b) => a.d < b.d ? -1 : 1);
    const before = list.filter((x) => x.d <= "2025-09-01");
    if(!before.length) return;
    assert.ok(r[1].indexOf(before[before.length - 1].v) === 0, r[0] + ": start " + r[1] + " should be " + before[before.length - 1].v);
    assert.ok(r[2].indexOf(list[list.length - 1].v) === 0, r[0] + ": now " + r[2] + " should be " + list[list.length - 1].v);
    checked++;
  });
  assert.ok(checked >= 1, "at least one subject checked: " + JSON.stringify(rows.slice(0, 3)));
  /* V43.1: attendance, RPIs and levels on one time line, and each subject's levels beside the table */
  const tl = JSON.parse(t.ev(`(function(){ const svg = document.querySelector("#caseBody svg.ctl");
    const sub = (document.querySelector("#caseBody .cband .povk:nth-child(4) .povks2") || {textContent:""}).textContent;   /* empty when there is no estimate of the pace before joining */
    return JSON.stringify({labs:Array.prototype.map.call(svg.querySelectorAll(".ctl-lab"), function(x){ return x.textContent; }), aria:svg.getAttribute("aria-label"),
      vals:Array.prototype.map.call(svg.querySelectorAll(".ctl-val"), function(x){ return x.textContent; }), sub:sub, lv:!!document.getElementById("cc_case_lv"), old:!!document.getElementById("cc_case_att")}); })()`));
  assert.deepStrictEqual(tl.labs, ["Attendance", "RPIs a term", "Behind age"], JSON.stringify(tl));
  assert.ok(/attendance 79% to 91\.5%/.test(tl.aria) && /RPIs 6 to 1 a term/.test(tl.aria), tl.aria);
  assert.strictEqual(tl.vals[0], "91.5%"); assert.strictEqual(tl.vals[1], "1");
  /* V43.5: years behind age in the core subjects, worked out here from the raw results: where a pupil of their
     year group would be (year + two thirds of the school year gone) minus their level, at the start and now */
  const G = JSON.parse(t.ev(`(function(){
    const p = byId(state.pupils, "${P.id}"), F = caseFacts(p, caseFrom(p)), G = caseGapCore(p, F);
    const raw = G.rows.map(function(r){ const ser = levelSeries(p.id, r.su.id, curIndex()).filter(function(x){ return !isGradeResult(x.r); }), z = ser[ser.length - 1];
      return {su:r.su.name, z:r.z.gap, rawZ:parseInt(yearAt(p, acYearOf(z.dp.date)), 10) + (2/3) * ayFraction(z.dp.date) - resultScore(z.r)}; });
    const tile = Array.prototype.filter.call(document.querySelectorAll("#caseBody .cband .povk"), function(k){ return k.querySelector(".povkl").textContent === "Closing the gap"; })[0];
    return JSON.stringify({rows:raw, avg:G.avg, named:(function(l){ return l.length ? l.reduce(function(t, r){ return t + r.d; }, 0) / l.length : null; })(G.avg < 0 ? (G.closed.length ? G.closed : G.ahead) : G.widened), tile:tile ? tile.querySelector(".povkn").textContent : null, card:!!document.querySelector("#caseBody .cgcard svg.cg"), n:document.querySelectorAll("#caseBody .cgcard tbody tr").length});
  })()`));
  assert.ok(G.rows.length >= 1 && G.card && G.n === G.rows.length, JSON.stringify(G));
  G.rows.forEach((r) => assert.ok(Math.abs(r.z - r.rawZ) < 1e-9, r.su + ": " + r.z + " vs " + r.rawZ));
  if(Math.abs(G.avg) >= 0.05){ const want = Math.round(Math.abs(G.named != null ? G.named : G.avg) * 10) / 10;   /* the average of the subjects named beside it */ assert.ok(G.tile && Math.abs(parseFloat(G.tile) - want) < 1e-9, "Closing the gap tile " + G.tile + " vs " + want); }
  const lastLane = parseFloat(tl.vals[2].replace("+", ""));
  assert.ok(Math.abs(lastLane - Math.abs(G.rows.reduce((a, r) => a + r.z, 0) / G.rows.length)) <= 0.25, "the time line ends near today's gap: " + tl.vals[2]);
  assert.ok(tl.lv && !tl.old, "the levels chart stays; attendance and RPIs are on the time line");
  t.close();
});

test("The story boxes and the timeline save, and the pupil page opens the case study", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const P = setup(t);
  t.ev(`(function(){ state.pctx.push({id:uid("cx"), pupilId:${JSON.stringify(P.id)}, kind:"case", year:"", period:"", num:null, data:{s:{}, from:"2025-09-01"}}); casePid = ${JSON.stringify(P.id)}; switchTab("cases"); renderCases();
    const ta = document.querySelector('[data-case-sec="impact|${P.id}"]'); ta.value = "Attendance up and RPIs down since the key adult started."; ta.dispatchEvent(new Event("input", {bubbles:true}));
    document.getElementById("caseNoteDate").value = "2026-10-01"; document.getElementById("caseNoteText").value = "Key adult in place."; document.querySelector("[data-case-add]").click();
    document.getElementById("caseNoteDate").value = "2025-06-01"; document.getElementById("caseNoteText").value = "Before the case study."; document.querySelector("[data-case-add]").click(); })()`);
  const tl = t.ev(`document.querySelector("#caseBody .casetl").textContent`);
  assert.ok(/Key adult in place/.test(tl) && !/Before the case study/.test(tl), "the timeline starts at the case study start: " + tl);
  assert.ok(await saveAll(t));
  t.close();
  t = await E.openSlt(site.sp);
  t.ev(`(function(){ switchTab("pupil"); const s = document.getElementById("profilePupil"); s.value = ${JSON.stringify(P.id)}; renderProfile(); document.querySelector('[data-case-open="${P.id}"]').click(); })()`);
  assert.strictEqual(t.ev("activeTab"), "cases");
  assert.strictEqual(t.ev(`document.querySelector('[data-case-sec="impact|${P.id}"]').value`), "Attendance up and RPIs down since the key adult started.");
  assert.strictEqual(t.ev(`pctxNotes(${JSON.stringify(P.id)}).length`), 2, "both updates kept");
  t.close();
});

test("Moving the start date changes what counts as the start; the name can be left out; removing the case study keeps attendance and RPIs", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp, {confirm:() => true});
  const P = setup(t);
  t.ev(`(function(){ state.pctx.push({id:uid("cx"), pupilId:${JSON.stringify(P.id)}, kind:"case", year:"", period:"", num:null, data:{s:{}, from:"2025-09-01"}}); casePid = ${JSON.stringify(P.id)}; switchTab("cases"); renderCases(); })()`);
  t.ev(`(function(){ const i = document.querySelector("[data-case-from]"); i.value = "2026-01-15"; i.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  const b = body(t);
  assert.ok(/Progress since 15\/01\/2026/.test(b) && /from 79%/.test(b) && /Aut1 2025-26 → Aut1 2026-27/.test(b), "the last figure before the new start is the starting point: " + b.slice(0, 400));
  t.ev(`(function(){ const a = document.getElementById("caseAnon"); a.checked = true; a.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.strictEqual(t.ev(`document.querySelector("#caseBody .casename").textContent`), "Pupil");
  assert.ok(body(t).indexOf(P.name) < 0, "the name appears nowhere on the page");
  t.ev(`document.querySelector("[data-case-remove]").click();`);
  const left = JSON.parse(t.ev(`JSON.stringify((state.pctx || []).filter(function(r){ return r.pupilId === ${JSON.stringify(P.id)}; }).map(function(r){ return r.kind; }).sort())`));
  assert.deepStrictEqual(left, ["att", "att", "att", "rpi", "rpi", "rpi"]);
  t.close();
});

test("Summary for governors: worked out from the figures, with what followed each update, honest gaps, and the name left out", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const P = setup(t);
  t.ev(`(function(){ const id = ${JSON.stringify(P.id)};
    state.pctx.push({id:uid("cx"), pupilId:id, kind:"case", year:"", period:"", num:null, data:{s:{start:"Joined part-time.", impact:"", next:"Move to full-time in January; key adult reviews weekly."}, from:"2025-09-01"}});
    state.pctx.push({id:uid("cx"), pupilId:id, kind:"cnote", year:"2025-26", period:"", num:null, data:{d:"2026-01-05", t:"Key adult in place", by:"AB"}});
    /* other pupils' attendance in the same half-term, to compare with */
    state.pupils.filter(function(q){ return q.id !== id; }).slice(0, 9).forEach(function(q, i){ pctxSet(q.id, "att", "2026-27", "Aut1", [80, 85, 88, 90, 92, 93, 95, 96, 97][i], null); });
    casePid = id; caseAnon = true; switchTab("cases"); renderCases(); })()`);
  const g = t.ev(`document.querySelector("#caseBody .govsum").textContent`);
  assert.ok(/^Summary for governors/.test(g), g.slice(0, 80));
  assert.ok(/This pupil since 01\/09\/2025: attendance has risen from 79% to 91\.5%, out of persistent absence in that half-term; restrictive physical interventions have fallen from 6 to 1 a term/.test(g), g.slice(0, 400));
  assert.ok(/Attendance up 12\.5 points/.test(g) && /Fewer RPIs \(down 83%\)/.test(g), g);
  assert.ok(/school average of 90\.7%: higher than 4 of 9 pupils/.test(g), "against other pupils in the same half-term: " + g);
  assert.ok(/after “Key adult in place” \(05\/01\/2026\): attendance 79% → 91\.5%, RPIs 6 → 1 a term/.test(g), "what followed the update: " + g.slice(g.indexOf("What followed"), g.indexOf("What followed") + 300));
  assert.ok(/not proof of cause/.test(g));
  assert.ok(/What happens next, and who is responsible\?Move to full-time in January/.test(g), "the Next steps box answers the question");
  assert.ok(/“Impact and progress” is empty/.test(g), "gaps are named");
  assert.ok(/Progress (at or above|a little below|below) what we expect/.test(g) && /levels a year on average/.test(g), "progress against the expected rate");
  assert.ok(g.indexOf(P.name) < 0 && g.indexOf(P.name.split(" ")[0]) < 0, "no name when it is left out");
  const tl = t.ev(`document.querySelector("#caseBody .casetl").textContent`);
  assert.ok(/Since then: attendance 79% → 91\.5%, RPIs 6 → 1 a term/.test(tl), tl);
  /* V43.1: the update is numbered on the time line, and the band says what followed it */
  assert.ok(/05\/01\/2026 Key adult in place/.test(t.ev(`document.querySelector("#caseBody .ctlkey").textContent`)));
  assert.strictEqual(t.ev(`document.querySelectorAll("#caseBody svg.ctl .ctl-ev").length`), 1);
  assert.ok(/After “Key adult in place” \(05\/01\/2026\): attendance 79% → 91\.5%, RPIs 6 → 1 a term\./.test(t.ev(`document.querySelector("#caseBody .cband .povwhy").textContent`)));
  t.close();
});

test("Staff entry has no Case studies page", async () => {
  const site = await E.seededSite();
  const s = await E.openStaff(site.sp, "st_101");
  assert.strictEqual(s.ev(`visibleTabs(groupOf("cases")).some(function(x){ return x[0] === "cases"; })`), false);
  s.ev(`switchTab("cases")`);
  assert.notStrictEqual(s.ev("activeTab"), "cases");
  s.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const tc of tests){
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 12).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
