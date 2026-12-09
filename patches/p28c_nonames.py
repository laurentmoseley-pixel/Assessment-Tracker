import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
rp(F, """function exportAllCsv(){""", """/* V42.20: everything the progress calculations use, with pupil codes in place of names: no names, UPNs,
   dates of birth or notes; the month they joined and their age on joining (to one decimal place) instead.
   For checking the numbers outside the school without sending anything that identifies a pupil. */
function exportNoNames(){
  withXlsx(function(){
    const wb = XLSX.utils.book_new();
    const add = function(name, rows){ const ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = rows[0].map(function(h){ return {wch:Math.max(10, String(h).length + 2)}; }); XLSX.utils.book_append_sheet(wb, ws, name); };
    const ps = state.pupils.slice().sort(function(a, b){ return String(a.id).localeCompare(String(b.id)); });
    const code = {}; ps.forEach(function(p, i){ code[p.id] = "P" + String(i + 1).padStart(3, "0"); });
    const subName = function(id){ const s = byId(state.subjects || [], id); return s ? s.name : id; };
    const dps = orderedDataPoints(), dpName = {}, dpDate = {}; dps.forEach(function(d){ dpName[d.id] = d.name; dpDate[d.id] = d.date; });
    const ageOn = function(p){ const y = p.dob && p.startDate ? yearsBetween(p.dob, p.startDate) : null; return y == null ? "" : Math.round(y * 10) / 10; };
    add("Read me", [["What this is"], ["The tracker's levels, grades, baselines, qualifications and settings, with a code (P001...) in place of each pupil's name."],
      ["Left out: names, UPNs, dates of birth, notes, attendance, RPIs and case studies. Codes change every time this is downloaded."], ["Downloaded " + new Date().toISOString().slice(0, 10) + " from V" + APP_BUILD]]);
    add("Pupils", [["Code","Year","Group","Pathway","Joined (month)","Age on joining","GCSE early"]].concat(ps.map(function(p){
      const e = (state.gcseEarly || {})[p.id];
      return [code[p.id], p.year, p.group || "", PATHWAY_LABELS[p.pathway] || "", String(p.startDate || "").slice(0, 7), ageOn(p), e ? (e.mode || "gcse") + (e.from ? " from " + e.from : "") + (e.subs && e.subs.length ? " (" + e.subs.map(subName).join(", ") + ")" : "") : ""];
    })));
    add("Results", [["Code","Subject","Drop","Drop date","Kind","Value"]].concat((state.curResults || []).filter(function(r){ return code[r.pupilId] && r.value !== "" && r.value != null; }).map(function(r){
      return [code[r.pupilId], subName(r.subjectId), r.dataPointId ? (dpName[r.dataPointId] || r.dataPointId) : "", r.dataPointId ? (dpDate[r.dataPointId] || "") : "", r.kind, r.value];
    })));
    add("Baselines", [["Code","Subject","Value","Date","Source"]].concat((state.baselines || []).filter(function(b){ return code[b.pupilId]; }).map(function(b){
      return [code[b.pupilId], subName(b.subjectId), b.value, b.date || "", String(b.source || "").replace(/^drop:(.*)$/, function(m, id){ return "drop: " + (dpName[id] || id); })];
    })));
    add("Qualifications", [["Code","Qualification","Type","Replaces subject","Drop","Status","Grade"]].concat((state.qualResults || []).filter(function(r){ return code[r.pupilId]; }).map(function(r){
      const q = byId(quals(), r.qualId) || {};
      return [code[r.pupilId], q.name || r.qualId, (QUAL_TYPES[q.type] || QUAL_TYPES.other).label, q.id && qualReplaces(q) ? subName(qualSubjectId(q)) : "", dpName[r.dataPointId] || r.dataPointId, (QUAL_STATUS_BY[r.status] || {}).label || r.status, r.grade || ""];
    })));
    const routes = [["Code","Subject","Setting"]];
    Object.keys(state.gcseBySub || {}).forEach(function(k){ const a = k.split("|"); if(code[a[0]]) routes.push([code[a[0]], subName(a[1]), "GCSE from " + state.gcseBySub[k]]); });
    Object.keys(state.hidden || {}).forEach(function(k){ const m = /^(ps|pt):([^|]+)\\|(.+)$/.exec(k); if(m && code[m[2]]) routes.push([code[m[2]], subName(m[3]), m[1] === "ps" ? "Not taking" : "Taking (added)"]); });
    add("Routes", routes);
    const c = curCfg();
    add("Settings", [["Setting","Value"]].concat(Object.keys(c).map(function(k){ const v = c[k]; return [k, Array.isArray(v) ? v.map(subName).join(", ") : (v == null ? "" : String(v))]; }))
      .concat([["", ""], ["Subject","GCSE subject / active / coverage"]]).concat((state.subjects || []).map(function(s){ return [s.name, (isGcseSubject(s) ? "GCSE" : "not GCSE") + " / " + (s.active !== false ? "active" : "inactive") + (subjIsCov(s) ? " / coverage" : "")]; }))
      .concat([["", ""], ["Data drop","Date"]]).concat(dps.map(function(d){ return [d.name, d.date]; })));
    const out = XLSX.write(wb, {bookType:"xlsx", type:"array"});
    downloadBlob("tracker_check_no_names_" + new Date().toISOString().slice(0, 10) + ".xlsx", new Blob([out], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  });
}
function exportAllCsv(){""")
rp(F, """  if(act==="export-pupils-csv"){ exportPupilsCsv(); return; }""", """  if(act==="export-pupils-csv"){ exportPupilsCsv(); return; }
  if(act==="export-nonames"){ exportNoNames(); return; }""")
B = "b_body.html"
rp(B, """      <div class="cmdbar noprint"><button class="btn subtle" data-act="q-unignore"><svg class="ic sm"><use href="#i-sync"/></svg>Show ignored items again</button></div></div>
    <div id="qualityBody"></div>""", """      <div class="cmdbar noprint"><button class="btn subtle" data-act="export-nonames"><svg class="ic sm"><use href="#i-down"/></svg>Download for checking (no names)</button>
        <button class="btn subtle" data-act="q-unignore"><svg class="ic sm"><use href="#i-sync"/></svg>Show ignored items again</button></div></div>
    <div id="qualityBody"></div>""")
# settings UI for working-at grades
rp(B, """        <label class="fld">GCSE pupils judged against<select id="curKs4Judge"><option value="expected">The grade expected progress leads to</option><option value="target">Their GCSE target</option></select></label>""",
      """        <label class="fld">GCSE pupils judged against<select id="curKs4Judge"><option value="expected">The grade expected progress leads to</option><option value="target">Their GCSE target</option></select></label>
        <label class="fld">GCSE grades are<select id="curKs4Grades"><option value="working">Working-at grades (rise through Years 10–11)</option><option value="predicted">Predicted end-of-Year-11 grades</option></select></label>
        <label class="fld">Working-at grades rise <small>grades a year</small><input id="curKs4Rate" type="number" step="0.1" min="0" max="3" style="width:100px"></label>""")
print("ok")
