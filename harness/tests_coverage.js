/* V42.13: coverage subjects (PSHE): taught or not, by age, instead of levels. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_coverage.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
const PSHE = "su_pshe";
/* make PSHE coverage the way SLT would, then give it statements in three age bands */
const MAKE = `(function(){
  switchTab("data"); renderFwSettings();
  document.querySelector("[data-fwcov-new]").click();
  document.getElementById("covSub").value = "${PSHE}";
  Array.prototype.filter.call(document.querySelectorAll("#modalFoot .btn"), function(b){ return b.textContent === "Make it coverage"; })[0].click();
  const fw = frameworks().filter(function(f){ return f.subjectId === "${PSHE}" && f.kind === "coverage"; })[0];
  const add = function(lname, n){ const L = fw.levels.filter(function(l){ return l.name === lname; })[0]; for(let k = 0; k < n; k++) L.statements.push({id:L.id + "_s" + k, strand:"Relationships", ref:"", text:lname + " statement " + k, key:false, ht:"", retired:false}); };
  add("Key Stage 2 (ages 7–11)", 3); add("Key Stage 3 (ages 11–14)", 4); add("Key Stage 4 (ages 14–16)", 2);
  calcRev++; revision++;
  return fw.id;
})()`;

test("Age bands and school ages", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const b = function(n){ const x = fwCovBand({name:n, equiv:""}); return x ? [x.from, x.until] : null; };
    const ay = ayStart(currentAY());
    return JSON.stringify({bands:["Ages 11–14", "Age 9", "Year 7", "Years 7-9", "KS3", "Key Stage 2 (ages 7–11)", "Primary", "Post-16", "Reception", "Ages 16+", "Statutory"].map(b),
      ages:[covSchoolAge({dob:(ay - 11) + "-09-10", year:7}), covSchoolAge({dob:(ay - 11) + "-08-31", year:7}), covSchoolAge({year:7}), covSchoolAge({year:"R"})]});
  })()`));
  assert.deepStrictEqual(r.bands, [[11, 14], [9, 10], [11, 12], [11, 14], [11, 14], [7, 11], [5, 11], [16, 19], [4, 5], [16, 99], null]);
  assert.deepStrictEqual(r.ages, [10, 11, 11, 4], "age on 31 August; else year group + 4");
  t.close();
});

test("Making PSHE coverage takes it out of levels, progress and Levels pages, and keeps its levels", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const before = t.ev(`state.curResults.filter(function(r){ return r.subjectId === "${PSHE}"; }).length`);
  const judgedBefore = t.ev(`subjectRows(byId(state.subjects, "${PSHE}"), latestStartedDrop(), curIndex()).length`);
  assert.ok(before > 0 && judgedBefore > 0, "the made-up school has PSHE levels");
  t.ev(MAKE);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("curentry"); renderCurEntry();
    const opts = Array.prototype.map.call(document.getElementById("ceSubject").options, function(o){ return o.value; });
    const p = state.pupils[0];
    return JSON.stringify({opt:opts.indexOf("${PSHE}") >= 0, rows:subjectRows(byId(state.subjects, "${PSHE}"), latestStartedDrop(), curIndex()).length,
      st:subjStatus(p, byId(state.subjects, "${PSHE}")).st, kept:state.curResults.filter(function(r){ return r.subjectId === "${PSHE}"; }).length,
      gov:govProg(latestStartedDrop(), state.pupils).per.some(function(x){ return x.su.id === "${PSHE}" && x.k.judged; }),
      kind:FW_KINDS[frameworks().filter(function(f){ return f.subjectId === "${PSHE}" && f.kind === "coverage"; })[0].kind]});
  })()`));
  assert.strictEqual(r.opt, false, "not on the Levels page");
  assert.strictEqual(r.rows, 0, "no on-track rows");
  assert.strictEqual(r.st, "none");
  assert.strictEqual(r.kept, before, "levels already entered are kept");
  assert.strictEqual(r.gov, false, "not in the governors report's progress");
  assert.strictEqual(r.kind, "Coverage (taught or not, by age)");
  t.close();
});

test("Sign off is one tap, Taught; a pupil's coverage counts what's due for their age, and overdue once past a band", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const fwId = t.ev(MAKE);
  const r = JSON.parse(t.ev(`(function(){
    const fw = fwById("${fwId}"), ks3 = fw.levels.filter(function(l){ return /Key Stage 3/.test(l.name); })[0];
    /* a Year 9 pupil (school age 13): KS2 overdue, KS3 due, KS4 to come */
    const p = state.pupils.filter(function(x){ return covSchoolAge(x) === 13 && takesSubject(x, byId(state.subjects, "${PSHE}"), currentAY()); })[0];
    switchTab("fwentry"); fwSel.fw = fw.id; fwSel.level = ks3.id; fwSel.year = String(p.year); renderFwEntry();
    const cell = function(){ return document.querySelector('[data-fwc="' + p.id + '|' + ks3.statements[0].id + '"]'); };
    const legend = document.getElementById("fwTable").textContent;
    cell().click(); const one = cell().textContent; const m1 = fwGet(p.id, fw.id, ks3.statements[0].id);
    cell().click(); const two = cell().textContent; const m2 = fwGet(p.id, fw.id, ks3.statements[0].id);
    cell().click();
    fwSet(p.id, fw.id, ks3.statements[1].id, 3);
    fw.levels.filter(function(l){ return /Key Stage 2/.test(l.name); })[0].statements.slice(0, 1).forEach(function(s){ fwSet(p.id, fw.id, s.id, 3); });
    calcRev++; revision++;
    const C = fwCovPupil(p, fw), d = document.createElement("div"); d.innerHTML = profileFwHtml(p);
    const row = d.querySelector('tr[data-fwcov="${fwId}"]');
    return JSON.stringify({one:one, s1:m1 && m1.s, two:two, gone:m2, age:C.age, due:C.due, taught:C.taught, overdue:C.overdue, upcoming:C.upcoming,
      row:row ? row.textContent : "", todo:C.todo.map(function(x){ return x.s.text + (x.over ? " (over)" : ""); })});
  })()`));
  assert.strictEqual(r.one, "T", "first tap: Taught");
  assert.strictEqual(r.s1, 3);
  assert.strictEqual(r.two, "", "second tap clears it");
  assert.strictEqual(r.gone, null);
  assert.strictEqual(r.age, 13);
  assert.deepStrictEqual([r.due, r.taught, r.overdue, r.upcoming], [7, 3, 2, 2], "KS2 3 + KS3 4 due; 1 + 2 taught; 2 of KS2 overdue; KS4 2 to come");
  assert.deepStrictEqual(r.todo, ["Key Stage 2 (ages 7–11) statement 1 (over)", "Key Stage 2 (ages 7–11) statement 2 (over)", "Key Stage 3 (ages 11–14) statement 2", "Key Stage 3 (ages 11–14) statement 3"], "earliest first");
  assert.ok(/3 of 7 taught/.test(r.row) && /2 overdue/.test(r.row) && /2 to come/.test(r.row) && /Key Stage 2 \(ages 7–11\) statement 1/.test(r.row), r.row);
  t.close();
});

