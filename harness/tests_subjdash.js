/* V43.4: the subject dashboard. Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_subjdash.js */
"use strict";
const E = require("./env"), assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const only = process.argv[2] || "";
const PSHE = "su_pshe";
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

test("English: every part draws; on track matches Home's figure for the subject; filters narrow it", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("subjdash");
    const fail = document.querySelector("#tab-subjdash .renderfail");
    const su = byId(state.subjects, sdSubject), D = sdLast, idx = curIndex();
    const subs = (state.subjects || []).filter(isLevelSubjT);
    const ys = yearStats(D.d, idx, subs), per = ys.per.filter(function(x){ return x.su.id === su.id; })[0];
    const tiles = Array.prototype.map.call(document.querySelectorAll("#sdBody .povk"), function(k){ return k.querySelector(".povkl").textContent + "=" + k.querySelector(".povkn").textContent; });
    const rows = document.querySelectorAll("#sdBody table.sdpupils tbody tr").length;
    const nAll = D.pool.length, onAll = D.T.pct;
    /* narrow to one year group */
    const ySel = document.getElementById("sdYear"); ySel.value = ySel.options[1].value; renderSubjDash();
    const D2 = sdLast, ok2 = D2.pool.every(function(p){ return String(yearAt(p, D2.ay)) === ySel.value; });
    return JSON.stringify({fail:fail ? fail.textContent : "", name:su.name, onPct:onAll, home:per ? per.pct : null, tiles:tiles, rows:rows, n:nAll, n2:D2.pool.length, ok2:ok2,
      head:document.querySelector("#sdBody .povheadline").textContent, tests:D.tests.length, years:D.years.length, groups:D.groups.length, chart:!!document.getElementById("cv_sdtrend"),
      firstStatus:Array.prototype.slice.call(document.querySelectorAll("#sdBody table.sdpupils tbody tr")).slice(0, 3).map(function(tr){ return tr.children[4].textContent; })});
  })()`));
  assert.strictEqual(r.fail, "", "no part failed to draw");
  assert.strictEqual(r.name, "English", "opens on English");
  assert.strictEqual(r.onPct, r.home, "on track for English matches Home's by-subject figure (" + r.onPct + " vs " + r.home + ")");
  assert.ok(r.tiles[0].indexOf("On track this year=" + r.onPct + "%") === 0, "first tile: " + r.tiles[0]);
  assert.strictEqual(r.rows, r.n, "a row per pupil taking English");
  assert.ok(r.n2 > 0 && r.n2 < r.n && r.ok2, "the year filter narrows to that year only");
  assert.ok(/on track in English this year/.test(r.head), r.head);
  assert.ok(r.years >= 2 && r.groups >= 2 && r.chart, "year groups, teaching groups and the trend");
  t.close();
});

test("A GCSE subject shows grade 4+; a linked test shows its results; Excel has every sheet", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("subjdash");
    const subs = sdSubjectList(), out = {};
    let withGcse = null, withTest = null;
    subs.forEach(function(su){ if(withGcse && withTest) return; sdSubject = su.id; document.getElementById("sdDrop").value = ""; renderSubjDash(); if(!withGcse && sdLast.gcse && sdLast.gcse.graded) withGcse = su.id; if(!withTest && sdLast.tests.some(function(x){ return x.n; })) withTest = su.id; });
    if(withGcse){ sdSubject = withGcse; renderSubjDash(); out.gcseTile = Array.prototype.map.call(document.querySelectorAll("#sdBody .povk .povkl"), function(x){ return x.textContent; }); out.g = sdLast.gcse; }
    if(withTest){
      sdSubject = withTest; renderSubjDash();
      const T = sdLast.tests.filter(function(x){ return x.n; })[0];
      let n = 0; sdLast.pool.forEach(function(p){ if(latestSummative(p, T.a)) n++; });
      out.test = {n:T.n, check:n, secure:T.secure, watch:T.watch, concern:T.concern, alt:T.alt};
      out.cols = Array.prototype.map.call(document.querySelectorAll("#sdBody table.sdpupils thead th"), function(th){ return th.textContent; });
    }
    let sheets = null, file = "";
    XLSX.writeFile = function(wb, f){ sheets = wb.SheetNames; file = f; };
    sdWorkbook();
    out.sheets = sheets; out.file = file;
    return JSON.stringify(out);
  })()`));
  assert.ok(r.gcseTile && r.gcseTile.indexOf("GCSE grade 4+") >= 0, "GCSE 4+ tile");
  assert.ok(r.g.g4 <= r.g.graded && r.g.avg >= 0 && r.g.avg <= 9);
  assert.ok(r.test, "a subject with a linked test");
  assert.strictEqual(r.test.n, r.test.check, "every pupil's latest result counted");
  assert.strictEqual(r.test.secure + r.test.watch + r.test.concern + r.test.alt <= r.test.n, true);
  assert.ok(r.sheets && ["Summary", "Pupils"].every(function(s){ return r.sheets.indexOf(s) >= 0; }), "sheets: " + r.sheets);
  assert.ok(/_subject_dashboard\.xlsx$/.test(r.file), r.file);
  t.close();
});

