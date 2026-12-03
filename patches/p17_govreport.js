/* ----- V42.9: Governors report (SLT only) -----
   One report per data drop: the headline figures (summative tests such as Star Reading and Star Maths,
   the share of pupil-subjects making expected progress, attendance and RPIs), what the figures say,
   a box for SLT's commentary on each, and chosen pupils compared side by side by AAA pathway,
   named only as Pupil A, B, C. Saved in PupilContext as kind "gov" against the school
   (PupilId "_school"), so only SLT passphrases can reach it, as with case studies. */
const GOV_ID = "_school";
const GOV_TAGS = [["", "No label"], ["well", "Doing well"], ["concern", "A concern"]];
let govDp = "", govCmp = "", govYear = "";
function govRec(period){ return (state.pctx || []).filter(function(r){ return r.kind === "gov" && r.pupilId === GOV_ID && r.period === period; })[0] || null; }
function govEnsure(period, year){
  state.pctx = state.pctx || [];
  let r = govRec(period);
  if(!r){ r = {id:uid("cx"), pupilId:GOV_ID, kind:"gov", year:year || "", period:period, num:null, data:{}}; state.pctx.push(r); }
  r.data = Object.assign({}, r.data || {});
  return r;
}
function govTouch(r){ r.data.at = new Date().toISOString(); r.data.by = whoAmI(); markDirty(); }
function govCfg(){ const r = govRec("cfg"); return (r && r.data) || {}; }
/* drops with any results or levels in them, oldest first */
function govDrops(){
  const used = {};
  (state.results || []).forEach(function(r){ if(r.value !== "" && r.value != null) used[r.dataPointId] = true; });
  (state.curResults || []).forEach(function(r){ if(r.dataPointId && r.value !== "" && r.value != null) used[r.dataPointId] = true; });
  return shownDrops().filter(function(d){ return used[d.id]; });
}
function govCurDrop(){ return byId(govDrops(), govDp); }
function govPct(n, d){ return d ? Math.round(n / d * 100) : null; }
function govSigned(d){ if(d == null) return ""; const r = Math.round(d * 10) / 10; return (r > 0 ? "+" : (r < 0 ? "−" : "")) + Math.abs(r); }
function govPl(n, one, many){ return n + " " + (n === 1 ? one : (many || one + "s")); }
function govDeltaHtml(now, was, label){
  if(now == null || was == null) return "";
  const d = now - was, cls = d > 0 ? "ctxup" : (d < 0 ? "ctxdown" : "muted");
  return ' <span class="small ' + cls + '">' + (d === 0 ? "same as" : govSigned(d) + " since") + ' ' + esc(label) + '</span>';
}

/* ---- summative tests ---- */
function govAsmsAll(){ return (state.assessments || []).filter(function(a){ return a.active !== false; }); }
function govAsms(){
  const all = govAsmsAll(), cfg = govCfg();
  if(Array.isArray(cfg.asm)) return all.filter(function(a){ return cfg.asm.indexOf(a.id) >= 0; });
  const star = all.filter(function(a){ return /\bstar\b/i.test(a.name || ""); });
  return star.length ? star : all.filter(function(a){ return ["sas", "scaled", "percentile", "age"].indexOf(a.type) >= 0; });
}
function govScore(a, r){
  if(!r) return null;
  const v = a.type === "age" ? parseAgeToMonths(r.value) : num(r.value);
  return v == null || isNaN(v) ? null : v;
}
/* each pupil's latest result in one test, at a drop on or before this one and in the same school year */
function govSummView(a, dp, pupils){
  const ay = acYearOf(dp.date), drops = orderedDataPoints().filter(function(d){ return d.date && String(d.date) <= String(dp.date) && acYearOf(d.date) === ay; });
  const out = {};
  pupils.forEach(function(p){
    for(let i = drops.length - 1; i >= 0; i--){
      const r = resultFor(p.id, a.id, drops[i].id);
      if(r && r.value !== "" && r.value != null){ out[p.id] = {r:r, dp:drops[i], ev:evaluate(p, a, r, drops[i])}; return; }
    }
  });
  return out;
}
function govBands(view){
  const c = {concern:0, watch:0, secure:0, n:0};
  Object.keys(view).forEach(function(k){ const s = view[k].ev.status; if(c[s] != null){ c[s]++; c.n++; } });
  return c;
}
function govSumm(a, dp, cmp, pupils){
  const V = govSummView(a, dp, pupils), W = cmp ? govSummView(a, cmp, pupils) : null;
  const ch = [];
  if(W) Object.keys(V).forEach(function(pid){
    const x = V[pid], y = W[pid];
    if(!y || x.dp.id === y.dp.id) return;            /* not tested again since */
    const s = govScore(a, x.r), t = govScore(a, y.r);
    if(s != null && t != null) ch.push(s - t);
  });
  return {a:a, b:govBands(V), w:W ? govBands(W) : null, chg:ch.length ? avgOf(ch) : null, chgN:ch.length, unit:a.type === "age" ? " months" : " points"};
}
function govBandBar(c){
  if(!c || !c.n) return '<div class="muted small">No results</div>';
  const w = function(n){ return (n / c.n * 100).toFixed(1) + "%"; };
  return '<div class="bar govbar" role="img" aria-label="' + c.concern + ' concern, ' + c.watch + ' watch, ' + c.secure + ' secure">' +
    '<span class="b-concern" style="width:' + w(c.concern) + '"></span><span class="b-watch" style="width:' + w(c.watch) + '"></span><span class="b-secure" style="width:' + w(c.secure) + '"></span></div>';
}
function govBandLine(c){ return c && c.n ? govPct(c.secure, c.n) + '% secure · ' + govPct(c.watch, c.n) + '% watch · ' + govPct(c.concern, c.n) + '% concern' : ''; }
function govFactsSumm(S, cmp, N){
  if(!S.length) return ["No tests chosen for this report."];
  return S.map(function(s){
    const b = s.b, w = s.w;
    if(!b.n) return s.a.name + ": no results yet this school year.";
    let t = s.a.name + ": " + govPct(b.secure, b.n) + "% secure and " + govPct(b.concern, b.n) + "% a concern, of the " + govPl(b.n, "pupil") + " tested (" + govPct(b.n, N) + "% of " + N + ")";
    if(w && w.n) t += ". At " + cmp.name + ", " + govPct(w.secure, w.n) + "% were secure";
    if(s.chg != null) t += ". The " + govPl(s.chgN, "pupil") + " tested again since moved " + govSigned(s.chg) + s.unit + " on average";
    return t + ".";
  });
}

