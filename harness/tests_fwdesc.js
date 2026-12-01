/* V42.5: statement descriptors, and the criteria workbook import (columns, order, preview).
   Run: TRACKER_DIR=../out/current node tests_fwdesc.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
/* make a criteria workbook in the page and run it through Import curriculum frameworks; returns the preview text */
const preview = async (t, aoa) => {
  t.ev(`(function(){ openFwImport(); window.__aoa = ${JSON.stringify(aoa)};
    withXlsx(function(){ const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(window.__aoa), "Statements");
      fwReadFiles([new File([XLSX.write(wb, {bookType:"xlsx", type:"array"})], "criteria.xlsx")]); }); })()`);
  await L.until(() => t.ev("!!(document.getElementById('fwPreview') && document.getElementById('fwPreview').textContent)"), 20000);
  return t.ev("document.getElementById('fwPreview').textContent");
};
const commit = (t) => t.ev("fwImportCommit(); closeModal(true); 'ok'");
const fwState = (t) => JSON.parse(t.ev(`(function(){ const f = fwById("fw_eng");
  return JSON.stringify({levels:f.levels.map(function(L){ return {name:L.name, sts:L.statements.map(function(s){ return {id:s.id, key:s.key, ht:s.ht, desc:s.desc || "", retired:s.retired}; })}; }),
    marks:(state.fwMarks || []).filter(function(r){ return r.fwId === "fw_eng"; }).map(function(r){ return r.pupilId + ":" + JSON.stringify(r.marks); }).sort()}); })()`));
const HEAD = ["Framework", "Subject", "Kind", "Level", "Statement", "Descriptor"];
const rowsOf = (t, opts) => JSON.parse(t.ev(`(function(){ const f = fwById("fw_eng"), out = [];
  f.levels.slice()${opts.reverse ? ".reverse()" : ""}.forEach(function(L){ fwLive(L).slice()${opts.reverse ? ".reverse()" : ""}.forEach(function(s){
    out.push(["English framework", "English", "Levelled subject", L.name, s.text${opts.desc ? ', "Look for " + s.id' : ""}]); }); });
  return JSON.stringify(out); })()`));

test("A workbook with Descriptor but no Key or Half-term column: descriptors set in place, keys, half-terms and sign-offs kept, file order, after reopening", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  t.ev(`(function(){ const f = fwById("fw_eng"); f.levels[0].statements[1].ht = "Aut2"; f.levels[2].statements[3].ht = "Spr1"; markDirty(); })()`);
  assert.ok(await saveAll(t));
  const before = fwState(t);
  const rows = rowsOf(t, {reverse:true, desc:true});
  const pv = await preview(t, [HEAD].concat(rows));
  assert.ok(/60 kept, 0 new, 0 retired/.test(pv), "the preview says what will happen: " + pv);
  assert.ok(/60 with a descriptor/.test(pv), pv);
  assert.deepStrictEqual(fwState(t), before, "the preview changes nothing");
  commit(t);
  assert.ok(await saveAll(t));
  t.close();
  t = await E.openSlt(site.sp);
  const after = fwState(t);
  assert.deepStrictEqual(after.levels.map((L) => L.name), ["Level 5", "Level 4", "Level 3", "Level 2", "Level 1"], "levels in the file's order");
  before.levels.forEach((L) => {
    const A = after.levels.filter((x) => x.name === L.name)[0];
    assert.deepStrictEqual(A.sts.map((s) => s.id), L.sts.map((s) => s.id).reverse(), L.name + ": statements in the file's order, same ids");
    A.sts.forEach((s) => {
      const b = L.sts.filter((x) => x.id === s.id)[0];
      assert.strictEqual(s.desc, "Look for " + s.id, "descriptor");
      assert.strictEqual(s.key, b.key, "key statement kept: " + s.id);
      assert.strictEqual(s.ht, b.ht, "half-term kept: " + s.id);
      assert.strictEqual(s.retired, false);
    });
  });
  assert.deepStrictEqual(after.marks, before.marks, "every sign-off still there");
  t.close();
});

test("Statements without a descriptor are stored exactly as before", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const mine = JSON.parse(t.ev(`(function(){ const out = {Frameworks:{}, StatementMarks:{}}; fwRecordsOut(state, out, {});
    const r = {}; Object.keys(out.Frameworks).forEach(function(k){ r[out.Frameworks[k].Title] = out.Frameworks[k].StatementsJson; }); return JSON.stringify(r); })()`));
  const theirs = {}; Object.keys(site.rec.Frameworks).forEach((k) => { theirs[site.rec.Frameworks[k].Title] = site.rec.Frameworks[k].StatementsJson; });
  assert.deepStrictEqual(mine, theirs);
  const was = JSON.stringify(site.sp.lists.Frameworks);
  t.ev("markDirty();");
  assert.ok(await saveAll(t));
  assert.strictEqual(JSON.stringify(site.sp.lists.Frameworks), was, "nothing in Frameworks rewritten");
  t.close();
});