test("A coverage subject (PSHE) shows taught of due, not levels", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const fwId = t.ev(MAKE);
  const r = JSON.parse(t.ev(`(function(){
    const fw = fwById("${fwId}"), ps = state.pupils.filter(function(p){ return takesSubject(p, byId(state.subjects, "${PSHE}"), currentAY()); });
    const ks3 = fw.levels.filter(function(l){ return /Key Stage 3/.test(l.name); })[0]; fwSet(ps[0].id, fw.id, ks3.statements[0].id, 3);
    calcRev++; revision++;
    sdSubject = "${PSHE}"; switchTab("subjdash"); renderSubjDash();
    const fail = document.querySelector("#tab-subjdash .renderfail");
    let due = 0, taught = 0; sdLast.pool.forEach(function(p){ const C = fwCovPupil(p, fw); due += C.due; taught += C.taught; });
    return JSON.stringify({fail:fail ? fail.textContent : "", cov:sdLast.cov, tiles:Array.prototype.map.call(document.querySelectorAll("#sdBody .povk .povkl"), function(x){ return x.textContent; }),
      pct:sdLast.covd.pct, want:due ? Math.round(taught / due * 100) : null, head:document.querySelector("#sdBody .povheadline").textContent, levelsCol:!!Array.prototype.filter.call(document.querySelectorAll("#sdBody table.sdpupils th"), function(th){ return th.textContent === "Latest"; }).length});
  })()`));
  assert.strictEqual(r.fail, "");
  assert.strictEqual(r.cov, true);
  assert.ok(r.tiles[0] === "Taught of due", r.tiles.join(","));
  assert.strictEqual(r.pct, r.want);
  assert.ok(/has been taught|Nothing in PSHE is due/.test(r.head), r.head);
  assert.strictEqual(r.levelsCol, false, "no levels column");
  t.close();
});

test("Staff entry has no subject dashboard", async () => {
  const site = await E.seededSite();
  const s = await E.openStaff(site.sp);
  const r = s.ev(`visibleTabs(groupOf("subjdash")).some(function(t){ return t[0] === "subjdash"; })`);
  assert.strictEqual(r, false);
  s.close();
});

(async () => {
  let fails = 0;
  for(const tc of tests){
    if(only && tc.name.indexOf(only) < 0) continue;
    try { await tc.fn(); console.log("ok   " + tc.name); }
    catch(e){ fails++; console.log("FAIL " + tc.name + "\n     " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n     ") : e)); }
  }
  console.log(fails ? fails + " failed" : "all passed");
  process.exit(fails ? 1 : 0);
})();
