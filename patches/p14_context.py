import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
B = "b_body.html"
C = "a_head_css.html"

rp(F, 'const APP_BUILD = "42.6";', 'const APP_BUILD = "42.7";')
rp(F, """/* ===== CHANGELOG =====
   V42.6""", """/* ===== CHANGELOG =====
   V42.7
   - Attendance, RPI (restrictive physical interventions) and case studies, for SLT only. Kept in one
     new optional SharePoint list, PupilContext, made by Set up the SharePoint lists. Staff entry never
     reads it, and the TrackerAPI flow can be set to allow it for SLT passphrases only.
   - Pupils → Attendance, RPI and case studies: download the Excel template, import attendance (by
     half-term, term or year) and RPI counts (by term), and see every pupil's figures at a glance.
   - The pupil page shows attendance and RPIs by year, and the case study: five set headings and
     dated updates, printable on its own, with the name left out if you choose.
   - Deleting a pupil for good now also removes their qualification records and curriculum sign-offs.
   V42.6""")

# ---------- storage ----------
rp(F, """    frameworks: [],
    fwMarks: []
  };
}""", """    frameworks: [],
    fwMarks: [],
    /* V42.7: attendance, RPI counts and case studies (SLT only) */
    pctx: []
  };
}""")
rp(F, """  StatementMarks: {title:"MarkRowId", fields:[["PupilId","text"],["FrameworkId","text"],["MarksJson","note"],["ReasonsJson","note"],["MarkKey","text"],
                 ["PupilName","text"],["FwName","text"]],
                indexed:["PupilId","FrameworkId"], unique:["MarkKey"]}
};""", """  StatementMarks: {title:"MarkRowId", fields:[["PupilId","text"],["FrameworkId","text"],["MarksJson","note"],["ReasonsJson","note"],["MarkKey","text"],
                 ["PupilName","text"],["FwName","text"]],
                indexed:["PupilId","FrameworkId"], unique:["MarkKey"]},
  PupilContext: {title:"CtxId", fields:[["PupilId","text"],["CtxKind","text"],["AcademicYear","text"],["CtxPeriod","text"],["CtxNum","num"],
                 ["CtxJson","note"],["CtxKey","text"],["PupilName","text"]],
                indexed:["PupilId"], unique:["CtxKey"]}
};""")
rp(F, '''const SP_LISTS = ["Settings","DataDrops","Assessments","Subjects","Qualifications","Frameworks","Pupils","Results","CurriculumResults","Baselines","PathwayLog","QualResults","StatementMarks"];''',
      '''const SP_LISTS = ["Settings","DataDrops","Assessments","Subjects","Qualifications","Frameworks","Pupils","Results","CurriculumResults","Baselines","PathwayLog","QualResults","StatementMarks","PupilContext"];''')
rp(F, '''const SP_OPT_GROUPS = [{name:"Qualifications", lists:["Qualifications","QualResults"]}, {name:"Curriculum framework", lists:["Frameworks","StatementMarks"]}];
const SP_OPTIONAL = ["Qualifications","QualResults","Frameworks","StatementMarks"];''',
      '''const SP_OPT_GROUPS = [{name:"Qualifications", lists:["Qualifications","QualResults"]}, {name:"Curriculum framework", lists:["Frameworks","StatementMarks"]}, {name:"Pupil context", lists:["PupilContext"]}];
const SP_OPTIONAL = ["Qualifications","QualResults","Frameworks","StatementMarks","PupilContext"];''')
rp(F, '''Qualifications:"Title", QualResults:"QualKey", Frameworks:"Title", StatementMarks:"MarkKey"''', '''Qualifications:"Title", QualResults:"QualKey", Frameworks:"Title", StatementMarks:"MarkKey", PupilContext:"CtxKey"''')
rp(F, '''Frameworks:"fwrows", StatementMarks:"fwmarks"''', '''Frameworks:"fwrows", StatementMarks:"fwmarks", PupilContext:"pctx"''')
rp(F, '''               Subjects:{}, CurriculumResults:{}, Baselines:{}, PathwayLog:{}, Qualifications:{}, QualResults:{}, Frameworks:{}, StatementMarks:{}};
  const dpById = {}, asById = {}, puById = {}, suById = {};''', '''               Subjects:{}, CurriculumResults:{}, Baselines:{}, PathwayLog:{}, Qualifications:{}, QualResults:{}, Frameworks:{}, StatementMarks:{}, PupilContext:{}};
  const dpById = {}, asById = {}, puById = {}, suById = {};''')
rp(F, '''  fwRecordsOut(st, out, puById);
  if(st.settings.fw''', '''  fwRecordsOut(st, out, puById);
  (st.pctx || []).forEach(function(r){
    const k = pctxKey(r), p = puById[r.pupilId];
    out.PupilContext[k] = {Title:r.id, PupilId:r.pupilId, CtxKind:r.kind, AcademicYear:spText(r.year), CtxPeriod:spText(r.period),
      CtxNum:r.num == null ? null : r.num, CtxJson:r.data ? JSON.stringify(r.data) : "", CtxKey:k, PupilName:p ? spText(p.name) : ""};
  });
  if(st.settings.fw''')
rp(F, '''Frameworks:["StatementsJson","FwName","LevelOrder"], DataDrops:["AcademicYear"]};''', '''Frameworks:["StatementsJson","FwName","LevelOrder"], DataDrops:["AcademicYear"], PupilContext:["PupilName"]};''')
rp(F, '''  const fwIn = fwRecordsIn(val("fwrows"), val("fwmarks"), keep);''', '''  const fwIn = fwRecordsIn(val("fwrows"), val("fwmarks"), keep);
  const pctxIn = lastPerKey(val("pctx").filter(function(r){ return keep[r.PupilId]; }).map(function(r){
    const o = {id:r.Title, pupilId:r.PupilId, kind:spText(r.CtxKind), year:spText(r.AcademicYear), period:spText(r.CtxPeriod), num:spNum(r.CtxNum)};
    const d = parseCtx(r.CtxJson); if(d) o.data = d;
    return o;
  }), pctxKey);''')
