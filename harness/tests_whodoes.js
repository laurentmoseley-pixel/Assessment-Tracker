/* V42.16: Who does what (every pupil and subject on one page, each cell a route), "not taking" meaning
   out everywhere, sign-off grids following the route, and qualification rows on Enter levels showing the
   qualification's own status. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_whodoes.js */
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
/* every pupil|subject route, as the page works it out */
const routes = (t) => JSON.parse(t.ev(`(function(){ const ay = currentAY(), dp = latestDropForEntry(), g = gcsePageSubjects(), o = {};
  state.pupils.forEach(function(p){ (state.subjects || []).filter(function(s){ return s.active; }).forEach(function(su){ o[p.id + "|" + su.id] = whoRoute(p, su, ay, dp, g); }); }); return JSON.stringify(o); })()`));

test("Enter levels: a pupil on a BTEC shows the qualification's own status, their last grade, and no level suggestion", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("curentry"); document.getElementById("ceMode").value = "list"; renderCurEntry();
    document.getElementById("ceSubject").value = "${SU("Science")}"; document.getElementById("ceDrop").value = "dp_2026_1"; document.getElementById("ceYear").value = ""; renderCurEntry();
    const rows = Array.prototype.filter.call(document.querySelectorAll("#ceTable tr[data-cerow]"), function(tr){ return tr.querySelector("[data-qgrade], select.qualin, select[data-qual]") || /BTEC/.test(tr.textContent); });
    const dp = byId(state.settings.dataPoints, "dp_2026_1");
    const out = rows.map(function(tr){
      const pid = tr.getAttribute("data-cerow"), qf = qualForSubject(pid, "${SU("Science")}", "dp_2026_1");
      const rec = qf ? qualAt(pid, qf.q.id, "dp_2026_1") : null, S = rec ? QUAL_STATUS_BY[rec.status] : null;
      const tds = tr.querySelectorAll("td"), prev = qf ? qualPrevGrade(pid, qf.q.id, dp) : null;
      return {pid:pid, qf:!!qf, st:tr.querySelector("[data-cest]").textContent, want:S ? S.label : "", prevCell:tds[3] ? tds[3].textContent : "", prev:prev ? prev.grade : "",
        sug:tr.querySelector("[data-fwsug]") ? tr.querySelector("[data-fwsug]").textContent : "", btnUse:!!tr.querySelector("[data-fwuse]")};
    }).filter(function(x){ return x.qf; });
    return JSON.stringify(out);
  })()`));
  assert.ok(r.length > 2, "BTEC Science pupils on Enter levels: " + r.length);
  r.forEach((x) => {
    assert.ok(x.want && x.st.indexOf(x.want) >= 0, "status is the qualification's own: " + JSON.stringify(x));
    assert.ok(!/^\s*BTEC/.test(x.st), "not just the qualification's name: " + x.st);
    assert.strictEqual(x.prevCell.trim(), x.prev || "—", "Previous is their last grade");
    assert.strictEqual(x.btnUse, false, "no level suggestion to click");
  });
  /* a grade typed shows the move underneath */
  const m = JSON.parse(t.ev(`(function(){
    const x = ${JSON.stringify(r[0].pid)}, qf = qualForSubject(x, "${SU("Science")}", "dp_2026_1");
    setQualResult(x, qf.q.id, "dp_2026_0", {grade:"Level 2 Pass", status:"ontrack"});
    setQualResult(x, qf.q.id, "dp_2026_1", {grade:"Level 2 Merit", status:"atrisk"});
    const s = ceQualStatus(byId(state.pupils, x), qualForSubject(x, "${SU("Science")}", "dp_2026_1"), byId(state.settings.dataPoints, "dp_2026_1"));
    return JSON.stringify(s);
  })()`));
  assert.ok(/At risk/.test(m.html) && /up from Level 2 Pass/.test(m.html), m.html);
  assert.strictEqual(m.rowCls, "row-watch");
  t.close();
});

test("Who does what: the page shows every pupil and subject, each cell matching the rest of the tracker", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("whodoes"); wdSel.year = ""; renderWhoDoes();   /* V43.17: opens on one year group */
    const subs = (state.subjects || []).filter(function(s){ return s.active; });
    const sels = document.querySelectorAll("#wdBody select[data-wd]");
    const ay = currentAY(), dp = latestDropForEntry();
    const bad = Array.prototype.filter.call(sels, function(s){
      const k = s.getAttribute("data-wd").split("|"), p = byId(state.pupils, k[0]), su = byId(state.subjects, k[1]);
      const takes = takesSubject(p, su, ay), qf = qualForSubject(p.id, su.id, dp.id), g = usesGcse(p, ay, su.id) && gcsePageSubjects()[su.id];
      const want = !takes ? "" : (qf ? "q:" + qf.q.id : (g && !subjIsCov(su) ? "gcse" : "levels"));
      return s.value !== want;
    }).length;
    return JSON.stringify({tab:!document.getElementById("tab-whodoes").hidden, n:sels.length, want:state.pupils.length * subs.length, bad:bad,
      heads:document.querySelectorAll("#wdBody th.wdsub").length, subs:subs.length, oq:(typeof whoOtherQuals === "function" ? whoOtherQuals().length : 0), nav:Array.prototype.map.call(document.querySelectorAll("#subnav [data-tab]"), function(b){ return b.getAttribute("data-tab"); })});
  })()`));
  assert.ok(r.tab, "the page opens");
  assert.ok(r.nav.indexOf("whodoes") >= 0, "under Pupils: " + r.nav);
  assert.strictEqual(r.n, r.want, "a cell for every pupil and subject");
  assert.strictEqual(r.heads, r.subs + r.oq, "a column per subject, then per other qualification");
  assert.strictEqual(r.bad, 0, "every cell shows the pupil's route");
  t.close();
  const s = await E.openStaff(site.sp, "st_101");
  assert.strictEqual(s.ev(`!!document.querySelector('#subnav [data-tab="whodoes"]') || ENTRY_TABS.indexOf("whodoes") >= 0`), false, "not in Staff entry");
  s.close();
});

