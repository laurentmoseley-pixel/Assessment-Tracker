/* ----- V42.11: attendance, RPIs and progress together (SLT only) -----
   The top of the pupil profile: attendance now with its trend, RPIs against the same terms last year,
   subjects on track and summative tests, then the patterns across them in plain sentences.
   The governors report gets the same across the school, by attendance band.
   Patterns to discuss, never causes. */
const TRI_BANDS = [["95", "95% or more", 95, 101], ["90", "90 to 95%", 90, 95], ["80", "80 to 90%", 80, 90], ["0", "Below 80%", -1, 80]];
function triBandPhrase(b){ return b[0] === "0" ? "below 80%" : b[1]; }
function triPts(d){ return Math.round(Math.abs(d) * 10) / 10; }
function triAttSeries(pid){
  return pctxOf(pid, "att").filter(function(r){ return r.num != null && r.period !== "Year"; })
    .map(function(r){ return {r:r, d:pctxPeriodDate(r.year, r.period)}; }).filter(function(x){ return x.d; })
    .sort(function(a, b){ return a.d < b.d ? -1 : (a.d > b.d ? 1 : 0); });
}
function triRpiSeries(pid){
  return pctxOf(pid, "rpi").filter(function(r){ return r.num != null; })
    .map(function(r){ return {r:r, d:pctxPeriodDate(r.year, r.period)}; }).filter(function(x){ return x.d; })
    .sort(function(a, b){ return a.d < b.d ? -1 : (a.d > b.d ? 1 : 0); });
}
/* everything one pupil's patterns are worked out from */
function triFacts(p){
  const cy = pctxCurYear(), py = pctxPrevYear(cy), idx = curIndex(), dp = latestStartedDrop();
  const aNow = pctxAttYear(p.id, cy), aPrev = pctxAttYear(p.id, py);
  const terms = PCTX_TERMS.filter(function(t){ return !!pctxFind(p.id, "rpi", cy, t); });
  const rNow = terms.length ? pctxRpiYear(p.id, cy, terms) : null, rPrev = terms.length ? pctxRpiYear(p.id, py, terms) : null;
  const rLast = pctxRpiYear(p.id, py);
  let on = 0, judged = 0; const behind = [], rates = [];
  (state.subjects || []).forEach(function(su){
    if(su.active === false || isHidden("ps:" + p.id + "|" + su.id)) return;
    const S = subjStatus(p, su, idx, dp);
    if(["ahead", "ontrack", "behind", "well"].indexOf(S.st) < 0) return;
    judged++;
    if(S.st === "ahead" || S.st === "ontrack") on++; else behind.push(su.name);
    if(dp){ const m = subjectMetrics(p, su, idx, dp.date); if(m && m.rmsRate != null && !isNaN(m.rmsRate)) rates.push(m.rmsRate); }
  });
  const summ = (state.assessments || []).filter(function(a){ return a.active !== false; }).map(function(a){ const l = latestSummative(p, a); return l ? {a:a, l:l} : null; }).filter(Boolean);
  return {cy:cy, py:py, dp:dp, aNow:aNow, aPrev:aPrev, aLatest:pctxAttLatest(p.id), terms:terms, rNow:rNow, rPrev:rPrev, rLast:rLast,
    on:on, judged:judged, behind:behind, rate:rates.length ? avgOf(rates) : null, summ:summ, conflicts:summativeConflicts(p, idx)};
}
function triTermsLabel(terms){ return terms.length === 3 ? "this year" : terms.join(" and "); }
/* the patterns, strongest first: [tone, sentence] */
function triPatterns(p, F){
  const out = [], A = F.aNow ? F.aNow.v : null, A0 = F.aPrev ? F.aPrev.v : null, dA = A != null && A0 != null ? A - A0 : null;
  const b = F.judged - F.on, share = F.judged ? b / F.judged : null, onShare = F.judged ? F.on / F.judged : null;
  const subj = function(n){ return n + " of " + F.judged + " subject" + (F.judged === 1 ? "" : "s"); };
  /* attendance with progress */
  if(A != null && F.judged >= 2){
    if(A < 90 && share >= 0.5) out.push(["concern", "Attendance is " + pctxPct(A) + " and they’re behind in " + subj(b) + ". Missed learning is likely part of the gap, so attendance support comes first."]);
    else if(A >= 95 && share >= 0.5) out.push(["watch", "Attendance is good (" + pctxPct(A) + "), but they’re behind in " + subj(b) + ". Absence doesn’t explain the gap: look at needs, access to the curriculum and teaching."]);
    else if(A < 90 && onShare >= 0.75) out.push(["good", "On track in " + subj(F.on) + " despite " + pctxPct(A) + " attendance. What’s working in lessons is worth protecting, and better attendance would add to it."]);
    else if(A >= 95 && onShare >= 0.75) out.push(["good", "Attending well (" + pctxPct(A) + ") and on track in " + subj(F.on) + "."]);
  }
  /* attendance with RPIs, against last year */
  const rUp = F.rNow != null && F.rPrev != null && F.rNow > F.rPrev, rDown = F.rNow != null && F.rPrev != null && F.rNow < F.rPrev;
  const rTxt = F.rNow != null && F.rPrev != null ? F.rPrev + " → " + F.rNow + " RPIs in " + triTermsLabel(F.terms) + ", against the same " + (F.terms.length === 1 ? "term" : "terms") + " last year" : "";
  if(dA != null && dA >= 3 && rDown) out.push(["good", "Attendance is up " + triPts(dA) + " points on last year and RPIs are down (" + rTxt + "): signs of settling."]);
  else if(dA != null && dA <= -3 && rUp) out.push(["concern", "Attendance is down " + triPts(dA) + " points on last year and RPIs are up (" + rTxt + "). Together they’re worth a review of the support plan."]);
  else {
    if(dA != null && Math.abs(dA) >= 3) out.push([dA > 0 ? "good" : "watch", "Attendance is " + (dA > 0 ? "up " : "down ") + triPts(dA) + " points on last year (" + pctxPct(A0) + " in " + F.py + ")."]);
    if(rUp && onShare != null && onShare >= 0.75) out.push(["watch", "RPIs are up (" + rTxt + "), but learning is holding up: on track in " + subj(F.on) + "."]);
    else if(rUp) out.push(["concern", "RPIs are up (" + rTxt + ")" + (share != null && share >= 0.5 ? ", and they’re behind in " + subj(b) : "") + "."]);
    else if(rDown) out.push(["good", "RPIs are down (" + rTxt + ")."]);
  }
  /* tests against levels */
  F.conflicts.slice(0, 2).forEach(function(c){ out.push(["watch", "Tests and levels disagree. " + c.why + ". Worth checking the two judgements against each other."]); });
  /* AAA pathway fit */
  if(p.pathway === "attend" && A != null && A >= 95) out.push(["info", "On the Attend pathway with " + pctxPct(A) + " attendance: worth checking the pathway still fits."]);
  if(p.pathway === "attain" && share != null && share >= 0.5 && F.judged >= 2) out.push(["watch", "On the Attain pathway but behind in " + subj(b) + "."]);
  return out;
}
function triTile(label, big, sub, cls, spark){
  return '<div class="tritile' + (cls ? ' tri-' + cls : '') + '"><div class="tril">' + label + '</div><div class="trin">' + big + (spark ? '<span class="trispark">' + spark + '</span>' : '') + '</div>' + (sub ? '<div class="tris">' + sub + '</div>' : '') + '</div>';
}
function profileGlanceHtml(p){
  if(ENTRY_MODE) return "";
  const F = triFacts(p);
  const att = triAttSeries(p.id), rpi = triRpiSeries(p.id);
  const A = F.aNow || F.aPrev, Ay = F.aNow ? F.cy : F.py;
  const dA = F.aNow && F.aPrev ? F.aNow.v - F.aPrev.v : null;
  const arrow = function(d, goodUp){ if(d == null || Math.abs(d) < 0.05) return ""; const good = goodUp ? d > 0 : d < 0; return ' <span class="' + (good ? 'ctxup' : 'ctxdown') + '">' + (d > 0 ? '▲' : '▼') + '</span>'; };
  let tiles = "";
  tiles += triTile("Attendance " + esc(Ay) + (F.aNow ? " so far" : ""), A ? pctxPct(A.v) + arrow(dA, true) : '<span class="muted">–</span>',
    A ? (dA != null ? govSigned(dA) + ' pts on ' + esc(F.py) : (F.aLatest ? esc(F.aLatest.period + ' ' + F.aLatest.year) + ': ' + pctxPct(F.aLatest.num) : '')) + (att.length > 1 ? ' · since ' + esc(att[0].r.period + ' ' + att[0].r.year) : '') : 'No figures yet',
    A ? pctxBand(A.v) : "", att.length > 1 ? sparkline(att.slice(-12).map(function(x){ return x.r.num; })) : "");
  const rBig = F.rNow != null ? String(F.rNow) : (F.rLast != null ? String(F.rLast) : '<span class="muted">–</span>');
  tiles += triTile("RPIs " + (F.rNow != null ? esc(triTermsLabel(F.terms)) + " " + esc(F.cy) : esc(F.py)), rBig + (F.rNow != null && F.rPrev != null ? arrow(F.rNow - F.rPrev, false) : ''),
    F.rNow != null && F.rPrev != null ? F.rPrev + ' in the same ' + (F.terms.length === 1 ? 'term' : 'terms') + ' of ' + esc(F.py) : (F.rNow == null && F.rLast == null ? 'No figures yet' : ''),
    F.rNow != null && F.rPrev != null ? (F.rNow > F.rPrev ? "concern" : (F.rNow < F.rPrev ? "secure" : "")) : "", rpi.length > 1 ? sparkline(rpi.slice(-9).map(function(x){ return x.r.num; })) : "");
  const sc = {concern:0, watch:0, secure:0};
  F.summ.forEach(function(x){ if(sc[x.l.ev.status] != null) sc[x.l.ev.status]++; });
  const sCon = F.summ.filter(function(x){ return x.l.ev.status === "concern"; }).map(function(x){ return shortAsmName(x.a); });
  tiles += triTile("Summative tests", F.summ.length ? (sc.concern ? sc.concern + ' concern' + (sc.concern === 1 ? '' : 's') : 'No concerns') : '<span class="muted">–</span>',
    F.summ.length ? (sCon.length ? esc(sCon.slice(0, 3).join(', ')) : sc.secure + ' secure' + (sc.watch ? ', ' + sc.watch + ' to watch' : '')) + ' · latest of ' + F.summ.length : 'No results yet',
    F.summ.length ? (sc.concern ? "concern" : (sc.watch ? "watch" : "secure")) : "");
  const P = triPatterns(p, F);
  return '<div class="triwrap"><div class="trigrid">' + tiles + '</div>' +
    (P.length ? '<div class="tripat"><div class="tripath">What the data says together</div><ul>' + P.map(function(x){ return '<li class="tri-' + x[0] + '">' + esc(x[1]) + '</li>'; }).join("") + '</ul>' +
      '<p class="hint" style="margin:4px 0 0">Patterns to discuss, not causes. Attendance and RPIs are SLT only.</p></div>' : '') + '</div>';
}

