/* V43.17: Who does what a year at a time, Import & export, Settings & data in four parts, Data checks, and
   follow-through on the older pages. Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_wholething.js */
"use strict";
const E = require("./env"), assert = require("assert"), awkward = require("./awkward");
const tests = []; const test = (name, fn) => tests.push({name, fn});
const open = async () => { const s = await E.seededSite({model:awkward(2)}), t = await E.openSlt(s.sp); t.j = (c) => JSON.parse(t.ev(`(function(){ ${c} })()`)); return t; };

test("Who does what opens on one year group; All years still shows everyone; each figure opens its pupils", async (t) => {
  const r = t.j(`switchTab("whodoes"); const n = function(){ return document.querySelectorAll("#wdBody tbody tr").length; }, y = document.getElementById("wdYear"), o = {y:y.value, n:n(), want:state.pupils.filter(function(p){ return String(p.year) === y.value; }).length};
    y.value = ""; y.dispatchEvent(new Event("change", {bubbles:true})); o.all = n(); o.pupils = state.pupils.length; switchTab("pupils"); switchTab("whodoes"); o.kept = document.getElementById("wdYear").value; return JSON.stringify(o);`);
  assert.strictEqual(r.y, "10"); assert.strictEqual(r.n, r.want); assert.ok(r.n < r.pupils); assert.strictEqual(r.all, r.pupils); assert.strictEqual(r.kept, "", "All years stays chosen");
  const b = t.j(`const s = document.querySelector("#wdBody .wdsplit .sjseg"), n = +/: (\\d+) /.exec(s.getAttribute("aria-label"))[1]; s.click(); return JSON.stringify([n, document.querySelectorAll(".whotable tbody tr").length]);`);
  assert.strictEqual(b[0], b[1]);
});
test("Settings & data shows one part at a time, every panel is in a part, and links open the right one", async (t) => {
  const r = t.j(`const o = {}; switchTab("data"); const all = [].slice.call(document.querySelectorAll("#tab-data > .panel")), vis = function(){ return all.filter(function(x){ return !x.classList.contains("setoff"); }); }; o.none = all.filter(function(x){ return !x.getAttribute("data-set"); }).length; o.n = all.length; o.seen = 0;
    document.querySelectorAll("#setViews button").forEach(function(b, i){ document.querySelectorAll("#setViews button")[i].click(); o.seen += vis().length; });
    o.jump = ["schoolPanel", "metaYear", "dpList", "staffList", "subjectList", "fwPanel", "qualPanel", "curRate", "ruleMinConcerns", "connectPanel", "dataReport", "flowUrlInput", "whoInitials"].filter(function(id){ setView(id === "schoolPanel" ? "data" : "school"); setOpen(id); const e = document.getElementById(id); return !e || e.closest(".setoff"); }); return JSON.stringify(o);`);
  assert.strictEqual(r.none, 0); assert.strictEqual(r.seen, r.n, "each panel in exactly one part"); assert.deepStrictEqual(r.jump, []);
});
test("Import & export keeps every export and import control", async (t) => {
  const r = t.j(`switchTab("io"); return JSON.stringify(["report-xlsx","report-csv","export-json","backup-xlsx","export-pupils-csv","export-cur-csv","export-base-csv","export-metrics-csv","export-all-csv","export-core-csv","export-rms-csv","export-aaa-csv","export-aaaprog-csv"].filter(function(a){ return document.querySelectorAll('#tab-io [data-act="' + a + '"]').length !== 1; }).concat(["ioKind","ioFile","ioSheet","ioPaste","ioBody","repYear","repSubs","repNote","exDrop"].filter(function(i){ return document.querySelectorAll("#" + i).length !== 1; })));`);
  assert.deepStrictEqual(r, []);
});
test("Data checks: the menu counts only what needs putting right, and every finding is still listed", async (t) => {
  const r = t.j(`switchTab("quality"); const q = qualityChecks(), n = function(f){ return q.filter(f).reduce(function(a, s){ return a + s.items.length; }, 0); }; return JSON.stringify({b:qualityIssueCount(), bad:n(function(s){ return Q_SERIOUS[s.id]; }), all:n(function(){ return true; }), rows:q.filter(function(s){ return s.items.length && s.items.length <= 200; }).every(function(s){ return document.querySelectorAll("#qsec-" + s.id + " tbody tr").length === s.items.length; }), ids:Object.keys(Q_SERIOUS).filter(function(k){ return !q.some(function(s){ return s.id === k; }); })});`);
  assert.strictEqual(r.b, r.bad); assert.ok(r.all > r.bad); assert.ok(r.rows); assert.deepStrictEqual(r.ids, []);
});
test("Curriculum, Compare, Missing results, AAA board and Governors: every figure opens its pupils", async (t) => {
  const r = t.j(`const o = {}; const go = function(k, host){ let n = 0, bad = 0; document.querySelectorAll(host + " [data-who]").forEach(function(b){ n++; const w = WHO[b.getAttribute("data-who")]; if(!w || !w.list.length || w.list.some(function(x){ return !x.p || !x.p.id; })){ bad++; return; } if(n % 25 === 1){ openWho(b.getAttribute("data-who")); if(document.querySelectorAll(".whotable tbody tr").length !== w.list.length) bad++; closeModal(true); } }); o[k] = [n, bad]; };
    switchTab("fwcov"); go("cover", "#fwcBody"); fwcSel.view = "mod"; fwcSel.only = false; renderFwCov(); go("mod", "#fwcBody"); fwcSel.view = "cover"; fwcSel.fw = "fw_cov"; renderFwCov(); go("taught", "#fwcBody");
    cmpMode = "ay"; switchTab("compare"); renderCompare(); go("compare", "#tab-compare"); switchTab("gaps"); go("gaps", "#tab-gaps"); switchTab("aaa"); go("aaa", "#aaaStats"); switchTab("govrep"); go("gov", "#govBody"); return JSON.stringify(o);`);
  Object.keys(r).forEach((k) => { assert.ok(r[k][0] > 2, k + " " + r[k]); assert.strictEqual(r[k][1], 0, k + " " + r[k]); });
  console.log("       " + JSON.stringify(r));
});
test("A sign-off keeps its earlier dates, so an old drop reads as it did then", async (t) => {
  const r = t.j(`const f = frameworks()[0], s = fwLive(f.levels[0])[0].id, p = state.pupils[0].id; fwSet(p, f.id, s, null); fwSet(p, f.id, s, 2, {d:"2026-02-01"}); fwSet(p, f.id, s, 3, {d:"2026-06-01"}); fwSet(p, f.id, s, 3, {d:"2026-12-01"}); fwSet(p, f.id, s, 1, {d:"2026-12-10"}); fwSet(p, f.id, s, 3, {d:"2026-12-10"});
    return JSON.stringify(["2026-01-01", "2026-03-01", "2026-07-01", "2026-12-05", "2026-12-11"].map(function(d){ const m = fwAt(fwGet(p, f.id, s), d); return m ? m.s : null; }));`);
  assert.deepStrictEqual(r, [null, 2, 3, 3, 3]);
});
test("Compare shares leave out results that can't be judged", async (t) => {
  const r = t.j(`const a = {id:"zz", name:"Z", type:"number", active:true, cfg:{direction:"higher", concernAt:10, watchAt:20}}, d = orderedDataPoints().slice(-1)[0], ps = state.pupils.slice(0, 4); state.assessments.push(a); ["5", "30", "absent", "absent"].forEach(function(v, i){ state.results.push({id:"z" + i, pupilId:ps[i].id, assessmentId:"zz", dataPointId:d.id, value:v}); }); calcRev++; revision++; const st = periodStats(a, parsePeriod(periodKey("dp", d.id))); return JSON.stringify([st.n, st.j, pct(st.c.concern, st.j)]);`);
  assert.deepStrictEqual(r, [4, 2, 50]);
});
(async () => { let bad = 0; for(const x of tests){ const t = await open(); try { await x.fn(t); console.log("PASS  " + x.name); } catch(e){ bad++; console.log("FAIL  " + x.name + "\n" + (e && e.stack || e)); } t.close(); }
  console.log(tests.length - bad + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0); })();
