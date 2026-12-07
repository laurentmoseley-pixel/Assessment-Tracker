import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.15";', 'const APP_BUILD = "42.16";')
rp(F, """/* ===== CHANGELOG =====
   V42.15""", """/* ===== CHANGELOG =====
   V42.16
   - Enter levels, pupils on a qualification that replaces the level (BTEC and so on): Status shows the
     qualification's own status (On track, At risk, Started...), as on the Qualifications page, with the
     move since their last grade underneath; Previous shows their last grade; no statements suggestion
     (it was a level). A level suggestion beside a GCSE box now says "Level".
   - Pupils > Who does what: every pupil and subject on one page, each cell a route (not taking, levels,
     GCSE, or a qualification for that subject), changed with one click, a column at a time for the
     pupils shown, with the framework each pupil follows.
   - A subject switched off for a pupil (Show unticked in Pupil settings, or Not taking) now leaves them
     out everywhere, including Enter levels and the sign-off grids. Their past data is kept.
   - Sign-off grids follow the route: pupils on a qualification that replaces the level aren't on the
     subject's grid, and where a subject has a curriculum and a GCSE framework, each pupil is on the one
     for their route.
   V42.15""")

# ---------- A. Enter levels, qualification rows ----------
rp(F, """function ceQualStatus(p, qf, dp){
  const o = {html:'<span class="muted">' + esc(qualShort(qf.q)) + '</span>', cls:"", rowCls:"", title:qualTitle(qf.q)};
  const own = qualOwnAt(p.id, qf.q.id, dp.id);
  if(!own || !own.grade) return o;
  /* V42: with no earlier grade to compare, the status the Curriculum page shows (from the qualification
     status: at risk = behind), not a green "on track" for every first grade */
  const R = qualRowFor(p, byId(state.subjects, (qf.q && qualSubjectId(qf.q)) || "") || {id:qualSubjectId(qf.q)}, dp);
  if(R && !(R.qlast && R.qprev)){ o.html = qualRowTag(R); o.cls = "s-" + R.status; o.rowCls = R.status === "well" ? "row-concern" : (R.status === "behind" ? "row-watch" : ""); return o; }
  const dps = orderedDataPoints(), pos = dps.findIndex(function(d){ return d.id === dp.id; });
  let prev = null;
  for(let i = pos - 1; i >= 0 && !prev; i--){ const r = qualOwnAt(p.id, qf.q.id, dps[i].id); if(r && r.grade) prev = r; }
  const a = qualGradePoints(qf.q, own.grade), b = prev ? qualGradePoints(qf.q, prev.grade) : null;
  if(a == null || b == null){ o.html = curTag("ontrack").replace(/On track/, esc(qualShort(qf.q))); return o; }
  const s = a > b ? "ahead" : (a === b ? "ontrack" : "well");
  o.html = curTag(s).replace(/Ahead|On track|Well behind/, a > b ? "Up" : (a === b ? "Same" : "Down")) + ' <span class="muted">was ' + esc(prev.grade) + '</span>';
  o.cls = "s-" + s; o.rowCls = s === "well" ? "row-concern" : "";
  return o;
}""",
"""/* V42.16: the qualification's own status (as on the Qualifications page), and the move since their last grade */
function qualPrevGrade(pid, qid, dp){
  const dps = orderedDataPoints(), pos = dps.findIndex(function(d){ return d.id === dp.id; });
  for(let i = pos - 1; i >= 0; i--){ const r = qualOwnAt(pid, qid, dps[i].id); if(r && r.grade) return r; }
  return null;
}
function ceQualStatus(p, qf, dp){
  const o = {html:"", cls:"", rowCls:"", title:qualTitle(qf.q)};
  const rec = qualAt(p.id, qf.q.id, dp.id) || qf.rec || {};
  const S = QUAL_STATUS_BY[rec.status] || QUAL_STATUS_BY.notstarted;
  const cur = QUAL_ST_TO_CUR[S.key] || "early";
  o.html = '<span class="tag ' + S.cls + '">' + esc(S.icon) + ' ' + esc(S.label) + '</span>';
  o.cls = "s-" + cur;
  o.rowCls = S.key === "notach" ? "row-concern" : (S.key === "atrisk" ? "row-watch" : "");
  const own = qualOwnAt(p.id, qf.q.id, dp.id), prev = own && own.grade ? qualPrevGrade(p.id, qf.q.id, dp) : null;
  if(prev){
    const a = qualGradePoints(qf.q, own.grade), b = qualGradePoints(qf.q, prev.grade);
    if(a != null && b != null){
      o.html += '<br><span class="muted sm">' + (a > b ? "up from " : (a === b ? "same as last: " : "down from ")) + esc(prev.grade) + '</span>';
      if(a < b && !o.rowCls) o.rowCls = "row-watch";
    }
  }
  return o;
}""")
rp(F, """        const qf = qualHere(p, su);
        const st = qf ? ceQualStatus(p, qf, dp) : ceStatus(p, su, dp, onG ? "predicted" : kind, idx);
        if(qf) extra = extra.replace(/<td[^>]*>[\\s\\S]*?<\\/td>/g, '<td class="muted">—</td>');
        return '<tr class="'+st.rowCls+'" data-cerow="'+p.id+'"><td>'+esc(p.name)+'</td><td>'+esc(yearAt(p, ay))+'</td>'+extra+
          '<td class="entrycell">'+inputHtml(p, su, r, 0)+'</td>'+
          '<td data-cest="'+p.id+'">'+st.html+'</td>'+fwSuggestCell(p, su, dp, onG && !qf ? "predicted" : kind)+resCells(p)+'</tr>';""",
"""        const qf = qualHere(p, su);
        const st = qf ? ceQualStatus(p, qf, dp) : ceStatus(p, su, dp, onG ? "predicted" : kind, idx);
        if(qf){ const qp = qualPrevGrade(p.id, qf.q.id, dp); extra = extra ? '<td class="muted">—</td><td class="muted">'+(qp ? esc(qp.grade) : '—')+'</td>' : ''; }
        return '<tr class="'+st.rowCls+'" data-cerow="'+p.id+'"><td>'+esc(p.name)+'</td><td>'+esc(yearAt(p, ay))+'</td>'+extra+
          '<td class="entrycell">'+inputHtml(p, su, r, 0)+'</td>'+
          '<td data-cest="'+p.id+'">'+st.html+'</td>'+
          (qf ? (fwSuggestHead(su, kind) ? '<td class="muted" title="On '+esc(qualTitle(qf.q))+', not levels">—</td>' : '') : fwSuggestCell(p, su, dp, onG ? "predicted" : kind))+resCells(p)+'</tr>';""")
