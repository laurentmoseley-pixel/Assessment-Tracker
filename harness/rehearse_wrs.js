/* Rehearsal: the WRS descriptors workbook into a tracker holding WRS as EfL left it (levels and
   statements out of order, Modules 1-7, Module 7 partial), with made-up sign-offs and keys. */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert"), fs = require("fs"), fixture = require("./fixture");
const rows = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), xlsx = fs.readFileSync(process.argv[3]);
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
(async () => {
  const model = fixture.make();
  const sci = model.subjects.find((s) => s.name === "Science").id;
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const levels = [3, 5, 2, 1, 4, 7, 6].map((m) => {
    let sts = rows.filter((r) => r.y === m && (m < 7 || r.n <= 8)).map((r) => ({id:"s_" + m + "_" + r.n, strand:"", ref:"", text:r.text.replace(/\?$/, "?."), key:r.n % 6 === 0, ht:r.n % 7 === 0 ? "Spr1" : "", retired:false}));
    sts = sts.map((s) => [rnd(), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    return {id:"lv_" + m, name:"Module " + m + " – Year " + m, map:"", equiv:"", statements:sts};
  });
  model.frameworks.push({id:"fw_wrs", name:"Science - WRS", subjectId:sci, kind:"levels", version:"", active:true, levels:levels});
  model.pupils.slice(0, 30).forEach((p, i) => { const marks = {}; levels.forEach((L) => L.statements.forEach((s, k) => { if((i + k) % 4 === 0) marks[s.id] = [1 + (k % 3), "2026-11-0" + (1 + k % 9), "T" + (i % 5)]; }));
    model.fwMarks.push({id:"fm_wrs_" + p.id, pupilId:p.id, fwId:"fw_wrs", marks:marks, reasons:{}}); });
  const site = await E.seededSite({model:model});
  let t = await E.openSlt(site.sp);
  const snap = () => JSON.parse(t.ev(`(function(){ const f = fwById("fw_wrs"), st = {};
    f.levels.forEach(function(L){ L.statements.forEach(function(s){ st[s.id] = {key:s.key, ht:s.ht, retired:s.retired, desc:s.desc || "", text:s.text}; }); });
    return JSON.stringify({levels:f.levels.map(function(L){ return L.name + ":" + fwLive(L).length; }), st:st, subject:f.subjectId,
      marks:(state.fwMarks || []).filter(function(r){ return r.fwId === "fw_wrs"; }).map(function(r){ return r.pupilId + JSON.stringify(r.marks); }).sort()}); })()`));
  const before = snap();
  t.w.__bytes = Array.from(xlsx);
  t.ev(`(function(){ openFwImport(); fwReadFiles([new File([new Uint8Array(window.__bytes)], "Science_WRS_descriptors_import.xlsx")]); })()`);
  await L.until(() => t.ev("!!(document.getElementById('fwPreview') && document.getElementById('fwPreview').textContent)"), 30000);
  const pv = t.ev("document.getElementById('fwPreview').textContent");
  console.log("PREVIEW:", pv.slice(0, 260));
  assert.ok(/579 statements|579279 kept|\b579\b/.test(pv) && /279 kept, 300 new, 0 retired/.test(pv) && /579 with a descriptor/.test(pv), pv);
  assert.strictEqual(t.ev(`document.querySelector('[data-fwimp-sub="0"]').value`), sci, "Subject preselected as Science");
  t.ev("fwImportCommit(); closeModal(true);");
  assert.ok(await saveAll(t));
  t.close();
  t = await E.openSlt(site.sp);
  const after = snap();
  assert.deepStrictEqual(after.levels, [1,2,3,4,5,6,7,8,9].map((m) => "Module " + m + " – Year " + m + ":" + rows.filter((r) => r.y === m).length), "modules 1-9 in order, full");
  Object.keys(before.st).forEach((id) => { const b = before.st[id], a = after.st[id];
    assert.ok(a, "kept " + id); assert.strictEqual(a.key, b.key); assert.strictEqual(a.ht, b.ht); assert.strictEqual(a.text, b.text, "wording unchanged"); assert.strictEqual(a.retired, false); });
  assert.deepStrictEqual(after.marks, before.marks, "sign-offs untouched");
  assert.strictEqual(after.subject, before.subject);
  const order = JSON.parse(t.ev(`JSON.stringify(fwById("fw_wrs").levels.map(function(L){ return fwLive(L).map(function(s){ return parseInt(s.text, 10); }); }))`));
  order.forEach((ns, i) => assert.deepStrictEqual(ns, ns.slice().sort((a, b) => a - b), "lesson order in module " + (i + 1)));
  const desc = JSON.parse(t.ev(`JSON.stringify(fwById("fw_wrs").levels.map(function(L){ return fwLive(L).filter(function(s){ return s.desc; }).length; }))`));
  assert.strictEqual(desc.reduce((a, b) => a + b, 0), 579, "every statement has its descriptor after reopening");
  const parts = site.sp.lists.Frameworks.filter((r) => r.FrameworkId === "fw_wrs").map((r) => r.StatementsJson.length);
  console.log("Frameworks rows for WRS:", parts.length, "longest StatementsJson:", Math.max.apply(null, parts));
  const s = await E.openStaff(site.sp, "st_101");
  assert.strictEqual(s.ev(`fwById("fw_wrs").levels.reduce(function(a, L){ return a + fwLive(L).filter(function(x){ return x.desc; }).length; }, 0)`), 579, "staff entry sees them");
  s.close(); t.close();
  const scan = JSON.parse(t.ev(`(function(){ const S = frameworks().map(fwDupScan).filter(function(x){ return x.any; }); return JSON.stringify(S.map(function(x){ return x.fw.name; })); })()`));
  assert.deepStrictEqual(scan, [], "Tidy duplicates finds nothing in WRS or the other frameworks");
  console.log("REHEARSAL PASS");
})().catch((e) => { console.log("REHEARSAL FAIL", e.message); process.exit(1); });
