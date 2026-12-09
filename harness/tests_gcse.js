/* V42.2: GCSE on the Qualifications page, Enter levels for levels only, the pupil page, curriculum
   statements for pupils who moved onto GCSE, and the export for one data drop.
   Run: TRACKER_DIR=../out/current node tests_gcse.js [filter] */
"use strict";
const E = require("./env");
const L = E.L;
const assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
async function saveNow(t){
  await t.ev("(function(){ window.__saveDone = false; flushAutoSave().then(function(){ window.__saveDone = true; }, function(){ window.__saveDone = true; }); })()");
  await L.until(() => t.ev("window.__saveDone === true && !autoInFlight"), 60000);
}
async function saveUntilClean(t){ for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; }"); await saveNow(t); await L.settle(30); if(!t.ev("dirty")) return true; } return false; }
const SU = (n) => "su_" + n.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 12);

test("GCSE is on the Qualifications page, over the grades already saved, and saves to the same place", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("qualentry");
    gcseGo("${SU("English")}", "dp_2026_0", "", "");
    const opts = Array.prototype.map.call(document.getElementById("qeQual").options, function(o){ return [o.value, o.textContent]; });
    const boxes = Array.prototype.slice.call(document.querySelectorAll('#qeTable .lvlin[data-ctx="predicted|dp_2026_0"]'));
    const idx = curIndex();
    const mismatch = boxes.filter(function(b){ const x = curGet(idx, b.getAttribute("data-pid"), b.getAttribute("data-sid"), "dp_2026_0", "predicted"); return b.value !== (x ? x.value : ""); }).length;
    const filled = boxes.filter(function(b){ return b.value; }).length;
    const ay = acYearOf("2026-10-16"), su = byId(state.subjects, "${SU("English")}");
    const want = state.pupils.filter(function(p){ return takesSubject(p, su, ay) && usesGcse(p, ay, su.id); }).map(function(p){ return p.id; }).sort();
    const shown = Array.prototype.map.call(document.querySelectorAll("#qeTable tr[data-cerow]"), function(tr){ return tr.getAttribute("data-cerow"); }).sort();
    /* type a grade now, a target and an exam result for one pupil at the open drop */
    gcseGo("${SU("English")}", "dp_2026_1", "", "");
    const tr = document.querySelector("#qeTable tr[data-cerow]"), pid = tr.getAttribute("data-cerow");
    const g = tr.querySelector('.lvlin[data-ctx="predicted|dp_2026_1"]'), tg = tr.querySelector('.lvlin[data-ctx="target|"]'), ex = tr.querySelector('.lvlin[data-ctx="actual|dp_2026_1"]');
    tg.value = "6"; commitCurInput(tg);
    g.value = "7"; commitCurInput(g);
    ex.value = "u"; commitCurInput(ex);
    const st = tr.querySelector("[data-cest]").textContent;
    const idx2 = curIndex();
    return JSON.stringify({opts:opts, n:boxes.length, filled:filled, mismatch:mismatch, want:want, shown:shown, pid:pid, st:st,
      pred:(curGet(idx2, pid, "${SU("English")}", "dp_2026_1", "predicted") || {}).value, target:(curGet(idx2, pid, "${SU("English")}", "", "target") || {}).value,
      actual:(curGet(idx2, pid, "${SU("English")}", "dp_2026_1", "actual") || {}).value, addHidden:document.querySelector('#tab-qualentry [data-act="qual-add-pupils"]').hidden});
  })()`));
  assert.ok(r.opts.some((o) => o[0] === "gcse:" + SU("English") && o[1] === "GCSE English"), "GCSE English is offered");
  assert.ok(r.opts.some((o) => o[0] === "gcse:*"), "all subjects at once is offered");
  assert.ok(r.opts.some((o) => o[0] === "q_btecsci"), "the qualifications are still there");
  assert.ok(r.n > 5 && r.filled > 5, "grades already saved show in the boxes (" + r.filled + " of " + r.n + ")");
  assert.strictEqual(r.mismatch, 0, "every box shows the stored grade");
  assert.deepStrictEqual(r.shown, r.want, "the pupils on GCSE grades in English, no more, no fewer");
  assert.strictEqual(r.addHidden, true, "no Add pupils for GCSE");
  assert.strictEqual(r.pred, "7"); assert.strictEqual(r.target, "6"); assert.strictEqual(r.actual, "U");
  assert.ok(/Ahead/.test(r.st), "status against target: " + r.st);
  assert.ok(await saveUntilClean(t), "saved");
  t.close();
  const row = (kind, dp) => site.sp.lists.CurriculumResults.find((x) => x.CurKey === r.pid + "_" + SU("English") + "_" + dp + "_" + kind);
  assert.strictEqual((row("predicted", "dp_2026_1") || {}).CurValue, "7", "grade now in CurriculumResults, same key as before");
  assert.strictEqual((row("target", "all") || {}).CurValue, "6", "target in CurriculumResults");
  assert.strictEqual((row("actual", "dp_2026_1") || {}).CurValue, "U", "exam result in CurriculumResults");
});

test("V42.15: Enter levels gives pupils on GCSE grades a GCSE box, the same record as the Qualifications GCSE page, both ways", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("curentry");
    document.getElementById("ceMode").value = "list";
    renderCurEntry();
    const out = {kinds:Array.prototype.map.call(document.getElementById("ceKind").options, function(o){ return o.value; }), tick:!!document.getElementById("ceAllYears")};
    document.getElementById("ceSubject").value = "${SU("Maths")}"; document.getElementById("ceDrop").value = "dp_2026_1"; document.getElementById("ceYear").value = "11";
    renderCurEntry();
    const boxes = document.querySelectorAll('#ceTable .lvlin[data-ctx="predicted|dp_2026_1"]');
    out.gcseBoxes = boxes.length; out.levelBoxes = document.querySelectorAll('#ceTable .lvlin[data-ctx^="level|"]').length;
    out.tagged = document.querySelectorAll("#ceTable .gcsetag").length;
    out.link = !!document.querySelector("#ceTable [data-gcse-go]");
    out.hint = (document.querySelector("#ceTable p.hint") || {}).textContent || "";
    /* typed on Enter levels -> GCSE grade now; shows on the GCSE page */
    const b = boxes[0], pid = b.getAttribute("data-pid");
    out.pid = pid; out.had = (curGet(curIndex(), pid, "${SU("Maths")}", "dp_2026_1", "predicted") || {}).value || "";
    b.value = "5d"; commitCurInput(b);
    out.saved = (curGet(curIndex(), pid, "${SU("Maths")}", "dp_2026_1", "predicted") || {}).value;
    out.level = !!curGet(curIndex(), pid, "${SU("Maths")}", "dp_2026_1", "level");
    out.status = document.querySelector('#ceTable [data-cest="' + pid + '"]').innerHTML.length > 0;
    gcseGo("${SU("Maths")}", "dp_2026_1", "11", "");
    const q = document.querySelector('#qeTable .lvlin[data-ctx^="predicted|"][data-pid="' + pid + '"]');
    out.onQual = q ? q.value : null;
    /* typed on the GCSE page -> shows on Enter levels */
    q.value = "6"; commitCurInput(q);
    switchTab("curentry"); document.getElementById("ceSubject").value = "${SU("Maths")}"; document.getElementById("ceDrop").value = "dp_2026_1"; document.getElementById("ceYear").value = "11"; renderCurEntry();
    out.back = document.querySelector('#ceTable .lvlin[data-ctx="predicted|dp_2026_1"][data-pid="' + pid + '"]').value;
    /* all years: level boxes for pupils on levels, GCSE boxes for the rest */
    document.getElementById("ceYear").value = ""; renderCurEntry();
    out.mixedLevel = document.querySelectorAll('#ceTable .lvlin[data-ctx="level|dp_2026_1"]').length;
    out.mixedGcse = document.querySelectorAll('#ceTable .lvlin[data-ctx="predicted|dp_2026_1"]').length;
    out.wrong = Array.prototype.filter.call(document.querySelectorAll("#ceTable .lvlin"), function(x){
      const p = byId(state.pupils, x.getAttribute("data-pid")), g = usesGcse(p, currentAY(), x.getAttribute("data-sid"));
      return g !== /^predicted\\|/.test(x.getAttribute("data-ctx")); }).length;
    /* grid: the same, per cell */
    document.getElementById("ceMode").value = "grid"; renderCurEntry();
    out.gridGcse = document.querySelectorAll('#ceTable .lvlin[data-ctx="predicted|dp_2026_1"]').length;
    out.gridWrong = Array.prototype.filter.call(document.querySelectorAll("#ceTable .lvlin[data-curin]"), function(x){
      const p = byId(state.pupils, x.getAttribute("data-pid")), g = usesGcse(p, currentAY(), x.getAttribute("data-sid")) && !!gcsePageSubjects()[x.getAttribute("data-sid")];
      return g !== /^predicted\\|/.test(x.getAttribute("data-ctx")); }).length;
    return JSON.stringify(out);
  })()`));
  assert.deepStrictEqual(r.kinds, ["level"]);
  assert.strictEqual(r.tick, false, "no Include GCSE years for levels box");
  assert.ok(r.gcseBoxes > 0 && r.levelBoxes === 0, "Year 11 Maths: GCSE boxes only " + JSON.stringify(r));
  assert.strictEqual(r.tagged, r.gcseBoxes, "each marked GCSE");
  assert.ok(r.link && /on GCSE grades/.test(r.hint) && /targets and exam results/i.test(r.hint), r.hint);
  assert.strictEqual(r.saved, "5D", "saved as GCSE grade now");
  assert.strictEqual(r.level, false, "not as a level");
  assert.strictEqual(r.onQual, "5D", "the GCSE page shows it");
  assert.strictEqual(r.back, "6", "and the other way round");
  assert.ok(r.mixedLevel > 10 && r.mixedGcse > 0 && r.wrong === 0, "levels for pupils on levels, GCSE for pupils on GCSE: " + JSON.stringify(r));
  assert.ok(r.gridGcse > 0 && r.gridWrong === 0, "grid too");
  assert.ok(await saveUntilClean(t));
  assert.ok((site.sp.lists.CurriculumResults || []).some((x) => x.PupilId === r.pid && x.SubjectId === SU("Maths") && x.DataDropId === "dp_2026_1" && x.Kind === "predicted" && x.CurValue === "6"), "in SharePoint as GCSE grade now");
  t.close();
});

