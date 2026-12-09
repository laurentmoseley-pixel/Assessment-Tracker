import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
# case studies: totals count subjects with level steps only
rp(F, """  const st = F.subs.reduce(function(a, x){ return a + x.steps; }, 0); if(F.subs.length) bits.push((st >= 0 ? "+" : "") + st + " steps across " + F.subs.length + " subject" + (F.subs.length === 1 ? "" : "s"));""",
      """  const lsubs = F.subs.filter(function(x){ return x.steps != null; });   /* V42.20: levels only */
  const st = lsubs.reduce(function(a, x){ return a + x.steps; }, 0); if(lsubs.length) bits.push((st >= 0 ? "+" : "") + st + " steps across " + lsubs.length + " subject" + (lsubs.length === 1 ? "" : "s"));""")
rp(F, """  const steps = F.subs.reduce(function(a, x){ return a + x.steps; }, 0);""",
      """  const lsubs = F.subs.filter(function(x){ return x.steps != null; });   /* V42.20: GCSE-only subjects have no level steps */
  const steps = lsubs.reduce(function(a, x){ return a + x.steps; }, 0);""")
rp(F, """    tile(steps > 0 ? 'k-above' : '', 'Levels', F.subs.length ? (steps > 0 ? '+' : '') + steps : '–', F.subs.length ? 'steps gained across ' + F.subs.length + ' subject' + (F.subs.length === 1 ? '' : 's')""",
      """    tile(steps > 0 ? 'k-above' : '', 'Levels', lsubs.length ? (steps > 0 ? '+' : '') + steps : '–', lsubs.length ? 'steps gained across ' + lsubs.length + ' subject' + (lsubs.length === 1 ? '' : 's')""")
rp(F, """      '<td class="num">' + (x.steps > 0 ? '<span class="tag t-above">+' + x.steps + '</span>' : (x.steps < 0 ? '<span class="tag t-concern">' + x.steps + '</span>' : '0')) + '</td>""",
      """      '<td class="num">' + (x.steps == null ? '<span class="muted" title="GCSE grades only: steps are counted on levels">GCSE</span>' : (x.steps > 0 ? '<span class="tag t-above">+' + x.steps + '</span>' : (x.steps < 0 ? '<span class="tag t-concern">' + x.steps + '</span>' : '0'))) + '</td>""")
rp(F, """    const steps = F.subs.reduce(function(s, x){ return s + x.steps; }, 0);
    const ranked = F.subs.filter(function(x){ return x.pace != null; }).slice().sort(function(a, b){ return b.pace - a.pace; });""",
      """    const lsubs = F.subs.filter(function(x){ return x.steps != null; });
    const steps = lsubs.reduce(function(s, x){ return s + x.steps; }, 0);
    const ranked = F.subs.filter(function(x){ return x.pace != null; }).slice().sort(function(a, b){ return b.pace - a.pace; });""")
rp(F, """        x:r1(pace) + " levels a year on average across " + F.subs.length + " subject" + (F.subs.length === 1 ? "" : "s") + " (" + (steps >= 0 ? "+" : "") + steps + " steps), against an expected " + rate + " a year"});""",
      """        x:r1(pace) + " levels a year on average across " + lsubs.length + " subject" + (lsubs.length === 1 ? "" : "s") + " (" + (steps >= 0 ? "+" : "") + steps + " steps), against an expected " + rate + " a year"});""")

# profile chart: levels and grades are two scales: the line breaks between them, and level flight paths
# are only drawn while the pupil is on levels
rp(F, """  ser.forEach(function(x){ pts.push({x:x.dp.date, y:resultScore(x.r), label:x.dp.name + ": " + resultLabel(x.r)}); });""",
      """  ser.forEach(function(x){ pts.push({x:x.dp.date, y:resultScore(x.r), label:x.dp.name + ": " + resultLabel(x.r), g:isGradeResult(x.r)}); });""")
rp(F, """  for(let i = pts.length - 1; i >= 0; i--){ if(!okNum(pts[i].y) || !pts[i].x || !okNum(dateMs(pts[i].x))) pts.splice(i, 1); }""",
      """  for(let i = pts.length - 1; i >= 0; i--){ if(!okNum(pts[i].y) || !pts[i].x || !okNum(dateMs(pts[i].x))) pts.splice(i, 1); }
  /* V42.20: on GCSE grades: no level flight paths (they measure levels), and no line joining a level to a grade */
  const onG = pts.some(function(q){ return q.g; });""")
