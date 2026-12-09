/* V42.20: progress across the move from levels to GCSE grades, and the rules behind "on track".
   Made-up pupils with exact paths (see integrity_bench.js). Run: TRACKER_DIR=../out/current node tests_integrity.js */
"use strict";
const E = require("./env"), assert = require("assert"), L = E.L;
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const only = process.argv[2] || "";
const SETUP = `(function(){
  const sid = function(n){ return state.subjects.filter(function(s){ return s.name === n; })[0].id; };
  const EN = sid("English"), PS = sid("PSHE");
  const Y9 = ["dp_2024_0","dp_2024_1","dp_2024_2","dp_2024_3","dp_2024_4","dp_2024_5"];
  const Y10 = ["dp_2025_0","dp_2025_1","dp_2025_2","dp_2025_3","dp_2025_4","dp_2025_5"];
  const Y11 = ["dp_2026_0","dp_2026_1"];
  const add = function(id, name, year, start, base, rows){
    state.pupils.push({id:id, name:name, year:year, group:year + "T", dob:(2026 - year - 5) + "-01-15", startDate:start, pathway:""});
    if(base) state.baselines.push({id:"bl_" + id, pupilId:id, subjectId:base[0], value:base[1], date:base[2], source:"manual"});
    rows.forEach(function(r, i){ state.curResults.push({id:"cr_" + id + "_" + i, pupilId:id, subjectId:r[0], dataPointId:r[1], kind:r[2], value:r[3]}); });
  };
  const lv = function(s, ds, vals){ return ds.map(function(d, i){ return [s, d, "level", vals[i]]; }); };
  const gr = function(s, ds, vals){ return ds.map(function(d, i){ return [s, d, "predicted", vals[i]]; }); };
  /* Year 11 now: Year 9 in 2024-25 (levels), GCSE grades from Year 10 */
  add("pu_t1", "Test Steady", 11, "2023-09-04", [EN, "7D", "2023-09-04"], lv(EN, Y9, ["8E","8E","8D","8D","8D","8S"]).concat(gr(EN, Y10.concat(Y11), ["3","3","3","3","3","3","3","3"])));
  add("pu_t2", "Test Six to U", 11, "2023-09-04", [EN, "5D", "2023-09-04"], lv(EN, Y9, ["5S","5S","6E","6E","6E","6E"]).concat(gr(EN, Y10.concat(Y11), ["U","U","U","U","U","U","U","U"])));
  add("pu_t3", "Test Three to U", 11, "2023-09-04", [EN, "2S", "2023-09-04"], lv(EN, Y9, ["3E","3E","3E","3D","3D","3D"]).concat(gr(EN, Y10.concat(Y11), ["U","U","U","U","U","U","U","U"])));
  add("pu_t4", "Test Nine to 1", 11, "2023-09-04", [EN, "8D", "2023-09-04"], lv(EN, Y9, ["8S","8S","9E","9E","9E","9E"]).concat(gr(EN, Y10.concat(Y11), ["1","1","1","1","1","1","1","1"])));
  add("pu_t5", "Test Four to 1", 11, "2023-09-04", [EN, "3S", "2023-09-04"], lv(EN, Y9, ["4E","4E","4E","4D","4D","4D"]).concat(gr(EN, Y10.concat(Y11), ["1","1","1","1","1","1","1","1"])));
  add("pu_t6", "Test Joined on 3", 11, "2025-09-04", null, gr(EN, Y10.concat(Y11), ["3","3","3","3","3","3","3","3"]));
  add("pu_t7", "Test PSHE levels", 11, "2023-09-04", [PS, "6E", "2023-09-04"], lv(PS, Y9.concat(Y10, Y11), ["6E","6E","6D","6D","6D","6S","6S","6S","6S","7E","7E","7E","7E","7D"]));
  add("pu_t9", "Test Four to 4", 11, "2023-09-04", [EN, "3S", "2023-09-04"], lv(EN, Y9, ["4E","4E","4E","4D","4D","4D"]).concat(gr(EN, Y10.concat(Y11), ["4","4","4","4","4","4","4","4"])));
  add("pu_t8", "Test Holds 4", 11, "2023-09-04", [EN, "8S", "2023-09-04"], lv(EN, Y9, ["9E","9E","9E","9D","9D","9D"]).concat(gr(EN, Y10.concat(Y11), ["4","4","4","4","4","4","4","4"])));
  calcRev++;
  return JSON.stringify({ok:1});
})()`;
const PICK = `function(id, subj){
  const idx = curIndex(), p = byId(state.pupils, id), su = state.subjects.filter(function(s){ return s.name === (subj || "English"); })[0];
  const ser = levelSeries(p.id, su.id, idx), m = subjectMetrics(p, su, idx), S = subjStatus(p, su, idx), g = gcseJudge(p.id, su.id, idx);
  return {st:S.st, g:g.status, exp:g.exp, expNow:g.expNow, rms:m.rmsRate, gain:m.gain, behindNow:m.behindNow, gapChange:m.gapChange, gcse:m.gcse, gcseNow:m.gcseNow, uses:usesGcse(p, currentAY(), su.id),
    drops:ser.map(function(x){ return {d:x.dp.id, v:x.r.value, grade:isGradeResult(x.r), st:levelJudge(p.id, su.id, x.r, x.dp, idx).status}; })};
}`;
async function open(){
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  return t;
}
const get = (t, id, subj) => JSON.parse(t.ev(`JSON.stringify((${PICK})("${id}", ${subj ? JSON.stringify(subj) : "null"}))`));
const near = (a, b, tol) => a != null && Math.abs(a - b) <= (tol || 0.02);

