/* V42.12: test results beside the levels, and "alternative assessment" (a GCSE paper instead of the
   test) that counts as done and isn't scored. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_altres.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const SU = (n) => "su_" + n.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 12);
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
/* Levels for Maths at the latest drop, one subject */
const openMaths = (t) => t.ev(`(function(){ switchTab("curentry"); const s = document.getElementById("ceSubject"); s.value = "${SU("Maths")}"; s.dispatchEvent(new Event("change", {bubbles:true}));
  const d = document.getElementById("ceDrop"); const dp = orderedDataPoints()[orderedDataPoints().length - 1]; d.value = dp.id; d.dispatchEvent(new Event("change", {bubbles:true})); return dp.id; })()`);

test("Levels for Maths show Star Maths for the same drop; typing a score saves it and shows its status", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const dp = openMaths(t);
  const head = JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#ceTable th.resh"), function(h){ return h.textContent; }))`));
  assert.deepStrictEqual(head, ["Star Maths"], "only Maths's own test");
  const k = t.ev(`(function(){ const i = document.querySelector("#ceTable input.resin"); return i ? i.getAttribute("data-resin") : ""; })()`);
  assert.ok(k.endsWith("|as_mtest|" + dp), k);
  const pid = k.split("|")[0];
  t.ev(`(function(){ const i = document.querySelector('#ceTable input.resin[data-resin="${k}"]'); i.focus(); i.value = "612"; i.dispatchEvent(new Event("input", {bubbles:true})); i.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.strictEqual(t.ev(`(resultFor("${pid}", "as_mtest", "${dp}") || {}).value`), "612");
  assert.strictEqual(t.ev(`document.querySelector('[data-resst="${k}"]').textContent`), "Secure");
  /* English shows its reading test instead */
  t.ev(`(function(){ const s = document.getElementById("ceSubject"); s.value = "${SU("English")}"; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.deepStrictEqual(JSON.parse(t.ev(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#ceTable th.resh"), function(h){ return h.textContent; }))`)), [t.ev(`shortAsmName(byId(state.assessments, "as_read"))`)]);
  assert.ok(await saveAll(t));
  assert.ok((site.sp.lists.Results || []).some((r) => r.PupilId === pid && r.AssessmentId === "as_mtest" && r.DataDropId === dp && r.ResultValue === "612"), "in SharePoint");
  t.close();
});

test("Alt: a GCSE paper instead of the test counts as done, isn't scored, saves with its note, and Undo takes it back", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const dp = openMaths(t);
  /* a pupil with no Star Maths at this drop whose year group has sat it: shown as missing */
  const pid = t.ev(`(function(){ const g = gapInfo("${dp}"); const x = Object.keys(g.byPupil).filter(function(id){ return g.byPupil[id].some(function(m){ return m.a.id === "as_mtest"; }) && document.querySelector('[data-resalt="' + id + '|as_mtest|${dp}"]'); })[0]; return x || ""; })()`);
  assert.ok(pid, "a pupil missing Star Maths on this page");
  t.ev(`document.querySelector('[data-resalt="${pid}|as_mtest|${dp}"]').click()`);
  assert.ok(/Alternative assessment/.test(t.ev(`document.getElementById("modalTitle").textContent`)));
  t.ev(`(function(){ document.getElementById("resAltNote").value = "GCSE paper 1 (Foundation)"; Array.prototype.filter.call(document.querySelectorAll("#modalFoot .btn"), function(b){ return b.textContent === "Save"; })[0].click(); })()`);
  const r = JSON.parse(t.ev(`(function(){ const r = resultFor("${pid}", "as_mtest", "${dp}"), p = byId(state.pupils, "${pid}"), d = byId(state.settings.dataPoints, "${dp}"), a = byId(state.assessments, "as_mtest"), g = gapInfo("${dp}");
    return JSON.stringify({v:r.value, note:r.ctx.alt, ev:evaluate(p, a, r, d), missing:(g.byPupil["${pid}"] || []).some(function(m){ return m.a.id === "as_mtest"; }), cell:document.querySelector('[data-resalt="${pid}|as_mtest|${dp}"]').closest("td").textContent}); })()`));
  assert.strictEqual(r.v, "ALT");
  assert.strictEqual(r.note, "GCSE paper 1 (Foundation)");
  assert.strictEqual(r.ev.status, "alt");
  assert.strictEqual(r.missing, false, "no longer missing");
  assert.ok(/GCSE paper 1 \(Foundation\)/.test(r.cell) && /Alternative/.test(r.cell) && /Undo/.test(r.cell), r.cell);
  /* not scored: the governors report doesn't count it as tested, and comparisons skip it */
  assert.strictEqual(t.ev(`(function(){ const d = byId(state.settings.dataPoints, "${dp}"); const V = govSummView(byId(state.assessments, "as_mtest"), d, [byId(state.pupils, "${pid}")]); return govBands(V).n; })()`), 0);
  assert.ok(await saveAll(t));
  const it = (site.sp.lists.Results || []).filter((x) => x.PupilId === pid && x.AssessmentId === "as_mtest" && x.DataDropId === dp)[0];
  assert.strictEqual(it.ResultValue, "ALT");
  assert.strictEqual(JSON.parse(it.ContextJson).alt, "GCSE paper 1 (Foundation)");
  t.close();
  /* back after reopening, then Undo */
  t = await E.openSlt(site.sp);
  openMaths(t);
  assert.ok(/GCSE paper 1 \(Foundation\)/.test(t.ev(`document.querySelector('[data-resalt="${pid}|as_mtest|${dp}"]').closest("td").textContent`)));
  t.ev(`document.querySelector('[data-resalt="${pid}|as_mtest|${dp}"]').click()`);
  assert.strictEqual(t.ev(`resultFor("${pid}", "as_mtest", "${dp}")`), null, "undone");
  assert.ok(t.ev(`!!document.querySelector('#ceTable input.resin[data-resin="${pid}|as_mtest|${dp}"]')`), "the box is back");
  t.close();
});

test("Assessment results page has Alt too; typing ALT works; imports accept ALT", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const out = JSON.parse(t.ev(`(function(){
    const dp = orderedDataPoints()[orderedDataPoints().length - 1];
    switchTab("entry"); const a = document.getElementById("entryAssessment"); a.value = "as_mtest"; a.dispatchEvent(new Event("change", {bubbles:true}));
    const d = document.getElementById("entryDataPoint"); d.value = dp.id; d.dispatchEvent(new Event("change", {bubbles:true}));
    const btns = document.querySelectorAll("#entryTable [data-resalt], #entryBody [data-resalt], [data-resalt]").length;
    /* typing ALT in a Levels box */
    switchTab("curentry"); const s = document.getElementById("ceSubject"); s.value = "${SU("Maths")}"; s.dispatchEvent(new Event("change", {bubbles:true}));
    const c = document.getElementById("ceDrop"); c.value = dp.id; c.dispatchEvent(new Event("change", {bubbles:true}));
    const i = document.querySelector("#ceTable input.resin"), k = i.getAttribute("data-resin").split("|");
    i.value = "alt"; i.dispatchEvent(new Event("input", {bubbles:true})); i.dispatchEvent(new Event("change", {bubbles:true}));
    /* a workbook with ALT in it imports */
    const tabs = stateToTables(state), row = (tabs.Results || []).filter(function(x){ return x.AssessmentId === "as_mtest"; })[0];
    row.ResultValue = "Alt";
    const wb = tablesToWorkbook(tabs, {}), bytes = XLSX.write(wb, {bookType:"xlsx", type:"array"}), imp = readWorkbookBytes(new Uint8Array(bytes));
    const back = (imp.state.results || []).filter(function(x){ return x.pupilId === row.PupilId && x.assessmentId === "as_mtest" && x.dataPointId === row.DataDropId; })[0];
    return JSON.stringify({btns:btns, typed:(resultFor(k[0], k[1], k[2]) || {}).value, imported:back ? back.value : null, errs:(imp.check.errors || []).filter(function(e){ return /isn’t a number/.test(e.msg); }).length});
  })()`));
  assert.strictEqual(out.imported, "ALT", "imported as ALT");
  assert.strictEqual(out.errs, 0, "no 'isn't a number' errors");
  assert.ok(out.btns > 0, "Alt buttons on Assessment results");
  assert.strictEqual(out.typed, "ALT", "typing alt records an alternative");
  t.close();
});

test("Staff entry: results beside levels only for tests in an open window; others are read-only", async () => {
  const site = await E.seededSite();
  const t = await E.openStaff(site.sp, "st_101");
  const r = JSON.parse(t.ev(`(function(){
    switchTab("curentry"); renderCurEntry();
    const sel = document.getElementById("ceSubject"), has = Array.prototype.map.call(sel.options, function(o){ return o.value; }).filter(function(v){ return v === "${SU("Maths")}" || v === "${SU("English")}"; })[0];
    if(has){ sel.value = has; sel.dispatchEvent(new Event("change", {bubbles:true})); }
    const ins = document.querySelectorAll("#ceTable input.resin"), ro = document.querySelectorAll("#ceTable td.rescol").length;
    const bad = Array.prototype.filter.call(ins, function(i){ const k = i.getAttribute("data-resin").split("|"); return !resMaySilently(k[0], k[1], k[2]); }).length;
    return JSON.stringify({inputs:ins.length, cells:ro, bad:bad, heads:document.querySelectorAll("#ceTable th.resh").length});
  })()`));
  assert.ok(r.heads >= 1, "their subject's test is beside the levels: " + JSON.stringify(r));
  assert.strictEqual(r.bad, 0, "no box for a test they can't save");
  assert.ok(r.cells >= r.inputs, JSON.stringify(r));
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const x of tests){
    const t0 = Date.now();
    try { await x.fn(); pass++; console.log("PASS  " + x.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + x.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 10).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
