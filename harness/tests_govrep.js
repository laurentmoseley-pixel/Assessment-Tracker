/* V42.9: the Governors report. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_govrep.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
/* made-up figures: a Star Reading test at the last two drops, attendance and RPIs this year and last,
   and a case study. Everything is worked out from these again in the tests. */
const setup = (t) => JSON.parse(t.ev(`(function(){
  const drops = orderedDataPoints(), D = drops[drops.length - 1], P = drops[drops.length - 2];
  if(!state.assessments.some(function(a){ return a.id === "as_sread"; }))
    state.assessments.push({id:"as_sread", name:"Star Reading scaled score", subject:"English", type:"scaled", active:true, cfg:{concernBelow:400, watchBelow:500, declineBy:25}});
  state.pupils.forEach(function(p, i){
    if(i % 5 !== 4) state.results.push({id:uid("re"), pupilId:p.id, assessmentId:"as_sread", dataPointId:P.id, value:String(320 + (i * 37) % 380)});
    if(i % 4 !== 3) state.results.push({id:uid("re"), pupilId:p.id, assessmentId:"as_sread", dataPointId:D.id, value:String(340 + (i * 41) % 380)});
    if(i % 6 !== 5) pctxSet(p.id, "att", "2026-27", "Aut1", 70 + (i * 13) % 30, null);
    if(i % 3 !== 2) pctxSet(p.id, "att", "2025-26", "Year", 72 + (i * 11) % 27, null);
    if(i % 2 === 0) pctxSet(p.id, "rpi", "2026-27", "Autumn", i % 7 === 0 ? 3 : 0, null);
    if(i % 2 === 0) pctxSet(p.id, "rpi", "2025-26", "Autumn", i % 5 === 0 ? 4 : 1, null);
    if(i % 2 === 0) pctxSet(p.id, "rpi", "2025-26", "Spring", 2, null);
  });
  markDirty();
  return JSON.stringify({D:[D.id, D.name, D.date], P:[P.id, P.name, P.date], drops:drops.map(function(d){ return [d.id, d.name, d.date]; })}); })()`));
const gov = (t) => t.ev(`document.getElementById("govBody").textContent`);
const open = (t) => t.ev(`(function(){ switchTab("govrep"); renderGovReport(); })()`);
const stats = (t) => JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#govBody .stats .stat"), function(s){ return [s.querySelector(".l").textContent, s.querySelector(".n").textContent]; }))`));
const facts = (t) => JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#govBody .govfacts li"), function(li){ return li.textContent; }))`));