test("Moving onto GCSE adds no growth: levels a year, gain and the gap stop at the last level", async () => {
  const t = await open();
  /* every Year 11 test pupil had one year of levels in Year 9 (2 steps up), then grades only */
  ["pu_t2","pu_t3","pu_t4","pu_t5","pu_t8"].forEach((id) => {
    const r = get(t, id);
    assert.ok(near(r.gain, 2 / 3), id + " gain is the two steps they made on levels: " + r.gain);
    assert.strictEqual(r.behindNow, null, id + ": no 'against age now' on grades");
    assert.ok(r.rms != null && r.rms < 0.5, id + ": levels a year from levels only: " + r.rms);
    assert.ok(r.gapChange != null && Math.abs(r.gapChange) < 1.5, id + ": gap change from levels only: " + r.gapChange);
  });
  /* before V42.20: level 3 then U came out as +3 levels, level 9 then grade 1 as -1.6 */
  const lo = get(t, "pu_t3"), hi = get(t, "pu_t4");
  assert.ok(lo.gain < 1 && hi.gain > 0, "no jump either way: " + lo.gain + " / " + hi.gain);
  /* joined already on grades: no level measures at all */
  const j = get(t, "pu_t6");
  assert.ok(j.rms == null && j.gain == null && j.gapChange == null && j.behindNow == null, JSON.stringify(j));
  t.close();
});

test("A GCSE grade is judged as a grade on every page: the same status per drop as gcseJudge, never on the level line", async () => {
  const t = await open();
  const r = JSON.parse(t.ev(`(function(){
    const idx = curIndex(), out = [];
    ["pu_t1","pu_t2","pu_t3","pu_t4","pu_t5","pu_t8"].forEach(function(id){
      const p = byId(state.pupils, id), su = state.subjects.filter(function(s){ return s.name === "English"; })[0];
      levelSeries(p.id, su.id, idx).forEach(function(x){
        if(!isGradeResult(x.r)) return;
        const a = levelJudge(p.id, su.id, x.r, x.dp, idx).status, b = gcseJudge(p.id, su.id, idx, x.dp.date).status;
        if(a !== b) out.push([id, x.dp.id, a, b]);
      });
    });
    /* Home's on-track chart counts each grade the same way */
    const d = byId(state.settings.dataPoints, "dp_2025_0"), subs = (state.subjects || []).filter(isLevelSubjT);
    const stat = dropStats(d, idx, subs);
    return JSON.stringify({mismatch:out, t3:stat.pupils.pu_t3 || null});
  })()`));
  assert.deepStrictEqual(r.mismatch, [], "levelJudge and gcseJudge agree on every grade");
  t.close();
});

