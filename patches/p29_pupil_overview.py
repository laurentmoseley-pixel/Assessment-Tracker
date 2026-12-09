import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
rp(F, 'const APP_BUILD = "42.20";', 'const APP_BUILD = "42.21";')
js = open("/home/claude/work/patches/p29_pupil_overview.js", encoding="utf-8").read()
rp(F, """/* ----- the governors report: the same across the school, by attendance band ----- */""",
      js + """/* ----- the governors report: the same across the school, by attendance band ----- */""")
rp(F, """  /* V42.11: attendance, RPIs, progress and tests at a glance, and the patterns across them */
  html += profileGlanceHtml(p);""", """  /* V42.21: the overview: the written story, four numbers, every subject's trend, attendance and RPIs */
  html += profileOverviewHtml(p);""")
C = "a_head_css.html"
rp(C, """/* V42.19: the GCSE report on Progress -> Qualifications */""", """/* V42.21: the pupil overview */
.pov{margin:4px 0 8px}
.povtiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}
.povk{background:var(--panel);border:1px solid var(--line);border-top:3px solid var(--line-strong);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.povk-good{border-top-color:var(--secure-strong)}.povk-bad{border-top-color:var(--concern-strong)}
.povkl{font-size:12px;color:var(--ink-soft)}.povkn{font-size:22px;font-weight:600;line-height:1.25}.povkn small{font-size:13px;font-weight:500;color:var(--ink-soft)}.povks{font-size:12px;color:var(--ink-soft)}
.povstory{list-style:none;margin:0 0 14px;padding:8px 14px;border-left:3px solid var(--brand);background:var(--panel);border-radius:0 10px 10px 0}
.povstory li{margin:3px 0;line-height:1.5}.povstory li > span{display:inline-block;width:16px;font-size:11px}
.povup{color:var(--secure-strong)}.povdown{color:var(--concern-strong)}.povdot{color:var(--ink-faint)}
.povgrid{display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:20px;align-items:start}
.povrow{display:grid;grid-template-columns:minmax(110px,170px) 150px 52px auto;gap:12px;align-items:center;padding:4px 0;border-top:1px solid var(--line-soft);font-size:13px}
.povhead{border-top:0;font-size:12px;color:var(--ink-soft)}
.povspark{width:150px;height:26px;display:block}
.povexp{stroke:var(--ink-faint);stroke-width:1.5;stroke-dasharray:3 3}
.povnow{font-size:14px}
.povrail{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.povrl{font-size:12px;color:var(--ink-soft);margin:10px 0 4px}.povrl:first-child{margin-top:0}
.povbars{width:100%;height:auto;display:block}.povbar{fill:var(--line-strong)}.povbarnow{fill:var(--brand)}.povbart{font-size:10px;fill:var(--ink-soft)}
.povtests .tag{margin:0 4px 4px 0}
.povdetail{margin:18px 0 6px;font-size:16px}
@media(max-width:900px){.povtiles{grid-template-columns:repeat(2,minmax(0,1fr))}.povgrid{grid-template-columns:1fr}.povrow{grid-template-columns:100px 1fr 44px auto}}
@media print{.povgrid{grid-template-columns:minmax(0,1fr) 190px}}
/* V42.19: the GCSE report on Progress -> Qualifications */""")
print("ok")
