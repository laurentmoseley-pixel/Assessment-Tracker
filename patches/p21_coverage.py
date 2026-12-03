import sys, re; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
C = "a_head_css.html"
P = "/home/claude/work/src/parts/"
BLOCK = open("/home/claude/work/patches/p21_coverage.js", encoding="utf-8").read()

rp(F, 'const APP_BUILD = "42.12";', 'const APP_BUILD = "42.13";')
rp(F, """/* ===== CHANGELOG =====
   V42.12""", """/* ===== CHANGELOG =====
   V42.13
   - Coverage subjects (PSHE / RSHE): a framework of the new kind "Coverage (taught or not, by age)"
     makes its subject a coverage subject. It leaves levels, progress and on-track figures, and the
     Levels pages; levels already entered are kept. Its levels are age bands ("Ages 11-14", "Age 9",
     "Year 7", "KS3", "Primary"): a pupil is due a band from the age it starts at (their age on
     31 August) and overdue once past it. Sign off is one tap, Taught. The profile and Next steps
     show taught of due, overdue and what's next, earliest first; Progress -> Curriculum statements
     -> Coverage shows each statement's coverage by band, and the pupils with most overdue.
   - Set up -> Settings & data -> Curriculum frameworks: Make a subject a coverage tracker.
   V42.12""")

rp(F, '''const FW_KINDS = {levels:"Levelled subject", exam:"Exam course (GCSE / Entry Level)", qual:"Qualification or award (no level)", outcomes:"Outcomes (no levels)"};''',
      '''const FW_KINDS = {levels:"Levelled subject", exam:"Exam course (GCSE / Entry Level)", qual:"Qualification or award (no level)", outcomes:"Outcomes (no levels)", coverage:"Coverage (taught or not, by age)"};''')
rp(F, '''  if(kind === "qual" || kind === "outcomes") return "";''', '''  if(kind === "qual" || kind === "outcomes" || kind === "coverage") return "";''')
rp(F, '''      const kind = /outcome/i.test(kt) ? "outcomes" :''', '''      const kind = /coverage|taught/i.test(kt) ? "coverage" : /outcome/i.test(kt) ? "outcomes" :''')
rp(F, '''(f.kind === "qual" || f.kind === "outcomes" ? ' disabled' : '')''', '''(f.kind === "qual" || f.kind === "outcomes" || f.kind === "coverage" ? ' disabled' : '')''')

# the code
rp(F, '''function fwStatusOf(m){ return m ? FW_STATUS[m.s] : null; }''', BLOCK + '''function fwStatusOf(m, fw){ return m ? (fwIsCov(fw) && m.s === 3 ? FW_TAUGHT : FW_STATUS[m.s]) : null; }''')

# sign-off: one tap, Taught
rp(F, '''  const m = fwGet(pid, fw.id, s.id), st = fwStatusOf(m), stale = fwStale(m);
  const tip = st ? st.label + (m.d ? " · " + fmtDate(m.d) : "") + (m.b ? " · " + m.b : "") + (stale ? " · signed off a while ago, worth a re-check" : "") + (m.n ? " · " + m.n : "") : "Not assessed yet";''',
      '''  const m = fwGet(pid, fw.id, s.id), st = fwStatusOf(m, fw), stale = !fwIsCov(fw) && fwStale(m);
  const tip = st ? st.label + (m.d ? " · " + fmtDate(m.d) : "") + (m.b ? " · " + m.b : "") + (stale ? " · signed off a while ago, worth a re-check" : "") + (m.n ? " · " + m.n : "") : (fwIsCov(fw) ? "Not taught yet" : "Not assessed yet");''')
rp(F, '''  const i = FW_CYCLE.indexOf(m ? m.s : null), next = FW_CYCLE[(i + 1) % FW_CYCLE.length];''',
      '''  const cyc = fwIsCov(fw) ? [null, 3] : FW_CYCLE, i = cyc.indexOf(m ? m.s : null), next = cyc[(i + 1) % cyc.length];''')
src = open(P + F, encoding="utf-8").read()
def in_func(name, fn):
    global src
    i = src.index("\nfunction " + name + "(")
    j = src.index("\nfunction ", i + 10)
    body = src[i:j]
    nb, n = fn(body)
    src = src[:i] + nb + src[j:]
    return n