rp(F, '''quals:qualsIn, qualResults:qualResultsIn, frameworks:fwIn.frameworks, fwMarks:fwIn.fwMarks,''', '''quals:qualsIn, qualResults:qualResultsIn, frameworks:fwIn.frameworks, fwMarks:fwIn.fwMarks, pctx:pctxIn,''')
rp(F, '''  st.qualResults = lastPerKey(st.qualResults, function(r){ return qualKey(r.pupilId, r.qualId, r.dataPointId); });
  st.staff = ''', '''  st.qualResults = lastPerKey(st.qualResults, function(r){ return qualKey(r.pupilId, r.qualId, r.dataPointId); });
  st.pctx = lastPerKey((Array.isArray(obj.pctx) ? obj.pctx : []).filter(function(r){ return r && r.pupilId && PCTX_KINDS[r.kind]; }).map(function(r){
    const o = {id:r.id ? sid(r.id) : uid("cx"), pupilId:sid(r.pupilId), kind:r.kind, year:str(r.year), period:str(r.period), num:r.num == null || isNaN(+r.num) ? null : +r.num};
    if(r.data && typeof r.data === "object") o.data = r.data;
    return o;
  }), pctxKey);
  st.staff = ''')
rp(F, '''const TABLE_ORDER = ["Settings","Subjects","DataDrops","Assessments","Pupils","Results","CurriculumResults","Baselines","PathwayLog","Qualifications","QualResults","Frameworks","StatementMarks"];''',
      '''const TABLE_ORDER = ["Settings","Subjects","DataDrops","Assessments","Pupils","Results","CurriculumResults","Baselines","PathwayLog","Qualifications","QualResults","Frameworks","StatementMarks","PupilContext"];''')
rp(F, '''    fwmarks:(T.StatementMarks || []).filter(function(r){ return cellText(r.PupilId) && cellText(r.FrameworkId); }).map(function(r){ return item("StatementMarks", r); })};''',
      '''    fwmarks:(T.StatementMarks || []).filter(function(r){ return cellText(r.PupilId) && cellText(r.FrameworkId); }).map(function(r){ return item("StatementMarks", r); }),
    pctx:(T.PupilContext || []).filter(function(r){ return cellText(r.PupilId) && cellText(r.CtxKind); }).map(function(r){ return item("PupilContext", r); })};''')
rp(F, '''Frameworks:"Curriculum sign-offs", StatementMarks:"Curriculum sign-offs",''', '''Frameworks:"Curriculum sign-offs", StatementMarks:"Curriculum sign-offs", PupilContext:"Attendance, RPI and case studies",''')

# deleting a pupil for good removes all their records
rp(F, '''        state.pathwayLogs = (state.pathwayLogs||[]).filter(function(r){ return r.pupilId!==id; });
        markDirty(); renderAll();''', '''        state.pathwayLogs = (state.pathwayLogs||[]).filter(function(r){ return r.pupilId!==id; });
        pupilForget(id);
        markDirty(); renderAll();''')
rp(F, '''        state.baselines = (state.baselines||[]).filter(function(r){ return r.pupilId!==id; });
        if(settingsPupil===id) closeDrawer();''', '''        state.baselines = (state.baselines||[]).filter(function(r){ return r.pupilId!==id; });
        state.pathwayLogs = (state.pathwayLogs||[]).filter(function(r){ return r.pupilId!==id; });
        pupilForget(id);
        if(settingsPupil===id) closeDrawer();''')

# hooks
rp(F, '''    if(fwOnClick(e)) return;''', '''    if(fwOnClick(e) || ctxOnClick(e)) return;''')
rp(F, '''    if(fwOnInput(t)) return;''', '''    if(fwOnInput(t) || ctxOnInput(t)) return;''')
rp(F, '''    if(fwOnChange(t)) return;''', '''    if(fwOnChange(t) || ctxOnChange(t)) return;''')
rp(F, '''  if(fwOnAction(act)) return;''', '''  if(fwOnAction(act) || ctxOnAction(act)) return;''')
rp(F, '''  html += profilePathwayHtml(p);''', '''  html += profilePathwayHtml(p);
  html += profileContextHtml(p);''')
rp(F, '''function renderPupils(){''', '''function renderPupils(){
  ctxSummaryRender();''')

