import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.17";', 'const APP_BUILD = "42.18";')
rp(F, """/* ===== CHANGELOG =====
   V42.17""", """/* ===== CHANGELOG =====
   V42.18 (SLT tracker only: Staff entry stays at V42.17)
   - Entry progress, and the Levels entered tile on Home: a pupil on a qualification that replaces the
     level (BTEC and so on) counts as entered when their qualification grade for the drop is in. They
     counted as missing, so subjects taught as BTECs showed 0%.
   - Entry progress, By subject and year group: each percentage (and Still to enter in All) opens the
     pupils still to enter, with what they do, their last result and teacher, and a button to enter
     them on Enter levels with "Not yet entered only" ticked.
   V42.17""")

# one test of "entered", used everywhere entry progress is counted
rp(F, """function entryProgress(d, idx, subs){""", """/* V42.18: entered for a drop: a level or GCSE grade, or for a pupil on a qualification that replaces the
   level, their qualification grade at that drop (what the grade box on Enter levels holds) */
function entryDone(idx, p, su, d){
  const qf = qualForSubject(p.id, su.id, d.id);
  if(qf){ const own = qualOwnAt(p.id, qf.q.id, d.id); return !!(own && own.grade); }
  return !!dropRec(idx, p.id, su.id, d.id);
}
function entryProgress(d, idx, subs){""")
rp(F, """      exp++;
      const ok = !!dropRec(idx, p.id, su.id, d.id);
      if(ok) done++;""", """      exp++;
      const ok = entryDone(idx, p, su, d);
      if(ok) done++;""")
rp(F, """      exp++; if(dropRec(idx, p.id, su.id, d.id)) done++; else todo.push(su.name);""",
      """      exp++; if(entryDone(idx, p, su, d)) done++; else todo.push(su.name);""")

# the cells open the pupils still to enter
rp(F, """        return '<tr><td><button class="linkbtn" data-ep-go="' + b.su.id + '">' + esc(b.su.name) + '</button></td><td><div class="epcell">' + bar(b.done, b.exp) + '</div></td>' +
          ylist.map(function(y){ const c = b.years[y]; if(!c) return '<td class="muted">·</td>'; const pc = Math.round(c.done / c.exp * 100);
            return '<td><span class="epchip ' + (pc >= 100 ? "full" : (pc >= 60 ? "mid" : "low")) + '" title="' + c.done + ' of ' + c.exp + '">' + (pc >= 100 ? '✓ ' : '') + pc + '%</span></td>'; }).join("") + '</tr>';""",
"""        const left = b.exp - b.done;
        return '<tr><td><button class="linkbtn" data-ep-go="' + b.su.id + '">' + esc(b.su.name) + '</button></td><td><div class="epcell">' + bar(b.done, b.exp) + '</div>' +
            (left ? '<button class="linkbtn sm noprint" data-ep-miss="' + esc(b.su.id) + '|" title="Who still needs ' + esc(b.su.name) + ' entered">' + left + ' to enter</button>' : '') + '</td>' +
          ylist.map(function(y){ const c = b.years[y]; if(!c) return '<td class="muted">·</td>'; const pc = Math.round(c.done / c.exp * 100);
            const cls = 'epchip ' + (pc >= 100 ? "full" : (pc >= 60 ? "mid" : "low")), txt = (pc >= 100 ? '✓ ' : '') + pc + '%';
            /* V42.18: under 100%, a button that lists who is still to enter */
            return '<td>' + (pc >= 100 ? '<span class="' + cls + '" title="' + c.done + ' of ' + c.exp + '">' + txt + '</span>'
              : '<button class="' + cls + ' epbtn" data-ep-miss="' + esc(b.su.id) + '|' + esc(y) + '" title="' + c.done + ' of ' + c.exp + ' entered: see who is still to enter" aria-label="' + txt + ' of ' + esc(b.su.name) + ' Year ' + esc(y) + ' entered (' + c.done + ' of ' + c.exp + '): show who is still to enter">' + txt + '</button>') + '</td>'; }).join("") + '</tr>';""")
rp(F, """'<div class="panel"><h2>By subject and year group</h2><p class="hint">Each cell: share of pupils in that year with a level or grade for ' + esc(d.name) + '. Click a subject to enter its levels.</p>' +""",
      """'<div class="panel"><h2>By subject and year group</h2><p class="hint">Each cell: share of pupils in that year with a level or grade for ' + esc(d.name) + ' (a qualification grade for pupils on a BTEC or similar). Click a percentage to see who is still to enter, or a subject to enter its levels.</p>' +""")
rp(F, """    const epg = e.target.closest("[data-ep-go]");""", """    const epm = e.target.closest("[data-ep-miss]");
    if(epm){ const k = epm.getAttribute("data-ep-miss").split("|"); showEntryMissing(k[0], k[1] || ""); return; }
    const epg = e.target.closest("[data-ep-go]");""")
