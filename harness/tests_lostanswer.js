/* V43.13: a save that reached SharePoint although its answer was lost (a dropped connection or the flow's
   2-minute limit), and the person then puts the old value back. The tracker's last known copy already says
   the old value, so it used to send nothing and leave the wrong one in SharePoint.
   Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_lostanswer.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert"), FDB = require("fake-indexeddb");
const save = async (t) => { t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } retryCount = 0; dirty = true; window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; })"); await L.until(() => t.ev("window.__d && !autoInFlight"), 60000); };
let pass = 0, fail = 0;
const ok = (c, m) => { if(c){ pass++; console.log("  ✓ " + m); } else { fail++; console.log("  ✗ " + m); } };
(async () => {
  let lose = false;
  const faults = (run) => { if(lose && run.calls.some((c) => c.method !== "GET")){ lose = false; return {when:"after", status:504}; } };
  const site = await E.seededSite(), sp = site.sp, idb = new FDB.IDBFactory();
  const lost = async (t) => { lose = true; await save(t); assert.ok(!lose, "an answer was lost"); };
  const clean = (t) => t.ev("!dirty && !sendPending().length && !Object.keys(spStuck).length");
  const row = (id) => sp.lists.CurriculumResults.filter((x) => x.Title === id);

  for(const who of ["SLT tracker", "Staff entry"]){
    const t = who === "SLT tracker" ? await E.openSlt(sp, {flowOpts:{faults}}) : await E.openStaff(sp, "st_104", {flowOpts:{faults}});
    const c = JSON.parse(t.ev(`JSON.stringify(state.curResults.filter(function(r){ return r.kind === "level" && r.dataPointId === "dp_2026_1" && r.value ${who === "SLT tracker" ? "" : "&& entryScopeIds.pairs[r.pupilId] && entryScopeIds.pairs[r.pupilId][r.subjectId]"}; })[0])`));
    const set = (v) => t.ev(`setCurResult(${JSON.stringify(c.pupilId)}, ${JSON.stringify(c.subjectId)}, "dp_2026_1", "level", ${JSON.stringify(v)})`);
    const other = c.value === "4S" ? "4D" : "4S";
    set(other); await lost(t);
    ok(row(c.id)[0].CurValue === other, who + ": the change got through although its answer was lost");
    set(c.value); await save(t);
    ok(row(c.id).length === 1 && row(c.id)[0].CurValue === c.value && clean(t), who + ": putting the old level back is sent");
    set(""); await lost(t);
    set(c.value); await save(t);
    const again = sp.lists.CurriculumResults.filter((x) => x.PupilId === c.pupilId && x.SubjectId === c.subjectId && x.DataDropId === "dp_2026_1" && x.Kind === "level");
    ok(again.length === 1 && again[0].CurValue === c.value && clean(t), who + ": a level cleared and put back is there, once");
    if(who === "SLT tracker"){
      t.ev("setHidden('test:lost', true); markDirty()"); await lost(t);
      t.ev("setHidden('test:lost', false); markDirty()"); await save(t);
      ok(!sp.lists.Settings.some((x) => /test:lost/.test(x.Title)) && clean(t), "a mark added and taken off again is gone");
      /* sign-offs: ours come off, a colleague's on the same row stays */
      const m = JSON.parse(t.ev(`(function(){ const m = state.fwMarks.filter(function(m){ return m.fwId === "fw_eng"; })[0]; const free = [0,1,2,3,4,5,6,7,8,9,10,11].map(function(i){ return "fw_eng_3_" + i; }).filter(function(k){ return !m.marks[k]; }); return JSON.stringify({pid:m.pupilId, id:m.id, a:free[0], b:free[1]}); })()`));
      const mk = () => sp.lists.StatementMarks.find((x) => x.PupilId === m.pid && x.FrameworkId === "fw_eng");
      t.ev(`fwSet("${m.pid}", "fw_eng", "${m.a}", 3)`); await lost(t);
      const o = JSON.parse(mk().MarksJson); assert.ok(m.a in o, "the sign-off got through"); o[m.b] = o[m.a]; mk().MarksJson = JSON.stringify(o);
      t.ev(`fwSet("${m.pid}", "fw_eng", "${m.a}", null)`); await save(t);
      const now = JSON.parse(mk().MarksJson);
      ok(!(m.a in now) && m.b in now && clean(t), "a sign-off taken off again is gone, and a colleague's on the same row stays");
    }
    t.close();
  }
  /* put back, then the tab is closed before it saves */
  let t = await E.openSlt(sp, {flowOpts:{faults}, idb});
  const c = JSON.parse(t.ev(`JSON.stringify(state.curResults.filter(function(r){ return r.kind === "level" && r.dataPointId === "dp_2026_1" && r.value; })[3])`)), other = c.value === "4S" ? "4D" : "4S";
  const set = (v) => t.ev(`setCurResult(${JSON.stringify(c.pupilId)}, ${JSON.stringify(c.subjectId)}, "dp_2026_1", "level", ${JSON.stringify(v)})`);
  set(other); await lost(t); set(c.value); await L.settle(50);
  await L.until(() => t.ev("localWriteTimer === null"), 20000);
  /* wait until this browser's copy really is written (a fixed wait is too short on a busy computer) */
  const written = () => t.ev(`(function(){ window.__saved = null; idbDo("readonly", function(st){ return st.get(IDB_KEY); }).then(function(r){ window.__saved = (r && r.touched) || ""; }); })()`);
  for(let i = 0; i < 100 && t.ev("window.__saved !== localMirror.touched"); i++){ written(); await L.settle(150); }
  assert.ok(t.ev("window.__saved === localMirror.touched"), "this browser's copy was written");
  const ls = t.lsDump(); t.close();
  t = await E.openSlt(sp, {idb, localStorage:ls}); await L.settle(300); await save(t);
  ok(row(c.id)[0].CurValue === c.value, "put back and the tab closed: sent when it's opened again");
  t.close();
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
