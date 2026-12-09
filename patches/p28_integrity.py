import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.19";', 'const APP_BUILD = "42.20";')
rp(F, """  judgeFrom:"join", minYears:0.4, paceCap:1.25, paceMinDrops:3, gcseProjFrom:7, ks4Judge:"expected", gcseSubs:null};""",
      """  judgeFrom:"join", minYears:0.4, paceCap:1.25, paceMinDrops:3, gcseProjFrom:7, ks4Judge:"expected", gcseSubs:null,
  ks4Grades:"working", ks4Rate:1};""")
# settings: save, load, show, change
rp(F, """["curKs4Judge", cur.ks4Judge || "expected"], ["gcseSubjects",""",
      """["curKs4Judge", cur.ks4Judge || "expected"], ["curKs4Grades", cur.ks4Grades || "working"], ["curKs4Rate", cur.ks4Rate != null ? cur.ks4Rate : 1], ["gcseSubjects",""")
rp(F, """ks4Judge:set.curKs4Judge || CUR_DEFAULTS.ks4Judge,
""", """ks4Judge:set.curKs4Judge || CUR_DEFAULTS.ks4Judge,
                   ks4Grades:set.curKs4Grades || CUR_DEFAULTS.ks4Grades, ks4Rate:spNum(set.curKs4Rate) != null ? spNum(set.curKs4Rate) : CUR_DEFAULTS.ks4Rate,
""")
rp(F, """["curKs4Judge","ks4Judge"],["curGcseProjFrom","gcseProjFrom"],["curPaceMinDrops","paceMinDrops"],["curPaceCap","paceCap"]].forEach(function(x){""",
      """["curKs4Judge","ks4Judge"],["curKs4Grades","ks4Grades"],["curKs4Rate","ks4Rate"],["curGcseProjFrom","gcseProjFrom"],["curPaceMinDrops","paceMinDrops"],["curPaceCap","paceCap"]].forEach(function(x){""")
rp(F, """curKs4Judge:["ks4Judge",String], curMinYears""", """curKs4Judge:["ks4Judge",String], curKs4Grades:["ks4Grades",String], curKs4Rate:["ks4Rate",parseFloat], curMinYears""")

# C. one rule for "on GCSE in this subject": a subject that isn't a GCSE subject stays on levels
rp(F, """function gcsePageSubjects(){
  const out = {};""", """let gpsCache = null;
function gcsePageSubjects(){
  /* V42.20: asked for every pupil and subject, so kept until the data or the GCSE ticks change */
  const st = state; if(!st) return {};
  const k = calcRev + "|" + (st.curResults || []).length + "|" + (st.subjects || []).length + "|" + JSON.stringify(curCfg().gcseSubs == null ? null : curCfg().gcseSubs);
  if(gpsCache && gpsCache.st === st && gpsCache.cr === st.curResults && gpsCache.k === k) return gpsCache.v;
  const out = gcsePageSubjects__raw();
  gpsCache = {st:st, cr:st.curResults, k:k, v:out};
  return out;
}
function gcsePageSubjects__raw(){
  const out = {};""")
rp(F, """  if(bs && a >= bs) return true;
  if(bs) return false;
""", """  if(bs && a >= bs) return true;
  if(bs) return false;
  /* V42.20: a subject that isn't a GCSE subject (not ticked as one and holding no GCSE grades: PSHE,
     reading and the like) stays on levels in every year, as Who does what and Enter levels show it.
     Before, a Year 10+ level there was read as a GCSE grade: PSHE 8E counted as grade 8. */
  if(sid){ const su = byId(state.subjects || [], sid); if(su && (subjIsCov(su) || !gcsePageSubjects()[sid])) return false; }
""")

