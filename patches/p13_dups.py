import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
B = "b_body.html"

rp(F, 'const APP_BUILD = "42.5";', 'const APP_BUILD = "42.6";')
rp(F, """/* ===== CHANGELOG =====
   V42.5""", """/* ===== CHANGELOG =====
   V42.6
   - Curriculum frameworks → Tidy duplicate statements. Finds the same statement twice in a level
     (a copy with a "Reading - " style prefix, or under a misspelt strand such as "Wrting"), and
     levels that are one level under two labels ("FLS 8" and "FLS Level 8"). It shows what it will
     do first; then downloads a backup, moves every pupil's sign-off onto the statement kept (where
     both copies were signed off, the later judgement counts and the earlier is kept as history),
     removes the copies, corrects the strand names, and shows a before/after check. A backup can be
     put back with Restore.
   - Importing a framework (EfL or the workbook), and EfL sign-offs, match a copy like that to the
     statement it duplicates, so duplicates aren't added again and their sign-offs land on it.
   V42.5""")

# ---------- the matching rule, shared by the tidy and the imports ----------
rp(F, '''/* bring an imported framework in; one with the same name is updated in place, so sign-offs and ids stay */''',
'''/* ---------- V42.6: one statement written two ways ----------
   A level's statements are the same when, ignoring case and punctuation, their text matches once a
   leading strand name ("Reading - ") is taken off, and their strands match once a misspelling
   ("Wrting") or a cut-off name ("Speaking and Listen") is read as the strand it is meant to be.
   Levels are the same when their labels match without the word "level", spaces or leading zeros. */
function fwLvKey(name){ return String(name || "").toLowerCase().replace(/\\blevel\\b/g, "").replace(/[^a-z0-9]/g, "").replace(/(^|\\D)0+(?=\\d)/g, "$1"); }
function fwEdits(a, b){
  if(Math.abs(a.length - b.length) > 2) return 9;
  let prev = []; for(let j = 0; j <= b.length; j++) prev.push(j);
  for(let i = 1; i <= a.length; i++){
    const cur = [i];
    for(let j = 1; j <= b.length; j++) cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = cur;
  }
  return prev[b.length];
}
function fwStrandCanon(levels){
  const n = {}, name = {};
  (levels || []).forEach(function(L){ (L.statements || []).forEach(function(s){ if(s.retired) return; const k = ioKey(s.strand); if(!k) return; n[k] = (n[k] || 0) + 1; if(!name[k]) name[k] = String(s.strand).trim(); }); });
  const ks = Object.keys(n), to = {};
  ks.forEach(function(a){ ks.forEach(function(b){
    if(a === b) return;
    const pre = b.indexOf(a) === 0 && a.length >= 8 && a.length >= 0.7 * b.length;
    const d = a.length >= 6 && b.length >= 6 ? fwEdits(a, b) : 9;
    const near = (d === 1 || (d === 2 && Math.min(a.length, b.length) >= 10)) && (n[b] > n[a] || (n[b] === n[a] && b > a));
    if((pre || near) && (!to[a] || n[b] > n[to[a]])) to[a] = b;
  }); });
  const fin = function(k){ let x = k, g = 0; while(to[x] && g++ < 6) x = to[x]; return x; };
  return {key:function(t){ const k = ioKey(t); return k ? fin(k) : ""; },
          known:function(t){ const k = ioKey(t); return !!(k && n[k]); },
          name:function(t){ const k = ioKey(t); return k && n[fin(k)] ? name[fin(k)] : String(t || "").trim(); }};
}
function fwNormKey(C, lname, s){
  let t = String(s.text || "").trim(), st = C.key(s.strand), cut = false;
  for(let i = 0; i < 2; i++){
    const m = /^([^\\-–:]{2,40}?)\\s*[\\-–:]\\s+(\\S[\\s\\S]*)$/.exec(t);
    if(!m || !C.known(m[1])) break;
    const pk = C.key(m[1]);
    if(st && pk !== st) break;
    st = st || pk; t = m[2]; cut = true;
  }
  return {k:fwLvKey(lname) + "|" + st + "|" + ioKey(t), cut:cut};
}
/* bring an imported framework in; one with the same name is updated in place, so sign-offs and ids stay */''')