rp(F, """  if(sg.kind !== kind) return '<span class="muted small">' + (sg.kind === "predicted" ? "Grade " : "") + esc(sg.value) + '</span>';""",
"""  if(sg.kind !== kind) return '<span class="muted small">' + (sg.kind === "predicted" ? "Grade " : (kind === "predicted" ? "Level " : "")) + esc(sg.value) + '</span>';""")

# ---------- C. not taking a subject means not taking it, everywhere ----------
rp(F, """function takesSubject(p, su, ay){
  const ys = subjectYears(su);""", """function takesSubject(p, su, ay){
  if(isHidden("ps:" + p.id + "|" + su.id)) return false;   /* V42.16: switched off for this pupil: out everywhere */
  const ys = subjectYears(su);""")

# ---------- D. sign-off grids follow the route ----------
rp(F, """  if(su){ const ay = currentAY(); ps = ps.filter(function(p){ return takesSubject(p, su, ay); }); }
  return ps.sort(""", """  if(su){
    const ay = currentAY(), dp = latestDropForEntry(), st = fwStage(fw);
    /* V42.16: a subject with a curriculum and a GCSE framework: each pupil is on the one for their route */
    const both = !!st && frameworks().some(function(f){ return f !== fw && f.active !== false && f.subjectId === su.id && fwStage(f) && fwStage(f) !== st; });
    ps = ps.filter(function(p){
      if(!takesSubject(p, su, ay)) return false;
      if(dp && st && qualForSubject(p.id, su.id, dp.id)) return false;            /* on a qualification instead of levels */
      if(both && (usesGcse(p, ay, su.id) ? "gcse" : "cur") !== st) return false;
      return true;
    });
  }
  return ps.sort(""")