test("V42.15: data check moves a level recorded for a pupil on GCSE grades into GCSE grade now, never over one", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    /* two Year 11 Maths pupils on GCSE grades: one with no grade now at this drop, one with */
    const ps = state.pupils.filter(function(p){ return usesGcse(p, currentAY(), "${SU("Maths")}") && takesLevels(p, byId(state.subjects, "${SU("Maths")}"), currentAY()); });
    const a = ps.filter(function(p){ return !curGet(curIndex(), p.id, "${SU("Maths")}", "dp_2026_1", "predicted"); })[0] || ps[0];
    setCurResult(a.id, "${SU("Maths")}", "dp_2026_1", "predicted", "");
    const b = ps.filter(function(p){ return p !== a; })[0];
    setCurResult(b.id, "${SU("Maths")}", "dp_2026_1", "predicted", "4S");
    setCurResult(a.id, "${SU("Maths")}", "dp_2026_1", "level", "5D");
    setCurResult(b.id, "${SU("Maths")}", "dp_2026_1", "level", "3E");
    const ra = state.curResults.filter(function(x){ return x.pupilId === a.id && x.subjectId === "${SU("Maths")}" && x.dataPointId === "dp_2026_1" && x.kind === "level"; })[0];
    const rb = state.curResults.filter(function(x){ return x.pupilId === b.id && x.subjectId === "${SU("Maths")}" && x.dataPointId === "dp_2026_1" && x.kind === "level"; })[0];
    const sec = qualityChecks().filter(function(x){ return x.id === "levelgcse"; })[0];
    const out = {n:sec.items.length, a:sec.items.some(function(i){ return i.key === "levelgcse:" + ra.id; }), b:sec.items.some(function(i){ return i.key === "levelgcse:" + rb.id; })};
    window.alert = function(){}; qualityFix("level-to-gcse", rb.id);
    out.bKept = (curGet(curIndex(), b.id, "${SU("Maths")}", "dp_2026_1", "predicted") || {}).value;
    out.bLevel = rb.kind;
    qualityFix("level-to-gcse", ra.id); markDirty();
    out.aNow = (curGet(curIndex(), a.id, "${SU("Maths")}", "dp_2026_1", "predicted") || {}).value;
    out.aLevel = !!curGet(curIndex(), a.id, "${SU("Maths")}", "dp_2026_1", "level");
    out.after = qualityChecks().filter(function(x){ return x.id === "levelgcse"; })[0].items.some(function(i){ return i.key === "levelgcse:" + ra.id; });
    out.aid = a.id;
    return JSON.stringify(out);
  })()`));
  assert.ok(r.a, "the level with no GCSE grade now is listed");
  assert.strictEqual(r.b, false, "one with a GCSE grade now already isn't");
  assert.strictEqual(r.bKept, "4S", "never over a GCSE grade now");
  assert.strictEqual(r.bLevel, "level");
  assert.strictEqual(r.aNow, "5D"); assert.strictEqual(r.aLevel, false); assert.strictEqual(r.after, false);
  assert.ok(await saveUntilClean(t));
  const rows = (site.sp.lists.CurriculumResults || []).filter((x) => x.PupilId === r.aid && x.SubjectId === SU("Maths") && x.DataDropId === "dp_2026_1");
  assert.ok(rows.some((x) => x.Kind === "predicted" && x.CurValue === "5D") && !rows.some((x) => x.Kind === "level"), JSON.stringify(rows.map((x) => [x.Kind, x.CurValue])));
  t.close();
});

test("V42.15: Staff entry: a teacher types a GCSE grade on Enter levels for their own GCSE pupil and it saves", async () => {
  const site = await E.seededSite();
  const t = await E.openStaff(site.sp, "st_107");
  const r = JSON.parse(t.ev(`(function(){
    switchTab("curentry"); renderCurEntry();
    const sel = document.getElementById("ceSubject"), opts = Array.prototype.map.call(sel.options, function(o){ return o.value; });
    for(let i = 0; i < opts.length; i++){
      sel.value = opts[i]; sel.dispatchEvent(new Event("change", {bubbles:true}));
      const d = document.getElementById("ceDrop"); d.value = "dp_2026_1"; d.dispatchEvent(new Event("change", {bubbles:true}));
      const b = document.querySelector('#ceTable .lvlin[data-ctx="predicted|dp_2026_1"]');
      if(b){ b.value = "4"; const ok = commitCurInput(b); return JSON.stringify({sid:opts[i], pid:b.getAttribute("data-pid"), ok:ok, v:(curGet(curIndex(), b.getAttribute("data-pid"), opts[i], "dp_2026_1", "predicted") || {}).value}); }
    }
    return JSON.stringify({none:true, opts:opts});
  })()`));
  assert.ok(!r.none, "a GCSE box for one of their subjects: " + JSON.stringify(r));
  assert.strictEqual(r.ok, true); assert.strictEqual(r.v, "4");
  assert.ok(await saveUntilClean(t));
  assert.ok((site.sp.lists.CurriculumResults || []).some((x) => x.PupilId === r.pid && x.SubjectId === r.sid && x.DataDropId === "dp_2026_1" && x.Kind === "predicted" && x.CurValue === "4"), "in SharePoint");
  t.close();
});

test("Staff entry: GCSE for their own pupils and subjects only, no targets, and My classes lands there", async () => {
  const site = await E.seededSite();
  const t = await E.openStaff(site.sp, "st_107");          /* Geography, 10A and 10B */
  const r = JSON.parse(t.ev(`(function(){
    switchTab("qualentry"); renderQualEntry();
    const opts = Array.prototype.map.call(document.getElementById("qeQual").options, function(o){ return o.value; });
    staffGo({s:"${SU("Geography")}", d:"dp_2026_1", y:"", g:"10A", k:"predicted"});
    const rows = Array.prototype.map.call(document.querySelectorAll("#qeTable tr[data-cerow]"), function(tr){ return tr.getAttribute("data-cerow"); });
    const outOfScope = rows.filter(function(pid){ return !(entryScopeIds.pairs[pid] && entryScopeIds.pairs[pid]["${SU("Geography")}"]); }).length;
    const targets = document.querySelectorAll('#qeTable .lvlin[data-ctx="target|"]').length;
    const box = document.querySelector('#qeTable .lvlin[data-ctx="predicted|dp_2026_1"]');
    const pid = box.getAttribute("data-pid");
    box.value = "5"; commitCurInput(box);
    /* a box for someone else's subject can't be saved */
    const refused = setCurResult(pid, "${SU("English")}", "dp_2026_1", "predicted", "9");
    return JSON.stringify({opts:opts, tab:activeTab, q:document.getElementById("qeQual").value, g:document.getElementById("qeGroup").value, rows:rows.length, outOfScope:outOfScope, targets:targets, pid:pid, refused:refused});
  })()`));
  assert.ok(r.opts.indexOf("gcse:" + SU("Geography")) >= 0, "GCSE Geography offered");
  assert.ok(r.opts.indexOf("gcse:" + SU("English")) < 0, "not someone else's subject");
  assert.strictEqual(r.tab, "qualentry"); assert.strictEqual(r.q, "gcse:" + SU("Geography")); assert.strictEqual(r.g, "10A");
  assert.ok(r.rows > 0 && r.outOfScope === 0, "own pupils only (" + r.rows + ")");
  assert.strictEqual(r.targets, 0, "targets are SLT's");
  assert.strictEqual(r.refused, false, "outside scope refused");
  assert.ok(await saveUntilClean(t));
  t.close();
  assert.ok(site.sp.lists.CurriculumResults.some((x) => x.CurKey === r.pid + "_" + SU("Geography") + "_dp_2026_1_predicted" && x.CurValue === "5"), "saved to SharePoint");
  assert.ok(!site.sp.lists.CurriculumResults.some((x) => x.CurKey === r.pid + "_" + SU("English") + "_dp_2026_1_predicted" && x.CurValue === "9"), "nothing outside scope");
});

test("a pupil on BTEC Science shows its grade box on the GCSE Science page, and it saves to the BTEC", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    gcseGo("${SU("Science")}", "dp_2026_1", "", "");
    const sel = document.querySelector('#qeTable [data-qualgrade$="|q_btecsci"]');
    if(!sel) return JSON.stringify({none:true});
    const pid = sel.getAttribute("data-qualgrade").split("|")[0];
    const lvl = document.querySelectorAll('#qeTable .lvlin[data-pid="' + pid + '"]').length;
    sel.value = "Level 2 Merit"; sel.dispatchEvent(new Event("change", {bubbles:true}));
    const own = qualOwnAt(pid, "q_btecsci", "dp_2026_1");
    return JSON.stringify({pid:pid, lvl:lvl, grade:own ? own.grade : null, still:!!document.querySelector('#qeTable [data-qualgrade="' + pid + '|q_btecsci"]')});
  })()`));
  assert.ok(!r.none, "a BTEC pupil is listed");
  assert.strictEqual(r.lvl, 0, "no GCSE boxes for them");
  assert.strictEqual(r.grade, "Level 2 Merit", "saved to the BTEC");
  assert.ok(r.still, "page redrawn in place");
  t.close();
});

