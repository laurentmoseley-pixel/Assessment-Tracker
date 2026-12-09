import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.16";', 'const APP_BUILD = "42.17";')
rp(F, """/* ===== CHANGELOG =====
   V42.16""", """/* ===== CHANGELOG =====
   V42.17
   - Staff entry copies no longer lock every time a newer SLT tracker saves. They lock only when the
     way data is stored changes (DATA_FORMAT below), so staff can keep the Staff entry file they have.
   - BTEC grades: U (ungraded) is on the list, below Pass; an import accepts U, Ungraded or Unclassified.
   - Case studies: Levels over time shows the move to GCSE as the pupil profile does: GCSE grades are
     triangles with a GCSE scale on the right; the level scale no longer repeats "beyond 9S".
   - Who does what: qualifications not tied to a subject, or taken alongside levels (Functional Skills
     and so on), get their own columns (Taking / Not taking); a Show filter narrows it to one subject or
     qualification.
   - Pupil settings: one "Doing this year" box per subject, the same as Who does what, in place of the
     GCSE-grades box, the Show tick and Add a subject.
   - Qualifications (SLT copy): Add pupils at the current drop opens Who does what for that
     qualification; at an earlier drop it adds them as before.
   V42.16""")

# ---------- 1. Staff entry locks on the data format, not the build ----------
rp(F, """let appBuildSeen = "";     /* the newest build that has saved to SharePoint */
function olderCopy(){ return buildNum(appBuildSeen) > buildNum(APP_BUILD); }
function noteBuild(v){
  if(!v || buildNum(v) <= buildNum(appBuildSeen)) return;
  appBuildSeen = v;
  if(olderCopy()) setTimeout(showOldCopy, 0);
}
function showOldCopy(){
  if(!olderCopy()) return;
  setSaveChip("Not saved: this is an older copy", true);
  if(document.getElementById("oldCopyBanner") || typeof addBanner !== "function") return;
    addBanner("bad", '<div id="oldCopyBanner"><strong>This is an older copy (V' + esc(APP_BUILD) + ').</strong> V' + esc(appBuildSeen) + ' has been used since, so this copy won\\u2019t save: it could undo newer work. Close it and open the tracker from the <strong>SLT dashboards</strong> folder.</div>');
}""",
"""let appBuildSeen = "";     /* the newest build that has saved to SharePoint */
/* V42.17: how the records Staff entry reads and writes are stored. The SLT tracker writes it with every
   save. Staff entry locks only when it is newer than its own, not on every new build, so a Staff entry
   file keeps working across SLT releases. Bump it ONLY when a change would let an older Staff entry
   copy damage data: a renamed or re-keyed list or column it writes, or values it would misread. */
const DATA_FORMAT = 1;
let dataFormatSeen = 0;
function olderCopy(){ return ENTRY_MODE ? dataFormatSeen > DATA_FORMAT : buildNum(appBuildSeen) > buildNum(APP_BUILD); }
function noteBuild(v){
  if(!v || buildNum(v) <= buildNum(appBuildSeen)) return;
  appBuildSeen = v;
  if(olderCopy()) setTimeout(showOldCopy, 0);
}
function noteFormat(v){
  const n = parseInt(v, 10) || 0;
  if(n <= dataFormatSeen) return;
  dataFormatSeen = n;
  if(olderCopy()) setTimeout(showOldCopy, 0);
}
function noteStampRow(it){
  if(it.Title === "appBuild") noteBuild(it.SettingValue);
  if(it.Title === "dataFormat") noteFormat(it.SettingValue);
}
function showOldCopy(){
  if(!olderCopy()) return;
  setSaveChip("Not saved: this is an older copy", true);
  if(document.getElementById("oldCopyBanner") || typeof addBanner !== "function") return;
  if(ENTRY_MODE) addBanner("bad", '<div id="oldCopyBanner"><strong>This Staff entry file is too old for the tracker now (V' + esc(APP_BUILD) + ').</strong> The way data is stored has changed since, so it won\\u2019t save: it could damage newer work. Close it and get the new Staff entry file.</div>');
  else addBanner("bad", '<div id="oldCopyBanner"><strong>This is an older copy (V' + esc(APP_BUILD) + ').</strong> V' + esc(appBuildSeen) + ' has been used since, so this copy won\\u2019t save: it could undo newer work. Close it and open the tracker from the <strong>SLT dashboards</strong> folder.</div>');
}""")
STAMP_Q = """$filter=(Title eq 'savedAt') or (Title eq 'savedBy') or (Title eq 'appBuild')\""""
STAMP_Q2 = """$filter=(Title eq 'savedAt') or (Title eq 'savedBy') or (Title eq 'appBuild') or (Title eq 'dataFormat')\""""
rp(F, """  return flowRun([{method:"GET", uri:spList("Settings") + "/items?$select=Id,Title,SettingValue&""" + STAMP_Q + """}])""",
      """  return flowRun([{method:"GET", uri:spList("Settings") + "/items?$select=Id,Title,SettingValue&""" + STAMP_Q2 + """}])""")