test("Opens on the latest drop compared with the one before, and the headline figures match the raw data", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const S = setup(t);
  open(t);
  assert.strictEqual(t.ev(`document.getElementById("govDrop").value`), S.D[0], "latest drop");
  assert.strictEqual(t.ev(`document.getElementById("govCmp").value`), S.P[0], "compared with the drop before");
  const st = stats(t), get = (re) => { const x = st.filter((s) => re.test(s[0]))[0]; return x ? x[1] : null; };
  /* pupils */
  const N = t.ev(`state.pupils.length`);
  assert.strictEqual(get(/Pupils on roll/), String(N));
  /* Star Reading: each pupil's latest result this school year, up to the drop */
  const raw = JSON.parse(t.ev(`JSON.stringify(state.pupils.map(function(p){ const ds = orderedDataPoints().filter(function(d){ return d.date <= ${JSON.stringify(S.D[2])} && acYearOf(d.date) === acYearOf(${JSON.stringify(S.D[2])}); }); let v = null; ds.forEach(function(d){ const r = resultFor(p.id, "as_sread", d.id); if(r && r.value !== "") v = +r.value; }); return v; }))`));
  const tested = raw.filter((v) => v != null), secure = tested.filter((v) => v >= 500).length;
  assert.strictEqual(get(/Star Reading secure/), Math.round(secure / tested.length * 100) + "%", "Star Reading secure: " + JSON.stringify(st));
  /* expected progress: the same figure as Progress → Subjects up to that drop */
  t.ev(`(function(){ switchTab("cur"); curSubject = ""; const s = document.getElementById("curDrop"); s.value = ${JSON.stringify(S.D[0])}; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  const curOn = t.ev(`Array.prototype.filter.call(document.querySelectorAll("#curStats .stat"), function(s){ return /On track or ahead/.test(s.textContent); })[0].querySelector(".n").textContent`);
  open(t);
  assert.strictEqual(stats(t).filter((s) => /^Pupil-subjects on track/.test(s[0]))[0][1], curOn, "matches Progress → Subjects");
  /* attendance: the average of pupils' own figures this year; RPIs: the same terms a year apart */
  const att = JSON.parse(t.ev(`JSON.stringify(state.pupils.map(function(p){ const r = pctxFind(p.id, "att", "2026-27", "Aut1"); return r ? r.num : null; }).filter(function(v){ return v != null; }))`));
  const avg = att.reduce((a, b) => a + b, 0) / att.length;
  assert.strictEqual(get(/Attendance 2026-27/), (Math.round(avg * 10) / 10).toFixed(1).replace(/\.0$/, "") + "%");
  const below = att.filter((v) => v < 90).length;
  assert.ok(facts(t).some((f) => f.indexOf(below + " pupils (" + Math.round(below / att.length * 100) + "%) are below 90%") === 0), "below 90%: " + facts(t).join(" | "));
  const rpiNow = JSON.parse(t.ev(`JSON.stringify(state.pupils.reduce(function(a, p){ const r = pctxFind(p.id, "rpi", "2026-27", "Autumn"); return a + (r ? r.num : 0); }, 0))`));
  const rpiPrev = JSON.parse(t.ev(`JSON.stringify(state.pupils.reduce(function(a, p){ const r = pctxFind(p.id, "rpi", "2025-26", "Autumn"); return a + (r ? r.num : 0); }, 0))`));
  assert.strictEqual(get(/RPIs Autumn 2026-27/), String(rpiNow));
  assert.ok(st.filter((s) => /RPIs/.test(s[0]))[0][0].indexOf(rpiPrev + " in the same term of 2025-26") >= 0, "last year's same term only, not Spring");
  t.close();
});

test("V43.2: the drop in one line, on track at each drop, attendance by half-term and RPIs by term agree with the headline figures", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  setup(t);
  open(t);
  const st = stats(t), get = (re) => { const x = st.filter((s) => re.test(s[0]))[0]; return x ? x[1] : null; };
  const r = JSON.parse(t.ev(`(function(){
    const svgs = Array.prototype.map.call(document.querySelectorAll("#govBody svg.govsvg"), function(s){ return s.getAttribute("aria-label"); });
    return JSON.stringify({head:document.querySelector("#govBody .govlead .povheadline").textContent, svgs:svgs,
      trendLast:(function(){ const v = document.querySelectorAll("#govBody svg.govsvg .govv"); return v.length ? v[v.length - 1].textContent : ""; })(),
      comm:Array.prototype.map.call(document.querySelectorAll("#govBody details.govcomm"), function(d){ return d.open; })}); })()`));
  const on = get(/^Pupil-subjects on track/), rd = get(/Star Reading secure/), rpi = get(/RPIs Autumn 2026-27/), att = get(/Attendance 2026-27/);
  /* the one line uses the same figures as the tiles */
  assert.ok(r.head.indexOf(on) >= 0, "on track in the line: " + r.head + " / " + on);
  assert.ok(/Star Reading secure is (up|down) \d+ points? to \d+%/.test(r.head) ? r.head.indexOf("to " + rd) >= 0 : true, "Star Reading in the line: " + r.head);
  assert.ok(r.head.indexOf("restrictive physical interventions (RPIs) are down to " + rpi + " from ") >= 0, "RPIs in the line: " + r.head);
  /* on track at each drop: the last point is the headline figure */
  assert.strictEqual(r.trendLast, on, "trend ends at the headline figure");
  assert.ok(/^Pupil-subjects on track or ahead: /.test(r.svgs[0]), r.svgs[0]);
  /* attendance by half-term: this year's Aut1 is the year so far (the only half-term with figures) */
  const a = r.svgs.filter((x) => /^Average attendance by half-term/.test(x))[0];
  assert.ok(a && a.indexOf("Aut1: " + att) >= 0, "attendance chart: " + a + " / " + att);
  /* RPIs by term: this year's Autumn total, with last year's beside it */
  const q = r.svgs.filter((x) => /^Restrictive physical interventions by term/.test(x))[0];
  assert.ok(q && q.indexOf("Autumn: " + rpi + " (") >= 0 && /Spring: none yet \(\d+ in 2025-26\)/.test(q), "RPI chart: " + q);
  /* commentary folds away until there is something in it */
  assert.ok(r.comm.every((o) => o === false), "empty commentary boxes start folded: " + JSON.stringify(r.comm));
  t.close();
});

test("Commentary saves to SharePoint against the school, and comes back for that drop only", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const S = setup(t);
  open(t);
  t.ev(`(function(){ const ta = document.querySelector('[data-gov-c="prog"]'); ta.value = "Science dipped after staff changes; a new lead starts in January.\\nWatch Year 9."; ta.dispatchEvent(new Event("input", {bubbles:true})); })()`);
  assert.ok(/Science dipped/.test(t.ev(`document.querySelector('[data-gov-print="prog"]').textContent`)), "print copy follows the box");
  assert.ok(await saveAll(t), "saved");
  const items = (site.sp.lists.PupilContext || []).filter((r) => r.CtxKind === "gov");
  assert.strictEqual(items.length, 1, "one report item");
  assert.strictEqual(items[0].PupilId, "_school");
  assert.strictEqual(items[0].CtxPeriod, S.D[0]);
  assert.strictEqual(items[0].PupilName || "", "", "no pupil name on it");
  t.close();
  t = await E.openSlt(site.sp);
  open(t);
  assert.strictEqual(t.ev(`document.querySelector('[data-gov-c="prog"]').value`), "Science dipped after staff changes; a new lead starts in January.\nWatch Year 9.", "back exactly, line break and all");
  t.ev(`(function(){ const s = document.getElementById("govDrop"); s.value = ${JSON.stringify(S.P[0])}; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.strictEqual(t.ev(`document.querySelector('[data-gov-c="prog"]').value`), "", "the earlier drop has its own commentary");
  t.close();
});

test("Pupils compared: two from each pathway, grouped and lettered, names never in the report, labels kept, and the next drop starts with the same pupils", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const S = setup(t);
  const picks = JSON.parse(t.ev(`JSON.stringify(PATHWAYS.map(function(k){ return state.pupils.filter(function(p){ return p.pathway === k; }).slice(0, 2).map(function(p){ return {id:p.id, name:p.name, pw:k}; }); }).reduce(function(a, b){ return a.concat(b); }, []))`));
  assert.ok(picks.length >= 6, "the made-up school has pupils on pathways: " + picks.length);
  /* choose them on the earlier drop, in reverse order */
  t.ev(`(function(){ switchTab("govrep"); govDp = ${JSON.stringify(S.P[0])}; renderGovReport(); })()`);
  picks.slice().reverse().forEach((p) => t.ev(`(function(){ const s = document.getElementById("govAdd"); s.value = ${JSON.stringify(p.id)}; s.dispatchEvent(new Event("change", {bubbles:true})); })()`));
  t.ev(`(function(){ const s = document.querySelector('[data-gov-tag="${picks[0].id}"]'); s.value = "well"; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  t.ev(`(function(){ const s = document.querySelector('[data-gov-tag="${picks[1].id}"]'); s.value = "concern"; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  const groups = JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#govBody table.govcmp tr.govgrp"), function(r){ return r.textContent; }))`));
  const want = ["Attain", "Attune to Learn", "Attune to School", "Attend"].filter((l) => picks.some((p) => ({attain:"Attain", attune_learn:"Attune to Learn", attune_school:"Attune to School", attend:"Attend"})[p.pw] === l));
  assert.deepStrictEqual(groups, want, "grouped in pathway order whatever order they were added");
  const letters = JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#govBody table.govcmp tbody tr:not(.govgrp) td:first-child strong"), function(s){ return s.textContent; }))`));
  assert.deepStrictEqual(letters, picks.map((p, i) => "Pupil " + String.fromCharCode(65 + i)), "lettered A, B, C in table order");
  /* what prints: everything but .noprint */
  const printed = t.ev(`(function(){ const c = document.getElementById("tab-govrep").cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll(".noprint"), function(n){ n.remove(); }); return c.textContent; })()`);
  picks.forEach((p) => assert.ok(printed.indexOf(p.name) < 0, "name printed: " + p.name));
  assert.ok(/Pupil A[\s\S]*Doing well/.test(printed) && /Pupil B[\s\S]*Needs more support/.test(printed), "labels in the report");
  assert.strictEqual(t.ev(`document.querySelectorAll("#govBody .govcard[class*='g-']").length`), 2);
  t.ev(`reapplySorts()`);
  assert.strictEqual(t.ev(`document.querySelectorAll("#govBody table.sortable").length`), 0, "the report's tables can't be re-sorted out of their groups");
  /* the figures in each row are that pupil's own: within a pathway, pupils keep the order they were added */
  const order = ["attain", "attune_learn", "attune_school", "attend"].map((k) => picks.filter((p) => p.pw === k).reverse()).reduce((a, b) => a.concat(b), []);
  const rows = JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#govBody table.govcmp tbody tr:not(.govgrp)"), function(tr){ return Array.prototype.map.call(tr.children, function(td){ return td.textContent.trim(); }); }))`));
  order.forEach((p, i) => {
    const own = JSON.parse(t.ev(`(function(){ const a = pctxFind(${JSON.stringify(p.id)}, "att", "2026-27", "Aut1"), r = pctxFind(${JSON.stringify(p.id)}, "rpi", "2026-27", "Autumn"); return JSON.stringify([a ? a.num : null, r ? r.num : null]); })()`));
    assert.strictEqual(rows[i][1].split(" ")[0], own[0] == null ? "–" : String(own[0]).replace(/\.0$/, "") + "%", "attendance, row " + i + ": " + rows[i][1]);
    assert.strictEqual(rows[i][2].split(" ")[0], own[1] == null ? "–" : String(own[1]), "RPIs, row " + i + ": " + rows[i][2]);
  });
  const tagged = JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#govBody table.govcmp tbody tr:not(.govgrp)"), function(tr){ return tr.children[0].textContent; }))`));
  assert.ok(/Doing well/.test(tagged[order.findIndex((p) => p.id === picks[0].id)]) && /Needs more support/.test(tagged[order.findIndex((p) => p.id === picks[1].id)]), "labels on the right rows: " + tagged.join(" | "));
  assert.ok(await saveAll(t), "saved");
  t.close();
  /* reopen: the latest drop starts with the same pupils, and changing them there leaves the earlier report alone */
  t = await E.openSlt(site.sp);
  open(t);
  assert.ok(/These are the pupils from the/.test(gov(t)), "inherited, and says so");
  assert.strictEqual(t.ev(`document.querySelectorAll("#govBody table.govcmp tbody tr:not(.govgrp)").length`), picks.length);
  t.ev(`document.querySelector('[data-gov-rm="${picks[0].id}"]').click()`);
  assert.strictEqual(t.ev(`document.querySelectorAll("#govBody table.govcmp tbody tr:not(.govgrp)").length`), picks.length - 1);
  t.ev(`(function(){ const s = document.getElementById("govDrop"); s.value = ${JSON.stringify(S.P[0])}; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.strictEqual(t.ev(`document.querySelectorAll("#govBody table.govcmp tbody tr:not(.govgrp)").length`), picks.length, "earlier report unchanged");
  t.close();
});

test("A year group narrows every figure; choosing the tests applies to every drop", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  setup(t);
  open(t);
  const y = t.ev(`String(state.pupils[0].year)`), n = t.ev(`state.pupils.filter(function(p){ return String(p.year) === ${JSON.stringify(y)}; }).length`);
  t.ev(`(function(){ const s = document.getElementById("govYear"); s.value = ${JSON.stringify(y)}; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.strictEqual(stats(t)[0][1], String(n));
  assert.ok(new RegExp("Year " + y).test(t.ev(`document.getElementById("govSub").textContent`)));
  /* tests: Star by default; untick Star Reading, tick the reading age */
  assert.deepStrictEqual(JSON.parse(t.ev(`JSON.stringify(govAsms().map(function(a){ return a.id; }))`)).sort(), ["as_mtest", "as_sread"]);
  t.ev(`(function(){ const a = document.querySelector('[data-gov-asm="as_sread"]'); a.checked = false; a.dispatchEvent(new Event("change", {bubbles:true})); const b = document.querySelector('[data-gov-asm="as_read"]'); b.checked = true; b.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.deepStrictEqual(JSON.parse(t.ev(`JSON.stringify(govAsms().map(function(a){ return a.id; }))`)).sort(), ["as_mtest", "as_read"]);
  assert.ok(!/Star Reading secure/.test(gov(t)) && /secure/.test(gov(t)));
  t.close();
});

test("Staff entry has no Governors report, and the SLT pupil list ignores the report when counting figures", async () => {
  const site = await E.seededSite();
  const t = await E.openStaff(site.sp, "st_101");
  assert.ok(!t.ev(`visibleTabs(groupOf("govrep")).some(function(x){ return x[0] === "govrep"; })`), "no tab");
  t.ev(`switchTab("govrep")`);
  assert.strictEqual(t.ev(`activeTab`), "classview", "sent back to their own pages");
  assert.strictEqual(t.ev(`document.getElementById("govBody") ? document.getElementById("govBody").innerHTML : ""`), "");
  t.close();
  const s = await E.openSlt(site.sp);
  s.ev(`(function(){ const r = govEnsure("cfg", ""); r.data.asm = []; switchTab("pupils"); renderPupils(); })()`);
  assert.ok(/Nothing yet/.test(s.ev(`document.getElementById("ctxSummary").textContent`)), "a report alone isn't figures");
  s.close();
});

test("Going back to V42.8 leaves the report in SharePoint: it doesn't load it and never removes it", async () => {
  const path = require("path"), older = path.resolve(__dirname, "../out/v42.8");
  if(!require("fs").existsSync(older)) throw new Error("build ../out/v42.8 from the v42.8-case-studies branch first");
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  open(t);
  t.ev(`(function(){ const ta = document.querySelector('[data-gov-c="sum"]'); ta.value = "Kept when going back."; ta.dispatchEvent(new Event("input", {bubbles:true})); })()`);
  assert.ok(await saveAll(t));
  t.close();
  const before = (site.sp.lists.PupilContext || []).filter((r) => r.CtxKind === "gov").length;
  assert.strictEqual(before, 1);
  /* as the going-back steps say: set appBuild back, then open the older copy and save a change */
  const ab = site.sp.lists.Settings.find((r) => r.Title === "appBuild"); site.sp.update("Settings", ab.Id, {SettingValue:"42.8"});
  t = await E.openSlt(site.sp, {dir:older});
  assert.strictEqual(t.ev(`APP_BUILD`), "42.8");
  t.ev(`(function(){ const p = state.pupils[0]; pctxSet(p.id, "att", "2026-27", "Aut1", 93.5, null); markDirty(); })()`);
  assert.ok(await saveAll(t), "the older copy saved");
  assert.ok((site.sp.lists.PupilContext || []).some((r) => r.CtxKind === "att" && r.CtxNum === 93.5), "its change arrived");
  assert.strictEqual((site.sp.lists.PupilContext || []).filter((r) => r.CtxKind === "gov").length, before, "report still there");
  t.close();
  site.sp.update("Settings", ab.Id, {SettingValue:"42.9"});
  t = await E.openSlt(site.sp);
  open(t);
  assert.strictEqual(t.ev(`document.querySelector('[data-gov-c="sum"]').value`), "Kept when going back.");
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const x of tests){
    const t0 = Date.now();
    try { await x.fn(); pass++; console.log("PASS  " + x.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + x.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 12).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