# D. GCSE: working-at grades judged against a path to the final expected grade (or target)
old_judge = s_old = None
rp(F, """  let act = null;
  orderedDataPoints().forEach(function(d){ const r = curGet(idx, pid, sid, d.id, "actual"); if(r) act = r; });
  const out = {target:t, pred:pred, predDp:pdp, actual:act, status:"none", diff:null, tStatus:"none", tDiff:null, exp:null, ref:null};
  const tv = t ? gcseValue(t.value) : null, pv = pred ? gcseValue(pred.value) : null;
  const judge = function(d){ return d >= 1 ? "ahead" : (d === 0 ? "ontrack" : (d === -1 ? "behind" : "well")); };
  if(tv!=null && pv!=null){ out.tDiff = pv - tv; out.tStatus = judge(out.tDiff); }
  /* V41: the grade 0.8 a year from their baseline leads to; on track = predicted at least that */
  const p = byId(state.pupils, pid);
  const eg = p ? expectedGrade(p, sid, idx) : null;
  out.exp = eg;
  const ev = eg != null ? gcseValue(eg) : null;
  const useTarget = curCfg().ks4Judge === "target" ? tv!=null : ev==null && tv!=null;
  const rv = useTarget ? tv : ev;
  out.ref = rv==null ? null : (useTarget ? "target" : "expected");
  if(rv==null || pv==null) return out;
  out.diff = pv - rv;
  out.status = judge(out.diff);
  return out;
}""", """  let act = null;
  orderedDataPoints().forEach(function(d){ const r = curGet(idx, pid, sid, d.id, "actual"); if(r) act = r; });
  const out = {target:t, pred:pred, predDp:pdp, actual:act, status:"none", diff:null, tStatus:"none", tDiff:null, exp:null, ref:null, expNow:null, tNow:null};
  const p = byId(state.pupils, pid);
  if(!p) return out;
  /* V41: the final grade 0.8 a year from their baseline leads to (or the target, as Settings say);
     V42.20: a working-at grade is judged against the path that climbs to it by the end of Year 11 */
  const R = gcseRefFinal(p, sid, idx);
  out.exp = R.eg; out.ref = R.ref;
  const pv = pred ? gradeForJudge(pred.value) : null;
  const at = pdp ? pdp.date : (uptoDate || null);
  if(R.tv != null && pv != null){ out.tNow = ks4PathAt(p, R.tv, at); out.tDiff = pv - out.tNow; out.tStatus = gradeStatus(out.tDiff); }
  if(R.v == null || pv == null) return out;
  out.expNow = ks4PathAt(p, R.v, at);
  out.diff = pv - out.expNow;
  out.status = gradeStatus(out.diff);
  return out;
}
/* ===== V42.20: GCSE grades in KS4 =====
   Grades are working-at grades: where the pupil is now (Settings can say they are predicted
   end-of-Year-11 grades instead). A working-at grade climbs through Years 10 and 11, so it is judged
   against a path that reaches the final expected grade (or the target) at the end of Year 11, rising
   ks4Rate grades a year (default 1) and never below U: in September of Year 10 a pupil expected to get
   a 4 should be working at about a 2. At the end of Year 11 this gives the same answers as before:
   a grade above = Ahead, the same = On track, one below = Behind, two or more below = Well behind;
   part-way along the path, up to half a grade below counts as On track.
   Grades are never turned into levels to measure growth: levels a year, the gap to age and closing
   the gap use levels only (see subjectMetrics), so moving onto GCSE can't add or remove progress. */
function endOfYear11(p){
  const y = parseInt(p && p.year, 10), s = ayStart(currentAY());
  if(isNaN(y) || s == null) return null;
  return (s + (11 - y) + 1) + "-07-20";
}
function ks4Rate(){ const r = parseFloat(curCfg().ks4Rate); return isNaN(r) || r < 0 ? CUR_DEFAULTS.ks4Rate : r; }
function ks4Working(){ return curCfg().ks4Grades !== "predicted"; }
/* where a working-at grade should be on a date, on the way to a final grade */
function ks4PathAt(p, finalG, dateStr){
  if(finalG == null) return null;
  if(!ks4Working()) return finalG;
  const e11 = endOfYear11(p);
  const left = e11 && dateStr ? Math.max(0, yearsBetween(dateStr, e11) || 0) : 0;
  return Math.max(0, finalG - ks4Rate() * left);
}
/* the grade a working-at grade leads to by the end of Year 11 at the expected climb */
function ks4Likely(p, v, dateStr){
  const g = gradeFraction(v);
  if(g == null) return null;
  if(!ks4Working()) return Math.round(g);
  const e11 = endOfYear11(p);
  const left = e11 && dateStr ? Math.max(0, yearsBetween(dateStr, e11) || 0) : 0;
  return Math.max(0, Math.min(9, Math.round(g + ks4Rate() * left)));
}
function gradeForJudge(v){ return ks4Working() ? gradeFraction(v) : gcseValue(v); }
function gradeStatus(d){ return d >= 1 - 1e-9 ? "ahead" : (d >= -0.5 - 1e-9 ? "ontrack" : (d >= -1.5 - 1e-9 ? "behind" : "well")); }
/* the final grade a pupil is judged against: the expected grade or the target, as Settings say */
function gcseRefFinal(p, sid, idx){
  const t = curGet(idx, p.id, sid, "", "target");
  const tv = t ? gcseValue(t.value) : null;
  const eg = expectedGrade(p, sid, idx), ev = eg != null ? gcseValue(eg) : null;
  const useTarget = curCfg().ks4Judge === "target" ? tv != null : ev == null && tv != null;
  const rv = useTarget ? tv : ev;
  return {v:rv, ref:rv == null ? null : (useTarget ? "target" : "expected"), t:t, tv:tv, eg:eg};
}
function gradeLabel(v){ return v == null ? "" : (Math.round(v) <= 0 ? "U" : String(Math.min(9, Math.round(v)))); }""")

