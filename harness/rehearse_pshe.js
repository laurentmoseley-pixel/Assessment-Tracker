/* Rehearsal: the PSHE coverage workbook into the made-up school (SLT tracker), then the V42.17 Staff entry
   file staff already have: does it see PSHE as coverage and save a Taught tap? Made-up pupils only.
   Run: TRACKER_DIR=../out/current node rehearse_pshe.js <workbook.xlsx> <staff build dir> */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert"), fs = require("fs");
const xlsx = fs.readFileSync(process.argv[2]), staffDir = process.argv[3];
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 120000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
(async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const before = t.ev(`state.curResults.filter(function(r){ return r.subjectId === "su_pshe"; }).length`);
  t.w.__bytes = Array.from(xlsx);
  t.ev(`(function(){ openFwImport(); fwReadFiles([new File([new Uint8Array(window.__bytes)], "pshe.xlsx")]); })()`);
  await L.until(() => t.ev("!!(document.getElementById('fwPreview') && document.getElementById('fwPreview').textContent)"), 30000);
  console.log("PREVIEW:", t.ev("document.getElementById('fwPreview').textContent").slice(0, 400));
  t.ev("fwImportCommit(); closeModal(true);");
  assert.ok(await saveAll(t), "saved");
  t.close();
  t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const fw = frameworks().filter(function(f){ return f.subjectId === "su_pshe"; })[0];
    const su = byId(state.subjects, "su_pshe");
    const bands = fwCovLevels(fw).map(function(x){ return x.L.name + " -> " + (x.b ? x.b.from + "-" + x.b.until : "none") + " (" + fwLive(x.L).length + ")"; });
    const p = state.pupils.filter(function(x){ return x.year == 8; })[0], C = fwCovPupil(p, fw);
    return JSON.stringify({kind:fw.kind, cov:subjIsCov(su), bands:bands, n:fw.levels.reduce(function(a, L){ return a + fwLive(L).length; }, 0), desc:fw.levels.reduce(function(a, L){ return a + fwLive(L).filter(function(s){ return s.desc; }).length; }, 0),
      y8:{age:C.age, due:C.due, upcoming:C.upcoming}, levelsKept:state.curResults.filter(function(r){ return r.subjectId === "su_pshe"; }).length, inLevels:isLevelSubjT(su), fwRows:0});
  })()`));
  console.log(JSON.stringify(r, null, 1));
  assert.strictEqual(r.kind, "coverage"); assert.strictEqual(r.cov, true); assert.strictEqual(r.n, 195); assert.strictEqual(r.levelsKept, before, "PSHE levels kept");
  const rows = site.sp.lists.Frameworks.filter((x) => /pshe/i.test(x.Title || "") || /pshe/i.test(JSON.stringify(x).slice(0, 400)));
  console.log("Frameworks rows:", site.sp.lists.Frameworks.length, "longest StatementsJson:", Math.max.apply(null, site.sp.lists.Frameworks.map((x) => (x.StatementsJson || "").length)));
  t.close();
  /* a teacher of PSHE, in the Staff entry file they already have */
  const staffId = JSON.parse(JSON.stringify(site.model ? site.model.staff : [])).filter((s) => (s.subjects || []).indexOf("su_pshe") >= 0).map((s) => s.id)[0] || "st_100";
  const s = await E.openStaff(site.sp, staffId, {dir:staffDir});
  const q = JSON.parse(s.ev(`(function(){
    const fw = frameworks().filter(function(f){ return f.subjectId === "su_pshe"; })[0];
    const out = {build:APP_BUILD, seen:!!fw, kind:fw && fw.kind, cov:subjIsCov(byId(state.subjects, "su_pshe")), olderCopy:olderCopy(), inScope:fw ? fwInScope(fw) : false};
    const ps = fw ? fwPupilsFor(fw) : [];
    out.pupils = ps.length;
    if(fw && ps.length){ const p = ps[0], C = fwCovPupil(p, fw); const s0 = C.todo[0] ? C.todo[0].s : fwLive(fwCovLevels(fw)[0].L)[0]; out.ok = fwSet(p.id, fw.id, s0.id, 3); out.pid = p.id; out.sid = s0.id; out.fwid = fw.id; }
    switchTab("fwentry");
    out.signOffOptions = Array.prototype.map.call(document.querySelectorAll("#tab-fwentry select option"), function(o){ return o.textContent; }).filter(function(x){ return /PSHE/i.test(x); }).slice(0, 3);
    switchTab("curentry"); out.levelSubjects = Array.prototype.map.call(document.getElementById("ceSubject").options, function(o){ return o.textContent; });
    return JSON.stringify(out);
  })()`));
  console.log("STAFF:", JSON.stringify(q, null, 1));
  assert.ok(await saveAll(s), "staff saved");
  s.close();
  const back = await E.openSlt(site.sp);
  const m = back.ev(`JSON.stringify(fwGet("${q.pid}", "${q.fwid}", "${q.sid}"))`);
  console.log("SLT sees the staff tap:", m);
  back.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
