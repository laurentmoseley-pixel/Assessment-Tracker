/* V42.17: Staff entry locks on the data format (not every build), BTEC U (ungraded), the move to GCSE on
   the case study chart, other qualifications on Who does what, Pupil settings' one box per subject, and
   Add pupils going to Who does what. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_onepage.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const only = process.argv[2] || "";
const SU = (n) => "su_" + n.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 12);
async function saveUntilClean(t){
  for(let i = 0; i < 8; i++){
    t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } retryCount = 0; bigSaveOK = true; window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });");
    await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000);
    await L.settle(30);
    if(!t.ev("dirty")) return true;
  }
  return false;
}
function setSetting(sp, title, value){
  const l = sp.lists.Settings, it = l.find((x) => x.Title === title);
  if(it) it.SettingValue = value;
  else l.push({Id:l.reduce((m, x) => Math.max(m, x.Id), 0) + 1, Title:title, SettingValue:value});
}

test("Staff entry keeps saving after a newer SLT build has saved; it locks only when the data format moves on", async () => {
  const site = await E.seededSite();
  const a = await E.openSlt(site.sp);
  a.ev(`setCurResult(state.pupils[0].id, "${SU("Maths")}", "dp_2026_1", "level", "3D")`);
  assert.ok(await saveUntilClean(a));
  const fmt = site.sp.lists.Settings.find((x) => x.Title === "dataFormat");
  assert.ok(fmt && fmt.SettingValue === "1", "the SLT tracker writes the data format");
  a.close();
  /* a newer SLT build has saved since */
  setSetting(site.sp, "appBuild", "99.0");   /* newer than any real build */
  let b = await E.openStaff(site.sp, "st_104");
  const pairs = JSON.parse(b.ev("JSON.stringify(entryScopeIds.pairs)")), pid = Object.keys(pairs)[0], sid = Object.keys(pairs[pid])[0];
  assert.strictEqual(b.ev("olderCopy()"), false, "not locked by a newer build");
  b.ev(`setCurResult(${JSON.stringify(pid)}, ${JSON.stringify(sid)}, "dp_2026_1", "level", "4E")`);
  assert.ok(await saveUntilClean(b), "saves");
  assert.ok(site.sp.lists.CurriculumResults.some((x) => x.PupilId === pid && x.SubjectId === sid && x.DataDropId === "dp_2026_1" && x.Kind === "level" && x.CurValue === "4E"));
  b.close();
  /* the SLT copy still locks on a newer build */
  const s2 = await E.openSlt(site.sp);
  assert.strictEqual(s2.ev("olderCopy()"), true, "an older SLT copy still locks");
  s2.close();
  /* the data format moves on: Staff entry locks and says why */
  setSetting(site.sp, "dataFormat", "2");
  b = await E.openStaff(site.sp, "st_104");
  await L.settle(50);
  assert.strictEqual(b.ev("olderCopy()"), true, "locked");
  assert.ok(/too old/.test(b.ev(`(document.getElementById("oldCopyBanner") || {}).textContent || ""`)), "says why");
  b.ev(`setCurResult(${JSON.stringify(pid)}, ${JSON.stringify(sid)}, "dp_2026_1", "level", "4D")`);
  b.ev("window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; })");
  await L.until(() => b.ev("window.__d === true"), 20000).catch(() => {});
  await L.settle(100);
  assert.ok(!site.sp.lists.CurriculumResults.some((x) => x.PupilId === pid && x.SubjectId === sid && x.DataDropId === "dp_2026_1" && x.Kind === "level" && x.CurValue === "4D"), "nothing saved");
  b.close();
});