rp(F, """        if(it.Title==="appBuild") noteBuild(it.SettingValue);
        if(spIds && spIds.Settings) spIds.Settings[it.Title] = it.Id;""", """        noteStampRow(it);
        if(spIds && spIds.Settings) spIds.Settings[it.Title] = it.Id;""")
rp(F, """  const st = stamp ? [["savedAt", stamp.saved], ["savedBy", stamp.savedBy], ["appBuild", APP_BUILD]] : [];""",
      """  const st = stamp ? [["savedAt", stamp.saved], ["savedBy", stamp.savedBy], ["appBuild", APP_BUILD], ["dataFormat", String(DATA_FORMAT)]] : [];""")
rp(F, """  const PEEK = {method:"GET", uri:spList("Settings") + "/items?$select=Id,Title,SettingValue&""" + STAMP_Q + """};""",
      """  const PEEK = {method:"GET", uri:spList("Settings") + "/items?$select=Id,Title,SettingValue&""" + STAMP_Q2 + """};""")
rp(F, """      if(it.Title==="appBuild") noteBuild(it.SettingValue);
      spIds.Settings[it.Title] = it.Id;""", """      noteStampRow(it);
      spIds.Settings[it.Title] = it.Id;""")
rp(F, """      (lists.Settings || []).forEach(function(it){ if(it.Title === "appBuild") noteBuild(it.SettingValue); });""",
      """      (lists.Settings || []).forEach(noteStampRow);""")

# ---------- 2. BTEC: U (ungraded) ----------
rp(F, """  if(q.type === "btec"){
    if(q.level === "L12") return ["Level 1 Pass","Level 1 Merit","Level 1 Distinction","Level 2 Pass","Level 2 Merit","Level 2 Distinction","Level 2 Distinction*"];
    if(/^E/.test(q.level)) return ["Pass"];
    return ["Pass","Merit","Distinction","Distinction*"];
  }""", """  /* V42.17: U (ungraded) first, below Pass */
  if(q.type === "btec"){
    if(q.level === "L12") return ["U","Level 1 Pass","Level 1 Merit","Level 1 Distinction","Level 2 Pass","Level 2 Merit","Level 2 Distinction","Level 2 Distinction*"];
    if(/^E/.test(q.level)) return ["U","Pass"];
    return ["U","Pass","Merit","Distinction","Distinction*"];
  }""")
rp(F, """function qualStatusTag(st, extra){""", """function qualGradeOpt(g, sel){ return '<option value="' + esc(g) + '"' + (sel ? ' selected' : '') + '>' + esc(g === "U" ? "U (ungraded)" : g) + '</option>'; }
function qualGradeNorm(g){ const s = String(g == null ? "" : g).trim(); return /^(u|ungraded|unclassified|u \\(ungraded\\))$/i.test(s) ? "U" : s; }
function qualStatusTag(st, extra){""")
rp(F, """    const g = qualGrades(qf.q), v = own ? own.grade || "" : "";
    const lab = esc(p.name + " " + s.name + ", " + qualTitle(qf.q));
    return (g.length
      ? '<select class="qualgradein" data-qualgrade="' + p.id + '|' + qf.q.id + '" data-dp="' + dp.id + '" aria-label="' + lab + '" title="' + esc(qualTitle(qf.q)) + '"><option value="">' + (was && was.grade ? 'Last: ' + esc(was.grade) : '\\u2014') + '</option>' +
          g.map(function(x){ return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join("") + '</select>'""",
"""    const g = qualGrades(qf.q), v = own ? own.grade || "" : "";
    const lab = esc(p.name + " " + s.name + ", " + qualTitle(qf.q));
    return (g.length
      ? '<select class="qualgradein" data-qualgrade="' + p.id + '|' + qf.q.id + '" data-dp="' + dp.id + '" aria-label="' + lab + '" title="' + esc(qualTitle(qf.q)) + '"><option value="">' + (was && was.grade ? 'Last: ' + esc(was.grade) : '\\u2014') + '</option>' +
          g.map(function(x){ return qualGradeOpt(x, x === v); }).join("") + '</select>'""")
