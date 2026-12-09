# V43.1: the case study page, from the start to now on one time line
import sys, os
sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
here = os.path.dirname(os.path.abspath(__file__))
js = open(os.path.join(here, "p31_case_v43.js"), encoding="utf-8").read()
P = "/home/claude/assessment-tracker/src/parts/"
# 1. the new functions, before the charts
rp("d_app.js", "function caseCharts(p, F){\n", js + "function caseCharts(p, F){\n")
# 2. the page: band, time line, summary for governors, then each subject beside the levels chart
s = open(P + "d_app.js", encoding="utf-8").read()
a = s.index("  const delta = function(a, b, good, unit){ if(a == null || b == null) return '';")
b0 = s.index("GCSE grades are shown as their level equivalent on the chart.</p>';\n", a)
b = b0 + len("GCSE grades are shown as their level equivalent on the chart.</p>';\n")
old = s[a:b]
assert old.count("caseGovernorHtml(p, F, cs, notes) +") == 1
new = """  let h = pctxMissingNote() +
    '<div class="casehdr"><h2 class="casename">' + esc(name) + '</h2><div class="chips">' + (p.year !== "" ? '<span class="chip">Year ' + esc(p.year) + '</span>' : '') +
      (p.startDate ? '<span class="chip">At ' + esc(schoolShort()) + ' ' + esc(timeAtSchool(p)) + '</span>' : '') + (p.pathway ? pathwayTag(p.pathway) : '') + '</div><span class="spacer"></span>' +
      '<label class="fld noprint">Case study from<input type="date" data-case-from="' + esc(p.id) + '" value="' + esc(from) + '"></label></div>' +
    '<p class="printonly">Case study from ' + esc(fmtDate(from)) + ' · printed ' + esc(fmtDate(todayIso())) + '</p>' +
    /* V43.1: the case in one line with four numbers, everything on one time line, then what the figures say */
    caseBandHtml(p, F, notes) + caseTimelineHtml(p, F, notes) + caseGovernorHtml(p, F, cs, notes);
  if(F.subs.length) h += '<section class="povcard csubs"><h2>Each subject, from the start to now</h2><p class="povsubh">Steps and levels a year count levels only. A step is a third of a level (E, D, S).</p>' +
    '<div class="csubgrid"><div class="tablewrap"><table class="compact"><thead><tr><th>Subject</th><th>At the start</th><th>Now</th><th class="num">Steps</th><th class="num">Levels a year</th></tr></thead><tbody>' +
    F.subs.map(function(x){ return '<tr><td>' + esc(x.su.name) + '</td><td>' + esc(x.a.label) + (x.aNote ? ' <span class="muted small">(' + x.aNote + ')</span>' : '') + '</td><td><strong>' + esc(x.z.label) + '</strong> <span class="muted small">' + esc(fmtDate(x.z.date)) + '</span></td>' +
      '<td class="num">' + (x.steps == null ? '<span class="muted" title="GCSE grades only: steps are counted on levels">GCSE</span>' : (x.steps > 0 ? '<span class="tag t-above">+' + x.steps + '</span>' : (x.steps < 0 ? '<span class="tag t-concern">' + x.steps + '</span>' : '0'))) + '</td><td class="num">' + (x.pace != null ? (Math.round(x.pace * 100) / 100) : '<span class="muted">–</span>') + '</td></tr>'; }).join("") +
    '</tbody></table></div>' +
    chartCard({id:"case_lv", title:"Levels over time", sub:"Each subject at each data drop." +
      (F.subs.some(function(x){ return x.ser.some(function(s){ return isGradeResult(s.r); }); }) ? " Circles are levels; triangles are GCSE grades, on the GCSE scale on the right." : "") +
      (from ? " Grey line: case study start." : ""), height:300}) + '</div></section>';
"""
s = s[:a] + new + s[b:]
open(P + "d_app.js", "w", encoding="utf-8").write(s)
# 3. attendance and RPIs are on the time line now: no separate charts
s = open(P + "d_app.js", encoding="utf-8").read()
a = s.index("  if(F.att.length){\n    const pts = F.att.map(function(x){ return {x:dateMs(x.d), y:x.r.num, l:pctxShortTerm(x.r) + \": \" + pctxPct(x.r.num)}; });")
b = s.index("  if(F.subs.length){\n    const pal = [\"--brand\"", a)
s = s[:a] + s[b:]
open(P + "d_app.js", "w", encoding="utf-8").write(s)
# 4. the dated updates keep their list, under a plainer heading
rp("d_app.js", """  h += '<h3 style="margin-top:22px">Timeline</h3>' +""", """  h += '<h3 style="margin-top:22px">Updates</h3>' +""")
# 5. the summary for governors: what the figures say beside the questions governors may ask
rp("d_app.js", """  return '<div class="govsum"><h3>Summary for governors</h3><p class="govhead">' + esc(head) + '</p>' +
    (I.find.length ? '<ul class="govlist">' + I.find.map(function(f){ return '<li><span class="gi g-' + f.t + '" aria-hidden="true">' + icon[f.t] + '</span><span><strong>' + esc(f.h) + '.</strong> ' + esc(f.x) + '</span></li>'; }).join("") + '</ul>' : '') +
    '<details open class="mt"><summary><strong>Questions governors may ask</strong></summary><dl class="govqa">' + I.qa.map(function(x){ return '<dt>' + esc(x.q) + '</dt><dd>' + esc(x.a) + '</dd>'; }).join("") + '</dl></details>' +
    (I.gaps.length ? '<details class="mt noprint"' + (I.gaps.length <= 3 ? ' open' : '') + '><summary><strong>Gaps in the evidence</strong> <span class="muted small">(' + I.gaps.length + ')</span></summary><ul class="small">' + I.gaps.map(function(g){ return '<li>' + esc(g) + '</li>'; }).join("") + '</ul></details>' : '') +
    '<p class="hint" style="margin:8px 0 0">Worked out from the tracker’s figures. The story below gives the context only people can.</p></div>';""",
"""  return '<section class="povcard govsum"><h3>Summary for governors</h3><div class="govcols"><div><p class="govhead">' + esc(head) + '</p>' +
    (I.find.length ? '<ul class="govlist">' + I.find.map(function(f){ return '<li><span class="gi g-' + f.t + '" aria-hidden="true">' + icon[f.t] + '</span><span><strong>' + esc(f.h) + '.</strong> ' + esc(f.x) + '</span></li>'; }).join("") + '</ul>' : '') + '</div><div>' +
    '<details open class="govqabox"><summary><strong>Questions governors may ask</strong></summary><dl class="govqa">' + I.qa.map(function(x){ return '<dt>' + esc(x.q) + '</dt><dd>' + esc(x.a) + '</dd>'; }).join("") + '</dl></details>' +
    (I.gaps.length ? '<details class="mt noprint"' + (I.gaps.length <= 3 ? ' open' : '') + '><summary><strong>Gaps in the evidence</strong> <span class="muted small">(' + I.gaps.length + ')</span></summary><ul class="small">' + I.gaps.map(function(g){ return '<li>' + esc(g) + '</li>'; }).join("") + '</ul></details>' : '') +
    '</div></div><p class="hint" style="margin:10px 0 0">Worked out from the tracker’s figures. The story below gives the context only people can.</p></section>';""")