# ---------- E. Who does what ----------
rp(F, """  {id:"pupils", tabs:[["pupil","Pupil profile"],["pupils","Pupil list"],["cases","Case studies"]]},""",
"""  {id:"pupils", tabs:[["pupil","Pupil profile"],["pupils","Pupil list"],["whodoes","Who does what"],["cases","Case studies"]]},""")
rp(F, """  govrep:     ["renderGovReport"],""", """  govrep:     ["renderGovReport"],
  whodoes:    ["renderWhoDoes"],""")
rp(F, """function ctxOnChange(t){ return caseOnChange(t) || govOnChange(t); }""", """function ctxOnChange(t){ return caseOnChange(t) || govOnChange(t) || whoOnChange(t); }""")
rp(F, """/* ===================== The overview page ===================== */
function qualSummary(dpid, pool){""", open("/home/claude/assessment-tracker/patches/p24_whodoes.js").read() + """
/* ===================== The overview page ===================== */
function qualSummary(dpid, pool){""")

rp("b_body.html", """  <!-- GOVERNORS REPORT (SLT only) -->""", """  <!-- WHO DOES WHAT (SLT only) -->
  <section id="tab-whodoes" class="tabpane" hidden>
    <div class="pagehead"><div><h1>Who does what</h1><p>Every pupil and subject on one page. Choose what each pupil does in each subject this year: levels, GCSE, a qualification, or not taking it.</p></div><div class="spacer"></div>
      <div class="cmdbar noprint">
        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Year group<select id="wdYear"></select></label>
        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Teaching group<select id="wdGroup"></select></label></div></div>
    <div class="panel"><div id="wdBody"></div></div>
  </section>

  <!-- GOVERNORS REPORT (SLT only) -->""")

rp("a_head_css.html", """.t-brand{color:var(--brand-ink);background:var(--brand-tint);border-color:var(--brand-line)}""",
""".t-brand{color:var(--brand-ink);background:var(--brand-tint);border-color:var(--brand-line)}
/* V42.16: Who does what */
.wdtab th.wdsub{min-width:128px;vertical-align:bottom}
.wdtab td.wd{min-width:128px;padding:5px 6px}
.wdtab td.wd select{font-size:12px;width:100%;max-width:150px;padding:3px 4px}
.wdtab td.wd .wdfw{display:block;font-size:11px;color:var(--ink-soft);margin-top:2px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wdtab td.wd-none select{color:var(--ink-faint)}
.wdtab td.wd-gcse{background:var(--above-bg)}
.wdtab td.wd-qual{background:var(--brand-tint)}
.wdtab td.wd-none{background:var(--surface2)}
.wdtab .wdcount{display:block;font-weight:400;font-size:11px;color:var(--ink-soft);text-transform:none;letter-spacing:0;margin:2px 0 4px}
.wdtab th.wdsub select{font-size:11px;max-width:150px;font-weight:400;text-transform:none;letter-spacing:0}
.wdtab td.wdname{white-space:nowrap;position:sticky;left:0;background:var(--panel);z-index:1}""")

# the GCSE page's rows for pupils on a qualification: their last grade under Previous, as on Enter levels
rp(F, """          return '<tr class="' + qs.rowCls + '" data-cerow="' + p.id + '"><td>' + esc(p.name) + '</td><td>' + esc(yearAt(p, ay)) + '</td><td class="muted">\\u2014</td><td class="muted">\\u2014</td>' +""",
"""          const qp = qualPrevGrade(p.id, qf.q.id, dp);
          return '<tr class="' + qs.rowCls + '" data-cerow="' + p.id + '"><td>' + esc(p.name) + '</td><td>' + esc(yearAt(p, ay)) + '</td><td class="muted">\\u2014</td><td class="muted">' + (qp ? esc(qp.grade) : '\\u2014') + '</td>' +""")