test("Working-at grades climb to the expected grade by the end of Year 11 (about a grade a year)", async () => {
  const t = await open();
  const s = get(t, "pu_t1");     /* expected 3, holds 3 from Year 10 */
  assert.strictEqual(s.exp, "3");
  assert.strictEqual(s.drops.filter((x) => x.d === "dp_2025_0")[0].st, "ahead", "working at their final grade at the start of Year 10 is ahead");
  assert.strictEqual(s.st, "ontrack", "and on track in Year 11 while the path catches up");
  const six = get(t, "pu_t2");   /* expected 1, working at U */
  assert.strictEqual(six.exp, "1");
  assert.ok(six.drops.filter((x) => x.grade).every((x) => x.st === "ontrack"), "U on the way to a 1 is on track until late in Year 11");
  const nine = get(t, "pu_t4");  /* level 9 at the end of Year 9 (expected 4), then grade 1 */
  assert.strictEqual(nine.exp, "4");
  assert.strictEqual(nine.drops.filter((x) => x.d === "dp_2025_0")[0].st, "behind", "a 1 early in Year 10 is behind the path to a 4");
  assert.strictEqual(nine.st, "well", "and well behind by Year 11");
  const four = get(t, "pu_t5");  /* level 4 (expected U), then grade 1 */
  assert.strictEqual(four.exp, "U"); assert.strictEqual(four.st, "ahead");
  const holds = get(t, "pu_t8"); /* expected 5, working at 4 from Year 10 */
  assert.strictEqual(holds.exp, "5"); assert.strictEqual(holds.st, "ontrack");
  /* joined on a 3 in September of Year 10: expected to climb about two grades to a 5 */
  const j = get(t, "pu_t6");
  assert.strictEqual(j.exp, "5");
  assert.strictEqual(j.st, "behind", "still a 3 in Year 11 is behind");
  /* likely grade: where the working-at grade leads by the end of Year 11 */
  assert.strictEqual(holds.gcseNow, "4"); assert.strictEqual(holds.gcse, "5");
  t.close();
});

test("Predicted-grade schools keep the old whole-grade rule", async () => {
  const t = await open();
  t.ev(`state.settings.cur = Object.assign({}, state.settings.cur, {ks4Grades:"predicted"}); calcRev++;`);
  const holds = get(t, "pu_t8"), steady = get(t, "pu_t1"), j = get(t, "pu_t6");
  assert.strictEqual(holds.st, "behind", "a predicted 4 against an expected 5 is behind");
  assert.strictEqual(steady.drops.filter((x) => x.d === "dp_2025_0")[0].st, "ontrack", "a predicted 3 against 3 is on track all through");
  assert.strictEqual(j.exp, "3", "joined on a predicted 3: expected to hold it");
  assert.strictEqual(holds.gcse, "4", "the likely grade is the predicted grade");
  t.close();
});

test("A subject that isn't a GCSE (PSHE) keeps Year 10+ on levels: 8E is a level, not grade 8", async () => {
  const t = await open();
  const r = get(t, "pu_t7", "PSHE");
  assert.strictEqual(r.uses, false);
  assert.ok(r.drops.every((x) => !x.grade), "read as levels");
  assert.ok(r.behindNow > 3, "against age as a level: " + r.behindNow);
  assert.ok(r.gain > 0 && r.gain < 2, "gain in levels: " + r.gain);
  /* and the drop export calls it a level */
  const csv = JSON.parse(t.ev(`(function(){ let got = null; const keep = downloadBlob; downloadBlob = function(n, c){ got = c; }; try { exportDropCsv("dp_2026_1"); } finally { downloadBlob = keep; }
    return JSON.stringify(String(got).split("\\n").filter(function(l){ return l.indexOf("Test PSHE levels") >= 0 && l.indexOf(",PSHE,") >= 0; })); })()`));
  assert.ok(csv.length && csv.every((l) => /,Level,/.test(l)), csv.join(" | "));
  t.close();
});

test("Case studies count steps on levels only; the profile chart doesn't join a level to a grade", async () => {
  const t = await open();
  const r = JSON.parse(t.ev(`(function(){
    const F = caseFacts(byId(state.pupils, "pu_t3"), "2024-09-01");
    const en = F.subs.filter(function(x){ return x.su.name === "English"; })[0];
    const J = caseFacts(byId(state.pupils, "pu_t6"), "2025-09-01").subs.filter(function(x){ return x.su.name === "English"; })[0];
    return JSON.stringify({steps:en.steps, z:en.z.label, toGcse:en.toGcse, jSteps:J ? J.steps : "none"});
  })()`));
  assert.ok(r.steps >= 0 && r.steps <= 3, "level 3 then U: the steps made on levels, not +7: " + r.steps);
  assert.ok(/→ GU/.test(r.z) && r.toGcse, "now shows the last level and the grade: " + r.z);
  assert.strictEqual(r.jSteps, null, "GCSE only: no level steps");
  t.close();
});

