import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp, P
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.18";', 'const APP_BUILD = "42.19";')
rp(F, """/* ===== CHANGELOG =====
   V42.18""", """/* ===== CHANGELOG =====
   V42.19 (SLT tracker only: Staff entry stays at V42.17)
   - Progress -> Qualifications shows GCSE: a row per GCSE subject in By qualification (pupils, status
     against the expected grade or target, exam results, grades now with the average and 4+), GCSE on
     track and GCSE grade 4+ tiles (with English and maths 4+), and GCSE grades in What Year 11 leave with.
   - GCSE grades by pupil: the GCSE grid as a report, one row per pupil, grade now in each subject
     coloured by status, the change since the drop before, the target, a course that stands in for a
     subject (BTEC Science and so on) with its grade, GCSE 4+ / 5+ / English and maths 4+ and the other
     qualifications, with the average and 4+ per subject underneath.
   - Excel from the page (and from the GCSE grid on Enter data): GCSE grid, GCSE by subject, GCSE detail
     and Qualifications, for the drop, year group and teaching group chosen.
   - Enter data -> Qualifications -> GCSE: See the report and Excel (SLT tracker only).
   - Progress -> Qualifications: Teaching group filter and Print.
   V42.18""")

# the new functions go just before qualSummary
js = open("/home/claude/work/patches/p27_quals_gcse.js", encoding="utf-8").read()
rp(F, "function qualSummary(dpid, pool){", js + "function qualSummary(dpid, pool){")

# renderQuals and the workbook, replaced whole
p = P + F
s = open(p, encoding="utf-8").read()
a = s.index("function renderQuals(){")
b = s.index("/* ===================== On the pupil profile ===================== */")
assert s.count("function renderQuals(){") == 1
s = s[:a] + open("/home/claude/work/patches/p27_renderquals.js", encoding="utf-8").read() + s[b:]
open(p, "w", encoding="utf-8").write(s)

# the GCSE grid on Enter data: See the report and Excel (SLT only)
rp(F, """'<span class="hint" style="margin:0">then adjust with <kbd>+</kbd> / <kbd>-</kbd></span></div>';""",
      """'<span class="hint" style="margin:0">then adjust with <kbd>+</kbd> / <kbd>-</kbd></span>' +
    (ENTRY_MODE ? '' : '<span class="spacer"></span><button class="btn subtle sm" data-act="ge-report"><svg class="ic sm"><use href="#i-trend"/></svg>See the report</button>' +
      '<button class="btn subtle sm" data-act="ge-xlsx"><svg class="ic sm"><use href="#i-down"/></svg>Excel</button>') + '</div>';""")
rp(F, """  if(act==="ge-fill-prev"){ ceFillFromPrevious("qeTable", "predicted"); return; }""",
      """  if(act==="ge-fill-prev"){ ceFillFromPrevious("qeTable", "predicted"); return; }
  if(act==="ge-report"){ gcseReportGo(fieldVal("qeDrop"), fieldVal("qeYear"), fieldVal("qeGroup")); return; }
  if(act==="ge-xlsx"){
    const gdp = byId(state.settings.dataPoints, fieldVal("qeDrop")), gy = fieldVal("qeYear"), gg = fieldVal("qeGroup");
    if(gdp) qualsWorkbookFor(gdp, state.pupils.filter(function(p){ return (!gy || String(p.year) === gy) && (!gg || p.group === gg); }), [gy ? "Year " + gy : "", gg].filter(Boolean).join(" "));
    return;
  }""")
rp(F, """      renderQualEntry(); s1.value = qop.getAttribute("data-qual-open"); const ld = document.getElementById("qlDrop"); if(ld && ld.value) s2.value = ld.value; renderQualEntry(); return; }""",
      """      renderQualEntry(); s1.value = qop.getAttribute("data-qual-open"); const ld = document.getElementById("qlDrop"); if(ld && ld.value) s2.value = ld.value; renderQualEntry(); return; }
    const gqg = e.target.closest("[data-gq-go]");
    if(gqg){ gcseGo(gqg.getAttribute("data-gq-go"), fieldVal("qlDrop"), fieldVal("qlYear"), fieldVal("qlGroup")); return; }""")
rp(F, """    if(t.id==="qlDrop" || t.id==="qlYear" || t.id==="qlType"){ renderQuals(); return; }""",
      """    if(t.id==="qlDrop" || t.id==="qlYear" || t.id==="qlType" || t.id==="qlGroup"){ renderQuals(); return; }""")
rp(F, """  ["Reports", "How do I get a report for a parent meeting or governors?",""",
      """  ["Reports", "Where do I see everyone's GCSE grades?", "Progress → Qualifications. Each GCSE subject has a row with the qualifications (pupils, status, grades now, exam results), and GCSE grades by pupil shows every pupil's grade now in each subject, coloured against the expected grade or target, with the change since the drop before, 4+, 5+ and English and maths 4+. Excel downloads it, and Print prints it. From the GCSE grid on Enter data → Qualifications, See the report opens it for the same drop, year and group."],
  ["Reports", "How do I get a report for a parent meeting or governors?",""")

B = "b_body.html"
rp(B, """      <label class="fld">Year group<select id="qlYear"></select></label>
      <label class="fld">Find<input id="qlFind" type="search" placeholder="Search qualifications" autocomplete="off"></label>""",
      """      <label class="fld">Year group<select id="qlYear"></select></label>
      <label class="fld">Teaching group<select id="qlGroup"></select></label>
      <label class="fld">Find<input id="qlFind" type="search" placeholder="Search qualifications" autocomplete="off"></label>""")
rp(B, """      <div class="cmdbar noprint"><button class="btn subtle" data-act="quals-xlsx"><svg class="ic sm"><use href="#i-down"/></svg>Excel</button></div></div>""",
      """      <div class="cmdbar noprint"><button class="btn subtle" data-act="quals-xlsx"><svg class="ic sm"><use href="#i-down"/></svg>Excel</button>
        <button class="btn subtle" data-act="print-flags"><svg class="ic sm"><use href="#i-print"/></svg>Print</button></div></div>""")

C = "a_head_css.html"
rp(C, """.qchip{display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0;font-size:13px}""",
      """.qchip{display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0;font-size:13px}
/* V42.19: the GCSE report on Progress -> Qualifications */
.vh{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.gqtable td.gqc{white-space:nowrap}
.gqtable .tag .ti,.gqlegend .tag .ti,.qchip .tag .ti{margin:0 0 0 3px}
.gqtable .gqd{font-size:12px;font-weight:700;margin-left:3px}
.gqtable .gqd.up{color:var(--secure)}.gqtable .gqd.down{color:var(--concern)}
.gqtable .gqt{display:block;font-size:11px;color:var(--ink-soft);margin-top:1px}
.tag.gqcar{font-style:italic}
.gqtable tfoot td{font-weight:600;border-top:2px solid var(--line-strong)}
.gqtable th.subj{font-size:12px;max-width:96px;white-space:normal}
.gqlegend .tag{margin:0 2px 2px 0}
@media print{.gqtable{font-size:11px}.gqtable td,.gqtable th{padding:3px 4px}}""")
print("ok")