# ---------- the feature ----------
rp(F, '''/* ---------- V42.6: Tidy duplicate statements ---------- */''', r'''/* ---------- V42.7: attendance, RPI and case studies (SLT only) ----------
   One record per figure: attendance % for a pupil, school year and period (a half-term, a term or the
   year), and the number of RPIs for a pupil, school year and term. A case study is one record of five
   sections per pupil, with each dated update its own record, so two people adding updates can't
   overwrite each other. Staff entry never reads any of it. */
const PCTX_KINDS = {att:1, rpi:1, "case":1, cnote:1};
const PCTX_HT = ["Aut1", "Aut2", "Spr1", "Spr2", "Sum1", "Sum2"];
const PCTX_TERMS = ["Autumn", "Spring", "Summer"];
const PCTX_ATT = PCTX_HT.concat(PCTX_TERMS, ["Year"]);
const PCTX_CASE = [["start", "Starting point", "Where they were when they joined, or when this case study began"],
  ["barriers", "Barriers and needs", "What gets in the way: SEMH, learning, attendance, home"],
  ["support", "Support and interventions", "What has been put in place, by whom and when"],
  ["impact", "Impact and progress", "What has changed, with evidence: attendance, RPIs, levels, PAGS"],
  ["next", "Next steps", "What happens next, and who is responsible"]];
const PCTX_CASE_MAX = 4000, PCTX_NOTE_MAX = 2000;
function pctxKey(r){
  if(r.kind === "case") return "case~" + r.pupilId;
  if(r.kind === "cnote") return "cn~" + r.id;
  return r.kind + "~" + r.pupilId + "~" + r.year + "~" + r.period;
}
function pctxYear(v){
  const s = String(v == null ? "" : v).trim();
  let m = /^(?:19|20)?(\d{2})\s*[-\/–]\s*(?:(?:19|20)?(\d{2}))$/.exec(s);
  if(m && (+m[2] === (+m[1] + 1) % 100)) return "20" + m[1] + "-" + m[2];
  m = /^(20\d{2})$/.exec(s); if(m) return m[1] + "-" + String((+m[1] + 1) % 100).padStart(2, "0");
  return "";
}
function pctxPeriod(v, kind){
  const k = String(v == null ? "" : v).toLowerCase().replace(/[^a-z0-9]/g, "").replace(/term$/, "").replace(/halfterm/, "ht");
  const T = {autumn:"Autumn", aut:"Autumn", au:"Autumn", t1:"Autumn", term1:"Autumn", "1":"Autumn",
             spring:"Spring", spr:"Spring", sp:"Spring", t2:"Spring", term2:"Spring", "2":"Spring",
             summer:"Summer", sum:"Summer", su:"Summer", t3:"Summer", term3:"Summer", "3":"Summer"};
  const H = {aut1:"Aut1", autumn1:"Aut1", au1:"Aut1", ht1:"Aut1", aut2:"Aut2", autumn2:"Aut2", au2:"Aut2", ht2:"Aut2",
             spr1:"Spr1", spring1:"Spr1", sp1:"Spr1", ht3:"Spr1", spr2:"Spr2", spring2:"Spr2", sp2:"Spr2", ht4:"Spr2",
             sum1:"Sum1", summer1:"Sum1", su1:"Sum1", ht5:"Sum1", sum2:"Sum2", summer2:"Sum2", su2:"Sum2", ht6:"Sum2"};
  const Y = {year:"Year", wholeyear:"Year", fullyear:"Year", yeartodate:"Year", ytd:"Year", all:"Year", annual:"Year"};
  if(kind === "rpi") return T[k] || "";
  return H[k] || T[k] || Y[k] || "";
}
function pctxOf(pid, kind){ return (state.pctx || []).filter(function(r){ return r.pupilId === pid && r.kind === kind; }); }
function pctxFind(pid, kind, year, period){ return (state.pctx || []).filter(function(r){ return r.pupilId === pid && r.kind === kind && r.year === year && r.period === period; })[0] || null; }
/* set one figure; null clears it. Returns "add", "change", "same" or "clear" */
function pctxSet(pid, kind, year, period, num, data){
  state.pctx = state.pctx || [];
  const r = pctxFind(pid, kind, year, period);
  if(num == null){ if(!r) return "same"; state.pctx = state.pctx.filter(function(x){ return x !== r; }); return "clear"; }
  if(r){
    const same = r.num === num && JSON.stringify(r.data || null) === JSON.stringify(data || r.data || null);
    if(same) return "same";
    r.num = num; if(data) r.data = data; return "change";
  }
  const o = {id:uid("cx"), pupilId:pid, kind:kind, year:year, period:period, num:num};
  if(data) o.data = data;
  state.pctx.push(o); return "add";
}
function pctxBand(v){ return v == null ? "" : (v < 90 ? "concern" : (v < 95 ? "watch" : "secure")); }
function pctxPct(v){ return v == null ? "" : (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "") + "%"; }
function pctxCurYear(){ return acYearOf(todayIso()); }
function pctxPrevYear(y){ const m = /^(\d{4})-/.exec(y || ""); return m ? (+m[1] - 1) + "-" + String(+m[1] % 100).padStart(2, "0") : ""; }
/* a year's attendance: the whole-year figure if there is one, else from the half-terms (by sessions where
   every half-term has them), else from the terms */
function pctxAttYear(pid, year){
  const rs = pctxOf(pid, "att").filter(function(r){ return r.year === year && r.num != null; });
  const y = rs.filter(function(r){ return r.period === "Year"; })[0];
  if(y) return {v:y.num, from:"the year"};
  const avg = function(list){
    if(list.every(function(r){ return r.data && r.data.possible > 0; })){
      const pos = list.reduce(function(a, r){ return a + r.data.possible; }, 0), pre = list.reduce(function(a, r){ return a + (r.data.present != null ? r.data.present : r.data.possible * r.num / 100); }, 0);
      return pos ? pre / pos * 100 : null;
    }
    return list.reduce(function(a, r){ return a + r.num; }, 0) / list.length;
  };
  const hs = rs.filter(function(r){ return PCTX_HT.indexOf(r.period) >= 0; });
  if(hs.length) return {v:avg(hs), from:hs.length + " half-term" + (hs.length === 1 ? "" : "s")};
  const ts = rs.filter(function(r){ return PCTX_TERMS.indexOf(r.period) >= 0; });
  if(ts.length) return {v:avg(ts), from:ts.length + " term" + (ts.length === 1 ? "" : "s")};
  return null;
}
function pctxAttLatest(pid){
  const order = {Aut1:1, Autumn:2, Aut2:2, Spr1:3, Spring:4, Spr2:4, Sum1:5, Summer:6, Sum2:6, Year:7};
  return pctxOf(pid, "att").filter(function(r){ return r.num != null && r.period !== "Year"; }).sort(function(a, b){
    return a.year < b.year ? 1 : (a.year > b.year ? -1 : (order[b.period] - order[a.period]) || (PCTX_HT.indexOf(b.period) - PCTX_HT.indexOf(a.period)));
  })[0] || null;
}
function pctxRpiYear(pid, year, terms){
  const rs = pctxOf(pid, "rpi").filter(function(r){ return r.year === year && (!terms || terms.indexOf(r.period) >= 0); });
  return rs.length ? rs.reduce(function(a, r){ return a + (r.num || 0); }, 0) : null;
}
function pctxCase(pid){ return pctxOf(pid, "case")[0] || null; }
function pctxNotes(pid){ return pctxOf(pid, "cnote").slice().sort(function(a, b){ const x = (b.data || {}).d || "", y = (a.data || {}).d || ""; return x < y ? -1 : (x > y ? 1 : 0); }); }
function pctxMissing(){ return typeof spOptMissing !== "undefined" && !!spOptMissing.PupilContext && typeof hasSheet === "function" && hasSheet(); }
function pctxMissingNote(){
  return pctxMissing() ? '<div class="note warn" style="margin:8px 0"><strong>Not saved to SharePoint yet.</strong> The PupilContext list isn’t there, or the TrackerAPI flow doesn’t allow it. ' +
    'Go to Set up → Settings &amp; data → <em>Set up the SharePoint lists</em> (after the flow change in the guide). Until then, anything entered here is lost when the tracker closes.</div>' : '';
}
function pupilForget(id){
  state.qualResults = (state.qualResults || []).filter(function(r){ return r.pupilId !== id; });
  state.fwMarks = (state.fwMarks || []).filter(function(r){ return r.pupilId !== id; });
  state.pctx = (state.pctx || []).filter(function(r){ return r.pupilId !== id; });
}

/* ----- the pupil page ----- */
function profileContextHtml(p){
  if(ENTRY_MODE) return "";
  const cy = pctxCurYear();
  let h = '<div class="ctxsec">' + pctxMissingNote();
  /* attendance */
  const att = pctxOf(p.id, "att");
  const years = {}; att.forEach(function(r){ years[r.year] = true; });
  const ys = Object.keys(years).sort().reverse();
  const cols = PCTX_ATT.filter(function(c){ return att.some(function(r){ return r.period === c; }); });
  h += '<div class="row noprint" style="align-items:center;margin:22px 0 6px"><h3 style="margin:0">Attendance</h3><span class="spacer"></span>' +
    '<span class="hint">Below 90% is persistent absence.</span></div>';
  if(ys.length){
    h += '<div class="tablewrap"><table class="ctxtab"><thead><tr><th>School year</th>' + cols.map(function(c){ return '<th class="num">' + esc(c === "Year" ? "Whole year" : c) + '</th>'; }).join("") + '<th class="num">Year so far</th></tr></thead><tbody>' +
      ys.map(function(y){
        const yr = pctxAttYear(p.id, y);
        return '<tr><td>' + esc(y) + '</td>' + cols.map(function(c){
          const r = att.filter(function(x){ return x.year === y && x.period === c; })[0];
          if(!r || r.num == null) return '<td class="num muted">–</td>';
          const d = r.data || {}, tip = d.possible ? (d.present != null ? d.present + " of " : "") + d.possible + " sessions" + (d.auth != null ? ", " + d.auth + " authorised" : "") + (d.unauth != null ? ", " + d.unauth + " unauthorised absence" : "") : "";
          return '<td class="num"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><span class="tag t-' + pctxBand(r.num) + '">' + pctxPct(r.num) + '</span></td>';
        }).join("") + '<td class="num">' + (yr ? '<strong>' + pctxPct(yr.v) + '</strong> <span class="muted small">from ' + esc(yr.from) + '</span>' : '') + '</td></tr>';
      }).join("") + '</tbody></table></div>';
  } else h += '<p class="hint">No attendance figures yet. Import them from Pupils → Attendance, RPI and case studies, or add one below.</p>';
  h += ctxFigForm(p, "att", cy);
  /* RPI */
  const rpi = pctxOf(p.id, "rpi");
  const ry = {}; rpi.forEach(function(r){ ry[r.year] = true; });
  const rys = Object.keys(ry).sort().reverse();
  h += '<div class="row noprint" style="align-items:center;margin:22px 0 6px"><h3 style="margin:0">RPIs (restrictive physical interventions)</h3></div>';
  if(rys.length){
    h += '<div class="tablewrap"><table class="ctxtab"><thead><tr><th>School year</th>' + PCTX_TERMS.map(function(t){ return '<th class="num">' + t + '</th>'; }).join("") + '<th class="num">Year</th></tr></thead><tbody>' +
      rys.map(function(y){
        const prev = pctxPrevYear(y);
        return '<tr><td>' + esc(y) + '</td>' + PCTX_TERMS.map(function(t){
          const r = rpi.filter(function(x){ return x.year === y && x.period === t; })[0];
          if(!r || r.num == null) return '<td class="num muted">–</td>';
          const was = rpi.filter(function(x){ return x.year === prev && x.period === t; })[0];
          const arrow = was && was.num != null && was.num !== r.num ? ' <span class="small ' + (r.num < was.num ? 'ctxup' : 'ctxdown') + '" title="Same term last year: ' + was.num + '">' + (r.num < was.num ? '▼' : '▲') + '</span>' : '';
          return '<td class="num">' + r.num + arrow + '</td>';
        }).join("") + '<td class="num"><strong>' + (pctxRpiYear(p.id, y) || 0) + '</strong></td></tr>';
      }).join("") + '</tbody></table></div><p class="hint">▲ more and ▼ fewer than the same term the year before.</p>';
  } else h += '<p class="hint">No RPI figures yet.</p>';
  h += ctxFigForm(p, "rpi", cy);
  /* case study */
  const cs = pctxCase(p.id), sec = (cs && cs.data && cs.data.s) || {}, notes = pctxNotes(p.id);
  h += '<div class="casestudy"><div class="row" style="align-items:center;margin:22px 0 6px"><h3 style="margin:0">Case study</h3><span class="spacer"></span>' +
    '<span class="noprint"><label class="small" style="margin-right:10px"><input type="checkbox" id="caseAnon"> Leave the name out</label>' +
    '<button class="btn ghost sm" data-case-print="' + esc(p.id) + '"><svg class="ic sm"><use href="#i-down"/></svg>Print the case study</button></span></div>' +
    '<div class="printonly casehead"><h2 class="casename" data-real="' + esc(p.name) + '">' + esc(p.name) + '</h2><p>' + (p.year !== "" ? 'Year ' + esc(p.year) + ' · ' : '') + 'Case study printed ' + esc(fmtDate(todayIso())) + '</p></div>' +
    (cs && cs.data && cs.data.at ? '<p class="hint noprint">Last changed ' + esc(fmtDate(String(cs.data.at).slice(0, 10))) + (cs.data.by ? ' by ' + esc(cs.data.by) : '') + '</p>' : '') +
    PCTX_CASE.map(function(c){
      return '<div class="casepart"><label class="fld" style="display:block"><strong>' + esc(c[1]) + '</strong><span class="hint" style="display:block">' + esc(c[2]) + '</span>' +
        '<textarea class="noprint" rows="3" maxlength="' + PCTX_CASE_MAX + '" data-case-sec="' + c[0] + '|' + esc(p.id) + '" style="width:100%">' + esc(sec[c[0]] || "") + '</textarea></label>' +
        '<div class="printonly casetext">' + esc(sec[c[0]] || "—").replace(/\n/g, "<br>") + '</div></div>';
    }).join("") +
    '<h4 style="margin:16px 0 6px">Updates</h4>' +
    '<div class="row noprint" style="align-items:flex-end;gap:8px;flex-wrap:wrap"><label class="fld">Date<input type="date" id="caseNoteDate" value="' + todayIso() + '"></label>' +
    '<label class="fld" style="flex:1;min-width:260px">What happened<textarea id="caseNoteText" rows="2" maxlength="' + PCTX_NOTE_MAX + '" style="width:100%"></textarea></label>' +
    '<button class="btn sm" data-case-add="' + esc(p.id) + '">Add update</button></div>' +
    (notes.length ? '<ul class="casenotes">' + notes.map(function(n){ const d = n.data || {};
      return '<li><strong>' + esc(fmtDate(d.d || "")) + '</strong>' + (d.by ? ' <span class="muted small">' + esc(d.by) + '</span>' : '') +
        ' <button class="linkbtn small noprint" data-case-del="' + esc(n.id) + '" aria-label="Remove this update">Remove</button><br>' + esc(d.t || "").replace(/\n/g, "<br>") + '</li>'; }).join("") + '</ul>'
      : '<p class="hint">No updates yet.</p>') + '</div></div>';
  return h;
}
function ctxFigForm(p, kind, cy){
  const periods = kind === "att" ? PCTX_ATT : PCTX_TERMS;
  return '<details class="noprint ctxform"><summary class="small">Add or correct a figure</summary><div class="row" style="align-items:flex-end;gap:8px;flex-wrap:wrap;margin-top:6px">' +
    '<label class="fld">School year<input data-ctxf="year|' + kind + '" value="' + esc(cy) + '" style="width:90px"></label>' +
    '<label class="fld">' + (kind === "att" ? "Period" : "Term") + '<select data-ctxf="period|' + kind + '">' + periods.map(function(x){ return '<option>' + x + '</option>'; }).join("") + '</select></label>' +
    '<label class="fld">' + (kind === "att" ? "Attendance %" : "Number of RPIs") + '<input data-ctxf="num|' + kind + '" type="number" min="0" ' + (kind === "att" ? 'max="100" step="0.1"' : 'step="1"') + ' style="width:110px"></label>' +
    '<button class="btn sm" data-ctx-save="' + kind + '|' + esc(p.id) + '">Save</button><span class="hint">Leave the number empty and save to remove a figure.</span></div></details>';
}
function ctxOnInput(t){
  const a = t.getAttribute && t.getAttribute("data-case-sec");
  if(!a) return false;
  const parts = a.split("|"), pid = parts[1];
  state.pctx = state.pctx || [];
  let cs = pctxCase(pid);
  if(!cs){ cs = {id:uid("cx"), pupilId:pid, kind:"case", year:"", period:"", num:null, data:{s:{}}}; state.pctx.push(cs); }
  cs.data = Object.assign({s:{}}, cs.data || {});
  cs.data.s = Object.assign({}, cs.data.s); cs.data.s[parts[0]] = String(t.value).slice(0, PCTX_CASE_MAX);
  cs.data.at = new Date().toISOString(); cs.data.by = whoAmI();
  markDirty();
  return true;
}
function ctxOnChange(t){ return false; }
function ctxOnClick(e){
  const sv = e.target.closest("[data-ctx-save]");
  if(sv){
    const parts = sv.getAttribute("data-ctx-save").split("|"), kind = parts[0], pid = parts[1], box = sv.closest(".ctxform");
    const y = pctxYear(box.querySelector('[data-ctxf="year|' + kind + '"]').value), per = box.querySelector('[data-ctxf="period|' + kind + '"]').value;
    const raw = box.querySelector('[data-ctxf="num|' + kind + '"]').value, num = raw === "" ? null : +raw;
    if(!y){ toast("Give the school year as 2025-26.", "bad"); return true; }
    if(num != null && (isNaN(num) || num < 0 || (kind === "att" && num > 100) || (kind === "rpi" && num !== Math.round(num)))){ toast(kind === "att" ? "Attendance is a percentage from 0 to 100." : "The number of RPIs is a whole number.", "bad"); return true; }
    const r = pctxSet(pid, kind, y, per, num, null);
    if(r !== "same") markDirty();
    toast(r === "clear" ? "Removed." : (r === "same" ? "No change." : "Saved."), "ok");
    renderProfile(); return true;
  }
  const ad = e.target.closest("[data-case-add]");
  if(ad){
    const pid = ad.getAttribute("data-case-add"), t = document.getElementById("caseNoteText"), d = document.getElementById("caseNoteDate");
    const text = String(t && t.value || "").trim().slice(0, PCTX_NOTE_MAX);
    if(!text){ toast("Write the update first.", "bad"); return true; }
    state.pctx = state.pctx || [];
    state.pctx.push({id:uid("cx"), pupilId:pid, kind:"cnote", year:acYearOf(d && d.value || todayIso()), period:"", num:null,
      data:{d:isoish(d && d.value) || todayIso(), t:text, by:whoAmI(), at:new Date().toISOString()}});
    markDirty(); renderProfile(); return true;
  }
  const dl = e.target.closest("[data-case-del]");
  if(dl){
    const id = dl.getAttribute("data-case-del");
    if(!confirm("Remove this update from the case study?")) return true;
    state.pctx = (state.pctx || []).filter(function(r){ return r.id !== id; });
    markDirty(); renderProfile(); return true;
  }
  const pr = e.target.closest("[data-case-print]");
  if(pr){
    const anon = document.getElementById("caseAnon"), nm = document.querySelector(".casename");
    if(nm) nm.textContent = anon && anon.checked ? "Pupil" : nm.getAttribute("data-real");
    document.body.classList.add("print-case");
    const done = function(){ document.body.classList.remove("print-case"); if(nm) nm.textContent = nm.getAttribute("data-real"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    try { window.print(); } catch(err){}
    setTimeout(done, 1500);
    return true;
  }
  return false;
}
function ctxOnAction(act){
  if(act === "ctx-template"){ ctxTemplate(); return true; }
  if(act === "ctx-import"){ openCtxImport(); return true; }
  return false;
}

/* ----- Pupils: everyone at a glance ----- */
let ctxShow = "any";
function ctxSummaryRender(){
  const host = document.getElementById("ctxSummary"); if(!host || ENTRY_MODE) return;
  const cy = pctxCurYear(), py = pctxPrevYear(cy);
  const terms = PCTX_TERMS.filter(function(t){ return (state.pctx || []).some(function(r){ return r.kind === "rpi" && r.year === cy && r.period === t; }); });
  let rows = state.pupils.slice().sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }).map(function(p){
    const y = pctxAttYear(p.id, cy), l = pctxAttLatest(p.id), r = pctxRpiYear(p.id, cy), rp = terms.length ? pctxRpiYear(p.id, py, terms) : null, cs = pctxCase(p.id), n = pctxNotes(p.id);
    return {p:p, y:y, l:l, r:r, rp:rp, cs:cs, n:n};
  });
  if(ctxShow === "any") rows = rows.filter(function(x){ return x.y || x.l || x.r != null || x.rp != null || x.cs || x.n.length || pctxOf(x.p.id, "att").length || pctxOf(x.p.id, "rpi").length; });
  if(ctxShow === "pa") rows = rows.filter(function(x){ return x.y && x.y.v < 90; });
  if(ctxShow === "rpi") rows = rows.filter(function(x){ return x.r; });
  if(ctxShow === "case") rows = rows.filter(function(x){ return x.cs || x.n.length; });
  const any = (state.pctx || []).length;
  host.innerHTML = pctxMissingNote() +
    '<div class="row noprint" style="align-items:flex-end;gap:8px;flex-wrap:wrap"><label class="fld">Show<select id="ctxShow">' +
    [["any", "Pupils with figures"], ["all", "Every pupil"], ["pa", "Below 90% this year"], ["rpi", "With RPIs this year"], ["case", "With a case study"]].map(function(o){ return '<option value="' + o[0] + '"' + (ctxShow === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join("") + '</select></label></div>' +
    (!any ? '<p class="hint">Nothing yet. Download the template, fill it in from your attendance system and RPI records, then import it.</p>' :
    '<div class="tablewrap"><table><thead><tr><th>Pupil</th><th class="num">Attendance ' + esc(cy) + '</th><th>Latest</th><th class="num">RPIs ' + esc(cy) + '</th><th class="num">Same terms ' + esc(py) + '</th><th>Case study</th></tr></thead><tbody>' +
    rows.map(function(x){
      const last = x.n[0] && x.n[0].data ? x.n[0].data.d : (x.cs && x.cs.data && x.cs.data.at ? String(x.cs.data.at).slice(0, 10) : "");
      return '<tr><td><button class="linkbtn" data-goto-pupil="' + esc(x.p.id) + '">' + esc(x.p.name) + '</button> <span class="muted">' + (x.p.year !== "" ? 'Y' + esc(String(x.p.year)) : '') + '</span></td>' +
        '<td class="num">' + (x.y ? '<span class="tag t-' + pctxBand(x.y.v) + '">' + pctxPct(x.y.v) + '</span>' : '<span class="muted">–</span>') + '</td>' +
        '<td>' + (x.l ? pctxPct(x.l.num) + ' <span class="muted small">' + esc(x.l.period + " " + x.l.year) + '</span>' : '<span class="muted">–</span>') + '</td>' +
        '<td class="num">' + (x.r != null ? x.r : '<span class="muted">–</span>') + '</td><td class="num">' + (x.rp != null ? x.rp : '<span class="muted">–</span>') + '</td>' +
        '<td>' + (x.cs || x.n.length ? 'Yes' + (last ? ' <span class="muted small">' + esc(fmtDate(last)) + '</span>' : '') : '<span class="muted">–</span>') + '</td></tr>';
    }).join("") + '</tbody></table></div>' + (terms.length ? '<p class="hint">Last year’s RPIs are counted over the same terms as this year so far (' + esc(terms.join(", ")) + ').</p>' : ''));
  const sel = document.getElementById("ctxShow");
  if(sel) sel.addEventListener("change", function(){ ctxShow = sel.value; ctxSummaryRender(); });
}

/* ----- the template and the import ----- */
function ctxTemplate(){
  withXlsx(function(){
    const wb = XLSX.utils.book_new(), cy = pctxCurYear();
    const read = [["Attendance and RPI import for the Assessment Tracker"], [""],
      ["Fill in the Attendance and RPI sheets from your attendance system and your RPI records, then use Pupils → Attendance, RPI and case studies → Import."],
      ["One row per pupil per period. Leave a sheet empty if you don’t need it. Delete the example rows, or leave them: rows for “Example Pupil” are skipped."],
      [""],
      ["Pupil name: as in the tracker (Forename Surname or Surname, Forename). UPN is used first if you give it."],
      ["School year: like " + cy + "."],
      ["Attendance period: Aut1, Aut2, Spr1, Spr2, Sum1, Sum2 (half-terms), Autumn, Spring, Summer (terms) or Year (the whole year so far)."],
      ["Attendance %: like 93.5. If you leave it empty, it is worked out from Possible sessions and Sessions attended."],
      ["RPI term: Autumn, Spring or Summer. Number of RPIs: a whole number; 0 is a real figure."],
      [""],
      ["Importing again updates the same pupil, year and period, so it is safe to import a fuller sheet later."],
      ["RPI and attendance figures are kept for SLT only: Staff entry never shows them."]];
    const att = [["Pupil name", "UPN", "School year", "Period", "Attendance %", "Possible sessions", "Sessions attended", "Authorised absence", "Unauthorised absence"],
      ["Example Pupil", "", cy, "Aut1", 93.5, 70, 65, 3, 2], ["Example Pupil", "", cy, "Aut2", "", 64, 52, 4, 8]];
    const rpi = [["Pupil name", "UPN", "School year", "Term", "Number of RPIs"], ["Example Pupil", "", pctxPrevYear(cy), "Summer", 3], ["Example Pupil", "", cy, "Autumn", 1]];
    const add = function(name, aoa, w){ const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = w.map(function(x){ return {wch:x}; }); XLSX.utils.book_append_sheet(wb, ws, name); };
    add("Read me", read, [120]);
    add("Attendance", att, [24, 14, 12, 10, 13, 16, 17, 18, 20]);
    add("RPI", rpi, [24, 14, 12, 10, 16]);
    downloadBlob("attendance_and_RPI_template.xlsx", new Blob([XLSX.write(wb, {bookType:"xlsx", type:"array"})], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  });
}
let ctxImp = null;
function openCtxImport(){
  if(ENTRY_MODE) return;
  ctxImp = null;
  openModal({title:"Import attendance and RPIs", wide:true, body:
    '<p>Choose the filled-in template (or any workbook with an <strong>Attendance</strong> and/or <strong>RPI</strong> sheet laid out the same way). Nothing changes until you press Import.</p>' +
    pctxMissingNote() +
    '<label class="fld">Workbook<input type="file" id="ctxFile" accept=".xlsx,.xls,.csv"></label><div id="ctxPreview" style="margin-top:12px"></div>',
    buttons:[["Cancel", null, "ghost"], ["Import", function(){ return ctxCommit(); }, "", "ctxGo"]],
    onOpen:function(sc){
      const go = sc.querySelector("#ctxGo"); if(go) go.disabled = true;
      sc.querySelector("#ctxFile").addEventListener("change", function(ev){ const f = ev.target.files && ev.target.files[0]; if(f) ctxRead(f); });
    }});
}
function ctxRead(file){
  withXlsx(function(){
    const rd = new FileReader();
    rd.onload = function(){
      let wb = null;
      try { wb = XLSX.read(new Uint8Array(rd.result), {type:"array"}); } catch(e){ document.getElementById("ctxPreview").innerHTML = '<div class="note warn">That file couldn’t be read as a workbook.</div>'; return; }
      ctxImp = ctxParse(wb); ctxPreview();
    };
    rd.readAsArrayBuffer(file);
  });
}
function ctxParse(wb){
  const out = {rows:[], issues:[], skipped:0};
  const col = function(r, keys){ const ks = Object.keys(r); for(let i = 0; i < keys.length; i++){ const k = ks.filter(function(x){ return ioKey(x) === keys[i]; })[0]; if(k != null && r[k] !== "" && r[k] != null) return r[k]; } return ""; };
  const num = function(v){ if(v === "" || v == null) return null; const n = parseFloat(String(v).replace(/[%\s,]/g, "")); return isNaN(n) ? NaN : n; };
  wb.SheetNames.forEach(function(sn){
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], {defval:"", raw:true});
    if(!rows.length) return;
    const hdr = Object.keys(rows[0]).map(ioKey);
    const isRpi = /rpi|restrictive|physicalinterv|positivehandling/i.test(ioKey(sn)) || hdr.some(function(h){ return /^(numberofrpis|rpis|rpi|rpicount|restrictivephysicalinterventions)$/.test(h); });
    const isAtt = !isRpi && (/attend/i.test(ioKey(sn)) || hdr.some(function(h){ return /^attendance(percent|pct|rate)?$/.test(h); }));
    if(!isRpi && !isAtt) return;
    const kind = isRpi ? "rpi" : "att";
    /* a column of fractions (0.935) is a percentage column formatted as % in Excel */
    const pcts = rows.map(function(r){ return num(col(r, ["attendance", "attendancepercent", "attendancepct", "attendancerate", "attendance%"])); }).filter(function(v){ return v != null && !isNaN(v); });
    const frac = pcts.length && pcts.every(function(v){ return v >= 0 && v <= 1; });
    rows.forEach(function(r, i){
      const line = sn + " row " + (i + 2);
      const name = String(col(r, ["pupilname", "pupil", "name", "learner", "student", "fullname"])).trim(), upn = String(col(r, ["upn"])).trim();
      if(!name && !upn) return;
      if(/^example\b/i.test(name)){ out.skipped++; return; }
      const yRaw = col(r, ["schoolyear", "academicyear", "year"]), y = pctxYear(yRaw);
      if(!y){ out.issues.push(line + ": school year “" + yRaw + "” isn’t like 2025-26"); return; }
      const perRaw = col(r, kind === "rpi" ? ["term", "period"] : ["period", "term", "halfterm"]), per = pctxPeriod(perRaw, kind);
      if(!per){ out.issues.push(line + ": “" + perRaw + "” isn’t " + (kind === "rpi" ? "Autumn, Spring or Summer" : "a half-term (Aut1–Sum2), a term or Year")); return; }
      if(kind === "rpi"){
        const n = num(col(r, ["numberofrpis", "rpis", "rpi", "rpicount", "count", "number", "restrictivephysicalinterventions"]));
        if(n == null){ out.issues.push(line + ": no number of RPIs"); return; }
        if(isNaN(n) || n < 0 || n !== Math.round(n)){ out.issues.push(line + ": the number of RPIs isn’t a whole number"); return; }
        out.rows.push({kind:kind, name:name, upn:upn, year:y, period:per, num:n, line:line});
        return;
      }
      let v = num(col(r, ["attendance", "attendancepercent", "attendancepct", "attendancerate", "attendance%"]));
      const pos = num(col(r, ["possiblesessions", "possible", "sessionspossible"])), pre = num(col(r, ["sessionsattended", "attended", "present", "sessionspresent"]));
      const au = num(col(r, ["authorisedabsence", "authorised", "authorisedabsences"])), un = num(col(r, ["unauthorisedabsence", "unauthorised", "unauthorisedabsences"]));
      if(v != null && frac && !isNaN(v)) v = v * 100;
      if(v == null && pos > 0 && pre != null && !isNaN(pre)) v = pre / pos * 100;
      if(v == null){ out.issues.push(line + ": no attendance % (or possible and attended sessions)"); return; }
      if(isNaN(v) || v < 0 || v > 100){ out.issues.push(line + ": attendance “" + col(r, ["attendance", "attendancepercent"]) + "” isn’t a percentage from 0 to 100"); return; }
      const data = {}; if(pos != null && !isNaN(pos)) data.possible = pos; if(pre != null && !isNaN(pre)) data.present = pre; if(au != null && !isNaN(au)) data.auth = au; if(un != null && !isNaN(un)) data.unauth = un;
      out.rows.push({kind:kind, name:name, upn:upn, year:y, period:per, num:Math.round(v * 10) / 10, data:Object.keys(data).length ? data : null, line:line});
    });
  });
  /* the people in the file, matched by UPN, then by name */
  const people = {}, order = [];
  out.rows.forEach(function(r){ const k = r.upn ? "u:" + ioKey(r.upn) : "n:" + ioKey(r.name); r.who = k; if(!people[k]){ people[k] = {key:k, name:r.name, upn:r.upn, n:0}; order.push(k); } people[k].n++; });
  const pool = state.pupils.concat(state.leavers || []);
  order.forEach(function(k){
    const L = people[k];
    const byUpn = L.upn ? pool.filter(function(p){ return p.upn && ioKey(p.upn) === ioKey(L.upn); }) : [];
    if(byUpn.length === 1){ L.pid = byUpn[0].id; L.state = "matched"; return; }
    const keys = nameKeys(L.name);
    const exact = pool.filter(function(p){ return nameKeys(p.name).some(function(x){ return keys.indexOf(x) >= 0; }); });
    if(exact.length === 1){ L.pid = exact[0].id; L.state = "matched"; return; }
    if(exact.length > 1){ L.pid = ""; L.state = "unclear"; return; }
    const m = asdanMatchName(L.name);
    L.pid = m.p && m.state !== "none" ? m.p.id : ""; L.state = L.pid ? "suggested" : "none"; L.sugg = m.p ? m.p.name : "";
  });
  out.people = order.map(function(k){ return people[k]; });
  return out;
}
function ctxPreview(){
  const I = ctxImp, host = document.getElementById("ctxPreview"); if(!I || !host) return;
  const opts = state.pupils.concat(state.leavers || []).slice().sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  const pick = {}; I.people.forEach(function(L){ pick[L.key] = L.pid; });
  const counts = {att:{add:0, change:0, same:0}, rpi:{add:0, change:0, same:0}};
  I.rows.forEach(function(r){
    const pid = pick[r.who]; if(!pid) return;
    const was = pctxFind(pid, r.kind, r.year, r.period);
    const c = !was ? "add" : (was.num === r.num && (!r.data || JSON.stringify(was.data || null) === JSON.stringify(r.data)) ? "same" : "change");
    counts[r.kind][c]++;
  });
  const line = function(k, w){ const c = counts[k]; return c.add + c.change + c.same ? '<li><strong>' + w + ':</strong> ' + c.add + ' new, ' + c.change + ' changed, ' + c.same + ' already the same</li>' : ''; };
  const unmatched = I.people.filter(function(L){ return L.state !== "matched"; });
  host.innerHTML = '<ul>' + (line("att", "Attendance figures") + line("rpi", "RPI figures") || (I.rows.length ? '<li>' + I.rows.length + ' figure' + (I.rows.length === 1 ? '' : 's') + ' found, but none for a pupil matched yet: pick pupils below.</li>' : '<li>No figures found. Check the sheets are called Attendance and RPI, with the template’s headings.</li>')) + '</ul>' +
    (I.skipped ? '<p class="hint">' + I.skipped + ' example row' + (I.skipped === 1 ? '' : 's') + ' skipped.</p>' : '') +
    (I.issues.length ? '<details open><summary><strong>' + I.issues.length + ' row' + (I.issues.length === 1 ? '' : 's') + ' left out</strong></summary><ul class="small">' + I.issues.slice(0, 60).map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + (I.issues.length > 60 ? '<li>…and ' + (I.issues.length - 60) + ' more</li>' : '') + '</ul></details>' : '') +
    '<p><strong>' + (I.people.length - unmatched.length) + ' of ' + I.people.length + ' pupils matched.</strong>' + (unmatched.length ? ' Check the ones below; anyone left on “Leave out” isn’t imported.' : '') + '</p>' +
    (unmatched.length ? '<div class="tablewrap" style="max-height:260px"><table><thead><tr><th>In the file</th><th class="num">Rows</th><th>Pupil in the tracker</th></tr></thead><tbody>' +
      unmatched.map(function(L){ const i = I.people.indexOf(L);
        return '<tr><td>' + esc(L.name || L.upn) + (L.state === "unclear" ? ' <span class="tag t-watch">two pupils have this name</span>' : '') + '</td><td class="num">' + L.n + '</td><td><select data-ctxwho="' + i + '" aria-label="Pupil for ' + esc(L.name) + '"><option value="">Leave out</option>' +
          opts.map(function(p){ return '<option value="' + esc(p.id) + '"' + (p.id === L.pid ? ' selected' : '') + '>' + esc(p.name) + (p.year !== "" ? ' (Y' + esc(String(p.year)) + ')' : '') + '</option>'; }).join("") + '</select></td></tr>'; }).join("") + '</tbody></table></div>' : '');
  Array.prototype.forEach.call(host.querySelectorAll("[data-ctxwho]"), function(s){ s.addEventListener("change", function(){ I.people[+s.getAttribute("data-ctxwho")].pid = s.value; ctxPreview(); }); });
  const go = document.getElementById("ctxGo"); if(go) go.disabled = !(counts.att.add + counts.att.change + counts.rpi.add + counts.rpi.change);
}
function ctxCommit(){
  const I = ctxImp; if(!I) return false;
  const pick = {}; I.people.forEach(function(L){ pick[L.key] = L.pid; });
  const n = {add:0, change:0};
  I.rows.forEach(function(r){ const pid = pick[r.who]; if(!pid) return; const res = pctxSet(pid, r.kind, r.year, r.period, r.num, r.data); if(n[res] != null) n[res]++; });
  if(n.add || n.change) markDirty();
  ctxImp = null; renderAll();
  toast(n.add + " figure" + (n.add === 1 ? "" : "s") + " added, " + n.change + " changed.", "ok");
}

/* ---------- V42.6: Tidy duplicate statements ---------- */''')