# 6. styles
rp("a_head_css.html", ".povwhy{font-size:12.5px;line-height:1.5;color:var(--ink-soft);margin:0}",
""".povwhy{font-size:12.5px;line-height:1.5;color:var(--ink-soft);margin:0}
/* V43.1: the case study */
.povks .pov-good{color:var(--secure)}.povks .pov-bad{color:var(--concern)}
.povks2{display:block;font-size:11.5px;line-height:1.35;color:var(--ink-faint);margin-top:2px}
.povkw{font-size:19px;line-height:1.3;display:inline-block;margin:6px 0 4px}
.cband{margin-top:12px}
.ctlcard{margin:0 0 16px}
.ctlwrap{overflow-x:auto;margin:6px 0 0}
.ctl{display:block;width:100%;min-width:760px;height:auto;font-family:inherit}
.ctl .ctl-before{fill:var(--ink);opacity:.045}
.ctl .ctl-sep,.ctl .ctl-axline{stroke:var(--line);stroke-width:1}
.ctl .ctl-lab{font-size:12.5px;font-weight:650;fill:var(--ink)}
.ctl .ctl-sub{font-size:11px;fill:var(--ink-faint)}
.ctl .ctl-tag{font-size:11px;font-weight:600;fill:var(--ink-soft)}
.ctl .ctl-start{stroke:var(--ink-soft);stroke-width:1.5}
.ctl .ctl-evline{stroke:var(--ink-faint);stroke-width:1;stroke-dasharray:2 3;opacity:.75}
.ctl .ctl-ev circle{fill:var(--panel);stroke-width:2.2;stroke:var(--brand)}
.ctl .ctl-ev text{font-size:10.5px;font-weight:700;fill:var(--ink);text-anchor:middle}
.ctl .ctl-ev-aaa circle{stroke:var(--watch-strong)}.ctl .ctl-ev-qual circle{stroke:var(--above-strong)}
.ctl .ctl-ref{stroke:var(--concern);stroke-width:1.2;stroke-dasharray:3 4}
.ctl .ctl-line,.ctl .ctl-lv{fill:none;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}
.ctl .ctl-line{stroke:var(--brand)}.ctl .ctl-lv{stroke:var(--secure-strong)}
.ctl .ctl-line.b,.ctl .ctl-lv.b{stroke:var(--ink-faint);opacity:.5}
.ctl .ctl-dot{fill:var(--brand);stroke:var(--panel);stroke-width:1.5}
.ctl .ctl-lvdot{fill:var(--secure-strong);stroke:var(--panel);stroke-width:1.5}
.ctl .ctl-dot.b,.ctl .ctl-lvdot.b{fill:var(--ink-faint)}
.ctl .ctl-bar{fill:var(--watch-strong)}.ctl .ctl-bar.b{fill:var(--ink-faint);opacity:.45}
.ctl .ctl-barlab{font-size:10.5px;fill:var(--ink-soft);text-anchor:middle}
.ctl .ctl-zero{stroke:var(--ink-faint);stroke-width:1;opacity:.45}
.ctl .ctl-exp{stroke:var(--ink-faint);stroke-width:1.5;stroke-dasharray:4 4}
.ctl .ctl-val{font-size:13px;font-weight:700;fill:var(--ink)}
.ctl .ctl-axis{font-size:11px;fill:var(--ink-faint);text-anchor:middle}
.ctl .ctl-tick{stroke:var(--ink-faint);opacity:.6}
.ctlkey{list-style:none;margin:12px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:6px 20px;font-size:12.5px;line-height:1.45}
.ctlkey li{display:flex;gap:8px;align-items:flex-start}
.ctlk{flex:0 0 20px;height:20px;border-radius:50%;border:2px solid var(--brand);display:inline-flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;box-sizing:border-box}
.ctlk.ctl-ev-aaa{border-color:var(--watch-strong)}.ctlk.ctl-ev-qual{border-color:var(--above-strong)}
.ctlfig{margin-top:10px}.ctlfigs{display:flex;flex-wrap:wrap;gap:22px;margin-top:8px;align-items:flex-start}.ctlfigs table{width:auto}
.ctlfigs caption{text-align:left;font-weight:650;font-size:12.5px;padding:0 0 4px}
.govsum.povcard{margin:0 0 16px;padding:16px 18px}
.govsum.povcard h3{font-size:15px;font-weight:650;margin:0 0 10px}
.govcols{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:28px;align-items:start}
.govcols .govqabox>summary{margin-bottom:2px}
.csubs{margin:0 0 16px}
.csubgrid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:20px;align-items:start}
.csubgrid .chartcard{border:0;padding:0;background:none;margin:0}
@media(max-width:1100px){.csubgrid,.govcols{grid-template-columns:1fr}}
@media print{.ctl{min-width:0}.ctlcard,.govsum,.cband{break-inside:avoid}.govcols{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}}""")
print("p31 applied")