rp(F, """/* ---------- Search everything: Ctrl/Cmd+K ---------- */""", """/* V42.18: the pupils still to enter in one subject (and year) for the Entry progress drop */
function entryMissing(sid, year){
  const su = byId(state.subjects || [], sid), d = byId(state.settings.dataPoints, entryProgDrop);
  if(!su || !d) return null;
  const idx = curIndex(), ay = acYearOf(d.date) || currentAY(), gPage = gcsePageSubjects();
  const rows = state.pupils.filter(function(p){
    if(isHidden("ps:" + p.id + "|" + su.id) || !takesLevels(p, su, ay)) return false;
    if(year && String(yearAt(p, ay) || "?") !== String(year)) return false;
    return !entryDone(idx, p, su, d);
  }).map(function(p){
    const qf = qualForSubject(p.id, su.id, d.id);
    let doing, last = "";
    if(qf){ doing = qualShort(qf.q) || qf.q.name; const g = qualPrevGrade(p.id, qf.q.id, d); if(g){ const gd = byId(state.settings.dataPoints, g.dataPointId); last = g.grade + (gd ? " at " + gd.name : ""); } }
    else {
      doing = gPage[su.id] && usesGcse(p, ay, su.id) ? "GCSE" : "Levels";
      const ser = levelSeries(p.id, su.id, idx).filter(function(x){ return x.dp && x.dp.date < d.date; });
      const l = ser.length ? ser[ser.length - 1] : null; if(l) last = resultLabel(l.r) + " at " + l.dp.name;
    }
    const t = staffList().filter(function(s){ return (s.subjects || []).indexOf(su.id) >= 0 && staffTeaches(s, p, su.id); }).map(function(s){ return s.initials || s.name; });
    return {p:p, doing:doing, last:last, teachers:t.join(", ")};
  }).sort(function(a, b){ return yearSortKey(a.p.year) - yearSortKey(b.p.year) || String(a.p.group || "").localeCompare(String(b.p.group || "")) || String(a.p.name).localeCompare(String(b.p.name)); });
  return {su:su, d:d, year:year, rows:rows};
}
function showEntryMissing(sid, year){
  const m = entryMissing(sid, year);
  if(!m) return;
  const title = m.su.name + (m.year ? ", Year " + m.year : "") + ": " + (m.rows.length ? m.rows.length + " still to enter" : "all entered") + " for " + m.d.name;
  openModal({title:title, wide:true,
    body:m.rows.length
      ? '<p class="hint">Click a name to open the profile. Pupils on a BTEC or similar count as entered once their grade for ' + esc(m.d.name) + ' is in.</p>' +
        '<div class="tablewrap"><table><thead><tr><th>Pupil</th><th>Yr</th><th>Group</th><th>Doing</th><th>Last result</th><th>Teacher</th></tr></thead><tbody>' +
        m.rows.map(function(x){ return '<tr><td><button class="linkbtn" data-goto-pupil="' + esc(x.p.id) + '" data-modal-close>' + esc(x.p.name) + '</button></td><td>' + esc(String(yearAt(x.p, acYearOf(m.d.date) || currentAY()))) + '</td><td>' + esc(x.p.group || "") + '</td>' +
          '<td>' + esc(x.doing) + '</td><td>' + (x.last ? esc(x.last) : '<span class="muted">none yet</span>') + '</td><td>' + (x.teachers ? esc(x.teachers) : '<span class="muted">none set</span>') + '</td></tr>'; }).join("") + '</tbody></table></div>'
      : '<div class="warn ok">Everyone has a level or grade for ' + esc(m.d.name) + '.</div>',
    buttons:(m.rows.length ? [["Enter them on Enter levels", function(){ entryMissingGo(m); }, ""]] : []).concat([["Close", null, "ghost"]])});
}
function entryMissingGo(m){
  switchTab("curentry");
  const set = function(id, v){ const el = document.getElementById(id); if(!el) return; if(el.type === "checkbox") el.checked = !!v; else el.value = v; el.dispatchEvent(new Event("change", {bubbles:true})); };
  set("ceMode", "list"); set("ceSubject", m.su.id); set("ceDrop", m.d.id); set("ceGroup", ""); set("ceYear", m.year || ""); set("ceMissing", true);
}

/* ---------- Search everything: Ctrl/Cmd+K ---------- */""")

rp("a_head_css.html", """.epchip.low{color:var(--watch);background:var(--watch-bg);border-color:var(--watch-line)}""",
""".epchip.low{color:var(--watch);background:var(--watch-bg);border-color:var(--watch-line)}
button.epchip.epbtn{font-family:inherit;line-height:inherit;cursor:pointer}
button.epchip.epbtn:hover{filter:brightness(.96);text-decoration:underline}
button.epchip.epbtn:focus-visible{outline:2px solid var(--focus, var(--brand));outline-offset:2px}""")