# ---------- page and styles ----------
rp(B, '''    <div class="panel">
      <div class="row"><label class="fld">Search<input id="pupilSearch" placeholder="Name or group" style="width:260px"></label></div>
      <div id="pupilTable" class="tablewrap"></div>
    </div>
  </section>''', '''    <div class="panel">
      <div class="row"><label class="fld">Search<input id="pupilSearch" placeholder="Name or group" style="width:260px"></label></div>
      <div id="pupilTable" class="tablewrap"></div>
    </div>
    <div class="panel" id="ctxPanel">
      <div class="row" style="align-items:center"><h2 style="margin:0">Attendance, RPI and case studies</h2><span class="spacer"></span>
        <div class="cmdbar noprint">
          <button class="btn ghost" data-act="ctx-template"><svg class="ic sm"><use href="#i-down"/></svg>Download the template</button>
          <button class="btn" data-act="ctx-import">Import attendance and RPIs</button></div></div>
      <p class="hint">For SLT only: Staff entry never shows these. Case studies are written on each pupil’s page.</p>
      <div id="ctxSummary"></div>
    </div>
  </section>''')
rp(C, '''.fwdesc{''', '''.ctxtab td,.ctxtab th{white-space:nowrap}
.ctxform{margin:8px 0 4px}
.casepart{margin:10px 0}
.casenotes{margin:6px 0 0;padding-left:18px}
.casenotes li{margin:0 0 8px}
.ctxup{color:var(--secure)}.ctxdown{color:var(--concern)}
@media print{
  body.print-case #tab-pupil .pagehead, body.print-case #profileBack{display:none!important}
  body.print-case #profileBody > *:not(.ctxsec), body.print-case .ctxsec > *:not(.casestudy){display:none!important}
  body.print-case .casestudy{display:block}
  .casetext{white-space:normal;margin:2px 0 8px}
}
.fwdesc{''')
print("p14 applied")