def subst(pairs):
    def f(body):
        n = 0
        for a, b in pairs:
            n += body.count(a); body = body.replace(a, b)
        return body, n
    return f
# status lists where a coverage framework says Taught
for name in ["cvBar", "cvGridHtml", "cvTicksHtml", "fwNoteModal", "fwBulkModal", "fwAllModal"]:
    n = in_func(name, subst([("FW_STATUS.", "fwStatusesFor(fw).")]))
    assert n >= 1, name
for name in ["cvGridHtml", "cvTicksHtml"]:
    in_func(name, subst([("fwStatusOf(m)", "fwStatusOf(m, fw)")]))
# coverage subjects leave levels, progress and on-track figures
LEVEL_FUNCS = ["caseFacts", "casePace", "govProg", "govPupilFacts", "triFacts", "govTri", "pupilMetrics__raw", "exportDropCsv", "exportMetricsCsv",
               "exportTemplate", "renderDashRms", "drawGlance", "renderRms", "exportRmsCsv", "pupilCurStats", "rateAround", "renderCurriculum", "renderCurEntry",
               "summativeConflicts", "profileCurriculumHtml", "curConcerns", "drawHomeHero", "renderEntryProg"]
pairs = [("filter(function(s){ return s.active; })", "filter(isLevelSubjT)"), ("filter(function(s){return s.active;})", "filter(isLevelSubjT)"),
         ("filter(function(s){ return s.active !== false; })", "filter(isLevelSubjNF)"), ("if(!su.active) return;", "if(!isLevelSubjT(su)) return;"),
         ("su.active === false", "!isLevelSubjNF(su)")]
for name in LEVEL_FUNCS:
    n = in_func(name, subst(pairs))
    assert n >= 1, "no subject list in " + name
for name in ["openPupilCard", "exportDropCsv", "renderStaffArea", "renderCurEntry", "entryProgress", "renderEntryProg"]:
    n = in_func(name, subst([("takesSubject(", "takesLevels(")]))
    assert n >= 1, "no takesSubject in " + name
open(P + F, "w", encoding="utf-8").write(src)

rp(F, '''function subjStatus(p, su, idx, uptoDp){
  idx = idx || curIndex();''', '''function subjStatus(p, su, idx, uptoDp){
  idx = idx || curIndex();
  if(subjIsCov(su)) return {st:"none", j:{status:"none"}, g:{status:"none", target:null, pred:null, predDp:null, actual:null}, last:null, ser:[], gc:false, stale:false, ctxDp:null};''')
rp(F, '''function subjectRows(su, uptoDp, idx){
  idx = idx || curIndex();''', '''function subjectRows(su, uptoDp, idx){
  idx = idx || curIndex();
  if(subjIsCov(su)) return [];''')

# next steps, the pupil profile and the class Next steps view
rp(F, '''function fwNextSteps(pid, fw, n){
  if(fwOnCrit(fwPupil(pid), fw)) return fwCritSteps(pid, fw, n);''', '''function fwNextSteps(pid, fw, n){
  if(fwIsCov(fw)) return fwCovSteps(fwPupil(pid) || {id:pid}, fw, n);
  if(fwOnCrit(fwPupil(pid), fw)) return fwCritSteps(pid, fw, n);''')
rp(F, '''  const mine = frameworks().filter(function(f){ const r = fwRow(p.id, f.id); return f.active !== false && r && Object.keys(r.marks).length; });''',
      '''  const mine = frameworks().filter(function(f){
    const r = fwRow(p.id, f.id);
    if(f.active === false) return false;
    if(fwIsCov(f)){ const su = byId(state.subjects || [], f.subjectId); return !!(su && takesSubject(p, su, currentAY()) && fwCovLevels(f).length); }
    return r && Object.keys(r.marks).length; });''')
rp(F, '''  const normal = function(f){
    const x = fwNextSteps(p.id, f, 3);
    if(x.gc) return crit(f, x);''', '''  const normal = function(f){
    const x = fwNextSteps(p.id, f, 3);
    if(x.cov) return '<tr data-fwcov="' + esc(f.id) + '"><td>' + esc(f.name) + '<div class="muted small">Coverage</div></td><td>' + fwCovCell(x.cov) + '</td><td>' + fwCovTodoHtml(x.cov, 3) + '</td></tr>';
    if(x.gc) return crit(f, x);''')
