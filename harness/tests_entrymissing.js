/* V42.18: Entry progress counts a BTEC (or similar) grade as entered, and each percentage opens the
   pupils still to enter, with a way to enter them. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_entrymissing.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const only = process.argv[2] || "";
const SU = (n) => "su_" + n.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 12);

/* worked out here, separately from the page: who in a subject and year is still to enter for a drop */
const WANT = `function(sid, year, dpid){
  const su = byId(state.subjects, sid), d = byId(state.settings.dataPoints, dpid), ay = acYearOf(d.date), idx = curIndex(), out = [];
  state.pupils.forEach(function(p){
    if(isHidden("ps:" + p.id + "|" + sid) || !takesSubject(p, su, ay)) return;
    if(year && String(yearAt(p, ay)) !== String(year)) return;
    const q = qualForSubject(p.id, sid, dpid);
    let done;
    if(q){ const own = (state.qualResults || []).filter(function(r){ return r.pupilId === p.id && r.qualId === q.q.id && r.dataPointId === dpid; })[0]; done = !!(own && own.grade); }
    else done = (state.curResults || []).some(function(r){ return r.pupilId === p.id && r.subjectId === sid && r.dataPointId === dpid && (r.kind === "level" || r.kind === "predicted" || r.kind === "actual") && r.value !== "" && r.value != null; });
    if(!done) out.push(p.id);
  });
  return out.sort();
}`;

test("A pupil on a BTEC counts as entered once their grade for the drop is in", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const want = ${WANT};
    const sid = "${SU("Science")}", d = latestDropForEntry(), ay = acYearOf(d.date), su = byId(state.subjects, sid);
    const btec = state.pupils.filter(function(p){ return String(yearAt(p, ay)) === "10" && takesSubject(p, su, ay) && qualForSubject(p.id, sid, d.id); });
    /* every BTEC pupil gets a grade for this drop */
    btec.forEach(function(p){ const q = qualForSubject(p.id, sid, d.id); setQualResult(p.id, q.q.id, d.id, {grade:qualGrades(q.q)[1]}); });
    const ep = entryProgress(d, curIndex(), (state.subjects || []).filter(isLevelSubjT));
    const cell = ep.bySub[sid].years["10"];
    const missing = want(sid, "10", d.id);
    return JSON.stringify({btec:btec.length, exp:cell.exp, done:cell.done, missing:missing.length, btecMissing:btec.filter(function(p){ return missing.indexOf(p.id) >= 0; }).length,
      total:ep.exp - ep.done, wantTotal:(state.subjects || []).filter(isLevelSubjT).reduce(function(n, s){ return n + want(s.id, "", d.id).length; }, 0)});
  })()`));
  assert.ok(r.btec >= 2, "some Year 10 pupils are on BTEC Science: " + r.btec);
  assert.strictEqual(r.btecMissing, 0, "none of them is still to enter");
  assert.strictEqual(r.exp - r.done, r.missing, "the Year 10 Science cell agrees with an independent count");
  assert.strictEqual(r.total, r.wantTotal, "and the whole page does too");
  t.close();
});

test("Each percentage under 100% lists the pupils still to enter, and Enter them opens Enter levels on exactly those", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const want = ${WANT};
    switchTab("entryprog");
    const d = byId(state.settings.dataPoints, entryProgDrop);
    const btns = Array.prototype.slice.call(document.querySelectorAll("#entryProgBody button[data-ep-miss]"));
    const spans = Array.prototype.slice.call(document.querySelectorAll("#entryProgBody span.epchip"));
    const out = {btns:btns.length, spansFull:spans.every(function(s){ return /100%/.test(s.textContent); }), bad:[]};
    /* every button lists exactly the pupils an independent count finds */
    btns.slice(0, 12).forEach(function(b){
      const k = b.getAttribute("data-ep-miss").split("|");
      b.click();
      const shown = Array.prototype.map.call(document.querySelectorAll("#modalBody [data-goto-pupil]"), function(x){ return x.getAttribute("data-goto-pupil"); }).sort();
      const w = want(k[0], k[1], d.id);
      if(JSON.stringify(shown) !== JSON.stringify(w)) out.bad.push({k:k, shown:shown.length, want:w.length});
      closeModal();
    });
    /* a year cell for a subject with BTEC pupils: Enter them */
    const b = btns.filter(function(x){ return /\\|10$/.test(x.getAttribute("data-ep-miss")); })[0] || btns[0];
    const k = b.getAttribute("data-ep-miss").split("|");
    b.click();
    out.title = document.getElementById("modalTitle").textContent;
    const go = Array.prototype.filter.call(document.querySelectorAll("#modalFoot .btn"), function(x){ return /Enter them/.test(x.textContent); })[0];
    go.click();
    out.tab = !document.getElementById("tab-curentry").hidden;
    out.filters = [document.getElementById("ceSubject").value, document.getElementById("ceDrop").value, document.getElementById("ceYear").value, document.getElementById("ceMissing").checked];
    out.rows = Array.prototype.map.call(document.querySelectorAll("#ceTable tr[data-cerow]"), function(tr){ return tr.getAttribute("data-cerow"); }).sort();
    out.want = want(k[0], k[1], d.id); out.k = k; out.d = d.id;
    return JSON.stringify(out);
  })()`));
  assert.ok(r.btns > 0, "percentages under 100% are buttons");
  assert.ok(r.spansFull, "100% stays plain");
  assert.deepStrictEqual(r.bad, [], "each list matches an independent count");
  assert.ok(/still to enter/.test(r.title), r.title);
  assert.ok(r.tab, "Enter levels opened");
  assert.deepStrictEqual(r.filters, [r.k[0], r.d, r.k[1], true], "subject, drop, year and Not yet entered only");
  assert.deepStrictEqual(r.rows, r.want, "Enter levels lists exactly the pupils still to enter");
  t.close();
});

test("The Levels entered tile on Home agrees with Entry progress; Staff entry has no Entry progress", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("dashboard"); drawHomeHero();
    const ep = entryProgress(latestDropForEntry(), curIndex(), (state.subjects || []).filter(isLevelSubjT));
    const box = document.querySelector('button.kpi[data-tab-go="entryprog"]');
    return JSON.stringify({pct:ep.pct, text:box ? box.textContent : ""});
  })()`));
  assert.ok(r.text.indexOf(r.pct + "%") >= 0, "tile shows " + r.pct + "%: " + r.text.slice(0, 120));
  t.close();
  const s = await E.openStaff(site.sp, "st_101");
  assert.strictEqual(s.ev(`ENTRY_TABS.indexOf("entryprog")`), -1, "not in Staff entry");
  s.close();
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