rp(F, """'><option value="">—</option>' + grades.map(function(g){ return '<option' + (g === rec.grade ? " selected" : "") + '>' + esc(g) + '</option>'; }).join("") + '</select>'""",
      """'><option value="">—</option>' + grades.map(function(g){ return qualGradeOpt(g, g === rec.grade); }).join("") + '</select>'""")
rp(F, """      const g = qualGrades(qf.q), v = own ? own.grade || "" : "";
      const lab = esc(p.name + " " + s.name + ", " + qualTitle(qf.q));
      return (g.length
        ? '<select class="qualgradein" data-qualgrade="' + p.id + '|' + qf.q.id + '" data-dp="' + dp.id + '" aria-label="' + lab + '" title="' + esc(qualTitle(qf.q)) + '"><option value="">' + (was && was.grade ? 'Last: ' + esc(was.grade) : '—') + '</option>' +
            g.map(function(x){ return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join("") + '</select>'""",
"""      const g = qualGrades(qf.q), v = own ? own.grade || "" : "";
      const lab = esc(p.name + " " + s.name + ", " + qualTitle(qf.q));
      return (g.length
        ? '<select class="qualgradein" data-qualgrade="' + p.id + '|' + qf.q.id + '" data-dp="' + dp.id + '" aria-label="' + lab + '" title="' + esc(qualTitle(qf.q)) + '"><option value="">' + (was && was.grade ? 'Last: ' + esc(was.grade) : '—') + '</option>' +
            g.map(function(x){ return qualGradeOpt(x, x === v); }).join("") + '</select>'""")
rp(F, """grade:spText(r.QualGrade),""", """grade:qualGradeNorm(spText(r.QualGrade)),""")

# ---------- 3. Case studies: the move to GCSE on Levels over time ----------
rp(F, """    (F.subs.length ? chartCard({id:"case_lv", title:"Levels over time", sub:"Each subject at each data drop." + (from ? " Grey line: case study start." : ""), height:260}) : '') +""",
"""    (F.subs.length ? chartCard({id:"case_lv", title:"Levels over time", sub:"Each subject at each data drop." +
      (F.subs.some(function(x){ return x.ser.some(function(s){ return isGradeResult(s.r); }); }) ? " Circles are levels; triangles are GCSE grades, on the GCSE scale on the right." : "") +
      (from ? " Grey line: case study start." : ""), height:260}) : '') +""")
rp(F, """    const ds = F.subs.slice(0, 8).map(function(x, i){ return {label:x.su.name, data:x.ser.map(function(s){ return {x:dateMs(s.dp.date), y:resultScore(s.r), l:x.su.name + " " + s.dp.name + ": " + resultLabel(s.r)}; }),
      borderColor:pal[i % pal.length], backgroundColor:pal[i % pal.length], borderDash:i >= pal.length ? [5, 3] : [], tension:.2, pointRadius:3, borderWidth:2}; });""",
"""    /* V42.17: GCSE grades as triangles, read off a GCSE scale on the right, as on the pupil profile */
    const ds = F.subs.slice(0, 8).map(function(x, i){ return {label:x.su.name, data:x.ser.map(function(s){ return {x:dateMs(s.dp.date), y:resultScore(s.r), g:isGradeResult(s.r), l:x.su.name + " " + s.dp.name + ": " + resultLabel(s.r)}; }),
      borderColor:pal[i % pal.length], backgroundColor:pal[i % pal.length], borderDash:i >= pal.length ? [5, 3] : [], tension:.2, borderWidth:2,
      pointStyle:function(c){ return c.raw && c.raw.g ? "triangle" : "circle"; }, pointRadius:function(c){ return c.raw && c.raw.g ? 5 : 3; }}; });
    const anyG = ds.some(function(d){ return d.data.some(function(q){ return q.g; }); });""")
