import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.9";', 'const APP_BUILD = "42.10";')
rp(F, """/* ===== CHANGELOG =====
   V42.9""", """/* ===== CHANGELOG =====
   V42.10
   - GCSE sign-offs as soon as a pupil is on GCSE in a subject (Year 10 on, or marked early on their
     profile). A framework's GCSE criteria (Level 10 and Level 11 from EfL, or any level whose
     equivalence says GCSE criteria) now give that pupil's next steps, on their profile, in the class
     Next steps view and its export, in place of the pre-GCSE levels. The profile shows their grade
     now, how many GCSE criteria statements are secure (by level), and where they got to before GCSE.
     The sign-off grid opens on the GCSE criteria level for a class of GCSE pupils.
   V42.9""")

# the GCSE criteria inside a framework, and next steps from them for a pupil on GCSE
rp(F, """function fwNextSteps(pid, fw, n){
  const sg = fwSuggest(pid, fw, null);""", """/* V42.10: GCSE criteria inside a framework: Level 10 and 11 from EfL (or any level whose equivalence
   says GCSE criteria) that don't count as a level or grade. A pupil on GCSE in the subject works on these. */
function fwCritLevels(fw){
  return ((fw && fw.levels) || []).filter(function(l){ return !l.map && fwLive(l).length && (/GCSE criteria/i.test(l.equiv || "") || /^Level\\s*1[01]\\b/i.test(l.name || "")); });
}
function fwOnCrit(p, fw){ return !!(p && fw && fw.subjectId && fwCritLevels(fw).length && fwOnGcse(p, fw.subjectId)); }
function fwCritSteps(pid, fw, n){
  const st = fwCritLevels(fw).map(function(l){ return {L:l, s:fwLevelStats(pid, fw, l, null)}; });
  const at = st.filter(function(x){ return fwBand(x.s) !== "S"; })[0] || st[st.length - 1];
  const keys = fwKeyList(at.L);
  return {sg:fwSuggest(pid, fw, null), L:at.L,
          gc:{levels:st, secure:st.reduce(function(a, x){ return a + x.s.secure; }, 0), n:st.reduce(function(a, x){ return a + x.s.n; }, 0)},
          steps:keys.filter(function(s){ const m = fwGet(pid, fw.id, s.id); return !m || m.s < 3; }).slice(0, n || 3),
          recheck:keys.filter(function(s){ return fwStale(fwGet(pid, fw.id, s.id)); }).slice(0, 3)};
}
function fwCritLine(x){ return "GCSE criteria: " + x.gc.secure + " of " + x.gc.n + " secure"; }
function fwNextSteps(pid, fw, n){
  if(fwOnCrit(fwPupil(pid), fw)) return fwCritSteps(pid, fw, n);
  const sg = fwSuggest(pid, fw, null);""")

# the pupil profile: a GCSE pupil's row in a framework with GCSE criteria
rp(F, """  const normal = function(f){
    const x = fwNextSteps(p.id, f, 3);
    return '<tr><td>' + esc(f.name) + '</td><td>' + fwSuggestCellHtml(x) + '</td>' +""", """  const crit = function(f, x){
    const gj = gcseJudge(p.id, f.subjectId, curIndex());
    const now = gj.actual ? 'Exam result <strong>' + esc(gj.actual.value) + '</strong>' : (gj.pred ? 'Grade <strong>' + esc(gj.pred.value) + '</strong> now' : '<strong>On GCSE</strong>');
    const per = x.gc.levels.map(function(y){ return esc(y.L.name) + ': ' + y.s.secure + ' of ' + y.s.n; }).join(' · ');
    return '<tr data-fwcrit="' + esc(f.id) + '"><td>' + esc(f.name) + '</td><td>' + now + '<div class="small">' + esc(fwCritLine(x)) + '</div><div class="muted small">' + per + '</div>' +
      '<div class="muted small">' + (x.sg && !x.sg.none ? 'Reached ' + esc(x.sg.value) + ' before GCSE' : 'Before GCSE: no level yet') + '</div></td>' +
      '<td>' + (x.steps.length ? '<div class="muted small">Next in ' + esc(x.L.name) + ' (GCSE criteria):</div><ul class="fwul">' + x.steps.map(fwStepLi).join("") + '</ul>' : '<span class="muted">All GCSE criteria key statements are secure.</span>') + '</td></tr>';
  };
  const normal = function(f){
    const x = fwNextSteps(p.id, f, 3);
    if(x.gc) return crit(f, x);
    return '<tr><td>' + esc(f.name) + '</td><td>' + fwSuggestCellHtml(x) + '</td>' +""")
