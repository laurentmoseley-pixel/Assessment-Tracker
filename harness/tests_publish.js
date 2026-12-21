/* V43.11: ready for another school. Marks taken off and put back save, a change to something a colleague
   removed saves, nothing about AAA shows where it's switched off, and an unsafe spreadsheet is refused.
   Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_publish.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const save = async (t) => { t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 120000); await L.settle(30); };
const clean = (t) => t.ev("!dirty && Object.keys(spStuck).length === 0");
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
(async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const marks = () => site.sp.lists.Settings.filter((x) => /phsec/.test(x.Title)).length;
  const removeItem = (list, title) => { const i = site.sp.lists[list].find((x) => x.Title === title || String(x.Title).indexOf(title) >= 0); assert.ok(i, "found " + title); site.sp.request({method:"DELETE", uri:"_api/web/lists/getbytitle('" + list + "')/items(" + i.Id + ")"}); };
  /* ticked, unticked, ticked again */
  for(const [on, n, what] of [[true, 22, "22 pupils marked phonics secure save"], [false, 0, "taking the marks off saves"], [true, 22, "putting the same marks back saves"]]){
    t.ev(`state.pupils.slice(0, 22).forEach(function(p){ setHidden("phsec:" + p.id, ${on}); }); markDirty();`);
    await save(t); ok(marks() === n && clean(t), what);
  }
  t.ev("window.__r = Object.assign({}, state.results[0]); setResult(__r.pupilId, __r.assessmentId, __r.dataPointId, '')"); await save(t);
  t.ev("setResult(__r.pupilId, __r.assessmentId, __r.dataPointId, __r.value)"); await save(t);
  ok(clean(t), "a result cleared and typed again saves");
  t.ev("window.__c = Object.assign({}, state.curResults[0]); setCurResult(__c.pupilId, __c.subjectId, __c.dataPointId, __c.kind, '')"); await save(t);
  t.ev("setCurResult(__c.pupilId, __c.subjectId, __c.dataPointId, __c.kind, __c.value)"); await save(t);
  ok(clean(t), "a level cleared and typed again saves");
  /* a colleague's copy took it out first */
  removeItem("Settings", "phsec:" + t.ev("state.pupils[0].id"));
  t.ev("setHidden('phsec:' + state.pupils[0].id, false); markDirty()"); await save(t);
  ok(clean(t) && marks() === 21, "removing something a colleague already removed saves");
  const id = t.ev("state.curResults[5].id");
  removeItem("CurriculumResults", id);
  const now = t.ev("(function(){ const r = state.curResults[5], v = r.value === '4S' ? '4D' : '4S'; setCurResult(r.pupilId, r.subjectId, r.dataPointId, r.kind, v); return v; })()"); await save(t);
  const back = site.sp.lists.CurriculumResults.filter((x) => x.Title === id);
  ok(clean(t) && back.length === 1 && JSON.stringify(back[0]).indexOf(now) >= 0, "changing a level a colleague removed puts it back, once, with the change");

  /* spreadsheets */
  const read = JSON.parse(t.ev(`(function(){
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Name"],["Made Up"]]), "S");
    const bytes = new Uint8Array(XLSX.write(wb, {bookType:"xlsx", type:"array"})), out = {};
    out.fine = readSheetFile(bytes, {type:"array"}).SheetNames.join();
    const orig = XLSX.read; XLSX.read = function(){ Object.prototype.__planted = 1; return orig.apply(XLSX, arguments); };
    try { readSheetFile(bytes, {type:"array"}); out.bad = "read"; } catch(e){ out.bad = e.message; } finally { XLSX.read = orig; }
    out.left = "__planted" in {};
    try { readSheetFile({length:26 * 1048576}, {type:"array"}); out.big = "read"; } catch(e){ out.big = e.message; }
    return JSON.stringify(out); })()`));
  ok(read.fine === "S", "an ordinary spreadsheet still opens");
  ok(/safe/.test(read.bad) && !read.left, "a file that changes the page while it's read is refused and undone");
  ok(/25 MB/.test(read.big), "a file over 25 MB is refused");

  /* wording and buttons */
  ok(t.ev("mths(1) + mths(2) + plural(1, 'pupil') + plural(2, 'pupil')") === "1 month2 months1 pupil2 pupils", "one month, two months");
  t.ev("switchTab('quality')");
  ok(t.ev(`[].slice.call(document.querySelectorAll("#qualityBody [data-qfix]")).filter(function(b){ return /^(delete|remove)/i.test(b.textContent) && !b.classList.contains("danger"); }).length`) === 0, "on Data checks a delete is never the main blue button");
  ok(t.ev("document.querySelector('#tab-cur h1').textContent") === "Subjects", "Progress, Subjects is headed Subjects");

  /* AAA on, then off */
  const shown = (tab) => t.ev(`(function(){ switchTab("${tab}"); if("${tab}" === "pupil"){ document.getElementById("profilePupil").value = state.pupils[0].id; renderProfile(); }
    const c = document.getElementById("tab-${tab}").cloneNode(true); if(!aaaOn()) c.querySelectorAll(".aaa-only").forEach(function(e){ e.remove(); }); return c.textContent; })()`);
  const pages = ["dashboard", "cur", "core", "rms", "pupil", "govrep", "io"];
  ok(/By AAA pathway/.test(shown("rms")) && /each AAA pathway/.test(shown("govrep")) && /by pathway/.test(shown("core")), "with AAA on, the pathway sections are there");
  t.ev('setSchool("preset", "standard")');
  t.ev('switchTab("dashboard")'); await L.until(() => t.ev("!heroTimer"), 30000);
  pages.forEach((p) => { const m = shown(p).match(/.{0,30}(\bAAA\b|Attune|Pathway moves).{0,30}/); ok(!m, "with AAA off, nothing about it on " + p + (m ? ": " + m[0] : "")); });
  ok(t.ev(`(function(){ switchTab("curentry"); return !document.querySelector('#subnav [data-tab="aaaentry"]') && !!document.querySelector('#subnav [data-tab="entry"]'); })()`), "with AAA off, the Enter menu has no AAA page");
  ok(/All pupils/.test(shown("core")), "with AAA off, core GCSE readiness has one column for all pupils");
  t.close();
  console.log(pass + " checks passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