/* ---- progress in subjects (the same judgement as Progress → Subjects) ---- */
function govProg(dp, pupils){
  const idx = curIndex(), keep = {}, all = [];
  pupils.forEach(function(p){ keep[p.id] = true; });
  const per = (state.subjects || []).filter(function(s){ return s.active; }).map(function(su){
    const rows = subjectRows(su, dp, idx).filter(function(r){ return r.p && keep[r.p.id]; });
    rows.forEach(function(r){ all.push(r); });
    return {su:su, k:statusCounts(rows)};
  });
  return {per:per, k:statusCounts(all)};
}
function govOn(k){ return k && k.judged ? Math.round((k.ahead + k.ontrack) / k.judged * 100) : null; }
function govFactsProg(G, H, cmp){
  const on = govOn(G.k), out = [];
  if(on == null) return ["Not enough levels at this drop to judge progress."];
  out.push(on + "% of pupil-subjects are on track or ahead, out of " + G.k.judged + " judged" + (H && govOn(H.k) != null ? " (" + govOn(H.k) + "% at " + cmp.name + ")" : "") + ".");
  const ranked = G.per.filter(function(x){ return x.k.judged >= 5; }).map(function(x){ return {n:x.su.name, v:govOn(x.k)}; }).sort(function(a, b){ return b.v - a.v; });
  if(ranked.length >= 2) out.push("Highest: " + ranked[0].n + " (" + ranked[0].v + "%). Lowest: " + ranked[ranked.length - 1].n + " (" + ranked[ranked.length - 1].v + "%).");
  if(H){
    const mv = G.per.map(function(x, i){ const a = govOn(x.k), b = govOn(H.per[i].k); return a != null && b != null && x.k.judged >= 5 ? {n:x.su.name, d:a - b} : null; })
      .filter(function(m){ return m && Math.abs(m.d) >= 10; }).sort(function(a, b){ return Math.abs(b.d) - Math.abs(a.d); });
    if(mv.length) out.push("Biggest changes since " + cmp.name + ": " + mv.slice(0, 4).map(function(m){ return m.n + " " + govSigned(m.d) + " points"; }).join(", ") + ".");
  }
  if(G.k.well) out.push(govPl(G.k.well, "pupil-subject is", "pupil-subjects are") + " well behind.");
  return out;
}