test("Who does what: switching routes changes Enter levels, the qualification and sign-off, and saves", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    window.confirm = function(){ return true; };
    const ay = currentAY(), dp = latestDropForEntry(), sci = byId(state.subjects, "${SU("Science")}"), ma = byId(state.subjects, "${SU("Maths")}");
    const g = gcsePageSubjects();
    const y9 = state.pupils.filter(function(p){ return String(yearAt(p, ay)) === "9" && takesSubject(p, ma, ay); })[0];
    const y10 = state.pupils.filter(function(p){ return String(yearAt(p, ay)) === "10" && whoRoute(p, sci, ay, dp, g) === "gcse"; })[0];
    const set = function(p, su, route){
      switchTab("whodoes");
      const s = document.querySelector('#wdBody select[data-wd="' + p.id + '|' + su.id + '"]');
      if(!s){ document.getElementById("wdYear").value = ""; document.getElementById("wdYear").dispatchEvent(new Event("change", {bubbles:true})); }
      const el = document.querySelector('#wdBody select[data-wd="' + p.id + '|' + su.id + '"]');
      el.value = route; el.dispatchEvent(new Event("change", {bubbles:true}));
      return whoRoute(p, su, ay, dp, gcsePageSubjects());
    };
    const ctxOf = function(p, su){
      switchTab("curentry"); document.getElementById("ceMode").value = "list"; renderCurEntry();
      document.getElementById("ceSubject").value = su.id; document.getElementById("ceDrop").value = dp.id; document.getElementById("ceYear").value = ""; document.getElementById("ceGroup").value = ""; renderCurEntry();
      const tr = document.querySelector('#ceTable tr[data-cerow="' + p.id + '"]');
      if(!tr) return "absent";
      const i = tr.querySelector(".lvlin[data-ctx]"); if(i) return i.getAttribute("data-ctx").split("|")[0];
      return tr.querySelector("select") ? "qual" : "other";
    };
    const out = {};
    /* Year 9 Maths: levels -> GCSE (early) -> levels */
    out.y9a = set(y9, ma, "gcse"); out.y9ctxA = ctxOf(y9, ma); out.y9gs = state.gcseBySub[y9.id + "|" + ma.id];
    out.y9b = set(y9, ma, "levels"); out.y9ctxB = ctxOf(y9, ma); out.y9gs2 = state.gcseBySub[y9.id + "|" + ma.id] || "";
    /* Year 10 Science: GCSE -> BTEC Science -> levels -> not taking -> GCSE */
    out.c1 = set(y10, sci, "q:q_btecsci"); out.ctx1 = ctxOf(y10, sci); out.st1 = (qualAt(y10.id, "q_btecsci", dp.id) || {}).status;
    out.c2 = set(y10, sci, "levels"); out.ctx2 = ctxOf(y10, sci); out.st2 = (qualAt(y10.id, "q_btecsci", dp.id) || {}).status; out.gs2 = state.gcseBySub[y10.id + "|" + sci.id];
    const before = state.curResults.filter(function(x){ return x.pupilId === y10.id && x.subjectId === sci.id; }).length;
    out.c3 = set(y10, sci, ""); out.ctx3 = ctxOf(y10, sci); out.kept = state.curResults.filter(function(x){ return x.pupilId === y10.id && x.subjectId === sci.id; }).length === before;
    out.hidden = isHidden("ps:" + y10.id + "|" + sci.id);
    out.c4 = set(y10, sci, "gcse"); out.ctx4 = ctxOf(y10, sci); out.hidden4 = isHidden("ps:" + y10.id + "|" + sci.id);
    /* a column at a time: everyone shown in Year 9 on GCSE Maths */
    switchTab("whodoes"); document.getElementById("wdYear").value = "9"; document.getElementById("wdYear").dispatchEvent(new Event("change", {bubbles:true}));
    const all = document.querySelector('#wdBody select[data-wdall="' + ma.id + '"]'); all.value = "gcse"; all.dispatchEvent(new Event("change", {bubbles:true}));
    out.y9all = state.pupils.filter(function(p){ return String(p.year) === "9"; }).every(function(p){ return whoRoute(p, ma, ay, dp, gcsePageSubjects()) === "gcse"; });
    out.y9ids = state.pupils.filter(function(p){ return String(p.year) === "9"; }).map(function(p){ return p.id; });
    out.y9 = y9.id; out.y10 = y10.id;
    return JSON.stringify(out);
  })()`));
  assert.strictEqual(r.y9a, "gcse"); assert.strictEqual(r.y9ctxA, "predicted", "Year 9 on GCSE gets a GCSE box"); assert.ok(r.y9gs, "from this year");
  assert.strictEqual(r.y9b, "levels"); assert.strictEqual(r.y9ctxB, "level"); assert.strictEqual(r.y9gs2, "", "back to the default");
  assert.strictEqual(r.c1, "q:q_btecsci"); assert.strictEqual(r.ctx1, "qual", "BTEC box on Enter levels"); assert.strictEqual(r.st1, "started");
  assert.strictEqual(r.c2, "levels"); assert.strictEqual(r.ctx2, "level"); assert.strictEqual(r.st2, "withdrawn", "left the BTEC"); assert.strictEqual(r.gs2, "levels", "kept on levels in Year 10");
  assert.strictEqual(r.c3, ""); assert.strictEqual(r.ctx3, "absent", "not taking: off Enter levels"); assert.ok(r.kept, "past data kept"); assert.ok(r.hidden);
  assert.strictEqual(r.c4, "gcse"); assert.strictEqual(r.ctx4, "predicted"); assert.strictEqual(r.hidden4, false);
  assert.ok(r.y9all, "the whole column");
  const want = routes(t);
  assert.ok(await saveUntilClean(t));
  t.close();
  t = await E.openSlt(site.sp);
  const got = routes(t);
  const diff = Object.keys(want).filter((k) => want[k] !== got[k]);
  assert.deepStrictEqual(diff, [], "the same after reopening from SharePoint");
  t.close();
});

test("Not taking leaves a pupil out of the sign-off grid; frameworks follow the route; a pupil outside the subject's years can be added", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const ay = currentAY(), ma = byId(state.subjects, "${SU("Maths")}"), fw = fwById("fw_ma");
    const inGrid = function(f, pid){ return fwPupilsFor(f).some(function(p){ return p.id === pid; }); };
    const p = fwPupilsFor(fw)[0];
    const out = {before:inGrid(fw, p.id)};
    whoSetRoute(p.id, ma.id, "");
    out.after = inGrid(fw, p.id);
    whoSetRoute(p.id, ma.id, "levels");
    out.back = inGrid(fw, p.id);
    /* a GCSE framework for Maths as well: each pupil on the one for their route */
    const g = JSON.parse(JSON.stringify(fw)); g.id = "fw_ma_gcse"; g.name = "Maths GCSE framework"; state.frameworks.push(g);
    const cur = fwPupilsFor(fw), gc = fwPupilsFor(g);
    out.curGcse = cur.filter(function(x){ return usesGcse(x, ay, ma.id); }).length;
    out.gcseCur = gc.filter(function(x){ return !usesGcse(x, ay, ma.id); }).length;
    out.split = cur.length > 0 && gc.length > 0;
    /* a qualification instead of levels: off the subject's grid */
    const sci = byId(state.subjects, "${SU("Science")}");
    state.frameworks.push({id:"fw_sci", name:"Science framework", subjectId:sci.id, kind:"levels", active:true, levels:JSON.parse(JSON.stringify(fw.levels))});
    const dp = latestDropForEntry();
    out.qualInGrid = fwPupilsFor(fwById("fw_sci")).filter(function(x){ return qualForSubject(x.id, sci.id, dp.id); }).length;
    /* outside the subject's years */
    ma.years = "7,8,9"; const y11 = state.pupils.filter(function(x){ return String(yearAt(x, ay)) === "11"; })[0];
    out.y11before = takesSubject(y11, ma, ay);
    whoSetRoute(y11.id, ma.id, "levels");
    out.y11after = takesSubject(y11, ma, ay) && isHidden("pt:" + y11.id + "|" + ma.id);
    return JSON.stringify(out);
  })()`));
  assert.strictEqual(r.before, true); assert.strictEqual(r.after, false, "not taking: off the sign-off grid"); assert.strictEqual(r.back, true);
  assert.ok(r.split, "both grids have pupils");
  assert.strictEqual(r.curGcse, 0, "no GCSE pupils on the curriculum framework");
  assert.strictEqual(r.gcseCur, 0, "no levels pupils on the GCSE framework");
  assert.strictEqual(r.qualInGrid, 0, "pupils on BTEC Science aren't on the Science grid");
  assert.strictEqual(r.y11before, false); assert.strictEqual(r.y11after, true, "added outside the subject's years");
  t.close();
});

