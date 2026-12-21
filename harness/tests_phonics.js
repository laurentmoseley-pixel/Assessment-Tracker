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
    const d = orderedDataPoints().slice(-1)[0], ps = state.pupils.filter(function(p){ return takesSubject(p, byId(state.subjects, "su_english"), currentAY()) && parseInt(yearAt(p, currentAY()), 10) <= 9; });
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
  /* V43.7: Enter results for the screening check: a secure pupil without a result isn't Missing */
  const miss = JSON.parse(t.ev(`(function(){
    const a = byId(state.assessments, "${ids.a}"), d = orderedDataPoints().slice(-1)[0];
    const yrs = {}; ["${ids.below}", "${ids.none}", "${ids.other}", "${ids.passed}"].forEach(function(id){ yrs[yearAt(byId(state.pupils, id), currentAY())] = true; });
    a.cfg.years = Object.keys(yrs).join(", ");
    setResult("${ids.below}", a.id, d.id, ""); setHidden("phsec:${ids.below}", true); calcRev++;
    const g = entryGap(a, d), m = function(id){ return isMissing(g, id); };
    switchTab("entry"); document.getElementById("entryAssessment").value = a.id; document.getElementById("entryDataPoint").value = d.id;
    renderEntry && renderEntry();
    const rows = Array.prototype.filter.call(document.querySelectorAll("#entryTable tr"), function(tr){ return tr.textContent.indexOf(byId(state.pupils, "${ids.below}").name) >= 0; });
    return JSON.stringify({below:m("${ids.below}"), other:m("${ids.other}"), row:rows.length ? rows[0].textContent : "", html:rows.length ? rows[0].innerHTML : ""});
  })()`));
  console.log("  " + JSON.stringify(miss).slice(0, 200));
  ok(!miss.below && miss.other, "Enter results: a pupil marked phonics secure isn't Missing for the screening check; one who isn't still is");
  ok(/Phonics secure/.test(miss.row) && !/data-entry/.test(miss.html), "their row says Phonics secure, with no box to fill in");
  /* V43.7: the English subject dashboard has a Phonics column */
  const sd = JSON.parse(t.ev(`(function(){
    byId(state.assessments, "${ids.a}").cfg.subjectId = "su_english"; calcRev++; switchTab("subjdash"); sdSubject = "su_english"; renderSubjDash();
    const rowFor = function(id){ const b = document.querySelector('#sdBody table.sdpupils [data-goto-pupil="' + id + '"]'); return b ? b.closest("tr") : null; };
    const heads = Array.prototype.map.call(document.querySelectorAll("#sdBody table.sdpupils th"), function(th){ return th.textContent; });
    const ix = heads.indexOf("Phonics"), cell = function(id){ const r = rowFor(id); return r ? r.children[ix].textContent : "?"; };
    const T = sdLast.tests.filter(function(x){ return isPhonicsCheck(x.a); })[0];
    const secNo = sdLast.pool.filter(function(p){ return phonicsInfo(p).secure && !latestSummative(p, T.a); }).length;
    const trow = Array.prototype.filter.call(document.querySelectorAll("#sdBody .sjtest"), function(tr){ return /Phonics screening check/.test(tr.textContent) && /not needed/.test(tr.textContent); })[0];
    return JSON.stringify({tOk:T.of === sdLast.pool.length - secNo && secNo > 0 && T.phSec === secNo && !!trow && trow.textContent.indexOf(T.n + " of " + T.of) >= 0, ix:ix, below:cell("${ids.below}"), none:cell("${ids.none}"), other:cell("${ids.other}"), cur:/Phonics:/.test(document.getElementById("sdBody").textContent)});
  })()`));
  console.log("  " + JSON.stringify(sd));
  ok(sd.ix > 0 && sd.below === "Secure" && /Learning/.test(sd.none) && /Chapter 2/.test(sd.none) && sd.other === "—" && sd.cur && sd.tOk, "the English subject dashboard shows Phonics: Secure, Learning (Chapter 2) or —, and a count under Curriculum");
  /* V43.8: the bulk list: tick a whole year group with no phonics data, keeping ticks across year groups */
  const bulk = JSON.parse(t.ev(`(function(){
    const pupilsY = function(y){ return state.pupils.filter(function(p){ return String(p.year) === y; }); };
    const other = byId(state.pupils, "${ids.other}"), y1 = String(other.year);
    const y2 = state.pupils.map(function(p){ return String(p.year); }).filter(function(y){ return y && y !== y1; })[0];
    switchTab("entry"); const btn = document.querySelector('#entryGuide [data-act="phon-bulk"]');
    const hasBtn = !!btn; openPhonicsBulk();
    const sc = document.getElementById("modalScrim"), sel = sc.querySelector("#phbYear");
    sel.value = y1; sel.dispatchEvent(new Event("change", {bubbles:true}));
    sc.querySelector("#phbAll").click();
    const passedRow = sc.querySelector('[data-phbulk="${ids.passed}"]');
    sel.value = y2; sel.dispatchEvent(new Event("change", {bubbles:true}));
    const y2first = sc.querySelector("[data-phbulk]:not([disabled])"); const y2id = y2first.getAttribute("data-phbulk"); y2first.checked = true;
    sc.querySelector("#phbSave").click();
    const sec = function(id){ return phonicsInfo(byId(state.pupils, id)).man === "secure"; };
    const y1none = pupilsY(y1).filter(function(p){ return !p.__x; }).filter(function(p){ const P = phonicsInfo(p); return !(P.secure && P.man !== "secure") && !P.on && P.man !== "secure"; }).length;
    return JSON.stringify({hasBtn:hasBtn, other:sec("${ids.other}"), y2:sec(y2id), y1left:y1none, closed:!document.getElementById("modalScrim")});
  })()`));
  console.log("  " + JSON.stringify(bulk));
  ok(bulk.hasBtn && bulk.other && bulk.y2 && bulk.y1left === 0 && bulk.closed, "Mark pupils phonics secure: a year group in one tick, plus a pupil in another year group, saved together");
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
  /* V43.10: a change SharePoint refuses shows what SharePoint said */
  {
    const site2 = await E.seededSite();
    const t2 = await E.openSlt(site2.sp);
    const orig = site2.sp.request.bind(site2.sp);
    site2.sp.request = function(c){ if(c.method === "POST" && /phsec/.test(JSON.stringify(c.body || ""))){ const e = new Error("Made-up refusal for the test"); e.status = 400; e.sp = true; throw e; } return orig(c); };
    t2.ev(`(function(){ setHidden("phsec:" + state.pupils[0].id, true); markDirty(); })()`);
    await saveAll(t2);
    const why = JSON.parse(t2.ev("JSON.stringify(Object.keys(spStuck).map(function(k){ return spStuck[k].why; }))"));
    ok(why.length === 1 && /Made-up refusal for the test/.test(why[0]), "a refused change keeps SharePoint's reason for the waiting-to-send list");
    t2.close();
  }
  console.log(pass + " checks passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