test("BTEC: U (ungraded) is on the list below Pass, saves, and an import of Ungraded reads as U", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const q = byId(quals(), "q_btecsci"), g = qualGrades(q);
    switchTab("curentry"); document.getElementById("ceMode").value = "list"; renderCurEntry();
    document.getElementById("ceSubject").value = "${SU("Science")}"; document.getElementById("ceDrop").value = "dp_2026_1"; document.getElementById("ceYear").value = ""; renderCurEntry();
    const sel = document.querySelector("#ceTable select.qualgradein");
    const opt = Array.prototype.filter.call(sel.options, function(o){ return o.value === "U"; })[0];
    const k = sel.getAttribute("data-qualgrade").split("|");
    sel.value = "U"; sel.dispatchEvent(new Event("change", {bubbles:true}));
    return JSON.stringify({first:g[0], lower:qualGradePoints(q, "U") < qualGradePoints(q, "Level 1 Pass"), label:opt ? opt.textContent : null, pid:k[0], saved:(qualOwnAt(k[0], k[1], "dp_2026_1") || {}).grade, sport:qualGrades(byId(quals(), "q_btecsport"))[0]});
  })()`));
  assert.strictEqual(r.first, "U"); assert.ok(r.lower); assert.strictEqual(r.sport, "U");
  assert.strictEqual(r.label, "U (ungraded)");
  assert.strictEqual(r.saved, "U");
  assert.ok(await saveUntilClean(t));
  const row = site.sp.lists.QualResults.find((x) => x.PupilId === r.pid && x.QualId === "q_btecsci" && x.DataDropId === "dp_2026_1");
  assert.strictEqual(row.QualGrade, "U", "in SharePoint");
  row.QualGrade = "Ungraded";
  t.close();
  t = await E.openSlt(site.sp);
  assert.strictEqual(t.ev(`(qualOwnAt(${JSON.stringify(r.pid)}, "q_btecsci", "dp_2026_1") || {}).grade`), "U", "Ungraded reads as U");
  t.close();
});

test("Case study chart: GCSE grades are triangles on a GCSE scale on the right; the level scale doesn't repeat beyond 9S", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const p = state.pupils.filter(function(x){ return state.curResults.some(function(c){ return c.pupilId === x.id && c.kind === "predicted"; }) && state.curResults.some(function(c){ return c.pupilId === x.id && c.kind === "level"; }); })[0];
    switchTab("cases"); const s = document.getElementById("casePupil"); s.value = p.id; s.dispatchEvent(new Event("change", {bubbles:true}));
    document.getElementById("caseStartFrom").value = "2025-09-01"; document.querySelector("[data-case-start]").click();
    const c = chartSpecs.case_lv.config, sc = c.options.scales, ds = c.data.datasets.filter(function(d){ return d.label !== "Case study start"; });
    const gpts = [].concat.apply([], ds.map(function(d){ return d.data.filter(function(q){ return q.g; }); }));
    const fake = {ticks:[]}; sc.g.afterBuildTicks(fake);
    return JSON.stringify({hasG:!!sc.g, right:sc.g && sc.g.position, gpts:gpts.length, style:ds[0].pointStyle({raw:{g:true}}), style2:ds[0].pointStyle({raw:{g:false}}),
      above:sc.y.ticks.callback(10.5 > sc.y.max ? sc.y.max : 10.5), low:sc.y.ticks.callback(5), gticks:fake.ticks.map(function(t){ return sc.g.ticks.callback(t.value); }),
      sub:document.querySelector("#cc_case_lv").textContent});
  })()`));
  assert.ok(r.hasG && r.right === "right", "a GCSE scale on the right");
  assert.ok(r.gpts > 0, "GCSE points marked");
  assert.strictEqual(r.style, "triangle"); assert.strictEqual(r.style2, "circle");
  assert.strictEqual(r.low, "5E");
  assert.ok(!/beyond/.test(r.above), "no 'beyond 9S' labels: " + r.above);
  assert.ok(r.gticks.length > 0 && r.gticks.every((x) => /^G[1-9]$/.test(x)), JSON.stringify(r.gticks));
  assert.ok(/triangles are GCSE grades/.test(r.sub), r.sub.slice(0, 200));
  t.close();
});