/* ---- attendance and RPIs ---- */
function govCtx(dp, pupils){
  const cy = acYearOf(dp.date) || pctxCurYear(), py = pctxPrevYear(cy);
  const att = function(y){
    const vs = pupils.map(function(p){ const a = pctxAttYear(p.id, y); return a ? a.v : null; }).filter(function(v){ return v != null && !isNaN(v); });
    return vs.length ? {avg:avgOf(vs), n:vs.length, below:vs.filter(function(v){ return v < 90; }).length} : null;
  };
  const terms = PCTX_TERMS.filter(function(t){ return pupils.some(function(p){ return !!pctxFind(p.id, "rpi", cy, t); }); });
  const rpi = function(y){
    let any = false, tot = 0; const per = [];
    pupils.forEach(function(p){ const n = pctxRpiYear(p.id, y, terms); if(n == null) return; any = true; tot += n; if(n > 0) per.push(n); });
    per.sort(function(a, b){ return b - a; });
    return any ? {tot:tot, who:per.length, top3:per.slice(0, 3).reduce(function(a, b){ return a + b; }, 0)} : null;
  };
  return {cy:cy, py:py, attNow:att(cy), attPrev:att(py), terms:terms, rpiNow:terms.length ? rpi(cy) : null, rpiPrev:terms.length ? rpi(py) : null};
}
function govTermsLabel(C){ return C.terms.length === 3 ? "the whole year" : C.terms.join(" and "); }
function govFactsCtx(C){
  const out = [];
  if(C.attNow){
    out.push("Average attendance in " + C.cy + " so far is " + pctxPct(C.attNow.avg) + ", across " + govPl(C.attNow.n, "pupil") + " with figures" + (C.attPrev ? " (" + pctxPct(C.attPrev.avg) + " in " + C.py + ")" : "") + ".");
    out.push(govPl(C.attNow.below, "pupil") + " (" + govPct(C.attNow.below, C.attNow.n) + "%) " + (C.attNow.below === 1 ? "is" : "are") + " below 90%" + (C.attPrev ? ", against " + C.attPrev.below + " (" + govPct(C.attPrev.below, C.attPrev.n) + "%) in " + C.py : "") + ".");
  } else out.push("No attendance figures for " + C.cy + " yet. Import them from Pupils → Pupil list.");
  if(C.rpiNow){
    out.push(govPl(C.rpiNow.tot, "RPI") + " in " + govTermsLabel(C) + " " + C.cy + ", involving " + govPl(C.rpiNow.who, "pupil") +
      (C.rpiPrev ? ". In the same " + (C.terms.length === 1 ? "term" : "terms") + " of " + C.py + ": " + C.rpiPrev.tot + ", involving " + govPl(C.rpiPrev.who, "pupil") : "") + ".");
    if(C.rpiNow.tot && C.rpiNow.who > 3) out.push("Three pupils account for " + govPct(C.rpiNow.top3, C.rpiNow.tot) + "% of this year's RPIs.");
  } else out.push("No RPI figures for " + C.cy + " yet.");
  return out;
}