test("the pupil page lists GCSEs with the other qualifications", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const ay = currentAY(), idx = curIndex();
    const ks4 = state.pupils.filter(function(p){ return +p.year === 11 && !qualForSubject(p.id, "${SU("English")}", "dp_2026_1"); })[0];
    const ks3 = state.pupils.filter(function(p){ return +p.year === 8; })[0];
    const h4 = profileQualsHtml(ks4), h3 = profileQualsHtml(ks3);
    const g = gcseJudge(ks4.id, "${SU("English")}", idx);
    return JSON.stringify({h4:h4, h3:h3, pred:g.pred ? g.pred.value : null, target:g.target ? g.target.value : null});
  })()`));
  assert.ok(/GCSE English/.test(r.h4) && /GCSE Maths/.test(r.h4), "English and Maths listed");
  assert.ok(r.h4.indexOf("target " + r.target) >= 0, "target shown");
  assert.ok(r.h4.indexOf("Now <strong>" + r.pred + "</strong>") >= 0, "grade now shown");
  assert.ok(!/GCSE /.test(r.h3), "nothing for a Year 8 pupil");
  assert.ok(!/GCSE PE|GCSE PSHE/.test(r.h4), "only subjects with GCSE grades saved");
  t.close();
});

test("curriculum statements for a pupil moved onto GCSE: GCSE framework, grade now, next steps from the next grade", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const ma = "${SU("Maths")}", idx = curIndex();
    /* a GCSE ladder that doesn't say GCSE in its name: its levels count as grades 3-6 */
    const gfw = {id:"fw_gma", name:"Maths ladder (higher)", subjectId:ma, kind:"levels", version:"1", active:true,
      levels:[3, 4, 5, 6].map(function(n){ return {id:"G" + n, name:"Grade " + n, map:"G" + n, equiv:"", statements:[0, 1, 2, 3].map(function(k){ return {id:"g" + n + "_" + k, strand:"", ref:"", text:"Grade " + n + " step " + k, key:true, ht:"", retired:false}; })}; })};
    state.frameworks.push(gfw);
    /* the Key Stage 3 framework suggests levels too */
    state.frameworks.filter(function(f){ return f.id === "fw_ma"; })[0].levels.forEach(function(l, i){ l.map = String(i + 1); });
    calcRev++; revision++;
    /* a Year 10-11 pupil with Key Stage 3 Maths sign-offs and a grade now */
    const p = state.pupils.filter(function(x){ const rw = fwRow(x.id, "fw_ma"); return usesGcse(x, currentAY(), ma) && rw && Object.keys(rw.marks).length && gcseJudge(x.id, ma, idx).pred && !qualForSubject(x.id, ma, "dp_2026_1"); })[0];
    const ks3 = state.pupils.filter(function(x){ const rw = fwRow(x.id, "fw_ma"); return !usesGcse(x, currentAY(), ma) && rw && Object.keys(rw.marks).length; })[0];
    const grade = gcseValue(gcseJudge(p.id, ma, idx).pred.value);
    const x = fwNextSteps(p.id, gfw, 3);
    const out = {stage:fwStage(gfw), forSub:(fwForSubject(ma, p.id) || {}).id, grade:grade, startGrade:x.start ? x.start.grade : null, level:x.L ? x.L.map : null,
      steps:x.steps.map(function(s){ return s.text; }), html:profileFwHtml(p), ks3For:(fwForSubject(ma, ks3.id) || {}).id, ks3Start:!!fwNextSteps(ks3.id, state.frameworks.filter(function(f){ return f.id === "fw_ma"; })[0], 3).start};
    /* no GCSE framework in the subject: the grade, with the curriculum one under it */
    state.frameworks = state.frameworks.filter(function(f){ return f.id !== "fw_gma"; }); calcRev++; revision++;
    out.htmlNoG = profileFwHtml(p);
    out.predEng = (gcseJudge(p.id, "${SU("English")}", idx).pred || {}).value || null;
    return JSON.stringify(out);
  })()`));
  assert.strictEqual(r.stage, "gcse", "a G1-G9 ladder is a GCSE framework");
  assert.strictEqual(r.forSub, "fw_gma", "a moved pupil is on the GCSE framework before any sign-off in it");
  assert.strictEqual(r.startGrade, r.grade, "starts from grade now");
  const want = "G" + Math.min(6, Math.max(3, r.grade + 1));
  assert.strictEqual(r.level, r.grade >= 6 ? "G6" : want, "next steps from the next grade up");
  assert.strictEqual(r.steps.length, 3);
  assert.ok(r.html.indexOf("<strong>Grade " + (r.grade === 0 ? "U" : r.grade) + "</strong>") >= 0, "pupil page shows the grade");
  assert.ok(r.html.indexOf(r.steps[0]) >= 0, "pupil page shows the next steps");
  assert.ok(/before GCSE/i.test(r.html), "Key Stage 3 framework folded under it");
  assert.strictEqual(r.ks3For, "fw_ma", "a Key Stage 3 pupil keeps the curriculum framework");
  assert.strictEqual(r.ks3Start, false);
  assert.ok(/No GCSE statements are set up for this subject/.test(r.htmlNoG) && /now/.test(r.htmlNoG), "no GCSE framework: the grade, then the curriculum steps");
  t.close();
});