test("A workbook without a Descriptor column leaves descriptors alone; one with Key changes keys", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(`(function(){ fwById("fw_eng").levels[0].statements[0].desc = "Kept descriptor"; markDirty(); })()`);
  const rows = rowsOf(t, {}).map((r) => r.concat([r[4].indexOf("Statement 1 at level 1 ") === 0 ? "Y" : ""]));
  const pv = await preview(t, [["Framework", "Subject", "Kind", "Level", "Statement", "Key (Y)"]].concat(rows));
  assert.ok(/60 kept, 0 new, 0 retired/.test(pv), pv);
  commit(t);
  const r = JSON.parse(t.ev(`(function(){ const L = fwById("fw_eng").levels[0]; return JSON.stringify({d:L.statements[0].desc, keys:L.statements.filter(function(s){ return s.key; }).map(function(s){ return s.id; })}); })()`));
  assert.strictEqual(r.d, "Kept descriptor");
  assert.deepStrictEqual(r.keys, ["fw_eng_1_1"], "the Key column decides key statements");
  t.close();
});

test("EfL sign-offs coming in for the same statements keep the descriptors and add no duplicates", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){ const L = fwById("fw_eng").levels[0]; L.statements[2].desc = "Look for this";
    const out = fwMerge({name:"English framework", kind:"levels", file:"efl-data", noRetire:true, issues:[], levels:[{name:"Level 1", statements:[{strand:"", ref:"", text:L.statements[2].text}]}]});
    return JSON.stringify({out:out, n:L.statements.length, d:L.statements[2].desc}); })()`));
  assert.deepStrictEqual(r.out, {added:0, kept:1, retired:0});
  assert.strictEqual(r.n, 12);
  assert.strictEqual(r.d, "Look for this");
  t.close();
});

test("The descriptor shows on Sign off and the pupil's ticks, is edited in Edit, saves, and reaches Staff entry", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  t.ev(`(function(){ fwById("fw_eng").levels[0].statements[0].desc = "Names the main characters & says how they feel"; markDirty(); })()`);
  const grid = t.ev(`(function(){ fwSel.fw = "fw_eng"; fwSel.level = "L1"; fwSel.year = ""; fwSel.group = ""; renderFwEntry(); return document.getElementById("fwTable").innerHTML; })()`);
  assert.ok(grid.indexOf('<div class="fwdesc">Names the main characters &amp; says how they feel</div>') >= 0, "on the Sign off grid");
  const ticks = t.ev(`(function(){ const p = state.pupils.filter(function(p){ return (state.fwMarks || []).some(function(r){ return r.pupilId === p.id && r.fwId === "fw_eng"; }); })[0];
    const L = fwById("fw_eng").levels[0]; const keep = cvLevel; cvLevel = function(){ return L; }; try { return cvTicksHtml(p, fwById("fw_eng")); } finally { cvLevel = keep; } })()`);
  assert.ok(ticks.indexOf("Names the main characters &amp; says how they feel") >= 0, "in the pupil's ticks");
  t.ev(`(function(){ fwEdLevel = "L1"; openFwEditor("fw_eng"); fwEdId = "fw_eng"; fwEdDraw("fw_eng");
    const el = document.querySelector('[data-fwst="desc|fw_eng_1_0"]'); el.value = "  Edited:   names characters  "; fwEdInput(el, true); closeModal(true); })()`);
  assert.strictEqual(t.ev(`fwById("fw_eng").levels[0].statements[0].desc`), "Edited: names characters");
  assert.ok(await saveAll(t));
  t.close();
  t = await E.openSlt(site.sp);
  assert.strictEqual(t.ev(`fwById("fw_eng").levels[0].statements[0].desc`), "Edited: names characters", "after reopening");
  t.close();
  const s = await E.openStaff(site.sp, "st_101");
  assert.strictEqual(s.ev(`fwById("fw_eng").levels[0].statements[0].desc`), "Edited: names characters", "Staff entry reads it");
  s.close();
});

test("The criteria workbook export has the Descriptor column, filled in", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(`(function(){ fwById("fw_eng").levels[0].statements[0].desc = "Export me"; window.__blob = null; const keep = downloadBlob; downloadBlob = function(n, b){ window.__blob = b; }; try { fwCriteriaWorkbook(); } finally { setTimeout(function(){ downloadBlob = keep; }, 0); } })()`);
  await L.until(() => t.ev("!!window.__blob"), 20000);
  t.ev(`(function(){ const rd = new FileReader(); rd.onload = function(){ const wb = XLSX.read(new Uint8Array(rd.result), {type:"array"}); window.__rows = JSON.stringify(XLSX.utils.sheet_to_json(wb.Sheets.Statements, {header:1}).slice(0, 2)); }; rd.readAsArrayBuffer(window.__blob); })()`);
  await L.until(() => t.ev("!!window.__rows"), 20000);
  const r = JSON.parse(t.ev("window.__rows"));
  const c = r[0].indexOf("Descriptor");
  assert.ok(c === r[0].indexOf("Statement") + 1, JSON.stringify(r[0]));
  assert.strictEqual(r[1][c], "Export me");
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const tc of tests){
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 10).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