# E. joined on grades: in working mode their grade is expected to climb to the end of Year 11
rp(F, """  if(base.rec && base.source !== "set" && isGradeResult(base.rec)){ const g = gcseValue(base.value); return g==null ? null : (g===0 ? "U" : String(g)); }""",
      """  if(base.rec && base.source !== "set" && isGradeResult(base.rec)){
    const g = gcseValue(base.value);
    if(g == null) return null;
    /* V42.20: joined already on GCSE grades: a working-at grade climbs from where they started */
    const e = ks4Working() ? ks4Likely(p, base.value, base.date) : g;
    return e === 0 ? "U" : String(e);
  }""")

# F. a GCSE grade is judged as a grade wherever a single result is judged (Home's on-track chart and lists too)
rp(F, """  if(!r) return out;
  out.actual = resultScore(r);
  out.grade = isGradeResult(r);
  const base = baselineOf(pid, sid, idx);
  out.base = base;""", """  if(!r) return out;
  out.grade = isGradeResult(r);
  const base = baselineOf(pid, sid, idx);
  out.base = base;
  if(out.grade){
    /* V42.20: a GCSE grade is judged as a grade (as gcseJudge does), never on the level line,
       where a U sat at 5.67 and a 1 at 6.75 whatever level came before */
    if((base && (base.source === "earliest" || base.source === "drop")) && base.dp && dp && base.dp.id === dp.id){ out.status = "baseline"; return out; }
    const pp = byId(state.pupils, pid);
    if(!pp){ out.status = "nobase"; return out; }
    const R = gcseRefFinal(pp, sid, idx), v = gradeForJudge(r.value);
    if(R.v == null || v == null){ out.status = "none"; return out; }
    out.expNow = r.kind === "actual" ? R.v : ks4PathAt(pp, R.v, dp ? dp.date : null);
    out.gradeDiff = v - out.expNow;
    out.status = gradeStatus(out.gradeDiff);
    return out;
  }
  out.actual = resultScore(r);
  if(base && base.source !== "set" && base.rec && isGradeResult(base.rec)){ out.status = "nobase"; return out; }""")

# G. a level's start point is a level
rp(F, """  const before = levelSeries(pid, sid, idx).filter(function(x){ return x.dp.date < ayS; });""",
      """  const before = levelSeries(pid, sid, idx).filter(function(x){ return x.dp.date < ayS && !isGradeResult(x.r); });""")

# H. levels a year, the gap to age and closing the gap: levels only
rp(F, """  if(!ser.length) return o;
  const last = ser[ser.length-1];
  o.last = last; o.nowScore = resultScore(last.r); o.now = scoreToLevel(o.nowScore); o.nowDate = last.dp.date; o.onGrades = isGradeResult(last.r);
  o.are = areAt(p, last.dp.date);
  if(o.are!=null && o.now!=null) o.behindNow = o.are - o.now;
  if(base){
    const bs = baseScore(base);
    const bv = scoreToLevel(bs), yrs = yearsBetween(base.date, last.dp.date);
    const bare = areAt(p, base.date);
    if(bare!=null && bv!=null) o.behindBase = bare - bv;
    if(o.behindBase!=null && o.behindNow!=null) o.gapChange = o.behindNow - o.behindBase;   /* negative = gap closing */
    if(yrs!=null && yrs > 0 && bs!=null && o.nowScore!=null){""", """  if(!ser.length) return o;
  const last = ser[ser.length-1];
  o.last = last; o.nowScore = resultScore(last.r); o.now = scoreToLevel(o.nowScore); o.nowDate = last.dp.date; o.onGrades = isGradeResult(last.r);
  /* V42.20: levels measure levels. Levels a year, the gap to age and closing the gap use level results
     only, up to the last level, so moving onto GCSE grades (another scale) never adds or takes away
     progress. A pupil on grades has no "against age now"; their KS4 progress is judged in grades. */
  const lser = ser.filter(function(x){ return !isGradeResult(x.r); });
  const lv = lser.length ? lser[lser.length - 1] : null, lvScore = lv ? resultScore(lv.r) : null;
  o.levelsTo = lv ? lv.dp : null;
  o.are = areAt(p, last.dp.date);
  if(!o.onGrades && o.are!=null && o.now!=null) o.behindNow = o.are - o.now;
  const baseGrade = !!(base && base.source !== "set" && base.rec && isGradeResult(base.rec));
  if(base && !baseGrade){
    const bs = baseScore(base);
    const bv = scoreToLevel(bs), yrs = lv ? yearsBetween(base.date, lv.dp.date) : null;
    const bare = areAt(p, base.date);
    if(bare!=null && bv!=null) o.behindBase = bare - bv;
    const lvAre = lv ? areAt(p, lv.dp.date) : null, behindLv = lvAre!=null && lvScore!=null ? lvAre - lvScore : null;
    if(o.behindBase!=null && behindLv!=null) o.gapChange = behindLv - o.behindBase;   /* negative = gap closing */
    if(yrs!=null && yrs > 0 && bs!=null && lvScore!=null){""")