rp(F, """        scales:{x:xs, y:{min:ymin, max:ymax, ticks:{stepSize:1, callback:function(v){ return scoreLabel(v, false); }}}},
        plugins:{legend:{display:true, position:"bottom", labels:{boxWidth:12, boxHeight:2, filter:function(it){ return it.text !== "Case study start"; }}}, tooltip:{callbacks:{label:function(c){ return c.raw.l || c.dataset.label; }}}}}}});""",
"""        scales:Object.assign({x:xs, y:{min:ymin, max:ymax, ticks:{stepSize:1, callback:function(v){ return v > 9 + 1e-6 ? "" : scoreLabel(v, false); }}}},
          anyG ? {g:{position:"right", min:ymin, max:ymax, grid:{drawOnChartArea:false}, title:{display:true, text:"GCSE"},
            afterBuildTicks:function(ax){ const t = []; for(let k = 1; k <= 9; k++){ const v = gradeToLevelEq(k); if(v >= ymin && v <= ymax) t.push({value:v}); } ax.ticks = t; },
            ticks:{autoSkip:false, callback:function(v){ return "G" + Math.round(levelEqToGrade(v)); }}}} : {}),
        plugins:{legend:{display:true, position:"bottom", labels:{boxWidth:12, boxHeight:2, filter:function(it){ return it.text !== "Case study start"; }}}, tooltip:{callbacks:{label:function(c){ return c.raw.l || c.dataset.label; }}}}}}});""")

# ---------- 4. Who does what: other qualifications, and a Show filter ----------
exec(open("/home/claude/assessment-tracker/patches/p25_whodoes2.py.inc").read())

# ---------- 5. Pupil settings: one "Doing this year" box per subject ----------
rp(F, """  const subRows = subs.map(function(su){
    const hid = isHidden("ps:" + p.id + "|" + su.id);
    const ser = levelSeries(p.id, su.id, idx), g = gcseJudge(p.id, su.id, idx);
    const has = ser.length || g.target || g.pred || g.actual || hid;
    if(!has && !usesGcse(p, currentAY(), su.id) && !takesSubject(p, su, currentAY())) return "";
    const b = baselineOf(p.id, su.id, idx);""",
"""  /* V42.17: what they do in each subject is one box, the same as Who does what */
  const wAy = currentAY(), wDp = latestDropForEntry(), wG = gcsePageSubjects();
  const subRows = subs.map(function(su){
    const route = whoRoute(p, su, wAy, wDp, wG), hid = !route;
    const g = gcseJudge(p.id, su.id, idx);
    const b = baselineOf(p.id, su.id, idx);
    const opts = whoOptions(su, wG, wDp); if(route && !opts.some(function(o){ return o[0] === route; })) opts.push([route, whoLabel(route, su)]);
    const doing = '<select data-psroute="' + esc(p.id) + '|' + esc(su.id) + '" aria-label="' + esc(su.name) + ' this year">' + opts.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (o[0] === route ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join("") + '</select>';""")
rp(F, """      '<td>'+gsubSelect(p, su).replace('<br>','')+'</td>'+
      '<td>'+(b ? '<span class="muted sm">'+esc(baseLabel(b))+' · '+esc(fmtDate(b.date))+'</span>' : '')+basePickHtml(p, su, idx, b)+'</td>'+
      '<td><select data-tgt="'+p.id+'|'+su.id+'"><option value="">—</option>'+GCSE_OPTIONS.map(function(o){ return '<option'+(g.target && String(g.target.value)===o ? ' selected' : '')+'>'+o+'</option>'; }).join("")+'</select></td>'+
      '<td style="text-align:center"><input type="checkbox" data-pshow="'+p.id+'|'+su.id+'"'+(hid ? '' : ' checked')+' title="Show '+esc(su.name)+' for this pupil"></td></tr>';
  }).join("");""",
"""      '<td>'+doing+'</td>'+
      (hid ? '<td class="muted">—</td><td class="muted">—</td>' :
      '<td>'+(b ? '<span class="muted sm">'+esc(baseLabel(b))+' · '+esc(fmtDate(b.date))+'</span>' : '')+basePickHtml(p, su, idx, b)+'</td>'+
      '<td><select data-tgt="'+p.id+'|'+su.id+'"><option value="">—</option>'+GCSE_OPTIONS.map(function(o){ return '<option'+(g.target && String(g.target.value)===o ? ' selected' : '')+'>'+o+'</option>'; }).join("")+'</select></td>')+'</tr>';
  }).join("");""")
