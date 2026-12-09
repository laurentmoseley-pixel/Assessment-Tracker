/* ===== V42.19: GCSE on Progress → Qualifications, and the GCSE report =====
   The pupils and subjects of Enter data → Qualifications → GCSE (grid): a pupil is on GCSE in a subject
   at a drop when they take it and are on GCSE grades. A pupil whose subject is taught as a qualification
   instead (BTEC Science and the like) shows that qualification's grade and status. Grade now is the
   latest GCSE grade up to the drop, judged as on every Progress page (against the grade expected from
   the baseline, or the target, as chosen in Settings); an exam result counts once it is in.
   Nothing new is saved. (Icons are written out here: STATUS_ICON is declared further down the file.) */
const GQ_ST = [
  ["result",  "Exam result in",        "var(--above-strong)", "t-above",   "★"],
  ["ahead",   "Ahead",                 "var(--above)",        "t-above",   "▲"],
  ["ontrack", "On track",              "var(--secure)",       "t-secure",  "✓"],
  ["behind",  "Behind",                "var(--watch)",        "t-watch",   "▼"],
  ["well",    "Well behind",           "var(--concern)",      "t-concern", "▼▼"],
  ["nojudge", "No target or baseline", "var(--line-strong)",  "t-none",    ""],
  ["stale",   "No grade this year",    "var(--line-soft)",    "t-none",    ""],
  ["nograde", "No grade yet",          "var(--line-soft)",    "t-none",    ""]
];
const GQ_BY = {}; GQ_ST.forEach(function(s, i){ GQ_BY[s[0]] = {key:s[0], label:s[1], bar:s[2], cls:s[3], icon:s[4], i:i}; });
const GQ_JUDGED = {ahead:1, ontrack:1, behind:1, well:1};
/* one pupil, one subject, at a drop; null when they aren't on GCSE in it */
function gqCell(p, su, dp, idx, ay, prevDp){
  if(!takesSubject(p, su, ay) || !usesGcse(p, ay, su.id)) return null;
  const qf = qualForSubject(p.id, su.id, dp.id);
  if(qf) return {qual:qf, key:"qual"};
  const g = gcseJudge(p.id, su.id, idx, dp.date);
  let act = null, actDp = null;
  orderedDataPoints().forEach(function(d){
    if(String(d.date) > String(dp.date)) return;
    const r = curGet(idx, p.id, su.id, d.id, "actual"); if(r){ act = r; actDp = d; }
  });
  const pred = g.pred, pdp = g.predDp;
  const stale = !!(pred && pdp && (acYearOf(pdp.date) || "") !== ay);
  const value = act ? act.value : (pred && !stale ? pred.value : "");
  const pv = prevDp && !act && pred && !stale ? gcseJudge(p.id, su.id, idx, prevDp.date).pred : null;
  const v = gcseValue(value), pvv = pv ? gcseValue(pv.value) : null;
  const key = act ? "result" : (!pred ? "nograde" : (stale ? "stale" : (GQ_JUDGED[g.status] ? g.status : "nojudge")));
  return {key:key, act:act, actDp:actDp, pred:pred, pdp:pdp, stale:stale, carried:!act && !!pred && !stale && pdp.id !== dp.id,
          value:value, v:v, prev:pv ? pv.value : "", delta:v != null && pvv != null ? v - pvv : null, target:g.target, ref:g.ref, exp:g.exp};
}
/* everyone in the pool on GCSE at a drop: a row per pupil (the report) and totals per subject */
function gcseQualData(dp, pool){
  const idx = curIndex(), ay = acYearOf(dp.date) || currentAY(), gPage = gcsePageSubjects();
  const all = orderedDataPoints(), at = all.findIndex(function(d){ return d.id === dp.id; }), prevDp = at > 0 ? all[at - 1] : null;
  const subs = (state.subjects || []).filter(function(su){ return su.active && gPage[su.id]; })
    .sort(function(a, b){ return gcseEntryName(a).localeCompare(gcseEntryName(b)); });
  const bySub = {}, rows = [];
  subs.forEach(function(su){ bySub[su.id] = {su:su, on:0, qual:0, by:{}, now:{}, exam:{}, graded:0, sum:0, g4:0, g5:0, data:false}; });
  pool.forEach(function(p){
    const cells = {}; let any = false;
    subs.forEach(function(su){
      const c = gqCell(p, su, dp, idx, ay, prevDp); if(!c) return;
      cells[su.id] = c; any = true;
      const B = bySub[su.id];
      if(c.qual){ B.qual++; return; }
      B.on++; B.by[c.key] = (B.by[c.key] || 0) + 1;
      if(c.pred || c.act || c.target) B.data = true;
      if(c.v == null) return;
      B.graded++; B.sum += c.v; if(c.v >= 4) B.g4++; if(c.v >= 5) B.g5++;
      const w = c.v === 0 ? "U" : String(c.v);
      if(c.act) B.exam[w] = (B.exam[w] || 0) + 1; else B.now[w] = (B.now[w] || 0) + 1;
    });
    if(any) rows.push({p:p, cells:cells});
  });
  rows.sort(function(a, b){ return yearSortKey(yearAt(a.p, ay)) - yearSortKey(yearAt(b.p, ay)) || String(a.p.name).localeCompare(String(b.p.name)); });
  const em = emSubjects();
  const T = {on:0, pupils:0, judged:0, ontrack:0, graded:0, g4:0, em:0, emOf:0};
  rows.forEach(function(r){
    let graded = 0, g4 = 0, g5 = 0, live = 0, exams = 0, gc = 0;
    Object.keys(r.cells).forEach(function(sid){
      const c = r.cells[sid]; if(c.qual) return;
      gc++; if(c.act) exams++; else live++;
      if(c.v == null) return;
      graded++; if(c.v >= 4) g4++; if(c.v >= 5) g5++;
    });
    const ec = em.length === 2 ? em.map(function(su){ return r.cells[su.id]; }) : [];
    r.graded = graded; r.g4 = g4; r.g5 = g5; r.live = live; r.exams = exams; r.gcse = gc;
    r.em = ec.length === 2 && ec.every(function(c){ return c && !c.qual && c.v != null; }) ? ec.every(function(c){ return c.v >= 4; }) : null;
    if(gc) T.pupils++;
    if(r.em != null){ T.emOf++; if(r.em) T.em++; }
  });
  subs.forEach(function(su){
    const B = bySub[su.id];
    T.on += B.on; T.graded += B.graded; T.g4 += B.g4;
    Object.keys(GQ_JUDGED).forEach(function(k){ T.judged += B.by[k] || 0; });
    T.ontrack += (B.by.ahead || 0) + (B.by.ontrack || 0);
  });
  return {dp:dp, ay:ay, prevDp:prevDp, em:em, subs:subs.filter(function(su){ return bySub[su.id].on || bySub[su.id].qual; }), bySub:bySub, rows:rows, T:T};
}
/* a GCSE grade as a tag: the grade first (so a column sorts by it), then the status icon */
function gqTag(c){
  const S = GQ_BY[c.key] || GQ_BY.nojudge;
  return '<span class="tag ' + S.cls + (c.carried ? ' gqcar' : '') + '">' + esc(c.value) + (S.icon ? '<span class="ti">' + S.icon + '</span>' : '') + '</span>';
}
function gqWords(c, su, G){
  if(c.qual){
    const r = c.qual.rec, s = QUAL_STATUS_BY[r.status];
    return su.name + ": " + qualTitle(c.qual.q) + (r.grade ? ", grade " + r.grade : "") + (s ? ", " + s.label : "");
  }
  const bits = [su.name + ": " + (c.act ? "exam result " + c.value : (c.value ? "grade now " + c.value : (c.stale && c.pred ? "no grade this year (last " + c.pred.value + ")" : "no grade yet")))];
  if(c.carried && c.pdp) bits.push("from " + c.pdp.name);
  if(c.target) bits.push("target " + c.target.value);
  if(GQ_JUDGED[c.key]) bits.push(GQ_BY[c.key].label + (c.ref === "target" ? " against the target" : " against the expected grade" + (c.exp != null ? " " + c.exp : "")));
  if(c.delta && G.prevDp) bits.push((c.delta > 0 ? "up " : "down ") + Math.abs(c.delta) + " since " + G.prevDp.name);
  return bits.join(", ");
}
function gqCellTd(c, su, G){
  if(!c) return '<td><span class="cell-na" title="Not on GCSE in this subject">—</span></td>';
  const words = esc(gqWords(c, su, G)), sr = '<span class="vh">' + words + '</span>';
  if(c.qual){
    const r = c.qual.rec, s = QUAL_STATUS_BY[r.status] || {cls:"t-none", icon:"", label:""};
    return '<td class="gqc" title="' + words + '"><span aria-hidden="true"><span class="tag ' + s.cls + '">' + esc(r.grade || s.label) + (s.icon ? '<span class="ti">' + s.icon + '</span>' : '') + '</span>' +
      '<span class="gqt">' + esc(qualShort(c.qual.q)) + '</span></span>' + sr + '</td>';
  }
  if(!c.value) return '<td class="gqc" title="' + words + '"><span aria-hidden="true" class="muted">' + (c.stale && c.pred ? '(' + esc(c.pred.value) + ')' : '—') + '</span>' + sr + '</td>';
  const arrow = c.delta > 0 ? '<span class="gqd up">↑</span>' : (c.delta < 0 ? '<span class="gqd down">↓</span>' : '');
  return '<td class="gqc" title="' + words + '"><span aria-hidden="true">' + gqTag(c) + arrow + (c.target ? '<span class="gqt">T ' + esc(c.target.value) + '</span>' : '') + '</span>' + sr + '</td>';
}
/* the report: one row per pupil, one column per GCSE subject with something in it */
function gcseReportHtml(G){
  const cols = G.subs.filter(function(su){ const B = G.bySub[su.id]; return B.data || B.qual; });
  const rows = G.rows.filter(function(r){ return cols.some(function(su){ return r.cells[su.id]; }); });
  const empty = G.subs.filter(function(su){ const B = G.bySub[su.id]; return B.on && !B.data && !B.qual; });
  const emOn = G.em.length === 2;
  let html = '<div class="panel" id="gcseReport"><div class="panelhead"><h2>GCSE grades by pupil at ' + esc(G.dp.name) + '</h2><span class="spacer"></span>' +
    '<button class="btn subtle sm noprint" data-act="quals-xlsx"><svg class="ic sm"><use href="#i-down"/></svg>Excel</button></div>';
  if(!rows.length) return html + '<div class="empty">Nobody here is on GCSE grades at ' + esc(G.dp.name) + '.</div></div>';
  const ref = curCfg().ks4Judge === "target" ? "the target" : "the grade expected from their baseline";
  html += '<p class="hint gqlegend">' + ["ahead","ontrack","behind","well","nojudge","result"].map(function(k){ const S = GQ_BY[k];
      return '<span class="tag ' + S.cls + '">' + esc(S.label) + (S.icon ? '<span class="ti" aria-hidden="true">' + S.icon + '</span>' : '') + '</span>'; }).join(" ") +
    ' against ' + ref + (G.prevDp ? ' · ↑↓ since ' + esc(G.prevDp.name) : '') + ' · T target · <em>italic</em>: carried from an earlier drop · (3): last year’s grade</p>';
  const foot = function(label, f, tail){
    return '<tr><td colspan="2">' + label + '</td>' + cols.map(function(su){ return '<td>' + f(G.bySub[su.id]) + '</td>'; }).join("") + '<td></td><td></td><td></td>' + (emOn ? '<td>' + (tail || '') + '</td>' : '') + '<td></td></tr>';
  };
  html += '<div class="tablewrap"><table class="gqtable"><thead><tr><th>Pupil</th><th>Yr</th>' +
    cols.map(function(su){ return '<th class="subj">' + esc(su.name) + '</th>'; }).join("") +
    '<th class="num">GCSE grades</th><th class="num">4+</th><th class="num">5+</th>' + (emOn ? '<th>English and maths 4+</th>' : '') + '<th>Other qualifications</th></tr></thead><tbody>' +
    rows.map(function(r){
      const shownQ = {};
      cols.forEach(function(su){ const c = r.cells[su.id]; if(c && c.qual) shownQ[c.qual.q.id] = true; });
      const other = activeQuals().map(function(q){
        if(shownQ[q.id]) return "";
        const rec = qualAt(r.p.id, q.id, G.dp.id); if(!rec || rec.status === "withdrawn") return "";
        const s = QUAL_STATUS_BY[rec.status] || {cls:"t-none", icon:"", label:""};
        return '<span class="qchip">' + esc(q.name) + ' <span class="tag ' + s.cls + '"><span aria-hidden="true">' + s.icon + '</span> ' + esc(rec.grade || s.label) + '</span></span>';
      }).filter(Boolean).join(" ");
      return '<tr><td><a href="#" data-goto-pupil="' + esc(r.p.id) + '">' + esc(r.p.name) + '</a></td><td>' + esc(yearAt(r.p, G.ay)) + '</td>' +
        cols.map(function(su){ return gqCellTd(r.cells[su.id], su, G); }).join("") +
        '<td class="num">' + r.graded + '</td><td class="num">' + r.g4 + '</td><td class="num">' + r.g5 + '</td>' +
        (emOn ? '<td>' + (r.em == null ? '<span class="muted">—</span>' : (r.em ? '<span class="tag t-secure">Yes</span>' : '<span class="tag t-none">No</span>')) + '</td>' : '') +
        '<td>' + (other || '<span class="muted">—</span>') + '</td></tr>';
    }).join("") + '</tbody><tfoot>' +
    foot("Average grade", function(B){ return B.graded ? (B.sum / B.graded).toFixed(1) : '—'; }) +
    foot("Grade 4+", function(B){ return B.graded ? Math.round(100 * B.g4 / B.graded) + '% <span class="muted small">' + B.g4 + ' of ' + B.graded + '</span>' : '—'; },
      G.T.emOf ? Math.round(100 * G.T.em / G.T.emOf) + '% <span class="muted small">' + G.T.em + ' of ' + G.T.emOf + '</span>' : '') +
    '</tfoot></table></div>';
  if(empty.length) html += '<p class="hint">Also on GCSE grades, nothing entered yet at ' + esc(G.dp.name) + ': ' + empty.map(function(su){ return esc(su.name) + ' (' + G.bySub[su.id].on + ')'; }).join(", ") + '.</p>';
  return html + '</div>';
}
/* By qualification: one row per GCSE subject, in the same shape as the qualifications */
function gcseQualRowHtml(G, su){
  const B = G.bySub[su.id];
  const keys = ["result","ahead","ontrack","behind","well","nojudge","stale","nograde"].filter(function(k){ return B.by[k]; });
  const bar = keys.map(function(k){ return '<span style="width:' + (100 * B.by[k] / B.on) + '%;background:' + GQ_BY[k].bar + '" title="' + esc(GQ_BY[k].label) + ': ' + B.by[k] + '"></span>'; }).join("");
  const words = keys.map(function(k){ return GQ_BY[k].label + " " + B.by[k]; }).join(", ");
  const dist = function(m){ return ["U","1","2","3","4","5","6","7","8","9"].filter(function(g){ return m[g]; }).map(function(g){ return g + " ×" + m[g]; }).join(", "); };
  const now = dist(B.now), ex = dist(B.exam), nEx = Object.keys(B.exam).reduce(function(n, g){ return n + B.exam[g]; }, 0);
  return '<tr><td><strong>' + esc(gcseEntryName(su)) + '</strong><div class="muted small">GCSE · grade now' + (B.qual ? ' · ' + B.qual + ' on a course instead' : '') + '</div></td>' +
    '<td class="num">' + B.on + '</td><td><div class="stackbar" role="img" aria-label="' + esc(words) + '">' + bar + '</div><div class="muted small">' + esc(words) + '</div></td>' +
    '<td class="num">' + nEx + '</td><td class="small">' + (now || ex ? esc(now ? "Now: " + now : "") + (now && ex ? '<br>' : '') + esc(ex ? "Exam: " + ex : "") : '—') +
      (B.graded ? '<div class="muted small">average ' + (B.sum / B.graded).toFixed(1) + ' · 4+ ' + Math.round(100 * B.g4 / B.graded) + '%</div>' : '') + '</td>' +
    '<td><button class="btn subtle sm" data-gq-go="' + esc(su.id) + '" aria-label="Update ' + esc(gcseEntryName(su)) + '">Update</button></td></tr>';
}
/* Progress → Qualifications: who it covers (year and teaching group) */
function qlPool(){
  const y = fieldVal("qlYear"), g = fieldVal("qlGroup");
  return state.pupils.filter(function(p){ return (!y || String(p.year) === y) && (!g || p.group === g); });
}
/* from the GCSE grid: the report for the same drop, year and group */
function gcseReportGo(dpid, y, g){
  switchTab("quals");
  const set = function(id, v){ const el = document.getElementById(id); if(el && Array.prototype.some.call(el.options || [], function(o){ return o.value === (v || ""); })) el.value = v || ""; };
  const fd = document.getElementById("qlFind"), tf = document.getElementById("qlType");
  if(fd) fd.value = "";
  if(tf) tf.value = "";
  renderQuals();
  set("qlDrop", dpid); set("qlYear", y); set("qlGroup", g);
  renderQuals();
  const el = document.getElementById("gcseReport");
  if(el && el.scrollIntoView) el.scrollIntoView({block:"start"});
}
