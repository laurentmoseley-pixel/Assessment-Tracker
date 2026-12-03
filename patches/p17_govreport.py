import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
B = "b_body.html"
C = "a_head_css.html"
BLOCK = open("/home/claude/work/patches/p17_govreport.js", encoding="utf-8").read()

rp(F, 'const APP_BUILD = "42.8";', 'const APP_BUILD = "42.9";')
rp(F, """/* ===== CHANGELOG =====
   V42.8""", """/* ===== CHANGELOG =====
   V42.9
   - Home → Governors report (SLT only). Choose a data drop and what to compare it with, for the whole
     school or one year group. It shows summative tests such as Star Reading and Star Maths (secure,
     watch and concern, and how far pupils tested again have moved), the share of pupil-subjects
     making expected progress in each subject, attendance and RPIs against last year, what the
     figures say, and a commentary box for each section. Chosen pupils are compared side by side,
     grouped by AAA pathway and named only as Pupil A, B, C, with their case studies underneath.
     Saved in PupilContext with the case studies, so only SLT passphrases reach it.
   V42.8""")

# a report is kept against the school, not a pupil
rp(F, 'const PCTX_KINDS = {att:1, rpi:1, "case":1, cnote:1};', 'const PCTX_KINDS = {att:1, rpi:1, "case":1, cnote:1, gov:1};')
rp(F, '''  const pctxIn = lastPerKey(val("pctx").filter(function(r){ return keep[r.PupilId]; }).map(function(r){''',
      '''  const pctxIn = lastPerKey(val("pctx").filter(function(r){ return keep[r.PupilId] || (r.PupilId === GOV_ID && spText(r.CtxKind) === "gov"); }).map(function(r){''')
rp(F, '''  const any = (state.pctx || []).length;''', '''  const any = (state.pctx || []).filter(function(r){ return r.kind !== "gov"; }).length;''')

# the code
rp(F, '''/* ----- Pupils: everyone at a glance ----- */''', BLOCK + '''/* ----- Pupils: everyone at a glance ----- */''')

# events
rp(F, '''function ctxOnInput(t){
  const a = t.getAttribute && t.getAttribute("data-case-sec");''', '''function ctxOnInput(t){
  if(govOnInput(t)) return true;
  const a = t.getAttribute && t.getAttribute("data-case-sec");''')
rp(F, '''function ctxOnChange(t){ return caseOnChange(t); }''', '''function ctxOnChange(t){ return caseOnChange(t) || govOnChange(t); }''')
rp(F, '''  return caseOnClick(e);
}''', '''  return caseOnClick(e) || govOnClick(e);
}''')
rp(F, '''  if(act === "print-case"){ try { window.print(); } catch(e){} return true; }''', '''  if(act === "print-case"){ try { window.print(); } catch(e){} return true; }
  if(act === "print-gov-report"){ renderGovReport(); try { window.print(); } catch(e){} return true; }''')

# the page
rp(F, '''  {id:"home", tabs:[["dashboard","Home"],["entryprog","Entry progress"]]},''', '''  {id:"home", tabs:[["dashboard","Home"],["entryprog","Entry progress"],["govrep","Governors report"]]},''')
rp(F, '''  cases:      ["renderCases"],''', '''  cases:      ["renderCases"],
  govrep:     ["renderGovReport"],''')
rp(B, '''  <!-- CASE STUDIES (SLT only) -->''', '''  <!-- GOVERNORS REPORT (SLT only) -->
  <section id="tab-govrep" class="tabpane" hidden>
    <div class="pagehead"><div><h1>Governors report</h1><p id="govSub">The headline figures for a data drop, with your commentary, and chosen pupils compared by AAA pathway.</p></div><div class="spacer"></div>
      <div class="cmdbar noprint">
        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Data drop<select id="govDrop"></select></label>
        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Compare with<select id="govCmp"></select></label>
        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Pupils<select id="govYear"></select></label>
        <button class="btn subtle" data-act="print-gov-report"><svg class="ic sm"><use href="#i-print"/></svg>Print for governors</button></div></div>
    <div class="panel"><div id="govBody"></div></div>
  </section>

  <!-- CASE STUDIES (SLT only) -->''')
rp(C, '''.govsum h3{margin:0 0 6px}''', '''.govsum h3{margin:0 0 6px}
.govsec{margin:0 0 28px}
.govsec h2{margin:0 0 10px}
.govgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin:8px 0}
.govcard{border:1px solid var(--line);border-radius:var(--r-lg);padding:12px 14px;background:var(--panel);break-inside:avoid}
.govcard.g-well{border-top:3px solid var(--secure)}
.govcard.g-concern{border-top:3px solid var(--concern)}
.govbl{margin:8px 0 0}
.bar.govbar{height:14px;margin:3px 0 2px}
.govbig{font-size:24px;font-weight:600;margin:6px 0 2px}
.govfh{font-weight:600;margin:12px 0 4px}
.govfacts{margin:0 0 10px;padding-left:20px}
.govfacts li{margin:0 0 4px;line-height:1.45}
.govtxt{width:100%;min-height:64px;font:inherit;resize:vertical}
.govprint{display:none}
.govpart{margin:6px 0;line-height:1.45}
.govhead2{margin:4px 0 8px;line-height:1.45}
.govpick{margin:0 0 12px}
.govpicks td{vertical-align:middle}
tr.govgrp th{background:var(--hover);text-align:left}
tr.govtot td{border-top:2px solid var(--line-strong)}
.govcmp th{white-space:normal;vertical-align:bottom}
.govcmp td .tag{margin-top:2px}
@media print{
  .govprint{display:block;white-space:pre-wrap;margin:6px 0 0}
  .govbar span,.govcmp .tag,.govprog .bar span{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}''')
# the help answer points to the new page
rp(F, '''"How do I get a report for a parent meeting or governors?", "On a pupil’s profile click Report (Excel) or Print for a one-page summary. For a year group or the whole school: Enter data → Import & export → Reports.''',
      '''"How do I get a report for a parent meeting or governors?", "For governors: Home → Governors report gives the headline figures for a data drop, your commentary, and chosen pupils compared by AAA pathway, named only as Pupil A, B, C. Print for governors prints it. For one pupil: on their profile click Report (Excel) or Print for a one-page summary. For a year group or the whole school as a spreadsheet: Enter data → Import & export → Reports.''')
# the report's tables keep their order: a total row and pathway groups would be scattered by sorting
rp(F, '''  if(table.closest("#ceTable, #entryTable, #pupilTable, #subjectList, #staffList, #dpList")) return false;''',
      '''  if(table.closest("#ceTable, #entryTable, #pupilTable, #subjectList, #staffList, #dpList, #govBody")) return false;''')
print("p17 applied")