/* ---- pupils compared ---- */
function govPicks(dp){
  const own = govRec(dp.id);
  if(own && own.data && Array.isArray(own.data.picks)) return {list:own.data.picks, from:null};
  const drops = orderedDataPoints().filter(function(d){ return String(d.date) < String(dp.date); });
  for(let i = drops.length - 1; i >= 0; i--){
    const r = govRec(drops[i].id);
    if(r && r.data && Array.isArray(r.data.picks) && r.data.picks.length) return {list:r.data.picks, from:drops[i]};
  }
  return {list:[], from:null};
}
function govLetter(i){ return i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + i % 26); }
function govPickRows(dp){
  const P = govPicks(dp), order = PATHWAYS.concat([""]);
  const rows = P.list.map(function(x, i){
    const p = byId(state.pupils, x.p);
    return p ? {p:p, t:x.t || "", i:i, pw:PATHWAYS.indexOf(p.pathway) >= 0 ? p.pathway : ""} : null;
  }).filter(Boolean);
  rows.sort(function(a, b){ return (order.indexOf(a.pw) - order.indexOf(b.pw)) || (a.i - b.i); });
  rows.forEach(function(r, i){ r.L = "Pupil " + govLetter(i); });
  return {rows:rows, from:P.from};
}
function govSetPicks(dp, fn){
  const r = govEnsure(dp.id, acYearOf(dp.date));
  const list = govPicks(dp).list.map(function(x){ return {p:x.p, t:x.t || ""}; });
  r.data.picks = fn(list);
  govTouch(r);
}
function govPupilFacts(p, dp, C, asms){
  const idx = curIndex(), rates = [];
  let on = 0, judged = 0;
  (state.subjects || []).forEach(function(su){
    if(!su.active) return;
    const S = subjStatus(p, su, idx, dp);
    if(["ahead", "ontrack", "behind", "well"].indexOf(S.st) >= 0){ judged++; if(S.st === "ahead" || S.st === "ontrack") on++; }
    const m = subjectMetrics(p, su, idx, dp.date);
    if(m && m.rmsRate != null && !isNaN(m.rmsRate)) rates.push(m.rmsRate);
  });
  return {attNow:pctxAttYear(p.id, C.cy), attPrev:pctxAttYear(p.id, C.py),
    rpiNow:pctxRpiYear(p.id, C.cy, C.terms.length ? C.terms : null), rpiPrev:C.terms.length ? pctxRpiYear(p.id, C.py, C.terms) : null,
    on:on, judged:judged, rate:rates.length ? avgOf(rates) : null,
    summ:asms.map(function(a){ return govSummView(a, dp, [p])[p.id] || null; })};
}
function govTagHtml(t){ return t === "well" ? '<span class="tag t-secure">Doing well</span>' : (t === "concern" ? '<span class="tag t-concern">A concern</span>' : ''); }
function govFactsCmp(PR, F){
  const out = [], groups = PATHWAYS.concat([""]);
  groups.forEach(function(k){
    const rs = PR.rows.filter(function(x){ return x.pw === k; });
    if(!rs.length) return;
    const atts = rs.map(function(x){ return F[x.p.id].attNow; }).filter(Boolean).map(function(a){ return a.v; });
    const on = rs.reduce(function(a, x){ return a + F[x.p.id].on; }, 0), j = rs.reduce(function(a, x){ return a + F[x.p.id].judged; }, 0);
    const rp = rs.map(function(x){ return F[x.p.id].rpiNow; }).filter(function(v){ return v != null; });
    const bits = [];
    if(atts.length) bits.push("attendance " + pctxPct(avgOf(atts)) + " on average");
    if(j) bits.push("on track or ahead in " + on + " of " + j + " subjects");
    if(rp.length) bits.push(govPl(rp.reduce(function(a, b){ return a + b; }, 0), "RPI") + " this year");
    out.push((k ? PATHWAY_LABELS[k] : "No AAA pathway") + " (" + rs.map(function(x){ return x.L; }).join(", ") + "): " + (bits.join(", ") || "no figures yet") + ".");
  });
  return out;
}
function govCompare(PR, dp, C, asms){
  const F = {};
  if(!PR.rows.length) return {html:'<p class="hint">No pupils chosen yet. Add them above: their figures line up here, with their case studies underneath.</p>', F:F};
  const cols = 5 + asms.length;
  const dash = '<span class="muted">–</span>';
  let lastPw = null;
  const body = PR.rows.map(function(x){
    const f = govPupilFacts(x.p, dp, C, asms); F[x.p.id] = f;
    let h = "";
    if(x.pw !== lastPw){ lastPw = x.pw; h += '<tr class="govgrp"><th colspan="' + cols + '">' + esc(x.pw ? PATHWAY_LABELS[x.pw] : "No AAA pathway") + '</th></tr>'; }
    return h + '<tr><td><strong>' + esc(x.L) + '</strong> <span class="muted small">' + (x.p.year !== "" && x.p.year != null ? 'Y' + esc(String(x.p.year)) : '') + '</span> ' + govTagHtml(x.t) + '</td>' +
      '<td class="num">' + (f.attNow ? '<span class="tag t-' + pctxBand(f.attNow.v) + '">' + pctxPct(f.attNow.v) + '</span>' : dash) + ' <span class="muted small">(' + (f.attPrev ? pctxPct(f.attPrev.v) : '–') + ')</span></td>' +
      '<td class="num">' + (f.rpiNow != null ? f.rpiNow : dash) + ' <span class="muted small">(' + (f.rpiPrev != null ? f.rpiPrev : '–') + ')</span></td>' +
      '<td class="num">' + (f.judged ? f.on + ' of ' + f.judged : dash) + '</td>' +
      '<td class="num">' + (f.rate != null ? (Math.round(f.rate * 100) / 100).toFixed(2) : dash) + '</td>' +
      f.summ.map(function(v){ return '<td>' + (v ? esc(v.ev.display || v.r.value) + ' ' + statusTag(v.ev.status) : dash) + '</td>'; }).join("") + '</tr>';
  }).join("");
  const head = '<tr><th>Pupil</th><th class="num">Attendance<br><span class="muted">' + esc(C.cy) + ' (' + esc(C.py) + ')</span></th><th class="num">RPIs<br><span class="muted">' + esc(C.cy) + ' (' + esc(C.py) + ')</span></th>' +
    '<th class="num">Subjects<br>on track</th><th class="num" title="Levels a year since their baseline, averaged across subjects">Levels<br>a year</th>' + asms.map(function(a){ return '<th>' + esc(shortAsmName(a)) + '</th>'; }).join("") + '</tr>';
  return {html:'<div class="tablewrap"><table class="compact govcmp"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
    '<p class="hint">Last year’s figures are in brackets; for RPIs, the same ' + (C.terms.length === 1 ? 'term' : 'terms') + ' last year. Levels a year: since each pupil’s baseline, averaged across their subjects (' + curCfg().rate + ' is expected). Subjects on track: judged at ' + esc(dp.name) + '.</p>', F:F};
}
function govCaseCard(x){
  const cs = pctxCase(x.p.id), s = (cs && cs.data && cs.data.s) || {};
  let head = "";
  if(cs){
    const FF = caseFacts(x.p, caseFrom(x.p)), I = caseInsights(x.p, FF, cs, pctxNotes(x.p.id));
    if(I.head.length){ head = I.head.slice(0, 3).join("; ") + "."; head = FF.from ? "Since " + fmtDate(FF.from) + ", " + head : head.charAt(0).toUpperCase() + head.slice(1); }
  }
  const part = function(lbl, v){ return '<p class="govpart"><strong>' + esc(lbl) + '.</strong> ' + (String(v || "").trim() ? esc(v) : '<span class="muted">Not written yet.</span>') + '</p>'; };
  return '<div class="govcard' + (x.t ? ' g-' + x.t : '') + '"><div class="row" style="align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px"><strong>' + esc(x.L) + '</strong>' +
    '<span class="muted">' + (x.p.year !== "" && x.p.year != null ? 'Year ' + esc(String(x.p.year)) : '') + '</span>' + (x.pw ? pathwayTag(x.pw, true) : '') + govTagHtml(x.t) + '</div>' +
    (cs ? (head ? '<p class="govhead2">' + esc(head) + '</p>' : '') + part("Barriers and needs", s.barriers) + part("What we are doing", s.support) + part("Impact so far", s.impact) + part("Next steps", s.next)
        : '<p class="muted">No case study yet, so only the figures above.</p>') +
    '<div class="noprint" style="margin-top:6px"><button class="btn ghost sm" data-case-open="' + esc(x.p.id) + '">' + (cs ? 'Open the case study' : 'Start a case study') + '</button></div></div>';
}
function govPicker(PR){
  const picked = {}, byName = function(a, b){ return String(a.name).localeCompare(String(b.name)); };
  PR.rows.forEach(function(x){ picked[x.p.id] = true; });
  const groups = PATHWAYS.map(function(k){ return {l:PATHWAY_LABELS[k], ps:state.pupils.filter(function(p){ return p.pathway === k && !picked[p.id]; })}; })
    .concat([{l:"No AAA pathway", ps:state.pupils.filter(function(p){ return PATHWAYS.indexOf(p.pathway) < 0 && !picked[p.id]; })}]);
  const opt = function(p){ return '<option value="' + esc(p.id) + '">' + esc(p.name) + (p.year !== "" && p.year != null ? ' (Y' + esc(String(p.year)) + ')' : '') + (pctxCase(p.id) ? ' · case study' : '') + '</option>'; };
  const counts = PATHWAYS.map(function(k){ return PATHWAY_LABELS[k] + ": " + PR.rows.filter(function(x){ return x.pw === k; }).length; }).join(" · ");
  return '<div class="govpick noprint"><div class="row" style="align-items:flex-end;gap:10px;flex-wrap:wrap"><label class="fld">Add a pupil<select id="govAdd"><option value="">Choose a pupil…</option>' +
    groups.filter(function(g){ return g.ps.length; }).map(function(g){ return '<optgroup label="' + esc(g.l) + '">' + g.ps.sort(byName).map(opt).join("") + '</optgroup>'; }).join("") +
    '</select></label><span class="hint" style="margin:0 0 8px">Two from each pathway compares well. Chosen so far: ' + esc(counts) + '.</span></div>' +
    (PR.rows.length ? '<p class="hint">Names show here so you can choose; the report and the printout use only the letters.</p>' : '') +
    (PR.from ? '<p class="hint">These are the pupils from the ' + esc(PR.from.name) + ' report. Add or remove pupils to change them for this one.</p>' : '') +
    (PR.rows.length ? '<table class="compact govpicks"><tbody>' + PR.rows.map(function(x){
      return '<tr><td><strong>' + esc(x.L) + '</strong></td><td>' + esc(x.p.name) + '</td><td>' + (x.pw ? pathwayTag(x.pw, true) : '<span class="muted">No pathway</span>') + '</td>' +
        '<td><select data-gov-tag="' + esc(x.p.id) + '" aria-label="Label for ' + esc(x.L) + '">' + GOV_TAGS.map(function(o){ return '<option value="' + o[0] + '"' + (x.t === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join("") + '</select></td>' +
        '<td><button class="btn subtle sm" data-gov-rm="' + esc(x.p.id) + '">Remove</button></td></tr>';
    }).join("") + '</tbody></table>' : '') + '</div>';
}

/* ---- the page ---- */
function govFactsHtml(items){ return items.length ? '<p class="govfh">What the figures say</p><ul class="govfacts">' + items.map(function(t){ return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>' : ''; }
function govBox(key, comm){
  const v = comm[key] || "";
  return '<div class="govbox"><label class="fld noprint" style="width:100%">Our commentary<textarea class="govtxt" data-gov-c="' + key + '" rows="3" maxlength="' + PCTX_CASE_MAX + '" placeholder="What this means, what we are doing about it, and what governors may want to ask"></textarea></label>' +
    '<div class="govprint" data-gov-print="' + key + '">' + (v ? '<strong>Commentary.</strong> ' + esc(v) : '') + '</div></div>';
}
function govStat(n, l, extra, cls){ return '<div class="stat' + (cls ? ' ' + cls : '') + '"><div class="n">' + n + '</div><div class="l">' + l + (extra || '') + '</div></div>'; }
function renderGovReport(){
  const host = document.getElementById("govBody");
  if(!host || ENTRY_MODE) return;
  const ae = document.activeElement;
  if(ae && host.contains(ae) && ae.tagName === "TEXTAREA") return;    /* don't redraw under someone typing */
  const drops = govDrops(), dSel = document.getElementById("govDrop"), cSel = document.getElementById("govCmp"), ySel = document.getElementById("govYear"), sub = document.getElementById("govSub");
  if(!drops.length){ host.innerHTML = '<div class="empty">No results or levels yet. The report fills in after the first data drop.</div>'; return; }
  if(!byId(drops, govDp)) govDp = drops[drops.length - 1].id;
  const dp = byId(drops, govDp), before = drops.slice(0, drops.indexOf(dp));
  const cmp = govCmp === "-" ? null : (byId(before, govCmp) || (before.length ? before[before.length - 1] : null));
  if(dSel) dSel.innerHTML = drops.slice().reverse().map(function(d){ return '<option value="' + esc(d.id) + '"' + (d.id === dp.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join("");
  if(cSel) cSel.innerHTML = before.slice().reverse().map(function(d){ return '<option value="' + esc(d.id) + '"' + (cmp && d.id === cmp.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join("") + '<option value="-"' + (cmp ? '' : ' selected') + '>Nothing</option>';
  const yrs = {};
  state.pupils.forEach(function(p){ if(p.year !== "" && p.year != null) yrs[String(p.year)] = true; });
  if(govYear && !yrs[govYear]) govYear = "";
  if(ySel) ySel.innerHTML = '<option value="">Whole school</option>' + Object.keys(yrs).sort(function(a, b){ return yearSortKey(a) - yearSortKey(b); }).map(function(y){ return '<option value="' + esc(y) + '"' + (y === govYear ? ' selected' : '') + '>Year ' + esc(y) + '</option>'; }).join("");
  const pupils = state.pupils.filter(function(p){ return !govYear || String(p.year) === govYear; });
  const school = (state.meta && state.meta.school) || "";
  if(sub) sub.textContent = (school ? school + " · " : "") + dp.name + " · " + (govYear ? "Year " + govYear : "whole school") + (cmp ? ", compared with " + cmp.name : "");
  const asms = govAsms(), S = asms.map(function(a){ return govSumm(a, dp, cmp, pupils); });
  const G = govProg(dp, pupils), H = cmp ? govProg(cmp, pupils) : null, C = govCtx(dp, pupils);
  const R = govRec(dp.id), comm = (R && R.data && R.data.c) || {}, PR = govPickRows(dp), rate = curCfg().rate;
  let h = pctxMissingNote();

  /* headlines */
  const on = govOn(G.k), onWas = H ? govOn(H.k) : null;
  h += '<section class="govsec"><h2>Headlines</h2><div class="stats">' +
    govStat(pupils.length, govYear ? "Pupils in Year " + esc(govYear) : "Pupils on roll", "", "brand") +
    govStat(on == null ? "–" : on + "%", "Pupil-subjects making expected progress", cmp ? govDeltaHtml(on, onWas, cmp.name) : "") +
    S.slice(0, 3).map(function(s){ const v = govPct(s.b.secure, s.b.n), was = s.w ? govPct(s.w.secure, s.w.n) : null; return govStat(v == null ? "–" : v + "%", esc(shortAsmName(s.a)) + " secure", cmp ? govDeltaHtml(v, was, cmp.name) : ""); }).join("") +
    govStat(C.attNow ? pctxPct(C.attNow.avg) : "–", "Attendance " + esc(C.cy) + " so far", C.attNow && C.attPrev ? govDeltaHtml(Math.round(C.attNow.avg * 10) / 10, Math.round(C.attPrev.avg * 10) / 10, C.py) : "", C.attNow && C.attNow.avg < 90 ? "watch" : "") +
    govStat(C.rpiNow ? C.rpiNow.tot : "–", "RPIs " + (C.terms.length ? esc(govTermsLabel(C)) + " " : "") + esc(C.cy), C.rpiNow && C.rpiPrev ? ' <span class="small muted">' + C.rpiPrev.tot + ' in the same ' + (C.terms.length === 1 ? 'term' : 'terms') + ' of ' + esc(C.py) + '</span>' : "") +
    '</div>' + govBox("sum", comm) + '</section>';

  /* summative tests */
  h += '<section class="govsec"><h2>Summative tests</h2>' + (S.length ? '<div class="govgrid">' + S.map(function(s){
      return '<div class="govcard"><strong>' + esc(s.a.name) + '</strong>' +
        (s.w ? '<div class="govbl"><span class="small muted">' + esc(cmp.name) + '</span>' + govBandBar(s.w) + '<span class="small">' + esc(govBandLine(s.w)) + '</span></div>' : '') +
        '<div class="govbl"><span class="small muted">' + esc(dp.name) + '</span>' + govBandBar(s.b) + '<span class="small">' + esc(govBandLine(s.b)) + '</span></div>' +
        '<p class="small muted" style="margin:6px 0 0">' + s.b.n + ' of ' + pupils.length + ' tested this school year' + (s.chg != null ? ' · ' + govSigned(s.chg) + esc(s.unit) + ' on average for the ' + s.chgN + ' tested again' : '') + '</p></div>';
    }).join("") + '</div><p class="hint">Each pupil’s latest result this school year, up to each drop. Concern, watch and secure use the thresholds set for each test under Set up → Assessments.</p>' : '') +
    govFactsHtml(govFactsSumm(S, cmp, pupils.length)) + govBox("summ", comm) +
    '<details class="noprint"><summary class="small" style="display:inline-block;min-height:24px;padding:3px 0;cursor:pointer">Choose the tests in this report</summary><div class="row" style="gap:14px;flex-wrap:wrap;margin:8px 0">' +
    govAsmsAll().map(function(a){ return '<label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-gov-asm="' + esc(a.id) + '"' + (asms.indexOf(a) >= 0 ? ' checked' : '') + '>' + esc(a.name) + '</label>'; }).join("") +
    '</div><p class="hint">This applies to every drop’s report. Until you choose, tests with “Star” in their name are used.</p></details></section>';

  /* progress in subjects */
  const pRow = function(name, k, kWas, bold){
    const v = govOn(k), was = kWas ? govOn(kWas) : null;
    return '<tr' + (bold ? ' class="govtot"' : '') + '><td>' + (bold ? '<strong>' + esc(name) + '</strong>' : esc(name)) + '</td><td class="num">' + k.judged + '</td><td style="min-width:150px">' + curBar(k) + '</td>' +
      '<td class="num"><strong>' + (v == null ? '–' : v + '%') + '</strong></td><td class="num">' + (v != null && was != null ? '<span class="' + (v > was ? 'ctxup' : (v < was ? 'ctxdown' : 'muted')) + '">' + (v === was ? '0' : govSigned(v - was)) + '</span>' : '<span class="muted">–</span>') + '</td>' +
      '<td class="num">' + k.behind + '</td><td class="num">' + k.well + '</td></tr>';
  };
  h += '<section class="govsec"><h2>Progress in subjects</h2>' +
    (G.k.judged ? '<div class="tablewrap"><table class="compact govprog"><thead><tr><th>Subject</th><th class="num">Judged</th><th></th><th class="num">On track or ahead</th><th class="num">' + (cmp ? 'Since ' + esc(cmp.name) : 'Change') + '</th><th class="num">Behind</th><th class="num">Well behind</th></tr></thead><tbody>' +
      G.per.map(function(x, i){ return x.k.judged ? pRow(x.su.name, x.k, H ? H.per[i].k : null) : ''; }).join("") + pRow("All subjects", G.k, H ? H.k : null, true) + '</tbody></table></div>' +
      '<p class="hint">On track or ahead means making at least ' + rate + ' of a level a year, judged as on Progress → Subjects up to ' + esc(dp.name) + '. Changes are in percentage points.</p>' : '') +
    govFactsHtml(govFactsProg(G, H, cmp)) + govBox("prog", comm) + '</section>';

  /* attendance and RPIs */
  h += '<section class="govsec"><h2>Attendance and RPIs</h2><div class="govgrid">' +
    '<div class="govcard"><strong>Attendance</strong>' + (C.attNow ? '<p class="govbig">' + pctxPct(C.attNow.avg) + ' <span class="small muted">' + esc(C.cy) + ' so far</span></p><p class="small">' + govPl(C.attNow.below, "pupil") + ' below 90% (' + govPct(C.attNow.below, C.attNow.n) + '%)</p>' : '<p class="muted small">No figures yet</p>') +
      (C.attPrev ? '<p class="small muted">' + esc(C.py) + ': ' + pctxPct(C.attPrev.avg) + ', ' + C.attPrev.below + ' below 90%</p>' : '') + '</div>' +
    '<div class="govcard"><strong>Restrictive physical interventions</strong>' + (C.rpiNow ? '<p class="govbig">' + C.rpiNow.tot + ' <span class="small muted">' + esc(govTermsLabel(C)) + ' ' + esc(C.cy) + '</span></p><p class="small">' + govPl(C.rpiNow.who, "pupil") + ' involved</p>' : '<p class="muted small">No figures yet</p>') +
      (C.rpiPrev ? '<p class="small muted">Same ' + (C.terms.length === 1 ? 'term' : 'terms') + ' of ' + esc(C.py) + ': ' + C.rpiPrev.tot + ', ' + govPl(C.rpiPrev.who, "pupil") + '</p>' : '') + '</div></div>' +
    '<p class="hint">From the figures imported under Pupils → Pupil list. Attendance is the average of pupils’ own figures; RPIs compare the same terms a year apart.</p>' +
    govFactsHtml(govFactsCtx(C)) + govBox("ctx", comm) + '</section>';

  /* pupils compared by AAA pathway */
  const CMP = govCompare(PR, dp, C, asms);
  h += '<section class="govsec"><h2>Pupils compared by AAA pathway</h2><p class="hint" style="margin-top:0">Named only as Pupil A, B, C, on screen and in print.</p>' + govPicker(PR) + CMP.html +
    (PR.rows.length ? govFactsHtml(govFactsCmp(PR, CMP.F)) + '<div class="govgrid">' + PR.rows.map(govCaseCard).join("") + '</div>' : '') + govBox("cmp", comm) + '</section>';

  if(R && R.data && R.data.at) h += '<p class="hint noprint">Report last changed ' + esc(fmtDateTime(R.data.at)) + (R.data.by ? ' by ' + esc(R.data.by) : '') + '.</p>';
  host.innerHTML = h;
  /* textareas filled after drawing, so commentary with line breaks or quotes comes back exactly */
  Array.prototype.forEach.call(host.querySelectorAll("[data-gov-c]"), function(t){ t.value = comm[t.getAttribute("data-gov-c")] || ""; });
}
function govOnInput(t){
  const k = t.getAttribute && t.getAttribute("data-gov-c");
  if(!k) return false;
  const dp = govCurDrop(); if(!dp) return true;
  const r = govEnsure(dp.id, acYearOf(dp.date));
  r.data.c = Object.assign({}, r.data.c || {}); r.data.c[k] = String(t.value).slice(0, PCTX_CASE_MAX);
  govTouch(r);
  const pv = document.querySelector('[data-gov-print="' + k + '"]'); if(pv) pv.innerHTML = r.data.c[k] ? '<strong>Commentary.</strong> ' + esc(r.data.c[k]) : '';
  return true;
}
function govOnChange(t){
  if(t.id === "govDrop"){ govDp = t.value; govCmp = ""; renderGovReport(); return true; }
  if(t.id === "govCmp"){ govCmp = t.value; renderGovReport(); return true; }
  if(t.id === "govYear"){ govYear = t.value; renderGovReport(); return true; }
  if(t.id === "govAdd"){
    const pid = t.value, dp = govCurDrop();
    if(pid && dp) govSetPicks(dp, function(l){ if(!l.some(function(x){ return x.p === pid; })) l.push({p:pid, t:""}); return l; });
    renderGovReport(); return true;
  }
  const tg = t.getAttribute && t.getAttribute("data-gov-tag");
  if(tg){
    const dp = govCurDrop();
    if(dp) govSetPicks(dp, function(l){ l.forEach(function(x){ if(x.p === tg) x.t = t.value; }); return l; });
    renderGovReport(); return true;
  }
  if(t.getAttribute && t.getAttribute("data-gov-asm")){
    const r = govEnsure("cfg", "");
    r.data.asm = Array.prototype.filter.call(document.querySelectorAll("[data-gov-asm]"), function(x){ return x.checked; }).map(function(x){ return x.getAttribute("data-gov-asm"); });
    govTouch(r); renderGovReport(); return true;
  }
  return false;
}
function govOnClick(e){
  const rm = e.target.closest("[data-gov-rm]");
  if(rm){
    const pid = rm.getAttribute("data-gov-rm"), dp = govCurDrop();
    if(dp) govSetPicks(dp, function(l){ return l.filter(function(x){ return x.p !== pid; }); });
    renderGovReport(); return true;
  }
  return false;
}

