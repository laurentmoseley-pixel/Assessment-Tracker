/* Integrity bench: made-up pupils with exact paths across KS3 levels and GCSE grades.
   Prints what every calculation makes of them, so jumps at the move to GCSE can be seen.
   Run: TRACKER_DIR=../out/current node integrity_bench.js */
"use strict";
const E = require("./env");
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
  add("pu_t8", "Test Holds 4", 11, "2023-09-04", [EN, "8S", "2023-09-04"], lv(EN, Y9, ["9E","9E","9E","9D","9D","9D"]).concat(gr(EN, Y10.concat(Y11), ["4","4","4","4","4","4","4","4"])));
  calcRev++;
  return JSON.stringify({ok:1});
})()`;
const REPORT = `(function(){
  const idx = curIndex(), out = [];
  ["pu_t1","pu_t2","pu_t3","pu_t4","pu_t5","pu_t6","pu_t7","pu_t8"].forEach(function(id){
    const p = byId(state.pupils, id);
    const su = state.subjects.filter(function(s){ return s.name === (id === "pu_t7" ? "PSHE" : "English"); })[0];
    const ser = levelSeries(p.id, su.id, idx);
    const drops = ser.map(function(x){ const j = levelJudge(p.id, su.id, x.r, x.dp, idx); return x.dp.name.replace(/ 20/, "'") + ":" + x.r.value + "=" + (resultScore(x.r) == null ? "-" : resultScore(x.r).toFixed(2)) + "/" + j.status; });
    const m = subjectMetrics(p, su, idx), S = subjStatus(p, su, idx), g = gcseJudge(p.id, su.id, idx);
    const f = function(v){ return v == null ? "-" : (Math.round(v * 100) / 100).toString(); };
    out.push(p.name + " [" + su.name + "] status=" + S.st + " gcse=" + g.status + (g.exp != null ? "(exp " + g.exp + ")" : "") +
      " | rmsRate=" + f(m.rmsRate) + " gain=" + f(m.gain) + " behindNow=" + f(m.behindNow) + " gapChange=" + f(m.gapChange) + " usesGcse=" + usesGcse(p, currentAY(), su.id) +
      "\\n    " + drops.slice(-10).join("  "));
  });
  return out.join("\\n");
})()`;
(async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  console.log(t.ev(REPORT));
  t.close();
})().catch((e) => { console.error(e); process.exit(1); });