rp(F, """      o.gain = o.nowScore - bs; o.expGain = c.rate * yrs; o.months = yrs * 12;""",
      """      o.gain = lvScore - bs; o.expGain = c.rate * yrs; o.months = yrs * 12;""")
rp(F, """      const since = ser.filter(function(x){ return String(x.dp.date) >= String(base.date); }).length + (base.source === "set" ? 1 : 0);""",
      """      const since = lser.filter(function(x){ return String(x.dp.date) >= String(base.date); }).length + (base.source === "set" ? 1 : 0);""")
rp(F, """    if(yrs!=null && yrs >= 0.5 && bv!=null && o.now!=null) o.rmsRate = (o.now - bv) / yrs;
  }""", """    if(yrs!=null && yrs >= 0.5 && bv!=null && lvScore!=null) o.rmsRate = (lvScore - bv) / yrs;
  }""")
rp(F, """  if(o.onGrades){
    const g = gcseValue(last.r.value); o.gcse = g==null ? null : (g===0 ? "U" : String(g)); o.gcseFrom = "grade";""",
      """  if(o.onGrades){
    /* V42.20: a working-at grade leads to a likely grade by the end of Year 11 */
    const g = gcseValue(last.r.value); o.gcseNow = g==null ? null : (g===0 ? "U" : String(g));
    const lk = last.r.kind === "actual" ? g : ks4Likely(p, last.r.value, last.dp.date);
    o.gcse = lk==null ? null : (lk===0 ? "U" : String(lk)); o.gcseFrom = "grade";""")

# I. Core subjects: a KS4 pupil's likely grade is where their working-at grade leads
rp(F, """  const likely = ks4 ? (g.pred ? gradeWhole(g.pred.value) : m.gcse) : m.gcse;""",
      """  const likely = ks4 ? (g.actual ? gradeWhole(g.actual.value) : (g.pred ? gradeLabel(ks4Likely(p, g.pred.value, g.predDp ? g.predDp.date : null)) : m.gcse)) : m.gcse;""")

# J. the grade box on Enter data: coloured against the path to the target
rp(F, """    const t = curGet(idx, p.id, su.id, "", "target");
    const tv = t ? gcseValue(t.value) : null, pv = cur ? gcseValue(cur.value) : null;
    if(tv!=null && pv!=null){
      const d = pv - tv, s = d>=1?"ahead":(d===0?"ontrack":(d===-1?"behind":"well"));
      o.html = curTag(s); o.cls = "s-"+s; o.title = "Target "+t.value;
    } else if(t) o.title = "Target "+t.value;""", """    const t = curGet(idx, p.id, su.id, "", "target");
    const tv = t ? gcseValue(t.value) : null, pv = cur ? gradeForJudge(cur.value) : null;
    if(tv!=null && pv!=null){
      /* V42.20: a working-at grade against where it should be now on the way to the target */
      const now = ks4PathAt(p, tv, dp ? dp.date : null), s = gradeStatus(pv - now);
      o.html = curTag(s); o.cls = "s-"+s; o.title = "Target "+t.value + (ks4Working() && Math.abs(now - tv) > 0.05 ? " by the end of Year 11 (about " + gradeLabel(now) + " now)" : "");
    } else if(t) o.title = "Target "+t.value;""")

# K. case studies: steps and pace measured in levels only
rp(F, """    const ser = levelSeries(p.id, su.id, idx); if(!ser.length) return null;
    const before = ser.filter(function(x){ return from && String(x.dp.date) <= from; });""",
      """    const ser = levelSeries(p.id, su.id, idx); if(!ser.length) return null;
    /* V42.20: steps are counted on levels; a subject that moved onto GCSE counts up to its last level */
    const lser = ser.filter(function(x){ return !isGradeResult(x.r); });
    const before = lser.filter(function(x){ return from && String(x.dp.date) <= from; });""")