test("Data checks: a first GCSE grade far from the last level is listed; the move itself isn't a 'jump'", async () => {
  const t = await open();
  const r = JSON.parse(t.ev(`(function(){
    const g = qualityChecks().filter(function(x){ return x.id === "gcsemove"; })[0], j = qualityChecks().filter(function(x){ return x.id === "jump"; })[0];
    return JSON.stringify({g:g.items.map(function(i){ return i.key; }), j:j.items.map(function(i){ return i.key; }).filter(function(k){ return /pu_t/.test(k); })});
  })()`));
  const mine = r.g.filter((k) => /pu_t/.test(k));
  assert.ok(mine.some((k) => /pu_t9\|/.test(k)), "level 4 then working at a 4 straight away is listed: " + mine.join(","));
  assert.ok(!mine.some((k) => /pu_t[2-5]\|/.test(k)), "a U or 1 after levels 3-9 fits working-at grades early in Year 10: " + mine.join(","));
  assert.deepStrictEqual(r.j, [], "no test pupil's move to GCSE shows as a jump");
  /* with predicted end-of-Year-11 grades, level 9 then a predicted 1 doesn't fit */
  const P = JSON.parse(t.ev(`(function(){ state.settings.cur = Object.assign({}, state.settings.cur, {ks4Grades:"predicted"}); calcRev++; revision++;
    return JSON.stringify(qualityChecks().filter(function(x){ return x.id === "gcsemove"; })[0].items.map(function(i){ return i.key; }).filter(function(k){ return /pu_t/.test(k); })); })()`));
  assert.ok(P.some((k) => /pu_t4\|/.test(k)), "predicted: level 9 then a 1 is listed: " + P.join(","));
  t.close();
});

test("Download for checking (no names): codes only, every result, no names, UPNs or dates of birth", async () => {
  const t = await open();
  t.ev(`(function(){ window.__dl = null; const keep = downloadBlob; downloadBlob = function(n, b){ window.__dl = {n:n, b:b}; }; try { exportNoNames(); } finally { downloadBlob = keep; } })()`);
  t.ev(`(function(){ const rd = new FileReader(); rd.onload = function(){ const wb = XLSX.read(new Uint8Array(rd.result), {type:"array"}); const o = {names:wb.SheetNames, n:window.__dl.n};
    wb.SheetNames.forEach(function(s){ o[s] = XLSX.utils.sheet_to_json(wb.Sheets[s], {header:1}); }); window.__wb = JSON.stringify(o); }; rd.readAsArrayBuffer(window.__dl.b); })()`);
  await L.until(() => t.ev("!!window.__wb"), 20000);
  const wb = JSON.parse(t.ev("window.__wb"));
  const facts = JSON.parse(t.ev(`JSON.stringify({names:state.pupils.map(function(p){ return p.name; }), dobs:state.pupils.map(function(p){ return p.dob; }).filter(Boolean), results:state.curResults.filter(function(r){ return r.value !== "" && r.value != null; }).length, pupils:state.pupils.length})`));
  assert.deepStrictEqual(wb.names, ["Read me", "Pupils", "Results", "Baselines", "Qualifications", "Routes", "Settings"]);
  assert.ok(/^tracker_check_no_names_/.test(wb.n));
  const text = JSON.stringify(wb);
  const leaked = facts.names.filter((n) => text.indexOf(n) >= 0);
  assert.deepStrictEqual(leaked, [], "no pupil name anywhere");
  assert.ok(!facts.dobs.some((d) => text.indexOf(d) >= 0), "no date of birth");
  assert.strictEqual(wb.Pupils.length - 1, facts.pupils, "a row per pupil");
  assert.ok(wb.Pupils.slice(1).every((r) => /^P\d{3}$/.test(r[0])), "codes only");
  assert.strictEqual(wb.Results.length - 1, facts.results, "every result");
  t.close();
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