rp(F, '''  const ps = pupils.filter(function(p){ const r = fwRow(p.id, fw.id); return r && Object.keys(r.marks).length; });''',
      '''  const ps = pupils.filter(function(p){ const r = fwRow(p.id, fw.id); if(fwIsCov(fw)){ const su = byId(state.subjects || [], fw.subjectId); return !su || takesSubject(p, su, currentAY()); } return r && Object.keys(r.marks).length; });''')
rp(F, '''(fwSuggests(fw) ? '<th>Statements suggest</th>' : '<th>Working in</th>')''', '''(fwIsCov(fw) ? '<th>Taught</th>' : (fwSuggests(fw) ? '<th>Statements suggest</th>' : '<th>Working in</th>'))''')
rp(F, '''      const x = fwNextSteps(p.id, fw, 3);
      if(x.gc) return''', '''      const x = fwNextSteps(p.id, fw, 3);
      if(x.cov) return '<tr data-fwcov="' + esc(p.id) + '"><td>' + esc(p.name) + '</td><td>' + esc(p.year) + '</td><td>' + fwCovCell(x.cov) + '</td><td>' + fwCovTodoHtml(x.cov, 3) + '</td></tr>';
      if(x.gc) return''')
rp(F, '''  if(fwcSel.view === "cover") host.innerHTML = fwCoverHtml(fw, pupils);''', '''  if(fwcSel.view === "cover") host.innerHTML = fwIsCov(fw) ? fwCovViewHtml(fw, pupils) : fwCoverHtml(fw, pupils);''')
# the sign-off grid opens on the band most of the class is in
rp(F, '''      if(fwOnCrit(p, fw)){ const c = fwCritSteps(p.id, fw, 1); votes[c.L.id] = (votes[c.L.id] || 0) + 1; return; }''',
      '''      if(fwIsCov(fw)){ const cl = fwCovLevelFor(p, fw); if(cl) votes[cl.id] = (votes[cl.id] || 0) + 1; return; }
      if(fwOnCrit(p, fw)){ const c = fwCritSteps(p.id, fw, 1); votes[c.L.id] = (votes[c.L.id] || 0) + 1; return; }''')
# Set up: the button
COVBTN = '''<div class="row noprint" style="margin:0 0 10px;gap:10px;align-items:center"><button class="btn ghost sm" data-fwcov-new="1">Make a subject a coverage tracker</button><span class="hint" style="margin:0">Taught or not, by age, instead of levels: for PSHE and RSHE.</span></div>'''
rp(F, '''  if(!frameworks().length){ host.innerHTML = '<div class="empty">No frameworks yet.''', '''  if(!frameworks().length){ host.innerHTML = \'''' + COVBTN + '''<div class="empty">No frameworks yet.''')
rp(F, '''  host.innerHTML = '<table><thead><tr><th>Framework</th><th>Kind</th>''', '''  host.innerHTML = \'''' + COVBTN + '''<table><thead><tr><th>Framework</th><th>Kind</th>''')

rp(C, '''.govtri th{white-space:normal;vertical-align:bottom}''', '''.govtri th{white-space:normal;vertical-align:bottom}
.bar.covbar{display:inline-flex;width:70px;min-width:70px;height:10px;vertical-align:middle}''')
# the sign-off guide for a coverage framework
rp(F, """  guide.innerHTML = (ENTRY_MODE ? entryInfoHtml() : "") +
    '<strong>Tap a box</strong> to move it on:""", """  if(fwIsCov(fw)) guide.innerHTML = (ENTRY_MODE ? entryInfoHtml() : "") +
    '<strong>Coverage.</strong> Tap a box to mark it <b class="fwk fw3">T</b> Taught; tap again to clear it. The date and your initials are added, and it saves as you go. ' +
    '<em>All</em> marks a statement taught for everyone shown, and <em>Sign off this strand</em> does a whole strand. Each level is an age band: pupils are due it from the age it starts at.';
  else guide.innerHTML = (ENTRY_MODE ? entryInfoHtml() : "") +
    '<strong>Tap a box</strong> to move it on:""")
print("p21 applied")
