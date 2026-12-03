import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
C = "a_head_css.html"
BLOCK = open("/home/claude/work/patches/p19_triangulation.js", encoding="utf-8").read()

rp(F, 'const APP_BUILD = "42.10";', 'const APP_BUILD = "42.11";')
rp(F, """/* ===== CHANGELOG =====
   V42.10""", """/* ===== CHANGELOG =====
   V42.11
   - The top of the pupil profile (SLT): attendance now with its trend since the first figure, RPIs
     this year against the same terms last year (with a trend line), and summative tests. Under them, "What the data says together": attendance with progress,
     attendance with RPIs against last year, tests against levels, and AAA pathway fit, as patterns
     to discuss, not causes.
   - Governors report: "Attendance, RPIs and progress together": pupils grouped by attendance this
     year, with the share of subjects on track, RPIs and the first test's share secure in each group,
     what the figures say, and a commentary box.
   V42.10""")
rp(F, '''/* ----- Pupils: everyone at a glance ----- */''', BLOCK + '''/* ----- Pupils: everyone at a glance ----- */''')
rp(F, '''  /* curriculum first: it is what most people open a profile for */''', '''  /* V42.11: attendance, RPIs, progress and tests at a glance, and the patterns across them */
  html += profileGlanceHtml(p);

  /* curriculum first: it is what most people open a profile for */''')
rp(F, '''  /* pupils compared by AAA pathway */
  const CMP = govCompare(PR, dp, C, asms);''', '''  /* V42.11: attendance, RPIs and progress together */
  h += govTriHtml(govTri(dp, pupils, C, asms), C, comm, dp);

  /* pupils compared by AAA pathway */
  const CMP = govCompare(PR, dp, C, asms);''')
rp(C, '''.govcmp th{white-space:normal;vertical-align:bottom}''', '''.govcmp th{white-space:normal;vertical-align:bottom}
.govtri th{white-space:normal;vertical-align:bottom}
.triwrap{margin:4px 0 18px}
.trigrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.tritile{border:1px solid var(--line);border-top:3px solid var(--line-strong);border-radius:var(--r-lg);padding:10px 12px;background:var(--panel)}
.tritile.tri-secure{border-top-color:var(--secure)}
.tritile.tri-watch{border-top-color:var(--watch)}
.tritile.tri-concern{border-top-color:var(--concern)}
.tril{font-size:12px;color:var(--ink-soft)}
.trin{font-size:22px;font-weight:600;display:flex;align-items:center;gap:10px;margin:2px 0}
.trispark{color:var(--ink-soft);display:inline-flex}
.tris{font-size:12px;color:var(--ink-soft);line-height:1.4}
.tripat{margin-top:10px;border:1px solid var(--line);border-radius:var(--r-lg);padding:10px 14px;background:var(--panel)}
.tripath{font-weight:600;margin-bottom:4px}
.tripat ul{margin:0;padding-left:18px}
.tripat li{margin:3px 0;line-height:1.45}
.tripat li.tri-concern::marker{color:var(--concern)}
.tripat li.tri-watch::marker{color:var(--watch)}
.tripat li.tri-good::marker{color:var(--secure)}
@media print{.tritile,.tripat{break-inside:avoid}}''')
print("p19 applied")