rp(F, """    if(!a){ a = ser[0]; aNote = "first result"; }
    const A = a.base ? a : {score:resultScore(a.r), label:resultLabel(a.r), date:a.dp.date};
    const z = ser[ser.length - 1], Z = {score:resultScore(z.r), label:resultLabel(z.r), date:z.dp.date};
    if(A.score == null || Z.score == null) return null;
    const yrs = Math.max(0, yearsBetween(A.date || from, Z.date) || 0);
    return {su:su, ser:ser, a:A, z:Z, aNote:aNote, steps:Math.round((Z.score - A.score) * 3), pace:yrs >= 0.25 ? (Z.score - A.score) / yrs : null};""",
      """    if(!a && lser.length){ a = lser[0]; aNote = "first result"; }
    const zAll = ser[ser.length - 1], zl = lser.length ? lser[lser.length - 1] : null;
    const ZN = {score:resultScore(zAll.r), label:resultLabel(zAll.r), date:zAll.dp.date};
    if(!a || !zl) return {su:su, ser:ser, a:{score:null, label:a ? (a.base ? a.label : resultLabel(a.r)) : "\\u2014"}, z:ZN, aNote:aNote, steps:null, pace:null, gcseOnly:true};
    const A = a.base ? a : {score:resultScore(a.r), label:resultLabel(a.r), date:a.dp.date};
    const Z = {score:resultScore(zl.r), label:resultLabel(zl.r), date:zl.dp.date};
    if(A.score == null || Z.score == null) return null;
    const yrs = Math.max(0, yearsBetween(A.date || from, Z.date) || 0);
    return {su:su, ser:ser, a:A, z:zl === zAll ? Z : {score:Z.score, label:Z.label + " \\u2192 " + ZN.label, date:ZN.date}, aNote:aNote, steps:Math.round((Z.score - A.score) * 3), pace:yrs >= 0.25 ? (Z.score - A.score) / yrs : null, toGcse:zl !== zAll};""")
rp(F, """    const ser = levelSeries(pid, su.id, idx); if(ser.length < 2) return;
    const before = ser.filter(function(x){ return from && String(x.dp.date) <= from; });""",
      """    const ser = levelSeries(pid, su.id, idx).filter(function(x){ return !isGradeResult(x.r); }); if(ser.length < 2) return;   /* V42.20: levels only */
    const before = ser.filter(function(x){ return from && String(x.dp.date) <= from; });""")

# L. pathway moves (did the move make a difference): levels only
rp(F, """  const pts = levelSeries(pid, sid, idx).map(function(x){ return {d:x.dp.date, v:resultScore(x.r)}; }).filter(function(x){ return x.v!=null && x.d; });""",
      """  const pts = levelSeries(pid, sid, idx).filter(function(x){ return !isGradeResult(x.r); }).map(function(x){ return {d:x.dp.date, v:resultScore(x.r)}; }).filter(function(x){ return x.v!=null && x.d; });   /* V42.20: levels only */""")

# M. data checks: a baseline level against a first GCSE grade isn't a jump, it's another scale
rp(F, """        const first = ser.filter(function(x){ return String(x.dp.date) >= String(b.date||""); })[0];""",
      """        const first = ser.filter(function(x){ return String(x.dp.date) >= String(b.date||"") && !isGradeResult(x.r); })[0];   /* V42.20: levels only */""")

# N. the progress export: a level start and a GCSE result now aren't steps apart
rp(F, """        if(bothGrades){ const gd = gcseValue(last.r.value) - gcseValue(String(sp.label).slice(1)); change = isNaN(gd) ? "" : (gd>0?"+":"") + (Math.round(gd*10)/10) + " grade" + (Math.abs(gd)===1?"":"s"); }
        else { const steps = Math.round(d*3); change = (steps>0?"+":"") + steps + " step" + (Math.abs(steps)===1?"":"s"); }""",
      """        if(bothGrades){ const gd = gcseValue(last.r.value) - gcseValue(String(sp.label).slice(1)); change = isNaN(gd) ? "" : (gd>0?"+":"") + (Math.round(gd*10)/10) + " grade" + (Math.abs(gd)===1?"":"s"); }
        else if(isGradeResult(last.r) || /^G/.test(sp.label)){ change = "moved to GCSE grades"; changeLv = ""; }   /* V42.20: another scale */
        else { const steps = Math.round(d*3); change = (steps>0?"+":"") + steps + " step" + (Math.abs(steps)===1?"":"s"); }""")
print("ok")
