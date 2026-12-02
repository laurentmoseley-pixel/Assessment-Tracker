import sys, re; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
B = "b_body.html"
C = "a_head_css.html"

rp(F, 'const APP_BUILD = "42.7";', 'const APP_BUILD = "42.8";')
rp(F, """/* ===== CHANGELOG =====
   V42.7""", """/* ===== CHANGELOG =====
   V42.8
   - Pupils → Case studies: a page of its own. Choose a pupil, set when the case study starts, and it
     pulls together their progress since then: attendance, RPIs, levels in every subject, curriculum
     statements secured, qualifications and AAA pathway, with charts and a timeline. The five context
     boxes and dated updates are here, and it prints on its own with the name left out if you choose.
     The case study is no longer on the pupil page, which links to it instead.
   V42.7""")

# ---------- the page ----------
rp(F, '''  {id:"pupils", tabs:[["pupil","Pupil profile"],["pupils","Pupil list"]]},''', '''  {id:"pupils", tabs:[["pupil","Pupil profile"],["pupils","Pupil list"],["cases","Case studies"]]},''')
rp(F, '''  pupils:     ["renderPupils"],''', '''  pupils:     ["renderPupils"],
  cases:      ["renderCases"],''')
rp(B, '''  <!-- PUPILS -->
  <section id="tab-pupils" class="tabpane" hidden>''', '''  <!-- CASE STUDIES (SLT only) -->
  <section id="tab-cases" class="tabpane" hidden>
    <div class="pagehead"><div><h1>Case studies</h1><p>A pupil’s story from where they started to now, with the evidence: attendance, RPIs, levels, the curriculum and qualifications.</p></div><div class="spacer"></div>
      <div class="cmdbar noprint">
        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Pupil<select id="casePupil"></select></label>
        <label class="small" style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="caseAnon"> Leave the name out</label>
        <button class="btn subtle" data-act="print-case"><svg class="ic sm"><use href="#i-print"/></svg>Print</button></div></div>
    <div class="panel"><div id="caseBody"></div></div>
  </section>

  <!-- PUPILS -->
  <section id="tab-pupils" class="tabpane" hidden>''')

# ---------- the pupil page links to it instead ----------
FP = "/home/claude/work/src/parts/" + F
s = open(FP, encoding="utf-8").read()
a = s.index("  /* case study */\n  const cs = pctxCase(p.id), sec = (cs && cs.data && cs.data.s) || {}, notes = pctxNotes(p.id);")
b = s.index("  return h;\n}\nfunction ctxFigForm")
s = s[:a] + '''  /* the case study has its own page (V42.8) */
  const cs = pctxCase(p.id);
  h += '<div class="row noprint" style="align-items:center;margin:22px 0 6px"><h3 style="margin:0">Case study</h3><span class="spacer"></span>' +
    '<button class="btn ghost sm" data-case-open="' + esc(p.id) + '">' + (cs ? 'Open the case study' : 'Start a case study') + '</button></div>' +
    (cs ? '<p class="hint noprint">' + esc(caseSummaryLine(p)) + '</p>' : '') + '</div>';
''' + s[b:]
open(FP, "w", encoding="utf-8").write(s)

# the old print-on-the-pupil-page route and its handlers go; adds and removals redraw whichever page is open
rp(F, '''    markDirty(); renderProfile(); return true;
  }
  const dl = e.target.closest("[data-case-del]");''', '''    markDirty(); caseRedraw(); return true;
  }
  const dl = e.target.closest("[data-case-del]");''')
rp(F, '''    state.pctx = (state.pctx || []).filter(function(r){ return r.id !== id; });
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
}''', '''    state.pctx = (state.pctx || []).filter(function(r){ return r.id !== id; });
    markDirty(); caseRedraw(); return true;
  }
  return caseOnClick(e);
}''')
rp(F, '''function ctxOnChange(t){ return false; }''', '''function ctxOnChange(t){ return caseOnChange(t); }''')
rp(F, '''  if(act === "ctx-import"){ openCtxImport(); return true; }''', '''  if(act === "ctx-import"){ openCtxImport(); return true; }
  if(act === "print-case"){ try { window.print(); } catch(e){} return true; }''')