test("export for one data drop: level, GCSE grade or qualification status, previous, progress", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    let got = null;
    const keep = downloadBlob;
    downloadBlob = function(n, c){ got = {n:n, c:c}; };
    try { exportDropCsv("dp_2026_1"); } finally { downloadBlob = keep; }
    const ay = acYearOf("2026-12-11");
    let expect = 0;
    state.pupils.forEach(function(p){ (state.subjects || []).forEach(function(su){ if(su.active && takesSubject(p, su, ay) && !isHidden("ps:" + p.id + "|" + su.id)) expect++; }); });
    switchTab("curentry"); document.getElementById("ceMode").value = "list"; renderCurEntry();
    return JSON.stringify({n:got.n, c:got.c, expect:expect, entry:document.querySelector('[data-dropexport]') ? document.querySelector('[data-dropexport]').className : ""});
  })()`));
  assert.ok(/^levels_Autumn_2026\.csv$/.test(r.n), r.n);
  const parse = (line) => { const out = []; let cur = "", q = false; for(let i = 0; i < line.length; i++){ const ch = line[i]; if(q){ if(ch === '"' && line[i + 1] === '"'){ cur += '"'; i++; } else if(ch === '"') q = false; else cur += ch; } else if(ch === '"') q = true; else if(ch === ","){ out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
  const lines = r.c.split("\n").map(parse);
  const head = lines[0];
  assert.deepStrictEqual(head, ["Pupil","UPN","Year","Group","Subject","Type","Autumn 2026","Previous","Previous drop","Progress since previous","Status"]);
  const rows = lines.slice(1).map((a) => Object.fromEntries(head.map((h, i) => [h, a[i]])));
  assert.strictEqual(rows.length, r.expect, "one row per pupil and subject they take");
  /* levels: progress worked out here from the made-up school, independently */
  const m = site.model, step = (v) => { const f = /^FLS(\d+)$/.exec(v); if(f) return +f[1] - 11; const x = /^([1-9])([EDS])$/.exec(v); return (+x[1] - 1) * 3 + "EDS".indexOf(x[2]); };
  const byName = {}, twice = {}; m.pupils.forEach((p) => { if(byName[p.name]) twice[p.name] = true; byName[p.name] = p; });
  const subByName = {}; m.subjects.forEach((s) => { subByName[s.name] = s.id; });
  const order = ["dp_2024_0","dp_2024_1","dp_2024_2","dp_2024_3","dp_2024_4","dp_2024_5","dp_2025_0","dp_2025_1","dp_2025_2","dp_2025_3","dp_2025_4","dp_2025_5","dp_2026_0"];
  let checked = 0;
  rows.filter((x) => x.Type === "Level" && x["Autumn 2026"] && !twice[x.Pupil]).forEach((x) => {
    const p = byName[x.Pupil], sid = subByName[x.Subject];
    const recs = m.curResults.filter((c) => c.pupilId === p.id && c.subjectId === sid && c.kind === "level");
    const now = recs.find((c) => c.dataPointId === "dp_2026_1");
    let prev = null; for(let i = order.length - 1; i >= 0 && !prev; i--) prev = recs.find((c) => c.dataPointId === order[i]) || null;
    assert.strictEqual(x["Autumn 2026"], now.value, "level");
    assert.strictEqual(x.Previous, prev ? prev.value : "", "previous");
    const d = prev ? step(now.value) - step(prev.value) : null;
    const want = d == null ? "" : d === 0 ? "No change" : (d > 0 ? "Up " : "Down ") + Math.abs(d) + " step" + (Math.abs(d) === 1 ? "" : "s");
    assert.strictEqual(x["Progress since previous"], want, x.Pupil + " " + x.Subject);
    checked++;
  });
  assert.ok(checked > 100, "levels checked: " + checked);
  assert.ok(rows.some((x) => x.Type === "GCSE" && /^[1-9U]$/.test(x["Autumn 2026"]) && /^(Up \d+ grades?|Down \d+ grades?|No change)$/.test(x["Progress since previous"])), "GCSE rows with grade progress");
  const btec = rows.filter((x) => /BTEC Applied Science/.test(x.Type));
  assert.ok(btec.length > 0 && btec.every((x) => /^(Started|On track|At risk|Entered|Achieved|Not achieved|Not started)/.test(x["Autumn 2026"]) && x.Status), "BTEC rows say where they are");
  assert.ok(rows.some((x) => x.Status === "Not entered" && !x["Autumn 2026"] && !x["Progress since previous"]), "missing ones say so");
  assert.ok(rows.every((x) => x.Previous || !x["Progress since previous"] || /BTEC|Catering|Sport/.test(x.Type)), "no progress without a previous result");
  assert.ok(/noentry/.test(r.entry), "the Enter levels button is SLT only");
  t.close();
});

test("review: a subject that isn't GCSE (PSHE) keeps Year 10+ pupils on Enter levels, and its links stay on it", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const out = {items:gcseEntryItems(byId(state.settings.dataPoints, "dp_2026_1")).map(function(g){ return g.id; })};
    staffGo({s:"${SU("PSHE")}", d:"dp_2026_1", y:"10", g:"", k:"predicted"});
    out.tab = activeTab; out.sub = fieldVal("ceSubject");
    out.boxes = document.querySelectorAll('#ceTable .lvlin[data-sid="${SU("PSHE")}"]').length;
    out.ks4 = Array.prototype.filter.call(document.querySelectorAll('#ceTable .lvlin[data-sid="${SU("PSHE")}"]'), function(b){ return parseInt(yearAt(byId(state.pupils, b.getAttribute("data-pid")), currentAY()), 10) >= 10; }).length;   /* V42.20: PSHE is on levels for everyone */
    out.link = !!document.querySelector("#ceTable [data-gcse-go]");
    /* a GCSE subject still points its Year 11 pupils to GCSE */
    document.getElementById("ceSubject").value = "${SU("Maths")}"; document.getElementById("ceYear").value = "11"; renderCurEntry();
    out.mathsLink = !!document.querySelector("#ceTable [data-gcse-go]");
    staffGo({s:"${SU("Maths")}", d:"dp_2026_1", y:"11", g:"", k:"predicted"});
    out.mathsTab = activeTab; out.mathsQual = fieldVal("qeQual");
    return JSON.stringify(out);
  })()`));
  assert.ok(r.items.indexOf("gcse:" + SU("PSHE")) < 0, "no GCSE PSHE page");
  assert.strictEqual(r.tab, "curentry", "the PSHE card opens Enter levels");
  assert.strictEqual(r.sub, SU("PSHE"));
  assert.ok(r.boxes > 0 && r.ks4 > 0, "Year 10 PSHE pupils have level boxes (" + r.ks4 + ")");
  assert.strictEqual(r.link, false, "no link to a GCSE page that doesn't exist");
  assert.strictEqual(r.mathsLink, true, "Maths Year 11 still points to GCSE");
  assert.strictEqual(r.mathsTab, "qualentry"); assert.strictEqual(r.mathsQual, "gcse:" + SU("Maths"));
  t.close();
});