test("Who does what: a qualification that isn't a subject's route has its own column; Show narrows it; Add pupils on Qualifications opens it", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    window.confirm = function(){ return true; };
    switchTab("whodoes"); document.getElementById("wdYear").value = "10"; document.getElementById("wdYear").dispatchEvent(new Event("change", {bubbles:true}));
    const out = {cols:whoOtherQuals().map(function(q){ return q.id; })};
    const dp = latestDropForEntry(), QID = out.cols[0]; out.qname = qualTitle(byId(quals(), QID));
    const cell = Array.prototype.filter.call(document.querySelectorAll('#wdBody select[data-wdq$="|' + QID + '"]'), function(s){ return !s.value; })[0];
    const pid = cell.getAttribute("data-wdq").split("|")[0];
    cell.value = "1"; cell.dispatchEvent(new Event("change", {bubbles:true}));
    out.on = (qualAt(pid, QID, dp.id) || {}).status;
    document.querySelector('#wdBody select[data-wdq="' + pid + '|' + QID + '"]').value = ""; document.querySelector('#wdBody select[data-wdq="' + pid + '|' + QID + '"]').dispatchEvent(new Event("change", {bubbles:true}));
    out.off = (qualAt(pid, QID, dp.id) || {}).status;
    /* Show: one qualification */
    const sh = document.getElementById("wdShow"); sh.value = "q:" + QID; sh.dispatchEvent(new Event("change", {bubbles:true}));
    out.heads = Array.prototype.map.call(document.querySelectorAll("#wdBody th.wdsub"), function(h){ return h.firstChild.textContent; });
    /* the whole column */
    const all = document.querySelector('#wdBody select[data-wdqall="' + QID + '"]'); all.value = "1"; all.dispatchEvent(new Event("change", {bubbles:true}));
    out.allOn = state.pupils.filter(function(p){ return String(p.year) === "10"; }).every(function(p){ return whoQualOn(p.id, byId(quals(), QID), dp); });
    out.sportIsPE = whoQuals(byId(state.subjects, qualSubjectId(byId(quals(), "q_btecsport")))).some(function(q){ return q.id === "q_btecsport"; });
    /* Qualifications page: Add pupils at the current drop opens Who does what for that qualification */
    wdSel.show = ""; switchTab("qualentry");
    const qs = document.getElementById("qeQual"); qs.value = "q_btecsci"; qs.dispatchEvent(new Event("change", {bubbles:true}));
    const qd = document.getElementById("qeDrop"); qd.value = dp.id; qd.dispatchEvent(new Event("change", {bubbles:true}));
    document.querySelector('#tab-qualentry [data-act="qual-add-pupils"]').click();
    out.went = !document.getElementById("tab-whodoes").hidden; out.show = document.getElementById("wdShow").value;
    /* at an earlier drop it adds as before */
    const dps = orderedDataPoints(), earlier = dps[dps.findIndex(function(d){ return d.id === dp.id; }) - 1];
    switchTab("qualentry"); qd.value = earlier.id; qd.dispatchEvent(new Event("change", {bubbles:true}));
    document.querySelector('#tab-qualentry [data-act="qual-add-pupils"]').click();
    out.modal = /Add pupils/i.test((document.getElementById("modalTitle") || {}).textContent || "");
    return JSON.stringify(out);
  })()`));
  assert.ok(r.cols.length >= 1, "a qualification that isn't a route has a column");
  assert.ok(r.cols.indexOf("q_btecsci") < 0 && r.cols.indexOf("q_btecsport") < 0 && r.sportIsPE, "BTECs that replace a subject's level are that subject's route, not columns");
  assert.strictEqual(r.on, "started"); assert.strictEqual(r.off, "withdrawn");
  assert.strictEqual(r.heads.length, 1); assert.strictEqual(r.heads[0], r.qname, JSON.stringify(r.heads));
  assert.ok(r.allOn, "the whole column");
  assert.ok(r.went, "Add pupils at the current drop goes to Who does what"); assert.strictEqual(r.show, "s:" + SU("Science"));
  assert.ok(r.modal, "earlier drop: the Add pupils box as before");
  assert.ok(await saveUntilClean(t));
  t.close();
});

test("Pupil settings: one Doing-this-year box per subject, the same as Who does what", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const ay = currentAY(), dp = latestDropForEntry(), ma = byId(state.subjects, "${SU("Maths")}");
    const p = state.pupils.filter(function(x){ return String(yearAt(x, ay)) === "8" && takesSubject(x, ma, ay); })[0];
    openPupilSettings(p.id);
    const out = {boxes:document.querySelectorAll("#drawerBody select[data-psroute]").length, subs:state.subjects.filter(function(s){ return s.active; }).length,
      show:document.querySelectorAll("#drawerBody [data-pshow]").length, add:!!document.getElementById("ptAddSub"), head:/Doing this year/.test(document.getElementById("drawerBody").textContent)};
    const sel = document.querySelector('#drawerBody select[data-psroute="' + p.id + '|' + ma.id + '"]');
    out.before = sel.value;
    sel.value = ""; sel.dispatchEvent(new Event("change", {bubbles:true}));
    out.after = whoRoute(p, ma, ay, dp, gcsePageSubjects()); out.hidden = isHidden("ps:" + p.id + "|" + ma.id);
    const sel2 = document.querySelector('#drawerBody select[data-psroute="' + p.id + '|' + ma.id + '"]');
    out.again = sel2 ? sel2.value : null;
    sel2.value = "levels"; sel2.dispatchEvent(new Event("change", {bubbles:true}));
    out.back = whoRoute(p, ma, ay, dp, gcsePageSubjects());
    return JSON.stringify(out);
  })()`));
  assert.ok(r.head); assert.strictEqual(r.boxes, r.subs, "a box for every active subject");
  assert.strictEqual(r.show, 0, "no separate Show tick"); assert.strictEqual(r.add, false, "no separate Add a subject");
  assert.strictEqual(r.before, "levels"); assert.strictEqual(r.after, ""); assert.ok(r.hidden); assert.strictEqual(r.again, "");
  assert.strictEqual(r.back, "levels");
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const x of tests){
    if(only && x.name.indexOf(only) < 0) continue;
    const t0 = Date.now();
    try { await x.fn(); pass++; console.log("PASS  " + x.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + x.name + "\n      " + String(e && e.stack || e).split("\n").slice(0, 10).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
