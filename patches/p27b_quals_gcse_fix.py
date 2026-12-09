# V42.19 follow-up (applied after p27_quals_gcse.py): under each grade show what its colour is judged
# against (T target / exp expected grade), names and footers on one line, "4/9" in the footer.
import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
rp(F, """  return '<td class="gqc" title="' + words + '"><span aria-hidden="true">' + gqTag(c) + arrow + (c.target ? '<span class="gqt">T ' + esc(c.target.value) + '</span>' : '') + '</span>' + sr + '</td>';""",
      """  /* under the grade: what the colour is judged against (the target, or the grade expected from the baseline) */
  const ref = c.ref === "expected" && c.exp != null ? 'exp ' + esc(c.exp) : (c.target ? 'T ' + esc(c.target.value) : '');
  return '<td class="gqc" title="' + words + '"><span aria-hidden="true">' + gqTag(c) + arrow + (ref ? '<span class="gqt">' + ref + '</span>' : '') + '</span>' + sr + '</td>';""")
rp(F, """  const ref = curCfg().ks4Judge === "target" ? "the target" : "the grade expected from their baseline";
  html += '<p class="hint gqlegend">'""", """  html += '<p class="hint gqlegend">'""")
rp(F, """    ' against ' + ref + (G.prevDp ? ' · ↑↓ since ' + esc(G.prevDp.name) : '') + ' · T target · <em>italic</em>: carried from an earlier drop · (3): last year’s grade</p>';""",
      """    '<br>Under each grade, what it is judged against: <strong>T</strong> the target, <strong>exp</strong> the grade expected from their baseline' + (G.prevDp ? ' · ↑↓ since ' + esc(G.prevDp.name) : '') +
    ' · <em>italic</em>: carried from an earlier drop · (3): last year’s grade, none yet this year</p>';""")
rp(F, """      return '<tr><td><a href="#" data-goto-pupil="' + esc(r.p.id) + '">' + esc(r.p.name) + '</a></td><td>' + esc(yearAt(r.p, G.ay)) + '</td>' +
        cols.map(function(su){ return gqCellTd(r.cells[su.id], su, G); }).join("") +""",
      """      return '<tr><td class="gqname"><a href="#" data-goto-pupil="' + esc(r.p.id) + '">' + esc(r.p.name) + '</a></td><td>' + esc(yearAt(r.p, G.ay)) + '</td>' +
        cols.map(function(su){ return gqCellTd(r.cells[su.id], su, G); }).join("") +""")
rp(F, """'% <span class="muted small">' + B.g4 + ' of ' + B.graded + '</span>'""", """'% <span class="muted small">' + B.g4 + '/' + B.graded + '</span>'""")
rp(F, """'% <span class="muted small">' + G.T.em + ' of ' + G.T.emOf + '</span>'""", """'% <span class="muted small">' + G.T.em + '/' + G.T.emOf + '</span>'""")
C = "a_head_css.html"
rp(C, """.gqtable tfoot td{font-weight:600;border-top:2px solid var(--line-strong)}""",
      """.gqtable tfoot td{font-weight:600;border-top:2px solid var(--line-strong);white-space:nowrap}
.gqtable td.gqname{white-space:nowrap}""")
print("ok")