rp(F, '''  cs.data.at = new Date().toISOString(); cs.data.by = whoAmI();
  markDirty();
  return true;''', '''  cs.data.at = new Date().toISOString(); cs.data.by = whoAmI();
  markDirty();
  const st = document.getElementById("caseSaved"); if(st) st.textContent = "Changed just now by " + (whoAmI() || "you");
  return true;''')
rp(C, '''@media print{
  body.print-case #tab-pupil .pagehead, body.print-case #profileBack{display:none!important}
  body.print-case #profileBody > *:not(.ctxsec), body.print-case .ctxsec > *:not(.casestudy){display:none!important}
  body.print-case .casestudy{display:block}
  .casetext{white-space:normal;margin:2px 0 8px}
}''', '''@media print{
  #tab-cases .pagehead{display:none!important}
  .casetext{white-space:normal;margin:2px 0 8px}
  #tab-cases .chartcard{break-inside:avoid}
}
.casehdr{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px;margin-bottom:6px}
.casehdr h2{margin:0}
.casegrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:14px;margin:8px 0 4px}
.casetl{list-style:none;margin:6px 0 0;padding:0;border-left:2px solid var(--line);}
.casetl li{position:relative;margin:0 0 10px;padding-left:14px}
.casetl li::before{content:"";position:absolute;left:-6px;top:6px;width:10px;height:10px;border-radius:50%;background:var(--brand)}
.casetl li.tl-aaa::before{background:var(--watch-strong)}.casetl li.tl-q::before{background:var(--above-strong)}''')