rp(F, """  if(sp && okNum(sp.score) && sp.date && okNum(dateMs(sp.date))){
    const ay0""", """  if(!onG && sp && okNum(sp.score) && sp.date && okNum(dateMs(sp.date))){
    const ay0""")
rp(F, """  const cur = (m.rmsRate != null && lastPt) ?""", """  const cur = (!onG && m.rmsRate != null && lastPt) ?""")
rp(F, """  const pre = (m.preRate != null && base && okNum(bv)) ?""", """  const pre = (!onG && m.preRate != null && base && okNum(bv)) ?""")
rp(F, """  const snaps = (base && okNum(bv)) ? pts.filter(""", """  const snaps = (!onG && base && okNum(bv)) ? pts.filter(""")
rp(F, """  const ds = [{label:"Result", data:pts.map(function(q){ return {x:dateMs(q.x), y:q.y, l:q.label}; }),""",
      """  const ds = [{label:"Result", data:[].concat.apply([], pts.map(function(q, i){ const o = {x:dateMs(q.x), y:q.y, l:q.label, g:q.g};
      return i && pts[i - 1].g !== q.g ? [{x:(dateMs(pts[i - 1].x) + dateMs(q.x)) / 2, y:null}, o] : [o]; })), spanGaps:false,
      pointStyle:function(c){ return c.raw && c.raw.g ? "triangle" : "circle"; },""")

# the GCSE report: under each grade, where they should be working now
rp(F, """  return {key:key, act:act, actDp:actDp, pred:pred, pdp:pdp, stale:stale, carried:!act && !!pred && !stale && pdp.id !== dp.id,
          value:value, v:v, prev:pv ? pv.value : "", delta:v != null && pvv != null ? v - pvv : null, target:g.target, ref:g.ref, exp:g.exp};""",
      """  return {key:key, act:act, actDp:actDp, pred:pred, pdp:pdp, stale:stale, carried:!act && !!pred && !stale && pdp.id !== dp.id,
          value:value, v:v, prev:pv ? pv.value : "", delta:v != null && pvv != null ? v - pvv : null, target:g.target, ref:g.ref, exp:g.exp, expNow:act ? null : g.expNow};""")
rp(F, """  if(GQ_JUDGED[c.key]) bits.push(GQ_BY[c.key].label + (c.ref === "target" ? " against the target" : " against the expected grade" + (c.exp != null ? " " + c.exp : "")));""",
      """  if(GQ_JUDGED[c.key]) bits.push(GQ_BY[c.key].label + (c.expNow != null ? ": should be working at about " + gradeLabel(c.expNow) + " now" : "") + (c.ref === "target" ? " on the way to the target" : " on the way to the expected grade" + (c.exp != null ? " " + c.exp : "")) + " by the end of Year 11");""")
rp(F, """  const ref = c.ref === "expected" && c.exp != null ? 'exp ' + esc(c.exp) : (c.target ? 'T ' + esc(c.target.value) : '');""",
      """  const ref = c.expNow != null ? 'exp ' + esc(gradeLabel(c.expNow)) : (c.target ? 'T ' + esc(c.target.value) : '');""")
rp(F, """    '<br>Under each grade, what it is judged against: <strong>T</strong> the target, <strong>exp</strong> the grade expected from their baseline'""",
      """    '<br>Grades are working-at grades. Under each one, <strong>exp</strong>: where they should be working now to reach their expected grade (or target) by the end of Year 11'""")
rp(F, """"Target","Expected grade","Judged against","Status","Exam result","Grade used, as a number (U = 0)"]];""",
      """"Target","Expected grade","Expected now","Judged against","Status","Exam result","Grade used, as a number (U = 0)"]];""")
rp(F, """            det.push(lead.concat([qualTitle(c.qual.q), rec.grade || "", (byId(state.settings.dataPoints, rec.dataPointId) || {}).name || "", "", "", "", "", "", (QUAL_STATUS_BY[rec.status] || {}).label || "", "", ""]));""",
      """            det.push(lead.concat([qualTitle(c.qual.q), rec.grade || "", (byId(state.settings.dataPoints, rec.dataPointId) || {}).name || "", "", "", "", "", "", "", (QUAL_STATUS_BY[rec.status] || {}).label || "", "", ""]));""")
rp(F, """            c.target ? num(c.target.value) : "", c.exp != null ? num(c.exp) : "", c.ref === "target" ? "Target" : (c.ref === "expected" ? "Expected grade" : ""),""",
      """            c.target ? num(c.target.value) : "", c.exp != null ? num(c.exp) : "", c.expNow != null ? Math.round(c.expNow * 10) / 10 : "", c.ref === "target" ? "Target" : (c.ref === "expected" ? "Expected grade" : ""),""")