# new framework: copies within the file become one statement
rp(F, '''  if(!same){
    const taken = {};
    state.frameworks = state.frameworks || [];''', '''  if(!same){
    const taken = {};
    /* V42.6: a statement the file has twice (one with a strand prefix) comes in once, as the plain one */
    const C0 = fwStrandCanon(inc.levels);
    inc = Object.assign({}, inc, {levels:inc.levels.map(function(L){
      const at = {}, sts = [];
      L.statements.forEach(function(s){
        const nk = fwNormKey(C0, L.name, s), i = at[nk.k];
        if(i == null){ at[nk.k] = sts.length; sts.push(Object.assign({}, s, {cut:nk.cut})); return; }
        if(sts[i].cut && !nk.cut) sts[i] = Object.assign({}, s, {key:sts[i].key || s.key, cut:false});
      });
      return Object.assign({}, L, {statements:sts});
    })});
    state.frameworks = state.frameworks || [];''')
# existing framework: levels by label, statements by the rule when the text isn't an exact match
rp(F, '''  const book = inc.file === "workbook", cols = inc.cols || {key:true, ht:true, desc:false}, lvOrder = [];
  inc.levels.forEach(function(L){
    let mine = same.levels.filter(function(x){ return ioKey(x.name) === ioKey(L.name); })[0];''',
'''  const book = inc.file === "workbook", cols = inc.cols || {key:true, ht:true, desc:false}, lvOrder = [];
  const C = fwStrandCanon(same.levels.concat(inc.levels));
  inc.levels.forEach(function(L){
    let mine = same.levels.filter(function(x){ return ioKey(x.name) === ioKey(L.name); })[0] ||
               same.levels.filter(function(x){ return fwLvKey(x.name) && fwLvKey(x.name) === fwLvKey(L.name); })[0];''')
rp(F, '''    const byText = {};
    mine.statements.forEach(function(s){ byText[ioKey(s.text)] = s; });
    const seen = {}, seq = [];
    L.statements.forEach(function(s){
      const hit = byText[ioKey(s.text)];
      if(hit){''', '''    const byText = {}, byNorm = {};
    mine.statements.forEach(function(s){ byText[ioKey(s.text)] = s; });
    mine.statements.forEach(function(s){ const k = fwNormKey(C, mine.name, s).k; if(!byNorm[k] || (byNorm[k].retired && !s.retired)) byNorm[k] = s; });
    const seen = {}, seq = [];
    L.statements.forEach(function(s){
      const hit = byText[ioKey(s.text)];
      const twin = hit ? null : byNorm[fwNormKey(C, mine.name, s).k];
      if(twin){   /* V42.6: the same statement written another way: it stays as it is here */
        if(!seen[twin.id]) seq.push(twin);
        seen[twin.id] = true; twin.retired = false; out.kept++;
        if(book){ if(cols.key) twin.key = twin.key || !!s.key; if(cols.desc && s.desc && !twin.desc) twin.desc = s.desc; }
        return;
      }
      if(hit){''')
# EfL sign-offs: find the statement by the rule too
rp(F, '''  const stFind = function(fwName, lname, tk){
    const fw = fwFind[ioKey(fwBaseName(fwName))]; if(!fw) return null;
    const L = (fw.levels || []).filter(function(x){ return ioKey(x.name) === ioKey(lname); })[0]; if(!L) return null;
    const s = (L.statements || []).filter(function(x){ return ioKey(x.text) === tk && !x.retired; })[0] || (L.statements || []).filter(function(x){ return ioKey(x.text) === tk; })[0];
    return s ? {fw:fw.id, st:s.id} : null;
  };''', '''  const canon = {};
  const stFind = function(fwName, lname, tk, item){
    const fw = fwFind[ioKey(fwBaseName(fwName))]; if(!fw) return null;
    const L = (fw.levels || []).filter(function(x){ return ioKey(x.name) === ioKey(lname); })[0] ||
              (fw.levels || []).filter(function(x){ return fwLvKey(x.name) && fwLvKey(x.name) === fwLvKey(lname); })[0]; if(!L) return null;
    let s = (L.statements || []).filter(function(x){ return ioKey(x.text) === tk && !x.retired; })[0] || (L.statements || []).filter(function(x){ return ioKey(x.text) === tk; })[0];
    if(!s && item){   /* V42.6: a copy written another way lands on the statement it duplicates */
      const C = canon[fw.id] = canon[fw.id] || fwStrandCanon(fw.levels.concat([{statements:[item]}]));
      const k = fwNormKey(C, L.name, item).k;
      s = fwLive(L).filter(function(x){ return fwNormKey(C, L.name, x).k === k; })[0];
    }
    return s ? {fw:fw.id, st:s.id} : null;
  };''')
