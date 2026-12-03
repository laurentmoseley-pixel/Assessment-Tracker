/* ----- V42.13: coverage frameworks (PSHE / RSHE): taught or not, in the order of the ages they're for -----
   A framework of kind "coverage" makes its subject a coverage subject: no levels, no on-track judgement,
   nothing missing on the Levels pages. Its levels are age bands ("Ages 11-14", "Age 9", "Year 7", "KS3",
   "Primary"); a pupil is due a band's statements from the school age it starts at (their age on 31 August),
   and they're overdue once the pupil is past it. Signing off is one tap: Taught. */
const FW_TAUGHT = {v:3, k:"T", label:"Taught", cls:"fw3"};
const COV_KS = {eyfs:[4, 5], ks1:[5, 7], ks2:[7, 11], ks3:[11, 14], ks4:[14, 16], ks5:[16, 19], post16:[16, 19], primary:[5, 11], secondary:[11, 16]};
function fwIsCov(f){ return !!f && f.kind === "coverage"; }
function fwStatusesFor(fw){ return fwIsCov(fw) ? [FW_TAUGHT] : FW_STATUS; }
function subjIsCov(su){
  if(!su) return false;
  return memoGet("sucov", su.id, function(){ return frameworks().some(function(f){ return f.active !== false && f.subjectId === su.id && fwIsCov(f); }); });
}
function isLevelSubjT(s){ return !!(s && s.active) && !subjIsCov(s); }
function isLevelSubjNF(s){ return !!s && s.active !== false && !subjIsCov(s); }
function takesLevels(p, su, ay){ return takesSubject(p, su, ay) && !subjIsCov(su); }
/* the school ages a coverage level is for: from the age it starts at, until the age by which it should be taught */
function fwCovBand(L){
  const t = String((L && L.name) || "") + " " + String((L && L.equiv) || "");
  let m = /\bages?\s*(\d{1,2})\s*(?:-|–|—|to)\s*(\d{1,2})/i.exec(t) || /\b(\d{1,2})\s*(?:-|–|—|to)\s*(\d{1,2})\s*(?:years?|yrs?)\b/i.exec(t);
  if(m){ const a = +m[1], b = +m[2]; return {from:a, until:b > a ? b : a + 1}; }
  m = /\bages?\s*(\d{1,2})\s*\+/i.exec(t); if(m) return {from:+m[1], until:99};
  m = /\bages?\s*(\d{1,2})\b/i.exec(t); if(m) return {from:+m[1], until:+m[1] + 1};
  m = /\b(?:years?|yrs?|y)\s*(\d{1,2})\s*(?:-|–|—|to)\s*(?:y(?:ears?|rs?)?\s*)?(\d{1,2})\b/i.exec(t); if(m) return {from:+m[1] + 4, until:+m[2] + 5};
  m = /\b(?:year|yr|y)\s*(\d{1,2})\b/i.exec(t); if(m) return {from:+m[1] + 4, until:+m[1] + 5};
  m = /\b(eyfs|reception|ks\s*[1-5]|key\s*stage\s*[1-5]|primary|secondary|post[\s-]?16)\b/i.exec(t);
  if(m){ let k = m[1].toLowerCase().replace(/key\s*stage\s*/, "ks").replace(/[\s-]+/g, ""); if(k === "reception") k = "eyfs"; if(COV_KS[k]) return {from:COV_KS[k][0], until:COV_KS[k][1]}; }
  return null;
}
/* a pupil's age on 31 August at the start of this school year (from their date of birth, else their year group) */
function covSchoolAge(p){
  if(!p) return null;
  const ay = currentAY(), st = ayStart(ay);
  const dob = String(p.dob || "").slice(0, 10).split("-");
  if(st != null && dob.length === 3 && +dob[0] > 1990) return st - (+dob[0]) - (+dob[1] > 8 ? 1 : 0);
  const yv = String(yearAt(p, ay)), y = parseInt(yv, 10);
  return isNaN(y) ? (/^r/i.test(yv) ? 4 : null) : y + 4;
}
/* levels with statements, youngest first (those without an age come last) */
function fwCovLevels(fw){
  return ((fw && fw.levels) || []).map(function(L, i){ return {L:L, b:fwCovBand(L), i:i}; }).filter(function(x){ return fwLive(x.L).length; })
    .sort(function(a, b){ return ((a.b ? a.b.from : 99) - (b.b ? b.b.from : 99)) || (a.i - b.i); });
}
function fwCovPupil(p, fw){
  const sa = covSchoolAge(p), o = {age:sa, due:0, taught:0, overdue:0, upcoming:0, ahead:0, todo:[], bands:[]};
  fwCovLevels(fw).forEach(function(x){
    const live = fwLive(x.L), b = x.b, due = !b || (sa != null && sa >= b.from), over = !!(b && sa != null && sa >= b.until);
    let t = 0;
    live.forEach(function(s){ const m = fwGet(p.id, fw.id, s.id), ok = !!(m && m.s === 3); if(ok) t++; if(due && !ok) o.todo.push({s:s, L:x.L, over:over}); });
    if(due){ o.due += live.length; o.taught += t; if(over) o.overdue += live.length - t; }
    else { o.upcoming += live.length; o.ahead += t; }
    o.bands.push({L:x.L, b:b, n:live.length, taught:t, due:due, over:over});
  });
  return o;
}
function fwCovSteps(p, fw, n){
  const C = fwCovPupil(p, fw);
  const L = C.todo.length ? C.todo[0].L : (C.bands.filter(function(b){ return b.due; }).pop() || C.bands[0] || {}).L || null;
  return {sg:null, L:L, cov:C, steps:C.todo.slice(0, n || 0).map(function(x){ return x.s; }), recheck:[]};
}
/* the band most of these pupils are in, for where the sign-off grid opens */
function fwCovLevelFor(p, fw){
  const sa = covSchoolAge(p); if(sa == null) return null;
  const hit = fwCovLevels(fw).filter(function(x){ return x.b && sa >= x.b.from && sa < x.b.until; })[0];
  return hit ? hit.L : null;
}
function fwCovCell(C){
  return (C.due ? '<strong>' + C.taught + ' of ' + C.due + '</strong> taught' : '<span class="muted">Nothing due yet</span>') +
    '<div class="muted small">' + (C.age != null ? 'Content up to age ' + C.age : 'No age: add a date of birth or year group') +
    (C.overdue ? ' · <span class="ctxdown">' + C.overdue + ' overdue</span>' : '') + (C.upcoming ? ' · ' + C.upcoming + ' to come' : '') + '</div>';
}
function fwCovTodoHtml(C, n){
  if(!C.todo.length) return C.due ? '<span class="muted">Everything due so far has been taught.</span>' : '<span class="muted">—</span>';
  return '<div class="muted small">Not taught yet, earliest first:</div><ul class="fwul">' + C.todo.slice(0, n).map(function(t){
      return '<li>' + esc(t.s.text) + ' <span class="muted small">' + esc(t.L.name) + (t.over ? ' · <span class="ctxdown">overdue</span>' : '') + '</span>' + fwDescHtml(t.s) + '</li>'; }).join("") + '</ul>' +
    (C.todo.length > n ? '<div class="muted small">and ' + (C.todo.length - n) + ' more</div>' : '');
}
/* Progress → Curriculum statements → Coverage, for a coverage framework */
function fwCovViewHtml(fw, pupils){
  const su = fw.subjectId ? byId(state.subjects || [], fw.subjectId) : null, ay = currentAY();
  const ps = su ? pupils.filter(function(p){ return takesSubject(p, su, ay); }) : pupils;
  const levels = fwCovLevels(fw);
  if(!levels.length) return '<div class="empty">' + esc(fw.name) + ' has no statements yet. Add them with the criteria workbook (Set up → Settings &amp; data → Curriculum frameworks): one row per statement, with its age in the Level column, such as “Ages 11–14” or “Year 7”.</div>';
  const C = {}; ps.forEach(function(p){ C[p.id] = fwCovPupil(p, fw); });
  const noAge = ps.filter(function(p){ return C[p.id].age == null; }).length;
  const due = ps.reduce(function(a, p){ return a + C[p.id].due; }, 0), taught = ps.reduce(function(a, p){ return a + C[p.id].taught; }, 0);
  const over = ps.filter(function(p){ return C[p.id].overdue; });
  const pc = function(a, b){ return b ? Math.round(a / b * 100) : 0; };
  const bar = function(v){ return '<span class="bar covbar" role="img" aria-label="' + v + '% taught"><span class="b-secure" style="width:' + v + '%"></span></span>'; };
  let h = '<div class="stats" style="margin-bottom:12px">' +
    '<div class="stat brand"><div class="n">' + ps.length + '</div><div class="l">Pupils</div></div>' +
    '<div class="stat ' + (pc(taught, due) >= 90 ? 'secure' : (pc(taught, due) >= 70 ? 'watch' : 'concern')) + '"><div class="n">' + pc(taught, due) + '%</div><div class="l">Of what’s due has been taught</div></div>' +
    '<div class="stat ' + (over.length ? 'concern' : 'secure') + '"><div class="n">' + over.length + '</div><div class="l">Pupils with overdue statements</div></div></div>' +
    '<p class="hint">Each pupil is due a band’s statements from the age it starts at (their age on 31 August), and they’re overdue once the pupil is past it. Mark them taught under Enter data → Sign off.' + (noAge ? ' ' + noAge + ' pupil' + (noAge === 1 ? ' has' : 's have') + ' no date of birth or year group, so ' + (noAge === 1 ? 'isn’t' : 'aren’t') + ' counted.' : '') + '</p>';
  h += levels.map(function(x){
    const dueP = ps.filter(function(p){ const sa = C[p.id].age; return !x.b || (sa != null && sa >= x.b.from); });
    const overP = x.b ? dueP.filter(function(p){ return C[p.id].age >= x.b.until; }) : [];
    const rows = fwLive(x.L).map(function(s){
      const t = dueP.filter(function(p){ const m = fwGet(p.id, fw.id, s.id); return m && m.s === 3; }).length;
      const ov = overP.filter(function(p){ const m = fwGet(p.id, fw.id, s.id); return !(m && m.s === 3); }).length;
      return '<tr><td>' + (s.strand ? '<span class="muted small">' + esc(s.strand) + '</span><br>' : '') + esc(s.text) + '</td><td class="num">' + dueP.length + '</td><td class="num">' + t + '</td><td style="min-width:120px">' + bar(pc(t, dueP.length)) + ' <span class="small">' + pc(t, dueP.length) + '%</span></td><td class="num">' + (ov ? '<span class="ctxdown">' + ov + '</span>' : '0') + '</td></tr>';
    }).join("");
    const bt = dueP.reduce(function(a, p){ return a + fwLive(x.L).filter(function(s){ const m = fwGet(p.id, fw.id, s.id); return m && m.s === 3; }).length; }, 0), bn = dueP.length * fwLive(x.L).length;
    return '<details class="panel fwlevel"' + (levels.length <= 3 ? ' open' : '') + '><summary><strong>' + esc(x.L.name) + '</strong> <span class="muted">' + (x.b ? 'from age ' + x.b.from + (x.b.until < 99 ? ', by ' + x.b.until : '') : 'no age set: due for everyone') + ' · ' + dueP.length + ' pupil' + (dueP.length === 1 ? '' : 's') + ' due · ' + pc(bt, bn) + '% taught</span></summary>' +
      '<table class="fwcov"><thead><tr><th style="width:52%">Statement</th><th class="num">Pupils due</th><th class="num">Taught</th><th></th><th class="num" title="Pupils past this band who haven’t been taught it">Overdue</th></tr></thead><tbody>' + rows + '</tbody></table></details>';
  }).join("");
  if(over.length){
    const top = over.slice().sort(function(a, b){ return C[b.id].overdue - C[a.id].overdue; }).slice(0, 12);
    h += '<h3 style="margin:18px 0 6px">Pupils with the most overdue</h3><table class="compact"><thead><tr><th>Pupil</th><th>Year</th><th class="num">Overdue</th><th class="num">Taught of due</th></tr></thead><tbody>' +
      top.map(function(p){ return '<tr><td>' + esc(p.name) + '</td><td>' + esc(String(p.year == null ? "" : p.year)) + '</td><td class="num"><span class="ctxdown">' + C[p.id].overdue + '</span></td><td class="num">' + C[p.id].taught + ' of ' + C[p.id].due + '</td></tr>'; }).join("") + '</tbody></table>';
  }
  return h;
}
/* Set up: make a subject a coverage tracker */
function fwCovNewModal(){
  const subs = (state.subjects || []).filter(function(s){ return s.active !== false && !subjIsCov(s); });
  if(!subs.length){ toast("Every subject is already a coverage subject or switched off."); return; }
  const pshe = subs.filter(function(s){ return /pshe|rshe|\brse\b|relationships/i.test(s.name); })[0];
  openModal({title:"Make a subject a coverage tracker", body:
    '<p>Coverage tracks whether each statement has been <strong>taught</strong>, in the order of the ages it’s for, instead of levels. The subject drops out of levels, progress and on-track figures. Its levels already entered are kept, not deleted.</p>' +
    '<label class="fld">Subject<select id="covSub">' + subs.map(function(s){ return '<option value="' + esc(s.id) + '"' + (pshe && s.id === pshe.id ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join("") + '</select></label>' +
    '<label class="chk" style="display:flex;gap:8px;margin:10px 0 0"><input type="checkbox" id="covOff"> Switch off the subject’s other curriculum frameworks (their sign-offs are kept)</label>' +
    '<p class="hint" style="margin-top:10px">This makes an empty framework with age bands from Key Stage 1 to Post-16. Add the statements with the criteria workbook, putting each one’s age in the Level column (“Ages 11–14”, “Age 9”, “Year 7” or “KS3” all work).</p>',
    buttons:[["Cancel", null, "ghost"], ["Make it coverage", function(){
      const su = byId(state.subjects || [], document.getElementById("covSub").value); if(!su) return;
      const taken = {}; frameworks().forEach(function(f){ taken[f.id] = true; (f.levels || []).forEach(function(L){ taken[L.id] = true; }); });
      const bands = ["Key Stage 1 (ages 5–7)", "Key Stage 2 (ages 7–11)", "Key Stage 3 (ages 11–14)", "Key Stage 4 (ages 14–16)", "Post-16 (ages 16–18)"];
      if(document.getElementById("covOff").checked) frameworks().forEach(function(f){ if(f.subjectId === su.id) f.active = false; });
      state.frameworks = state.frameworks || [];
      state.frameworks.push({id:fwNewId("fw", taken), name:su.name + " coverage", subjectId:su.id, kind:"coverage", version:"1", active:true,
        levels:bands.map(function(n){ return {id:fwNewId("lv", taken), name:n, map:"", equiv:"", statements:[]}; })});
      calcRev++; markDirty(); markOthersStale(); renderPage(activeTab); renderShell();
      toast(su.name + " is now a coverage subject.");
    }, ""]]});
}
document.addEventListener("click", function(e){
  const b = e.target && e.target.closest && e.target.closest("[data-fwcov-new]");
  if(!b) return;
  e.preventDefault(); fwCovNewModal();
});