rp(F, """    '<div class="dsec"><h3>Subjects</h3><p class="hint" style="margin:0 0 8px">When each subject moves to GCSE grades, where progress is measured from, the GCSE target, and whether the subject shows for this pupil.</p>'+
      '<div class="tablewrap"><table class="settable"><thead><tr><th>Subject</th><th>GCSE grades</th><th>Progress measured from</th><th>Target</th><th>Show</th></tr></thead><tbody>'+subRows+'</tbody></table></div>'+""",
"""    '<div class="dsec"><h3>Subjects</h3><p class="hint" style="margin:0 0 8px">What they do in each subject this year (the same as <button class="linkbtn" data-act="go-whodoes">Who does what</button>), where progress is measured from, and the GCSE target. Not taking leaves the subject out for them everywhere and keeps what was recorded.</p>'+
      '<div class="tablewrap"><table class="settable"><thead><tr><th>Subject</th><th>Doing this year</th><th>Progress measured from</th><th>Target</th></tr></thead><tbody>'+subRows+'</tbody></table></div>'+""")
rp(F, """        const others = (state.subjects||[]).filter(function(su){ return su.active && !takesSubject(p, su, ay); });""",
      """        const others = [];   /* V42.17: adding a subject is Doing this year, above */""")

rp(F, """            (others.length ? '<label class="fld">Add a subject for this pupil""", """            (false ? '<label class="fld">Add a subject for this pupil""")
rp(F, """              '<button class="btn ghost sm" data-pt-add="'+esc(p.id)+'">Add subject</button>' : '<span class="hint">Takes every active subject.</span>')+""",
      """              '<button class="btn ghost sm" data-pt-add="'+esc(p.id)+'">Add subject</button>' : '')+""")
rp(F, """outside the subject’s year groups">added</span> <button class="linkbtn" data-pt-del="'+esc(p.id+'|'+su.id)+'">remove</button>' : '')+'</td>'+""",
      """outside the subject’s year groups">added</span>' : '')+'</td>'+""")
rp(F, """    if(t.hasAttribute("data-pshow")){ setHidden("ps:" + t.getAttribute("data-pshow"), !t.checked); markDirty(); renderAll(); return; }""",
      """    if(t.hasAttribute("data-pshow")){ setHidden("ps:" + t.getAttribute("data-pshow"), !t.checked); markDirty(); renderAll(); return; }
    if(t.hasAttribute("data-psroute")){ const k = t.getAttribute("data-psroute").split("|"); whoSetRoute(k[0], k[1], t.value); renderAll(); return; }""")
rp(F, """  if(act==="drawer-close"){ closeDrawer(); return; }""", """  if(act==="drawer-close"){ closeDrawer(); return; }
  if(act==="go-whodoes"){ goWhoDoes("", null, null); return; }""")
# Qualifications, SLT copy: Add pupils at the current drop is Who does what
rp(F, """  if(act==="qual-add-pupils"){ openQualAddPupils(); return; }""",
      """  if(act==="qual-add-pupils"){
    const cur = latestDropForEntry(), q = byId(quals(), (document.getElementById("qeQual") || {}).value || ""), dpid = (document.getElementById("qeDrop") || {}).value;
    if(!ENTRY_MODE && q && cur && dpid === cur.id){
      const su = byId(state.subjects || [], qualSubjectId(q)), asRoute = qualReplaces(q) && su && su.active;
      goWhoDoes(asRoute ? "s:" + su.id : "q:" + q.id, (document.getElementById("qeYear") || {}).value || "", (document.getElementById("qeGroup") || {}).value || "");
      return;
    }
    openQualAddPupils(); return;
  }""")