# data checks: jumps compare like with like; a new check for the move onto GCSE grades
rp(F, """        const d = resultScore(c.r) - resultScore(a.r), yrs = yearsBetween(a.dp.date, c.dp.date);
        const fromFls = (/^\\s*fls/i.test(String(a.r.value)) && !/^\\s*fls/i.test(String(c.r.value))) || isGradeResult(a.r) !== isGradeResult(c.r);
        if(!((d >= 1.5 && !fromFls && (yrs==null || yrs < 1)) || d <= -1)) continue;""",
      """        const yrs = yearsBetween(a.dp.date, c.dp.date);
        /* V42.20: the move from levels to GCSE grades is checked below (gcsemove), not as a jump */
        if(isGradeResult(a.r) !== isGradeResult(c.r)){ gcseMoveCheck(p, su, a, c); continue; }
        const isG = isGradeResult(c.r);
        const d = isG ? gradeFraction(c.r.value) - gradeFraction(a.r.value) : resultScore(c.r) - resultScore(a.r);
        const fromFls = /^\\s*fls/i.test(String(a.r.value)) && !/^\\s*fls/i.test(String(c.r.value));
        if(isG ? !((d >= 3 && (yrs==null || yrs < 1)) || d <= -2) : !((d >= 1.5 && !fromFls && (yrs==null || yrs < 1)) || d <= -1)) continue;""")
rp(F, """          esc(resultLabel(c.r))+' <span class="muted sm">'+esc(c.dp.name)+'</span>', '<span class="delta bad">'+(d>0?'+':'')+d.toFixed(1)+' levels</span>'],""",
      """          esc(resultLabel(c.r))+' <span class="muted sm">'+esc(c.dp.name)+'</span>', '<span class="delta bad">'+(d>0?'+':'')+(isG ? Math.round(d*10)/10 + ' grades' : d.toFixed(1)+' levels')+'</span>'],""")
rp(F, """  const jump = {id:"jump", title:"Sudden jumps or drops between results",
    why:"More than a level and a half up in under a year, or a whole level down, is rare. Often it is a typing slip (4D for 4S, or a GCSE grade typed as a level).",
    head:["Pupil","Subject","From","To","Change"], items:[]};""",
      """  const jump = {id:"jump", title:"Sudden jumps or drops between results",
    why:"More than a level and a half up in under a year, or a whole level down, is rare; so is a GCSE grade three up in a year or two down. Often it is a typing slip (4D for 4S, 1E for 4E, or a GCSE grade typed as a level).",
    head:["Pupil","Subject","From","To","Change"], items:[]};
  /* V42.20: the move onto GCSE: the first grade against what the last level leads to */
  const gmove = {id:"gcsemove", title:"First GCSE grade doesn’t fit the last level",
    why:"The last level, carried on at the expected rate to the end of Year 9, gives a likely GCSE grade; a first working-at grade two or more away from where that path would be is worth a look: either the level or the grade may be off. Levels and grades are separate scales, so this never counts as progress or a drop.",
    head:["Pupil","Subject","Last level","First GCSE grade","Their levels lead to"], items:[]};
  const gcseMoveCheck = function(p, su, a, c){
    if(isGradeResult(a.r) || !isGradeResult(c.r)) return;
    const sL = resultScore(a.r), e9 = endOfYear9(p);
    if(sL == null || !e9) return;
    const proj = sL + curCfg().rate * Math.max(0, yearsBetween(a.dp.date, e9) || 0);
    const fin = gcseValue(gcseFromBehind((9 + 2/3) - proj));
    const g = gradeFraction(c.r.value), now = ks4PathAt(p, fin, c.dp.date);
    if(fin == null || g == null || now == null || Math.abs(g - now) < 2) return;
    const k = "gcsemove:" + p.id + "|" + su.id;
    if(ign(k)) return;
    gmove.items.push({key:k, cells:[pName(p), esc(su.name), esc(resultLabel(a.r))+' <span class="muted sm">'+esc(a.dp.name)+'</span>',
      esc(resultLabel(c.r))+' <span class="muted sm">'+esc(c.dp.name)+'</span>', 'grade ' + gradeLabel(fin) + ' by the end of Year 11 (about ' + gradeLabel(now) + ' at ' + esc(c.dp.name) + ')'],
      fix:[["review", p.id, "Review on profile"]], pid:p.id});
  };""")
rp(F, """  out.push(base, jump);""", """  out.push(base, jump, gmove);""")
print("ok")
