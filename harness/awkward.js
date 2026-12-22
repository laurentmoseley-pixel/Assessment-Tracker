/* a made-up school with gaps, odd grades, early-years steps, pathway moves and every kind of qualification record: awkward(seed) */
"use strict";
const fixture = require("./fixture");
module.exports = function awkward(seed){
  const m = fixture.make({seed, pupils:90}), r = (() => { let s = seed * 7919; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  m.pupils.forEach((p) => { if(r() < 0.1) p.dob = ""; });
  const sci = "su_science";
  m.curResults = m.curResults.filter((x) => r() > 0.12);                                  /* gaps */
  m.curResults.forEach((x) => { const y = r(); if(x.kind === "level"){ if(y < 0.04) x.value = "FLS" + (1 + Math.floor(r() * 10)); else if(y < 0.06) x.value = x.value[0]; } else if(x.kind === "predicted"){ if(y < 0.08) x.value = "U"; else if(y < 0.3) x.value = x.value + "EDS"[Math.floor(r() * 3)]; } });
  const last = m.settings.dataPoints[m.settings.dataPoints.length - 1].id;
  m.curResults.filter((x) => x.kind === "predicted" && r() < 0.05).forEach((x, i) => m.curResults.push({id:"xl_" + i, pupilId:x.pupilId, subjectId:x.subjectId, dataPointId:x.dataPointId, kind:"level", value:"5D"}));   /* an old level under a grade */
  m.pupils.filter((p) => p.year === 11).slice(0, 4).forEach((p) => m.curResults.push({id:"ac_" + p.id, pupilId:p.id, subjectId:"su_history", dataPointId:last, kind:"actual", value:"5"}));
  if(seed % 2) m.results = m.results.filter((x) => x.dataPointId !== last);                /* levels in, tests not yet */
  if(seed % 3 === 0){ m.settings.cur.ks4Rate = 0.5; m.settings.cur.tolSteps = 1; m.settings.cur.rate = 1; }
  m.assessments.push({id:"as_sas", name:"Made-up SAS", subject:"English", type:"sas", active:true, cfg:{concernBelow:85, watchBelow:90, declineBy:6}}, {id:"as_num", name:"Made-up errors", subject:"English", type:"number", active:true, cfg:{direction:"lower", concernAt:20, watchAt:10, declineBy:3, unit:""}},
    {id:"as_raw", name:"Made-up check", subject:"Maths", type:"rawmark", active:true, cfg:{maxMark:40, passMark:32, watchMargin:3}});
  m.pupils.forEach((p, i) => m.settings.dataPoints.slice(-4).forEach((d, k) => { const add = (a, v) => { if(r() < 0.5) m.results.push({id:"rx_" + i + k + a, pupilId:p.id, assessmentId:a, dataPointId:d.id, value:String(v)}); }; add("as_sas", 70 + Math.floor(r() * 40)); add("as_num", Math.floor(r() * 30)); add("as_raw", 25 + Math.floor(r() * 16)); add("as_ta", ["Well below","Below","Working towards","Expected","Above"][Math.floor(r() * 5)]); }));
  m.baselines.push(...m.pupils.slice(30, 60).map((p, i) => ({id:"bx_" + i, pupilId:p.id, subjectId:"su_maths", value:"FLS" + (1 + i % 10), date:"2025-09-0" + (1 + i % 9), source:"manual"})));
  /* real pathway moves, and every kind of qualification record */
  const PW = ["attain","attune_learn","attune_school","attend"], ks4 = m.pupils.filter((p) => p.year >= 9);
  m.pathwayLogs = m.pathwayLogs.filter((l) => r() < 0.3);
  ks4.forEach((p, i) => { if(m.pathwayLogs.some((l) => l.pupilId === p.id) || r() < 0.2) return; let from = PW[Math.floor(r() * 4)]; const k = 1 + Math.floor(r() * 3), days = [];
    for(let x = 0; x < k; x++) days.push(["2025-09-22","2025-11-04","2026-01-13","2026-02-24","2026-03-30","2026-05-12","2026-06-09","2026-09-01","2026-10-05","2026-11-24"][Math.floor(r() * 10)]);
    [...new Set(days)].sort().forEach((d, x) => { const to = PW[Math.floor(r() * 4)]; m.pathwayLogs.push({id:"lm_" + i + "_" + x, pupilId:p.id, ts:d + "T10:00", from:x === 0 && r() < 0.2 ? "" : from, to, reason:["review","academic_concern","engagement_up","imported"][Math.floor(r() * 4)], notes:"", action:"", staff:"T1", type:"review"}); from = to; }); p.pathway = r() < 0.05 ? "" : from; });
  const L4 = m.settings.dataPoints.slice(-4);
  m.quals.push({id:"q_fs1", name:"Functional Skills English", type:"fs", board:"", level:"E3", subjectId:"", units:[], active:true}, {id:"q_fs2", name:"Functional Skills English", type:"fs", board:"", level:"L1", subjectId:"", units:[], active:true}, {id:"q_uas", name:"Made-up unit award", type:"uas", board:"AQA", level:"", subjectId:"", units:[], active:true});
  m.pupils.forEach((p, i) => { if(p.year < 9) return; ["q_fs1","q_fs2","q_uas","q_asdan"].forEach((q) => { if(r() < 0.5) return; const s = ["notstarted","started","ontrack","atrisk","entered","achieved","notach","withdrawn"]; L4.forEach((d) => { if(r() < 0.4) return; const st = s[Math.floor(r() * 8)]; m.qualResults.push({id:"qx_" + p.id + q + d.id, pupilId:p.id, qualId:q, dataPointId:d.id, status:st, units:[], grade:st === "achieved" ? "Pass" : "", cert:st === "achieved" && r() < 0.5, due:"", note:""}); }); }); });
  return m;
};