/* ----- the governors report: the same across the school, by attendance band ----- */
function govTri(dp, pupils, C, asms){
  const idx = curIndex(), a0 = asms[0] || null;
  const rows = TRI_BANDS.map(function(b){ return {b:b, ps:[]}; }), none = [];
  pupils.forEach(function(p){
    const a = pctxAttYear(p.id, C.cy);
    if(!a){ none.push(p); return; }
    rows.filter(function(r){ return a.v >= r.b[2] && a.v < r.b[3]; })[0].ps.push(p);
  });
  const subs = (state.subjects || []).filter(function(s){ return s.active; });
  const stat = function(ps){
    const keep = {}; ps.forEach(function(p){ keep[p.id] = true; });
    const all = [];
    subs.forEach(function(su){ subjectRows(su, dp, idx).forEach(function(r){ if(r.p && keep[r.p.id]) all.push(r); }); });
    const k = statusCounts(all);
    let rTot = 0, rWho = 0;
    ps.forEach(function(p){ const n = C.terms.length ? pctxRpiYear(p.id, C.cy, C.terms) : null; if(n){ rTot += n; rWho++; } });
    let sN = 0, sSec = 0;
    if(a0){ const V = govSummView(a0, dp, ps); Object.keys(V).forEach(function(id){ const s = V[id].ev.status; if(s === "concern" || s === "watch" || s === "secure"){ sN++; if(s === "secure") sSec++; } }); }
    return {n:ps.length, on:govOn(k), judged:k.judged, rTot:rTot, rWho:rWho, star:sN ? govPct(sSec, sN) : null, starN:sN};
  };
  rows.forEach(function(r){ r.s = stat(r.ps); });
  return {rows:rows, none:none.length, a0:a0};
}
function govFactsTri(T, C){
  const out = [], has = T.rows.filter(function(r){ return r.s.n && r.s.on != null; });
  if(has.length < 2) return ["Not enough pupils with attendance figures and levels to compare yet."];
  const top = has[0], bot = has[has.length - 1];
  out.push("Pupils attending " + triBandPhrase(top.b) + " are on track or ahead in " + top.s.on + "% of their subjects; pupils attending " + triBandPhrase(bot.b) + ", " + bot.s.on + "%.");
  const rAll = T.rows.reduce(function(a, r){ return a + r.s.rTot; }, 0);
  if(rAll && C.terms.length){
    const low = T.rows.filter(function(r){ return r.b[2] < 90; }).reduce(function(a, r){ return a + r.s.rTot; }, 0);
    out.push(govPct(low, rAll) + "% of this year’s RPIs involve pupils attending below 90%.");
  }
  if(T.a0){
    const st = has.filter(function(r){ return r.s.star != null; });
    if(st.length >= 2) out.push(shortAsmName(T.a0) + ": " + st[0].s.star + "% secure among pupils attending " + triBandPhrase(st[0].b) + ", " + st[st.length - 1].s.star + "% among those attending " + triBandPhrase(st[st.length - 1].b) + ".");
  }
  out.push("These are patterns across the school, not causes: pupils with low attendance often have other needs too.");
  return out;
}
function govTriHtml(T, C, comm, dp){
  const dash = '<span class="muted">–</span>';
  return '<section class="govsec"><h2>Attendance, RPIs and progress together</h2>' +
    '<div class="tablewrap"><table class="compact govtri"><thead><tr><th>Attendance<br><span class="muted">' + esc(C.cy) + ' so far</span></th><th class="num">Pupils</th><th class="num">Subjects on track<br>or ahead</th>' +
    '<th class="num">Pupils<br>with RPIs</th><th class="num">RPIs<br><span class="muted">' + esc(C.terms.length ? govTermsLabel(C) : '') + '</span></th>' + (T.a0 ? '<th class="num">' + esc(shortAsmName(T.a0)) + '<br>secure</th>' : '') + '</tr></thead><tbody>' +
    T.rows.map(function(r){
      const s = r.s;
      return '<tr><td><span class="tag t-' + (r.b[2] >= 95 ? 'secure' : (r.b[2] >= 90 ? 'watch' : 'concern')) + '">' + esc(r.b[1]) + '</span></td><td class="num">' + s.n + '</td>' +
        '<td class="num">' + (s.on != null ? '<strong>' + s.on + '%</strong> <span class="muted small">of ' + s.judged + '</span>' : dash) + '</td>' +
        '<td class="num">' + (s.n ? s.rWho : dash) + '</td><td class="num">' + (s.n && C.terms.length ? s.rTot : dash) + '</td>' +
        (T.a0 ? '<td class="num">' + (s.star != null ? s.star + '% <span class="muted small">of ' + s.starN + '</span>' : dash) + '</td>' : '') + '</tr>';
    }).join("") + '</tbody></table></div>' +
    '<p class="hint">Pupils grouped by their attendance this school year. ' + (T.none ? T.none + ' pupil' + (T.none === 1 ? '' : 's') + ' without an attendance figure ' + (T.none === 1 ? 'isn’t' : 'aren’t') + ' included. ' : '') + 'Progress judged at ' + esc(dp.name) + '.</p>' +
    govFactsHtml(govFactsTri(T, C)) + govBox("tri", comm) + '</section>';
}