test("Who does what: a finished qualification stays the route, and the page says so", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const ay = currentAY(), dp = latestDropForEntry(), sci = byId(state.subjects, "${SU("Science")}");
    const p = state.pupils.filter(function(x){ return whoRoute(x, sci, ay, dp, gcsePageSubjects()) === "q:q_btecsci"; })[0];
    setQualResult(p.id, "q_btecsci", dp.id, {status:"achieved", grade:"Level 2 Merit"});
    let msg = ""; const old = toast; toast = function(m){ msg = m; };
    switchTab("whodoes"); document.getElementById("wdYear").value = ""; document.getElementById("wdYear").dispatchEvent(new Event("change", {bubbles:true}));
    const el = document.querySelector('#wdBody select[data-wd="' + p.id + '|' + sci.id + '"]'); el.value = "levels"; el.dispatchEvent(new Event("change", {bubbles:true}));
    toast = old;
    return JSON.stringify({route:whoRoute(p, sci, ay, dp, gcsePageSubjects()), status:qualAt(p.id, "q_btecsci", dp.id).status, msg:msg});
  })()`));
  assert.strictEqual(r.route, "q:q_btecsci"); assert.strictEqual(r.status, "achieved", "not withdrawn");
  assert.ok(/finished it/.test(r.msg), r.msg);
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