test("The coverage view, saving to SharePoint and back, and the criteria workbook reads Coverage", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const fwId = t.ev(MAKE);
  const v = JSON.parse(t.ev(`(function(){
    const fw = fwById("${fwId}"), ks3 = fw.levels.filter(function(l){ return /Key Stage 3/.test(l.name); })[0];
    const due = state.pupils.filter(function(p){ return takesSubject(p, byId(state.subjects, "${PSHE}"), currentAY()) && covSchoolAge(p) >= 11; });
    due.slice(0, 5).forEach(function(p){ fwSet(p.id, fw.id, ks3.statements[0].id, 3); });
    calcRev++; revision++;
    switchTab("fwcov"); fwcSel.fw = fw.id; fwcSel.view = "cover"; fwcSel.year = ""; renderFwCov();
    const host = document.getElementById("fwcBody") || document.querySelector("#tab-fwcov");
    const tr = Array.prototype.filter.call(host.querySelectorAll("table.fwcov tr"), function(r){ return /Key Stage 3 \\(ages 11–14\\) statement 0/.test(r.textContent); })[0];
    return JSON.stringify({due:due.length, row:tr ? Array.prototype.map.call(tr.children, function(td){ return td.textContent.trim(); }) : null});
  })()`));
  assert.ok(v.row, "statement row in the coverage view");
  assert.strictEqual(+v.row[1], v.due, "pupils due");
  assert.strictEqual(+v.row[2], 5, "taught");
  assert.ok(await saveAll(t));
  assert.ok((site.sp.lists.Frameworks || []).some((r) => r.FrameworkId === fwId && r.FwKind === "coverage"), "kind saved");
  t.close();
  t = await E.openSlt(site.sp);
  const back = JSON.parse(t.ev(`JSON.stringify({kind:(fwById("${fwId}") || {}).kind, cov:subjIsCov(byId(state.subjects, "${PSHE}")), n:(fwById("${fwId}").levels.filter(function(l){ return /Key Stage 3/.test(l.name); })[0].statements.length)})`));
  assert.deepStrictEqual(back, {kind:"coverage", cov:true, n:4});
  /* the criteria workbook: Kind "Coverage" and an age in the Level column */
  const w = JSON.parse(t.ev(`(function(){
    const aoa = [["Framework", "Subject", "Kind", "Level", "Strand", "Ref", "Statement", "Descriptor", "Key", "Half-term", "Order"],
      ["RSHE coverage", "PSHE", "Coverage (taught or not, by age)", "Ages 11–14", "Online safety", "", "Know how to report harmful content online", "", "", "", 1]];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Statements");
    const out = fwParseWorkbook(wb), f = (out.frameworks || out)[0];
    return JSON.stringify({kind:f.kind, map:f.levels[0].map, band:fwCovBand(f.levels[0])});
  })()`));
  assert.strictEqual(w.kind, "coverage");
  assert.strictEqual(w.map, "");
  assert.deepStrictEqual(w.band, {from:11, until:14});
  t.close();
});

test("Staff entry: a PSHE teacher signs off coverage and has no PSHE levels to enter", async () => {
  const site = await E.seededSite();
  const s = await E.openSlt(site.sp);
  s.ev(MAKE);
  assert.ok(await saveAll(s));
  s.close();
  const t = await E.openStaff(site.sp, "st_101");
  const r = JSON.parse(t.ev(`(function(){
    switchTab("curentry"); renderCurEntry();
    const lv = Array.prototype.map.call(document.getElementById("ceSubject").options, function(o){ return o.value; }).indexOf("${PSHE}") >= 0;
    const fw = frameworks().filter(function(f){ return f.subjectId === "${PSHE}" && f.kind === "coverage"; })[0];
    return JSON.stringify({lv:lv, fw:!!fw, inScope:!!(fw && fwInScope(fw))});
  })()`));
  assert.strictEqual(r.lv, false, "no PSHE on Levels");
  assert.ok(r.fw && r.inScope, "can sign off the coverage framework");
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const x of tests){
    const t0 = Date.now();
    try { await x.fn(); pass++; console.log("PASS  " + x.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + x.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 10).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