# ---------- the case study page ----------
rp(F, '''/* ----- Pupils: everyone at a glance ----- */''', r'''/* ----- V42.8: Case studies, a page of their own ----- */
let casePid = "", caseAnon = false;
function caseRedraw(){ if(activeTab === "cases") renderCases(); else renderProfile(); }
function caseFrom(p){
  const cs = pctxCase(p.id);
  return (cs && cs.data && isoish(cs.data.from)) || p.startDate || "";
}
/* where a mid-year period sits in time, for charts */
function pctxPeriodDate(year, period){
  const y0 = parseInt(String(year).slice(0, 4), 10); if(isNaN(y0)) return "";
  const at = {Aut1:[0, "10-15"], Aut2:[0, "12-10"], Autumn:[0, "11-15"], Spr1:[1, "02-10"], Spr2:[1, "03-30"], Spring:[1, "03-01"],
              Sum1:[1, "05-20"], Sum2:[1, "07-15"], Summer:[1, "06-15"], Year:[1, "07-20"]}[period];
  return at ? (y0 + at[0]) + "-" + at[1] : "";
}
function pctxShortTerm(r){ return r.period.slice(0, 3) + " " + String(r.year).slice(2); }
/* status of one statement's sign-off on a date: the latest judgement made by then */
function caseMarkAt(m, d){
  if(!m) return null;
  if(!d || String(m[1] || "") <= d) return m[0];
  const h = (m[5] || []).filter(function(x){ return String(x[1] || "") <= d; }).sort(function(a, b){ return String(b[1]).localeCompare(String(a[1])); })[0];
  return h ? h[0] : null;
}
function caseFacts(p, from){
  const idx = curIndex(), out = {from:from};
  /* attendance: the first figure from the start, and the latest */
  const att = pctxOf(p.id, "att").filter(function(r){ return r.num != null && r.period !== "Year"; }).map(function(r){ return {r:r, d:pctxPeriodDate(r.year, r.period)}; })
    .filter(function(x){ return x.d; }).sort(function(a, b){ return a.d < b.d ? -1 : 1; });
  const attFrom = att.filter(function(x){ return !from || x.d >= from; });
  const attBefore = att.filter(function(x){ return from && x.d < from; });
  out.att = att;
  out.attA = attBefore.length ? attBefore[attBefore.length - 1] : (attFrom[0] || null);
  out.attB = att.length ? att[att.length - 1] : null;
  /* RPIs: per term */
  const rpi = pctxOf(p.id, "rpi").filter(function(r){ return r.num != null; }).map(function(r){ return {r:r, d:pctxPeriodDate(r.year, r.period)}; })
    .sort(function(a, b){ return a.d < b.d ? -1 : 1; });
  out.rpi = rpi;
  const rBefore = rpi.filter(function(x){ return from && x.d < from; });
  out.rpiA = rBefore.length ? rBefore[rBefore.length - 1] : (rpi[0] || null);
  out.rpiB = rpi.length ? rpi[rpi.length - 1] : null;
  /* levels in each subject: where they were at the start, and now */
  out.subs = (state.subjects || []).filter(function(s){ return s.active; }).map(function(su){
    const ser = levelSeries(p.id, su.id, idx); if(!ser.length) return null;
    const before = ser.filter(function(x){ return from && String(x.dp.date) <= from; });
    let a = before.length ? before[before.length - 1] : null, aNote = "";
    if(!a){ const base = baselineOf(p.id, su.id, idx); if(base && baseScore(base) != null && (!from || !base.date || base.date <= from)) a = {base:base, score:baseScore(base), label:baseLabel(base), date:base.date}; }
    if(!a){ a = ser[0]; aNote = "first result"; }
    const A = a.base ? a : {score:resultScore(a.r), label:resultLabel(a.r), date:a.dp.date};
    const z = ser[ser.length - 1], Z = {score:resultScore(z.r), label:resultLabel(z.r), date:z.dp.date};
    if(A.score == null || Z.score == null) return null;
    const yrs = Math.max(0, yearsBetween(A.date || from, Z.date) || 0);
    return {su:su, ser:ser, a:A, z:Z, aNote:aNote, steps:Math.round((Z.score - A.score) * 3), pace:yrs >= 0.25 ? (Z.score - A.score) / yrs : null};
  }).filter(Boolean);
  /* curriculum statements secure then and now */
  let secA = 0, secZ = 0;
  (state.fwMarks || []).forEach(function(r){ if(r.pupilId !== p.id) return; Object.keys(r.marks || {}).forEach(function(sid){ const m = r.marks[sid]; if(m[0] === 3) secZ++; if(caseMarkAt(m, from) === 3) secA++; }); });
  out.secA = secA; out.secZ = secZ;
  /* qualifications: where each stood at the start, and now */
  const drops = orderedDataPoints();
  out.quals = (state.quals || []).map(function(q){
    const recs = qualRecs(p.id, q.id).slice().sort(function(x, y){ const a = byId(drops, x.dataPointId), b = byId(drops, y.dataPointId); return String(a ? a.date : "").localeCompare(String(b ? b.date : "")); });
    if(!recs.length) return null;
    const at = function(r){ return r ? {st:(QUAL_STATUS_BY[r.status] || {}).label || r.status, u:qualUnitsDone(q, r), grade:r.grade || ""} : null; };
    const before = recs.filter(function(r){ const d = byId(drops, r.dataPointId); return from && d && String(d.date) <= from; });
    return {q:q, a:at(before[before.length - 1] || null), z:at(recs[recs.length - 1]), achieved:recs.some(function(r){ return r.status === "achieved"; })};
  }).filter(Boolean);
  /* AAA pathway then and now */
  const logs = (state.pathwayLogs || []).filter(function(l){ return l.pupilId === p.id; }).sort(function(a, b){ return String(a.ts).localeCompare(String(b.ts)); });
  const lb = logs.filter(function(l){ return from && String(l.ts).slice(0, 10) <= from; });
  out.pwA = lb.length ? lb[lb.length - 1].to : (logs.length ? logs[0].from || "" : p.pathway || "");
  out.pwZ = p.pathway || (logs.length ? logs[logs.length - 1].to : "");
  out.logs = logs;
  return out;
}
function caseSummaryLine(p){
  const F = caseFacts(p, caseFrom(p)), bits = [];
  if(F.attA && F.attB && F.attA !== F.attB) bits.push("attendance " + pctxPct(F.attA.r.num) + " → " + pctxPct(F.attB.r.num));
  if(F.rpiA && F.rpiB && F.rpiA !== F.rpiB) bits.push("RPIs " + F.rpiA.r.num + " → " + F.rpiB.r.num + " a term");
  const st = F.subs.reduce(function(a, x){ return a + x.steps; }, 0); if(F.subs.length) bits.push((st >= 0 ? "+" : "") + st + " steps across " + F.subs.length + " subject" + (F.subs.length === 1 ? "" : "s"));
  return (F.from ? "Since " + fmtDate(F.from) + ": " : "") + (bits.join(", ") || "no figures to compare yet") + ".";
}
function renderCases(){
  const sel = document.getElementById("casePupil"), host = document.getElementById("caseBody");
  if(!sel || !host || ENTRY_MODE) return;
  const withCase = state.pupils.filter(function(p){ return pctxCase(p.id); }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  const others = state.pupils.filter(function(p){ return !pctxCase(p.id); }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  if(!casePid || !byId(state.pupils, casePid)) casePid = withCase.length ? withCase[0].id : "";
  const opt = function(p){ return '<option value="' + esc(p.id) + '"' + (p.id === casePid ? ' selected' : '') + '>' + esc(p.name) + (p.year !== "" ? ' (Y' + esc(String(p.year)) + ')' : '') + '</option>'; };
  sel.innerHTML = (casePid ? '' : '<option value="">Choose a pupil…</option>') + (withCase.length ? '<optgroup label="Case studies">' + withCase.map(opt).join("") + '</optgroup>' : '') +
    '<optgroup label="Start a case study for…">' + others.map(opt).join("") + '</optgroup>';
  const an = document.getElementById("caseAnon"); if(an) an.checked = caseAnon;
  const p = byId(state.pupils, casePid);
  if(!p){ host.innerHTML = pctxMissingNote() + '<div class="empty">No case studies yet. Choose a pupil above to start one.</div>'; return; }
  const cs = pctxCase(p.id);
  if(!cs){
    host.innerHTML = pctxMissingNote() + '<h2>' + esc(caseAnon ? "Pupil" : p.name) + '</h2><p>No case study yet. Choose when it starts: the page then shows their progress since that date.</p>' +
      '<div class="row" style="align-items:flex-end;gap:8px"><label class="fld">Case study starts<input type="date" id="caseStartFrom" value="' + esc(p.startDate || todayIso()) + '"></label>' +
      '<button class="btn" data-case-start="' + esc(p.id) + '">Start the case study</button></div>' +
      '<p class="hint">Usually the date they joined, or when the support this case study describes began.</p>';
    return;
  }
  const from = caseFrom(p), F = caseFacts(p, from), sec = (cs.data && cs.data.s) || {}, notes = pctxNotes(p.id);
  const name = caseAnon ? "Pupil" : p.name;
  const delta = function(a, b, good, unit){ if(a == null || b == null) return ''; const d = Math.round((b - a) * 10) / 10; if(!d) return '<span class="kpid">no change</span>';
    return '<span class="kpid ' + ((d > 0) === good ? 'up' : 'down') + '">' + (d > 0 ? '+' : '') + d + (unit || '') + '</span>'; };
  const tile = function(cls, label, big, sub, d){ return '<div class="kpi static ' + cls + '"><span class="kpil">' + label + '</span><span class="kpin">' + big + '</span>' + (d || '') + '<span class="kpisub">' + sub + '</span></div>'; };
  const steps = F.subs.reduce(function(a, x){ return a + x.steps; }, 0);
  const qAch = F.quals.filter(function(x){ return x.achieved; }).length, qUnits = F.quals.reduce(function(a, x){ return a + (x.z ? x.z.u.n : 0) - (x.a ? x.a.u.n : 0); }, 0);
  let h = pctxMissingNote() +
    '<div class="casehdr"><h2 class="casename">' + esc(name) + '</h2><div class="chips">' + (p.year !== "" ? '<span class="chip">Year ' + esc(p.year) + '</span>' : '') +
      (p.startDate ? '<span class="chip">At ' + esc(schoolShort()) + ' ' + esc(timeAtSchool(p)) + '</span>' : '') + (p.pathway ? pathwayTag(p.pathway) : '') + '</div><span class="spacer"></span>' +
      '<label class="fld noprint">Case study from<input type="date" data-case-from="' + esc(p.id) + '" value="' + esc(from) + '"></label></div>' +
    '<p class="printonly">Case study from ' + esc(fmtDate(from)) + ' · printed ' + esc(fmtDate(todayIso())) + '</p>' +
    '<h3>Progress since ' + esc(fmtDate(from) || "the start") + '</h3><div class="kpis">' +
    tile(F.attB ? 'k-' + ({secure:"secure", watch:"watch", concern:"watch"}[pctxBand(F.attB.r.num)] || '') : '', 'Attendance',
      F.attB ? pctxPct(F.attB.r.num) : '–', F.attA && F.attB && F.attA !== F.attB ? 'from ' + pctxPct(F.attA.r.num) + ' (' + esc(pctxShortTerm(F.attA.r)) + ') to ' + esc(pctxShortTerm(F.attB.r)) : (F.attB ? esc(pctxShortTerm(F.attB.r)) : 'no figures yet'),
      F.attA && F.attB && F.attA !== F.attB ? delta(F.attA.r.num, F.attB.r.num, true, ' pts') : '') +
    tile(F.rpiB && F.rpiA && F.rpiB.r.num < F.rpiA.r.num ? 'k-secure' : '', 'RPIs a term',
      F.rpiB ? String(F.rpiB.r.num) : '–', F.rpiA && F.rpiB && F.rpiA !== F.rpiB ? 'from ' + F.rpiA.r.num + ' (' + esc(pctxShortTerm(F.rpiA.r)) + ') to ' + esc(pctxShortTerm(F.rpiB.r)) : (F.rpiB ? esc(pctxShortTerm(F.rpiB.r)) : 'no figures yet'),
      F.rpiA && F.rpiB && F.rpiA !== F.rpiB ? delta(F.rpiA.r.num, F.rpiB.r.num, false, '') : '') +
    tile(steps > 0 ? 'k-above' : '', 'Levels', F.subs.length ? (steps > 0 ? '+' : '') + steps : '–', F.subs.length ? 'steps gained across ' + F.subs.length + ' subject' + (F.subs.length === 1 ? '' : 's') : 'no levels yet') +
    tile(F.secZ > F.secA ? 'k-above' : '', 'Curriculum', String(F.secZ), 'statements secure' + (F.secZ !== F.secA ? ', ' + (F.secZ - F.secA > 0 ? '+' : '') + (F.secZ - F.secA) + ' since the start' : '')) +
    (F.quals.length ? tile(qAch ? 'k-above' : '', 'Qualifications', qAch ? qAch + ' achieved' : String(F.quals.length), (qUnits > 0 ? qUnits + ' unit' + (qUnits === 1 ? '' : 's') + ' completed since the start · ' : '') + F.quals.length + ' taken') : '') +
    ((F.pwA || F.pwZ) ? '<div class="kpi static"><span class="kpil">AAA pathway</span><span style="margin:8px 0">' + (F.pwA && F.pwA !== F.pwZ ? pathwayTag(F.pwA, true) + ' → ' : '') + pathwayTag(F.pwZ, true) + '</span><span class="kpisub">' + (F.pwA && F.pwA !== F.pwZ ? 'at the start → now' : 'now') + '</span></div>' : '') +
    '</div>';
  /* charts */
  h += '<div class="casegrid">' +
    (F.att.length ? chartCard({id:"case_att", title:"Attendance", sub:"By half-term or term. Dotted: 90% (below is persistent absence)." + (from ? " Grey line: case study start." : ""), height:220}) : '') +
    (F.rpi.length ? chartCard({id:"case_rpi", title:"RPIs a term", sub:"Restrictive physical interventions recorded each term.", height:220}) : '') +
    (F.subs.length ? chartCard({id:"case_lv", title:"Levels over time", sub:"Each subject at each data drop." + (from ? " Grey line: case study start." : ""), height:260}) : '') +
    '</div>';
  if(F.subs.length) h += '<div class="tablewrap" style="margin-top:8px"><table class="compact"><thead><tr><th>Subject</th><th>At the start</th><th>Now</th><th class="num">Steps</th><th class="num">Levels a year</th></tr></thead><tbody>' +
    F.subs.map(function(x){ return '<tr><td>' + esc(x.su.name) + '</td><td>' + esc(x.a.label) + (x.aNote ? ' <span class="muted small">(' + x.aNote + ')</span>' : '') + '</td><td><strong>' + esc(x.z.label) + '</strong> <span class="muted small">' + esc(fmtDate(x.z.date)) + '</span></td>' +
      '<td class="num">' + (x.steps > 0 ? '<span class="tag t-above">+' + x.steps + '</span>' : (x.steps < 0 ? '<span class="tag t-concern">' + x.steps + '</span>' : '0')) + '</td><td class="num">' + (x.pace != null ? (Math.round(x.pace * 100) / 100) : '<span class="muted">–</span>') + '</td></tr>'; }).join("") +
    '</tbody></table></div><p class="hint">A step is a third of a level (E, D, S). GCSE grades are shown as their level equivalent on the chart.</p>';
  if(F.quals.length) h += '<h3>Qualifications</h3><div class="tablewrap"><table class="compact"><thead><tr><th>Qualification</th><th>At the start</th><th>Now</th></tr></thead><tbody>' +
    F.quals.map(function(x){ const c = function(v){ return v ? esc(v.st) + (v.u.of ? ' · ' + v.u.n + ' of ' + v.u.of + ' units' : '') + (v.grade ? ' · ' + esc(v.grade) : '') : '<span class="muted">not started</span>'; };
      return '<tr><td>' + esc(qualTitle(x.q)) + '</td><td>' + c(x.a) + '</td><td><strong>' + c(x.z) + '</strong></td></tr>'; }).join("") + '</tbody></table></div>';
  /* the context boxes */
  h += '<h3 style="margin-top:22px">The story</h3><p class="hint noprint" id="caseSaved">' + (cs.data && cs.data.at ? 'Last changed ' + esc(fmtDate(String(cs.data.at).slice(0, 10))) + (cs.data.by ? ' by ' + esc(cs.data.by) : '') : 'Write as much or as little as helps.') + '</p>' +
    PCTX_CASE.map(function(c){
      return '<div class="casepart"><label class="fld" style="display:block"><strong>' + esc(c[1]) + '</strong><span class="hint noprint" style="display:block">' + esc(c[2]) + '</span>' +
        '<textarea class="noprint" rows="3" maxlength="' + PCTX_CASE_MAX + '" data-case-sec="' + c[0] + '|' + esc(p.id) + '" style="width:100%">' + esc(sec[c[0]] || "") + '</textarea></label>' +
        '<div class="printonly casetext">' + esc(sec[c[0]] || "—").replace(/\n/g, "<br>") + '</div></div>';
    }).join("");
  /* the timeline: dated updates and pathway changes */
  const tl = notes.map(function(n){ const d = n.data || {}; return {d:d.d || "", cls:"", html:'<strong>' + esc(fmtDate(d.d || "")) + '</strong>' + (d.by ? ' <span class="muted small">' + esc(d.by) + '</span>' : '') +
      ' <button class="linkbtn small noprint" data-case-del="' + esc(n.id) + '" aria-label="Remove this update">Remove</button><br>' + esc(d.t || "").replace(/\n/g, "<br>")}; })
    .concat(F.logs.filter(function(l){ return l.to && l.to !== l.from; }).map(function(l){ return {d:String(l.ts).slice(0, 10), cls:"tl-aaa", html:'<strong>' + esc(fmtDate(String(l.ts).slice(0, 10))) + '</strong> AAA pathway ' + (l.from ? pathwayTag(l.from, true) + ' → ' : '') + pathwayTag(l.to, true) + (l.reason ? ' <span class="muted small">' + esc(reasonLabel(l.reason)) + '</span>' : '')}; }))
    .concat(F.quals.filter(function(x){ return x.achieved; }).map(function(x){ const d = qualAchievedAt(p.id, x.q.id); return d ? {d:d.date, cls:"tl-q", html:'<strong>' + esc(fmtDate(d.date)) + '</strong> Achieved ' + esc(qualTitle(x.q))} : null; }).filter(Boolean))
    .filter(function(x){ return !from || !x.d || x.d >= from; }).sort(function(a, b){ return b.d.localeCompare(a.d); });
  h += '<h3 style="margin-top:22px">Timeline</h3>' +
    '<div class="row noprint" style="align-items:flex-end;gap:8px;flex-wrap:wrap"><label class="fld">Date<input type="date" id="caseNoteDate" value="' + todayIso() + '"></label>' +
    '<label class="fld" style="flex:1;min-width:260px">What happened<textarea id="caseNoteText" rows="2" maxlength="' + PCTX_NOTE_MAX + '" style="width:100%"></textarea></label>' +
    '<button class="btn sm" data-case-add="' + esc(p.id) + '">Add to the timeline</button></div>' +
    (tl.length ? '<ul class="casetl">' + tl.map(function(x){ return '<li class="' + x.cls + '">' + x.html + '</li>'; }).join("") + '</ul>' : '<p class="hint">Nothing on the timeline yet. Updates you add appear here, with AAA pathway changes and qualifications achieved.</p>') +
    '<p class="noprint" style="margin-top:22px"><button class="linkbtn small" data-case-remove="' + esc(p.id) + '">Remove this case study</button></p>';
  host.innerHTML = h;
  caseCharts(p, F);
}
function caseCharts(p, F){
  const vline = function(ymin, ymax){ return F.from ? [{label:"Case study start", data:[{x:dateMs(F.from), y:ymin}, {x:dateMs(F.from), y:ymax}], borderColor:tok("--ink-faint"), borderWidth:1.5, pointRadius:0, borderDash:[3, 3]}] : []; };
  const xs = {type:"linear", ticks:{callback:function(v){ return fmtDate(new Date(v).toISOString().slice(0, 10)); }, maxTicksLimit:6}, grid:{display:false}};
  if(F.att.length){
    const pts = F.att.map(function(x){ return {x:dateMs(x.d), y:x.r.num, l:pctxShortTerm(x.r) + ": " + pctxPct(x.r.num)}; });
    const lo = Math.max(0, Math.floor(Math.min.apply(null, pts.map(function(q){ return q.y; }).concat([88])) / 5) * 5);
    const t0 = pts[0].x, t1 = pts[pts.length - 1].x;
    mountChart({id:"case_att", title:"Attendance", file:"case_attendance", table:{head:["Period", "Attendance %"], rows:F.att.map(function(x){ return [pctxShortTerm(x.r), x.r.num]; })},
      config:{type:"line", data:{datasets:[{label:"Attendance", data:pts, borderColor:tok("--brand"), backgroundColor:tok("--brand"), tension:.25, pointRadius:4, borderWidth:2.5},
        {label:"90%", data:[{x:Math.min(t0, F.from ? dateMs(F.from) : t0), y:90}, {x:t1, y:90}], borderColor:tok("--concern"), borderDash:[2, 4], pointRadius:0, borderWidth:1.5}].concat(vline(lo, 100))},
        options:{responsive:true, maintainAspectRatio:false, parsing:false, animation:false, scales:{x:xs, y:{min:lo, max:100, ticks:{callback:function(v){ return v + "%"; }}}},
          plugins:{tooltip:{callbacks:{label:function(c){ return c.raw.l || (c.dataset.label + ": " + c.raw.y); }}}}}}});
  }
  if(F.rpi.length){
    mountChart({id:"case_rpi", title:"RPIs a term", file:"case_rpis", table:{head:["Term", "RPIs"], rows:F.rpi.map(function(x){ return [pctxShortTerm(x.r), x.r.num]; })},
      config:{type:"bar", data:{labels:F.rpi.map(function(x){ return pctxShortTerm(x.r); }), datasets:[{label:"RPIs", data:F.rpi.map(function(x){ return x.r.num; }),
        backgroundColor:F.rpi.map(function(x){ return F.from && x.d < F.from ? tok("--ink-faint") : tok("--watch-strong"); }), borderRadius:4}]},
        options:{responsive:true, maintainAspectRatio:false, animation:false, scales:{y:{beginAtZero:true, ticks:{precision:0}}, x:{grid:{display:false}}}}}});
  }
  if(F.subs.length){
    const pal = ["--brand", "--above-strong", "--watch-strong", "--secure-strong", "--concern", "--ink-soft"].map(tok);
    const ds = F.subs.slice(0, 8).map(function(x, i){ return {label:x.su.name, data:x.ser.map(function(s){ return {x:dateMs(s.dp.date), y:resultScore(s.r), l:x.su.name + " " + s.dp.name + ": " + resultLabel(s.r)}; }),
      borderColor:pal[i % pal.length], backgroundColor:pal[i % pal.length], borderDash:i >= pal.length ? [5, 3] : [], tension:.2, pointRadius:3, borderWidth:2}; });
    const ys = [].concat.apply([], ds.map(function(d){ return d.data.map(function(q){ return q.y; }); })).filter(function(v){ return typeof v === "number" && isFinite(v); });
    const ymin = Math.floor(Math.min.apply(null, ys) - 0.4), ymax = Math.ceil(Math.max.apply(null, ys) + 0.4);
    mountChart({id:"case_lv", title:"Levels over time", file:"case_levels", table:{head:["Subject", "Data drop", "Result"], rows:[].concat.apply([], F.subs.map(function(x){ return x.ser.map(function(s){ return [x.su.name, s.dp.name, resultLabel(s.r)]; }); }))},
      config:{type:"line", data:{datasets:ds.concat(vline(ymin, ymax))}, options:{responsive:true, maintainAspectRatio:false, parsing:false, animation:false,
        scales:{x:xs, y:{min:ymin, max:ymax, ticks:{stepSize:1, callback:function(v){ return scoreLabel(v, false); }}}},
        plugins:{legend:{display:true, position:"bottom", labels:{boxWidth:12, boxHeight:2, filter:function(it){ return it.text !== "Case study start"; }}}, tooltip:{callbacks:{label:function(c){ return c.raw.l || c.dataset.label; }}}}}}});
  }
}
function caseOnClick(e){
  const op = e.target.closest("[data-case-open]");
  if(op){ casePid = op.getAttribute("data-case-open"); switchTab("cases"); renderCases(); return true; }
  const st = e.target.closest("[data-case-start]");
  if(st){
    const pid = st.getAttribute("data-case-start"), d = document.getElementById("caseStartFrom");
    state.pctx = state.pctx || [];
    state.pctx.push({id:uid("cx"), pupilId:pid, kind:"case", year:"", period:"", num:null, data:{s:{}, from:isoish(d && d.value) || todayIso(), at:new Date().toISOString(), by:whoAmI()}});
    markDirty(); renderCases(); return true;
  }
  const rm = e.target.closest("[data-case-remove]");
  if(rm){
    const pid = rm.getAttribute("data-case-remove");
    if(!confirm("Remove this case study: the five boxes and every update on its timeline? Attendance, RPIs and their other records stay.")) return true;
    state.pctx = (state.pctx || []).filter(function(r){ return !(r.pupilId === pid && (r.kind === "case" || r.kind === "cnote")); });
    casePid = ""; markDirty(); renderCases(); return true;
  }
  return false;
}
function caseOnChange(t){
  if(t.id === "casePupil"){ casePid = t.value; renderCases(); return true; }
  if(t.id === "caseAnon"){ caseAnon = t.checked; renderCases(); return true; }
  const f = t.getAttribute && t.getAttribute("data-case-from");
  if(f){
    const cs = pctxCase(f); if(!cs) return true;
    cs.data = Object.assign({s:{}}, cs.data || {}); cs.data.from = isoish(t.value) || ""; markDirty(); renderCases(); return true;
  }
  return false;
}

/* ----- Pupils: everyone at a glance ----- */''')
print("p15 applied")