rp(F, """  const movedNoGcse = function(f){
    const x = fwNextSteps(p.id, f, 3), gj = gcseJudge(p.id, f.subjectId, curIndex());""", """  const movedNoGcse = function(f){
    const x = fwNextSteps(p.id, f, 3), gj = gcseJudge(p.id, f.subjectId, curIndex());
    if(x.gc) return crit(f, x);""")

# the class Next steps view and its export
rp(F, """      const x = fwNextSteps(p.id, fw, 3);
      const g = fwStage(fw) === "cur" && fw.subjectId && fwOnGcse(p, fw.subjectId) ? fwGcseFwFor(p, fw.subjectId) : null;""", """      const x = fwNextSteps(p.id, fw, 3);
      if(x.gc) return '<tr data-fwcrit="' + esc(p.id) + '"><td>' + esc(p.name) + '</td><td>' + esc(p.year) + '</td><td><strong>GCSE</strong><div class="muted small">' + esc(x.gc.secure + ' of ' + x.gc.n + ' criteria secure') + (x.sg && !x.sg.none ? ' · reached ' + esc(x.sg.value) + ' before' : '') + '</div></td>' +
        '<td>' + (x.steps.length ? '<div class="muted small">Next in ' + esc(x.L.name) + ' (GCSE criteria):</div><ul class="fwul">' + x.steps.map(fwStepLi).join("") + '</ul>' : '<span class="muted">All GCSE criteria key statements secure.</span>') +
        (x.recheck.length ? '<div class="small muted">Re-check: ' + x.recheck.map(function(s){ return esc(s.text.slice(0, 70)); }).join("; ") + '</div>' : '') + '</td></tr>';
      const g = fwStage(fw) === "cur" && fw.subjectId && fwOnGcse(p, fw.subjectId) ? fwGcseFwFor(p, fw.subjectId) : null;""")
rp(F, """        nx.push([p.name, p.year, x.sg ? (x.sg.none ? x.sg.text : x.sg.value) : "", x.L ? x.L.name : "", x.steps.map(function(s){ return "• " + s.text; }).join("\\n")]); });""",
      """        nx.push([p.name, p.year, x.gc ? fwCritLine(x) : (x.sg ? (x.sg.none ? x.sg.text : x.sg.value) : ""), x.L ? x.L.name + (x.gc ? " (GCSE criteria)" : "") : "", x.steps.map(function(s){ return "• " + s.text; }).join("\\n")]); });""")

# the sign-off grid opens where the class is working: GCSE pupils count for their GCSE criteria level
rp(F, """    pupils.forEach(function(p){ const sg = fwSuggest(p.id, fw, null); if(sg && !sg.none) votes[sg.level.id] = (votes[sg.level.id] || 0) + 1; });""",
      """    pupils.forEach(function(p){
      if(fwOnCrit(p, fw)){ const c = fwCritSteps(p.id, fw, 1); votes[c.L.id] = (votes[c.L.id] || 0) + 1; return; }
      const sg = fwSuggest(p.id, fw, null); if(sg && !sg.none) votes[sg.level.id] = (votes[sg.level.id] || 0) + 1; });""")
# the curriculum ticks view (pupil viewer, staff class view): a GCSE pupil's GCSE criteria level
rp(F, """  const x = fwNextSteps(pid, fw, 0);
  if(x.sg && !x.sg.none && x.sg.level) return x.sg.level;""", """  const x = fwNextSteps(pid, fw, 0);
  if(x.gc) return x.L;
  if(x.sg && !x.sg.none && x.sg.level) return x.sg.level;""")
print("p18 applied")
