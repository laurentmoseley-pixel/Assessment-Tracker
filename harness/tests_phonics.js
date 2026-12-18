/* V43.6: the Phonics Shed workbook as a phonics framework, shown only for pupils who aren't phonics secure.
   Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_phonics.js [staff build dir] */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert"), fs = require("fs"), path = require("path");
const xlsx = fs.readFileSync(path.join(__dirname, "..", "docs", "frameworks", "Phonics-Shed-framework.xlsx"));
const staffDir = process.argv[2];
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 120000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
(async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const enBefore = t.ev(`(function(){ const f = fwForSubject("su_english"); return f ? f.id : ""; })()`);
  t.w.__bytes = Array.from(xlsx);
  t.ev(`(function(){ openFwImport(); fwReadFiles([new File([new Uint8Array(window.__bytes)], "phonics.xlsx")]); })()`);
  await L.until(() => t.ev("!!(document.getElementById('fwPreview') && document.getElementById('fwPreview').textContent)"), 30000);
  t.ev("fwImportCommit(); closeModal(true);");
  /* a screening check, three made-up pupils: one passed, one below the pass mark, one with nothing */
  const ids = JSON.parse(t.ev(`(function(){
    const a = {id:uid("as"), name:"Phonics screening check", subject:"Phonics", type:"rawmark", active:true, cfg:Object.assign({}, SCORE_TYPES.rawmark.defaults)};
    state.assessments.push(a);
    const d = orderedDataPoints().slice(-1)[0], ps = state.pupils.filter(function(p){ return takesSubject(p, byId(state.subjects, "su_english"), currentAY()); });
    setResult(ps[0].id, a.id, d.id, "35"); setResult(ps[1].id, a.id, d.id, "24");
    markDirty();
    return JSON.stringify({a:a.id, passed:ps[0].id, below:ps[1].id, none:ps[2].id, other:ps[3].id});
  })()`));
  ok(await saveAll(t), "imported and saved");
  t.close();
  t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const fw = phonicsFws()[0], P = function(id){ return phonicsInfo(byId(state.pupils, id)); };
    const grid = fwPupilsFor(fw).map(function(p){ return p.id; });
    return JSON.stringify({name:fw.name, kind:fw.kind, sub:fw.subjectId, n:fw.levels.reduce(function(a, L){ return a + fwLive(L).length; }, 0), levels:fw.levels.length,
      en:(fwForSubject("su_english") || {}).id || "", passed:P("${ids.passed}"), below:P("${ids.below}"), none:P("${ids.none}"),
      gridPassed:grid.indexOf("${ids.passed}") >= 0, gridBelow:grid.indexOf("${ids.below}") >= 0, gridNone:grid.indexOf("${ids.none}") >= 0, fwId:fw.id});
  })()`));
  ok(r.kind === "outcomes" && r.sub === "su_english" && r.n === 87 && r.levels === 6, "Phonics Shed comes in as an Outcomes framework under English: 6 chapters, 87 statements");
  ok(r.en === enBefore && r.en !== r.fwId, "phonics never suggests an English level");
  ok(r.passed.secure && /Passed/.test(r.passed.why), "a pass at or above 32/40 makes a pupil phonics secure");
  ok(!r.below.secure && r.below.on && /below the pass mark of 32/.test(r.below.why), "24/40 is not secure, and they're on phonics");
  ok(!r.none.secure && !r.none.on, "no check and no sign-offs: not on phonics");
  ok(!r.gridPassed && r.gridBelow && r.gridNone, "the sign-off grid leaves the secure pupil off");
  /* the profile: phonics only while not secure */
  const prof = (id) => t.ev(`(function(){ return profileFwHtml(byId(state.pupils, "${id}")); })()`);
  ok(/data-fwphon/.test(prof(ids.below)) && /Not phonics secure yet/.test(prof(ids.below)) && /Chapter 1/.test(prof(ids.below)), "the pupil below the pass mark has phonics on their profile, working in Chapter 1");
  ok(!/data-fwphon/.test(prof(ids.passed)), "the secure pupil has no phonics on their profile");
  /* sign off all of Chapter 1 and Chapter 2 Set 1 for the pupil with nothing: they're on phonics, working in Chapter 2 */
  t.ev(`(function(){ const fw = fwById("${r.fwId}"); fwLive(fw.levels[0]).forEach(function(s){ fwSet("${ids.none}", fw.id, s.id, 3); }); fwSet("${ids.none}", fw.id, fwLive(fw.levels[1])[0].id, 2); })()`);
  ok(/Working in Chapter 2/.test(prof(ids.none)) && /10 of 87 statements secure/.test(prof(ids.none)), "signing off moves the pupil on: 10 of 87 secure, working in Chapter 2");
  /* Pupil settings: mark secure, and still learning overrides a pass */
  t.ev(`(function(){ setHidden("phsec:${ids.below}", true); setHidden("phon:${ids.passed}", true); })()`);
  ok(t.ev(`phonicsInfo(byId(state.pupils, "${ids.below}")).secure`) && !/data-fwphon/.test(prof(ids.below)), "Phonics secure in Pupil settings takes them off");
  ok(!t.ev(`phonicsInfo(byId(state.pupils, "${ids.passed}")).secure`) && /data-fwphon/.test(prof(ids.passed)), "Still learning phonics overrides a pass");
  /* the Pupil settings drawer has the choice, and changing it works */
  const ui = JSON.parse(t.ev(`(function(){ openPupilSettings("${ids.none}"); const sel = document.querySelector('[data-phon="${ids.none}"]'); if(!sel) return JSON.stringify({}); const o = Array.prototype.map.call(sel.options, function(x){ return x.textContent; });
    sel.value = "secure"; sel.dispatchEvent(new Event("change", {bubbles:true})); return JSON.stringify({o:o, sec:phonicsInfo(byId(state.pupils, "${ids.none}")).secure}); })()`));
  ok(ui.o && /Worked out: still learning/.test(ui.o[0]) && ui.sec, "Pupil settings shows Phonics (worked out: still learning) and choosing Phonics secure applies");
  t.ev(`(function(){ setHidden("phsec:${ids.none}", false); })()`);
  ok(await saveAll(t), "saved");
  t.close();
  t = await E.openSlt(site.sp);
  ok(t.ev(`phonicsInfo(byId(state.pupils, "${ids.below}")).man === "secure" && phonicsInfo(byId(state.pupils, "${ids.passed}")).man === "on"`), "the Pupil settings choices survive a reload");
  ok(t.ev(`phonicsInfo(byId(state.pupils, "${ids.none}")).sec === 10`), "the sign-offs survive a reload");
  t.close();
  if(staffDir){
    const s = await E.openStaff(site.sp, "st_100", {dir:staffDir});
    const q = JSON.parse(s.ev(`(function(){ const fw = frameworks().filter(function(f){ return /phonic/i.test(f.name); })[0]; return JSON.stringify({build:APP_BUILD, seen:!!fw, olderCopy:olderCopy(), kind:fw && fw.kind}); })()`));
    console.log("  Staff entry:", JSON.stringify(q));
    ok(q.seen && q.kind === "outcomes", "Staff entry " + q.build + " sees the phonics framework");
    ok(await saveAll(s), "Staff entry saves");
    s.close();
    t = await E.openSlt(site.sp);
    ok(t.ev(`phonicsInfo(byId(state.pupils, "${ids.below}")).man === "secure"`), "a Staff entry save keeps the Pupil settings choice");
    t.close();
  }
  console.log(pass + " checks passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