test("review: Enter moves past a pupil whose BTEC grade is entered instead", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    gcseGo("${SU("Science")}", "dp_2026_1", "", "");
    const rows = Array.prototype.slice.call(document.querySelectorAll("#qeTable tbody tr"));
    const i = rows.findIndex(function(tr, k){ return tr.querySelector('.lvlin[data-ctx^="predicted|"]') && rows[k + 1] && !rows[k + 1].querySelector(".lvlin"); });
    if(i < 0) return JSON.stringify({none:true});
    const el = rows[i].querySelector('.lvlin[data-ctx^="predicted|"]'); el.focus(); ceMove(el, 1, 0);
    const next = rows.slice(i + 1).map(function(tr){ return tr.querySelector('.lvlin[data-ctx^="predicted|"]'); }).filter(Boolean)[0];
    const a = document.activeElement;
    return JSON.stringify({from:el.getAttribute("data-row"), to:a.getAttribute("data-row"), want:next ? next.getAttribute("data-row") : null, sameCol:a.getAttribute("data-ctx").split("|")[0]});
  })()`));
  assert.ok(!r.none, "a BTEC pupil sits between two GCSE pupils");
  assert.strictEqual(r.to, r.want, "moved to the next box down (" + r.from + " -> " + r.to + ")");
  assert.strictEqual(r.sameCol, "predicted", "same column");
  t.close();
});

test("review: the drop export doesn't run in Staff entry", async () => {
  const site = await E.seededSite();
  const t = await E.openStaff(site.sp, "st_107");
  const r = t.ev(`(function(){ let got = null; const keep = downloadBlob; downloadBlob = function(n){ got = n; }; try { exportDropCsv("dp_2026_1"); } finally { downloadBlob = keep; } return String(got); })()`);
  assert.strictEqual(r, "null", "nothing downloaded");
  t.close();
});

(async () => {
  const filter = process.argv[2] ? new RegExp(process.argv[2], "i") : null;
  let pass = 0, fail = 0;
  for(const tc of tests){
    if(filter && !filter.test(tc.name)) continue;
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 12).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