rp(F, '''const hit = stFind(eflFwNameOf(N, G), eflLvNameOf(N, G), c.tk);''', '''const hit = stFind(eflFwNameOf(N, G), eflLvNameOf(N, G), c.tk, G.items[c.tk]);''')
rp(F, '''      const G = B.groups[gk]; out = stFind(eflFwNameOf(B, G), eflLvNameOf(B, G), tk);''', '''      const G = B.groups[gk]; out = stFind(eflFwNameOf(B, G), eflLvNameOf(B, G), tk, G.items[tk]);''')

# ---------- the tidy ----------
rp(F, '''/* V42.5: run the merge on a copy, to say what the import will do */''', '''/* ---------- V42.6: Tidy duplicate statements ---------- */
function fwDupScan(fw){
  const C = fwStrandCanon(fw.levels);
  const out = {fw:fw, groups:[], levelMerge:[], strandFix:[], moves:0, clashes:0, pupils:{}};
  const byLv = {}, lvOrder = [];
  fw.levels.forEach(function(L){ const k = fwLvKey(L.name) || L.id; if(!byLv[k]){ byLv[k] = []; lvOrder.push(k); } byLv[k].push(L); });
  lvOrder.forEach(function(k){ const ls = byLv[k]; if(ls.length < 2) return;
    const keep = ls.slice().sort(function(a, b){ return fwLive(b).length - fwLive(a).length; })[0];
    out.levelMerge.push({keep:keep, from:ls.filter(function(L){ return L !== keep; })}); });
  const rows = (state.fwMarks || []).filter(function(r){ return r.fwId === fw.id; });
  const nMarks = {}; rows.forEach(function(r){ Object.keys(r.marks || {}).forEach(function(id){ nMarks[id] = (nMarks[id] || 0) + 1; }); });
  const groups = {}, order = [];
  fw.levels.forEach(function(L){ fwLive(L).forEach(function(s, i){
    const nk = fwNormKey(C, L.name, s);
    if(!groups[nk.k]){ groups[nk.k] = []; order.push(nk.k); }
    groups[nk.k].push({s:s, L:L, cut:nk.cut, odd:!!s.strand && C.name(s.strand) !== String(s.strand).trim(), n:nMarks[s.id] || 0, i:i});
  }); });
  order.forEach(function(k){
    const g = groups[k]; if(g.length < 2) return;
    const best = g.slice().sort(function(a, b){ return (a.cut - b.cut) || (a.odd - b.odd) || (b.n - a.n) || (b.s.key - a.s.key) || 0; })[0];
    const copies = g.filter(function(x){ return x !== best; });
    const grp = {keep:best.s, L:best.L, copies:copies.map(function(x){ return {s:x.s, L:x.L, n:x.n}; }), moves:0, clashes:0};
    rows.forEach(function(r){
      const had = g.filter(function(x){ return r.marks[x.s.id]; });
      copies.forEach(function(x){ if(r.marks[x.s.id]){ grp.moves++; out.pupils[r.pupilId] = true; } });
      if(had.length > 1 && had.some(function(x){ return r.marks[x.s.id][0] !== r.marks[had[0].s.id][0]; })) grp.clashes++;
    });
    out.moves += grp.moves; out.clashes += grp.clashes; out.groups.push(grp);
  });
  const fix = {};
  fw.levels.forEach(function(L){ fwLive(L).forEach(function(s){ const to = C.name(s.strand); if(s.strand && to !== String(s.strand).trim()){ const k = s.strand + "\\u0001" + to; fix[k] = fix[k] || {from:s.strand, to:to, n:0}; fix[k].n++; } }); });
  out.strandFix = Object.keys(fix).map(function(k){ return fix[k]; });
  out.C = C;
  out.any = !!(out.groups.length || out.levelMerge.length || out.strandFix.length);
  return out;
}
/* one pupil's marks on the copies of one statement, as one: the latest judgement, the others its history */
function fwDupJoin(marks){
  const ents = [];
  marks.forEach(function(a){ ents.push({e:[a[0], a[1] || "", a[2] || ""], a:a}); (a[5] || []).forEach(function(h){ ents.push({e:[h[0], h[1] || "", h[2] || ""], a:null}); }); });
  const cur = marks.reduce(function(m, a){ return !m || String(a[1] || "") > String(m[1] || "") ? a : m; }, null);
  const hist = [];
  ents.filter(function(x){ return x.a !== cur; }).sort(function(x, y){ return x.e[1] < y.e[1] ? 1 : (x.e[1] > y.e[1] ? -1 : 0); }).forEach(function(x){
    if(hist.length < 2 && !(x.e[0] === cur[0] && x.e[1] === cur[1]) && !hist.some(function(h){ return h[0] === x.e[0] && h[1] === x.e[1]; })) hist.push(x.e);
  });
  const note = cur[3] || (marks.filter(function(a){ return a[3]; })[0] || [])[3] || "", link = cur[4] || (marks.filter(function(a){ return a[4]; })[0] || [])[4] || "";
  const a = [cur[0], cur[1] || "", cur[2] || "", note, link, hist];
  while(a.length && (a[a.length - 1] === "" || (Array.isArray(a[a.length - 1]) && !a[a.length - 1].length))) a.pop();
  return a;
}
/* per pupil: statements with a sign-off, and Secure ones, counting copies of one statement once */
function fwDupCounts(fw, keyOf){
  const out = {};
  (state.fwMarks || []).forEach(function(r){
    if(r.fwId !== fw.id) return;
    const any = {}, sec = {};
    fw.levels.forEach(function(L){ fwLive(L).forEach(function(s){ const m = r.marks[s.id]; if(!m) return; const k = keyOf(L, s); any[k] = true; if(m[0] === 3) sec[k] = true; }); });
    out[r.pupilId] = {a:Object.keys(any).length, s:Object.keys(sec).length};
  });
  return out;
}
function fwDupApply(S){
  const fw = S.fw, C = S.C;
  const before = fwDupCounts(fw, function(L, s){ return fwNormKey(C, L.name, s).k; });
  S.levelMerge.forEach(function(m){
    m.from.forEach(function(L){ m.keep.statements = m.keep.statements.concat(L.statements); });
    fw.levels = fw.levels.filter(function(L){ return m.from.indexOf(L) < 0; });
  });
  const gone = {};
  S.groups.forEach(function(g){
    const ids = [g.keep.id].concat(g.copies.map(function(c){ return c.s.id; }));
    (state.fwMarks || []).forEach(function(r){
      if(r.fwId !== fw.id) return;
      const ms = ids.filter(function(id){ return r.marks[id]; }).map(function(id){ return r.marks[id]; });
      if(!ms.length) return;
      r.marks[g.keep.id] = ms.length === 1 ? ms[0] : fwDupJoin(ms);
      g.copies.forEach(function(c){ delete r.marks[c.s.id]; });
    });
    g.copies.forEach(function(c){
      const s = c.s; gone[s.id] = true;
      g.keep.key = g.keep.key || !!s.key; if(!g.keep.ht) g.keep.ht = s.ht || ""; if(!g.keep.desc && s.desc) g.keep.desc = s.desc; if(!g.keep.ref) g.keep.ref = s.ref || "";
      if(!g.keep.strand && s.strand) g.keep.strand = C.name(s.strand);
    });
  });
  fw.levels.forEach(function(L){
    L.statements = L.statements.filter(function(s){ return !gone[s.id]; });
    L.statements.forEach(function(s){ if(s.strand && !s.retired) s.strand = C.name(s.strand); });
  });
  const after = fwDupCounts(fw, function(L, s){ return s.id; });
  calcRev++; markDirty(); renderAll();
  return {before:before, after:after};
}
function fwBackupBlob(fws){
  return new Blob([JSON.stringify({kind:"assessment-tracker framework backup", build:APP_BUILD, at:new Date().toISOString(),
    frameworks:fws.map(function(f){ return JSON.parse(JSON.stringify(f)); }),
    fwMarks:(state.fwMarks || []).filter(function(r){ return fws.some(function(f){ return f.id === r.fwId; }); }).map(function(r){ return JSON.parse(JSON.stringify(r)); })}, null, 1)], {type:"application/json"});
}
function openFwDups(){
  if(ENTRY_MODE) return;
  const fws = frameworks();
  const scans = fws.map(fwDupScan).filter(function(S){ return S.any; });
  const pl = function(n, w){ return n.toLocaleString() + " " + w + (n === 1 ? "" : "s"); };
  const body = !scans.length ? '<p>No duplicate statements, doubled levels or misspelt strands were found in any framework.</p>' :
    '<p>These frameworks have the same statement more than once in a level, the same level under two labels, or a misspelt strand. <strong>Nothing changes until you press Tidy.</strong> Then:</p>' +
    '<ol class="small"><li>a backup of the frameworks below and every sign-off on them is downloaded first (put it back with <em>Restore</em>);</li>' +
    '<li>every pupil’s sign-off on a copy moves to the statement kept. Where both were signed off, the later judgement counts and the earlier one is kept as its history;</li>' +
    '<li>the copies are removed, doubled levels become one, and strand names are corrected;</li><li>a before/after check shows each pupil’s count of statements signed off.</li></ol>' +
    '<table class="fwprev"><thead><tr><th><span class="sr">Include</span></th><th>Framework</th><th class="num">Duplicates</th><th class="num">Sign-offs to move</th><th class="num">Clashes</th><th>Also</th></tr></thead><tbody>' +
    scans.map(function(S, i){
      const also = [].concat(S.levelMerge.map(function(m){ return 'Levels ' + m.from.map(function(L){ return '“' + esc(L.name) + '”'; }).join(", ") + ' join “' + esc(m.keep.name) + '”'; }),
        S.strandFix.map(function(x){ return 'Strand “' + esc(x.from) + '” → “' + esc(x.to) + '” (' + x.n + ')'; }));
      const dups = S.groups.reduce(function(a, g){ return a + g.copies.length; }, 0);
      return '<tr><td><input type="checkbox" data-fwdup="' + i + '" checked aria-label="Tidy ' + esc(S.fw.name) + '"></td><td><strong>' + esc(S.fw.name) + '</strong>' +
        (S.groups.length ? '<details><summary class="small">Show the ' + pl(S.groups.length, "statement") + ' with copies</summary><ul class="small">' + S.groups.slice(0, 300).map(function(g){
          return '<li><strong>Keep</strong> ' + esc(g.L.name) + (g.keep.strand ? ' · ' + esc(g.keep.strand) : '') + ': ' + esc(g.keep.text) + '<br>' + g.copies.map(function(c){ return '<span class="muted">Copy' + (c.L !== g.L ? ' in ' + esc(c.L.name) : '') + (c.s.strand ? ' · ' + esc(c.s.strand) : '') + ': ' + esc(c.s.text) + ' (' + pl(c.n, "sign-off") + ')</span>'; }).join("<br>") + '</li>';
        }).join("") + (S.groups.length > 300 ? '<li>…and ' + (S.groups.length - 300) + ' more</li>' : '') + '</ul></details>' : '') + '</td>' +
        '<td class="num">' + dups + '</td><td class="num">' + S.moves.toLocaleString() + '</td><td class="num">' + S.clashes + '</td><td class="small">' + (also.join("<br>") || '—') + '</td></tr>';
    }).join("") + '</tbody></table>' +
    '<p class="hint">A clash is a pupil signed off on two copies with different judgements. Statements that are in the wrong level are a curriculum call: move them in the framework’s Edit.</p>';
  openModal({title:"Tidy duplicate statements", wide:true, body:body + '<p class="small" style="margin-top:10px"><button class="linkbtn" data-fwdup-restore="1">Restore a backup…</button></p>',
    buttons:scans.length ? [["Cancel", null, "ghost"], ["Download backup and tidy", function(){
      const pick = scans.filter(function(S, i){ const c = document.querySelector('[data-fwdup="' + i + '"]'); return c && c.checked; });
      if(!pick.length) return false;
      downloadBlob("framework_backup_" + todayIso() + ".json", fwBackupBlob(pick.map(function(S){ return S.fw; })));
      const res = pick.map(function(S){ return {S:S, r:fwDupApply(S)}; });
      setTimeout(function(){ fwDupReport(res); }, 50);
    }, "", "fwDupGo"]] : [["Close", null, ""]],
    onOpen:function(sc){ const b = sc.querySelector("[data-fwdup-restore]"); if(b) b.addEventListener("click", fwDupRestorePick); }});
}
function fwDupReport(res){
  const names = {}; state.pupils.forEach(function(p){ names[p.id] = p.name; });
  let lower = 0, rowsHtml = "";
  const tot = res.map(function(x){
    const b = x.r.before, a = x.r.after; let tb = 0, ta = 0, sb = 0, sa = 0;
    Object.keys(b).forEach(function(pid){ const B = b[pid], A = a[pid] || {a:0, s:0}; tb += B.a; ta += A.a; sb += B.s; sa += A.s;
      if(A.a < B.a) lower++;
      if(A.a !== B.a || A.s !== B.s) rowsHtml += '<tr><td>' + esc(names[pid] || pid) + '</td><td>' + esc(x.S.fw.name) + '</td><td class="num">' + B.a + ' → ' + A.a + '</td><td class="num">' + B.s + ' → ' + A.s + '</td></tr>'; });
    return '<tr><td><strong>' + esc(x.S.fw.name) + '</strong></td><td class="num">' + tb.toLocaleString() + ' → ' + ta.toLocaleString() + '</td><td class="num">' + sb.toLocaleString() + ' → ' + sa.toLocaleString() + '</td></tr>';
  }).join("");
  openModal({title:"Tidied: the check", wide:true, body:
    '<p>' + (lower ? '<strong class="warn">' + lower + ' pupils have fewer statements signed off than before.</strong> Restore the backup and send me a screenshot.' : '<strong>Every pupil has the same number of statements signed off as before</strong> (copies of one statement counted once).') + ' It saves as usual.</p>' +
    '<table class="fwprev"><thead><tr><th>Framework</th><th class="num">Signed off</th><th class="num">Secure</th></tr></thead><tbody>' + tot + '</tbody></table>' +
    (rowsHtml ? '<details class="mt"><summary class="small">Pupils whose counts changed</summary><p class="hint">Secure can change where two copies had different judgements: the later one now counts.</p><div class="tablewrap" style="max-height:300px"><table><thead><tr><th>Pupil</th><th>Framework</th><th class="num">Signed off</th><th class="num">Secure</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></details>' : ''),
    buttons:[["Done", null, ""]]});
  toast("Duplicates tidied. A backup was downloaded first.", "ok");
}
function fwDupRestorePick(){
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
  inp.addEventListener("change", function(){ const f = inp.files && inp.files[0]; if(!f) return; const rd = new FileReader(); rd.onload = function(){ fwDupRestore(rd.result); }; rd.readAsText(f); });
  inp.click();
}
function fwDupRestore(text){
  let B = null; try { B = JSON.parse(text); } catch(e){ B = null; }
  if(!B || B.kind !== "assessment-tracker framework backup" || !Array.isArray(B.frameworks)){ toast("That isn’t a framework backup from the tracker.", "bad"); return; }
  const tmp = {frameworks:B.frameworks, fwMarks:B.fwMarks || [], settings:{}};
  const st = {settings:{}}; fwMigrate(tmp, st);
  const ids = {}; st.frameworks.forEach(function(f){ ids[f.id] = true; });
  const pids = {}; st.fwMarks.forEach(function(r){ pids[r.pupilId + "~" + r.fwId] = true; });
  openModal({title:"Restore " + st.frameworks.length + " framework" + (st.frameworks.length === 1 ? "" : "s") + "?", body:'<p>This puts back <strong>' + st.frameworks.map(function(f){ return esc(f.name); }).join(", ") + '</strong> and their sign-offs as they were on ' + esc(fmtDate(String(B.at || "").slice(0, 10))) + '. Sign-offs made since on these frameworks are replaced for pupils in the backup.</p>',
    buttons:[["Cancel", null, "ghost"], ["Restore", function(){
      state.frameworks = frameworks().filter(function(f){ return !ids[f.id]; }).concat(st.frameworks);
      state.fwMarks = (state.fwMarks || []).filter(function(r){ return !pids[r.pupilId + "~" + r.fwId]; }).concat(st.fwMarks);
      calcRev++; markDirty(); renderAll(); toast("Backup restored.", "ok");
    }, "danger"]]});
}
/* V42.5: run the merge on a copy, to say what the import will do */''')

rp(F, '''  if(act === "fw-import"){ openFwImport(); return true; }''', '''  if(act === "fw-import"){ openFwImport(); return true; }
  if(act === "fw-dups"){ openFwDups(); return true; }''')
rp(B, '''        <button class="btn ghost" data-act="fw-criteria"><svg class="ic sm"><use href="#i-down"/></svg>Criteria workbook (edit Key and Half-term in Excel)</button>''',
      '''        <button class="btn ghost" data-act="fw-criteria"><svg class="ic sm"><use href="#i-down"/></svg>Criteria workbook (edit Key, Half-term and Descriptor in Excel)</button>
        <button class="btn ghost" data-act="fw-dups">Tidy duplicate statements</button>''')
print("p13 applied")
