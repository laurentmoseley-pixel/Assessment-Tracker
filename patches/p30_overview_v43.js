/* V43: the headline: the term in one line, the part that needs attention picked out */
function povHeadline(subs, pm){
  const judged = subs.filter(function(x){ return POV_JUDGED[x.st]; }), on = judged.filter(function(x){ return x.st === "ahead" || x.st === "ontrack"; }).length;
  const worst = subs.filter(function(x){ return x.st === "well" || x.st === "behind"; }).map(function(x){ return x.su.name; });
  let a;
  if(pm.rmsRate != null && pm.preRate != null && pm.preRate > 0.05){ const x = pm.rmsRate / pm.preRate; a = x >= 1.1 ? "Faster here than before joining" : (x <= 0.9 ? "Slower here than before joining" : "About their pace before joining"); }
  else if(judged.length) a = "On track or ahead in " + on + " of " + judged.length + " subjects";
  else a = "Not enough results yet to judge progress";
  const names = worst.slice(0, 2).join(" and ") + (worst.length > 2 ? " and " + (worst.length - 2) + " more" : "");
  if(!worst.length) return {a:a + (judged.length ? ", with no subject behind." : "."), b:""};
  return {a:a + (/^Slower/.test(a) ? ", and " : ", but "), b:names + (worst.length === 1 ? " is" : " are") + " behind."};
}
function profileOverviewHtml(p){
  if(ENTRY_MODE) return "";
  const idx = curIndex(), F = triFacts(p), subs = povSubjects(p, idx), pm = pupilMetrics(p, idx);
  const dps = shownDrops(), cur = latestStartedDrop(), ci = cur ? dps.findIndex(function(d){ return d.id === cur.id; }) : -1, prev = ci > 0 ? dps[ci - 1] : null;
  const judged = subs.filter(function(x){ return POV_JUDGED[x.st]; }), on = judged.filter(function(x){ return x.st === "ahead" || x.st === "ontrack"; }).length;
  let onPrev = null;
  if(prev && judged.length){ onPrev = 0; subs.forEach(function(x){ const s = subjStatus(p, x.su, idx, prev).st; if(s === "ahead" || s === "ontrack") onPrev++; }); }
  const onG = subs.filter(function(x){ return x.onG; });
  const tile = function(label, big, sub, tone){ return '<div class="povk"><span class="povkl">' + esc(label) + '</span><span class="povkn">' + big + '</span><span class="povks' + (tone ? ' pov-' + tone : '') + '">' + sub + '</span></div>'; };
  let tiles = tile("On track", judged.length ? on + '<small> of ' + judged.length + '</small>' : '—',
    judged.length ? (onPrev != null && prev ? (on > onPrev ? '▲ ' + (on - onPrev) + ' since ' + esc(prev.name) : (on < onPrev ? '▼ ' + (onPrev - on) + ' since ' + esc(prev.name) : 'the same as at ' + esc(prev.name))) : 'subjects on track or ahead') : 'no judged results yet',
    onPrev != null ? (on > onPrev ? "good" : (on < onPrev ? "bad" : "")) : "");
  tiles += tile("Pace here", pm.rmsRate != null ? fmtRate(pm.rmsRate) + '<small> levels/yr</small>' : '—',
    pm.rmsRate != null ? (pm.preRate != null ? (pm.preRate > 0.05 ? (Math.round(pm.rmsRate / pm.preRate * 10) / 10) + '× before joining <span class="muted">(' + fmtRate(pm.preRate) + ')</span>' : fmtRate(pm.preRate) + ' before joining') : 'levels a year since joining') : 'needs a baseline and a year of levels',
    pm.rmsRate != null && pm.preRate != null ? (pm.rmsRate >= pm.preRate ? "good" : "bad") : "");
  if(onG.length){
    const em = /^(english|maths?|mathematics)\b/i;
    const lk = onG.map(function(x){ const m = subjectMetrics(p, x.su, idx); return {n:x.su.name, g:m.gcse}; }).filter(function(x){ return x.g != null; })
      .sort(function(a, b){ return (em.test(b.n) ? 1 : 0) - (em.test(a.n) ? 1 : 0) || a.n.localeCompare(b.n); });
    const n4 = lk.filter(function(x){ return gcseRank(x.g) >= 4; }).length;
    tiles += tile("Likely GCSE 4+", lk.length ? n4 + '<small> of ' + lk.length + '</small>' : '—', lk.slice(0, 2).map(function(x){ return esc(x.n) + ' ' + esc(x.g); }).join(' · ') || 'no grades yet', "");
  } else {
    tiles += tile("Against age", pm.behindNow != null ? esc(fmtYears(pm.behindNow)).replace(/ yrs /, '<small> yrs </small>') : '—',
      pm.behindBase != null ? esc(fmtYears(pm.behindBase)) + ' on entry' + (pm.gapChange != null ? (pm.gapChange < -0.05 ? ' · closing' : (pm.gapChange > 0.05 ? ' · widening' : ' · steady')) : '') : 'needs a date of birth',
      pm.gapChange != null ? (pm.gapChange < -0.05 ? "good" : (pm.gapChange > 0.05 ? "bad" : "")) : "");
  }
  if(F.aNow || F.aPrev){
    const A = F.aNow || F.aPrev, dA = F.aNow && F.aPrev ? F.aNow.v - F.aPrev.v : null;
    tiles += tile("Attendance", pctxPct(A.v), dA != null ? (dA >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(dA)) + ' pts on last year' : esc(F.aNow ? F.cy + ' so far' : F.py), dA != null ? (dA >= 0 ? "good" : "bad") : "");
  } else {
    const sc = F.summ.filter(function(x){ return x.l.ev.status === "concern"; }).length;
    tiles += tile("Tests", F.summ.length ? (sc ? sc + '<small> concern' + (sc === 1 ? '' : 's') + '</small>' : 'None<small> of concern</small>') : '—', F.summ.length ? 'latest of ' + F.summ.length : 'no results yet', F.summ.length ? (sc ? "bad" : "good") : "");
  }
  const H = povHeadline(subs, pm);
  const why = povStory(p, subs, F, pm, onG.length > 0).slice(1).map(function(l){ return l[1].replace(/\.$/, ""); });
  const card = function(x){
    const now = x.q ? (x.q.qnow && x.q.qnow.grade ? x.q.qnow.grade : (QUAL_STATUS_BY[x.q.qnow.status] || {}).label || "") : (x.onG ? 'G' + gradeWhole(x.pts[x.pts.length - 1].r.value) : x.pts[x.pts.length - 1].r.value);
    const lab = x.q ? (QUAL_STATUS_BY[x.q.qnow.status] || {}).label || "" : (CUR_STATUS[x.st] || CUR_STATUS.none).label.replace("—", "");
    const words = x.su.name + ": " + (x.q ? qualTitle(x.q.qual) + " " + now : (x.onG ? "GCSE grade " : "level ") + now) + ", " + ((CUR_STATUS[x.st] || CUR_STATUS.none).label) + (x.pts.length > 1 ? "; results " + x.pts.map(function(q){ return q.r.value; }).join(", ") : "");
    return '<div class="povc pov-' + esc(x.st) + '"><div class="povc1"><span class="povcn">' + esc(x.su.name) + '</span><span class="povcv">' + esc(now) + '</span></div>' +
      '<div class="povcs">' + esc(lab) + (x.onG ? ' <span class="muted">· GCSE</span>' : '') + (x.q ? ' <span class="muted">· ' + esc(qualShort(x.q.qual)) + '</span>' : '') + '</div>' +
      (x.q ? '' : povSpark(p, x)) + '<span class="vh">' + esc(words) + '</span></div>';
  };
  const att = triAttSeries(p.id).slice(-8).map(function(x){ return {v:x.r.num, t:String(Math.round(x.r.num)), l:x.r.period}; });
  const rpi = triRpiSeries(p.id).slice(-4).map(function(x){ return {v:x.r.num, t:String(x.r.num), l:x.r.period.slice(0, 3) + " " + String(x.r.year).slice(2, 4)}; });
  const moves = logsFor(p.id).filter(isRealMove).sort(function(a, b){ return String(a.ts).localeCompare(String(b.ts)); });
  const steps = moves.length ? [PATHWAY_LABELS[moves[0].from] || moves[0].from].concat(moves.map(function(l){ return PATHWAY_LABELS[l.to] || l.to; })).filter(Boolean).slice(-3) : (p.pathway ? [PATHWAY_LABELS[p.pathway] || p.pathway] : []);
  const tests = F.summ.map(function(x){ const s = x.l.ev.status; return '<span class="povchip pov-' + (s === "concern" ? 'well' : (s === "watch" ? 'behind' : (s === "secure" ? 'ontrack' : 'none'))) + '">' + esc(shortAsmName(x.a)) + ': ' + esc(s === "concern" ? "concern" : (s === "watch" ? "to watch" : (s === "secure" ? "secure" : "—"))) + '</span>'; }).join("");
  const dpName = cur ? cur.name : "This term";
  return '<section class="pov" aria-label="Overview">' +
    '<div class="povband"><div class="povlead"><span class="povkl">' + esc(dpName) + ' in one line</span><p class="povheadline">' + esc(H.a) + (H.b ? '<em>' + esc(H.b) + '</em>' : '') + '</p>' +
      (why.length ? '<p class="povwhy">' + esc(why.join(" · ")) + '</p>' : '') + '</div>' + tiles + '</div>' +
    '<div class="povgrid"><section class="povcard"><h2>Subjects</h2><p class="povsubh">Needs attention first · last six results, dotted line = where they should be</p>' +
      (subs.length ? '<div class="povcards">' + subs.map(card).join("") + '</div>' : '<div class="empty">No levels or grades yet.</div>') +
      (subs.some(function(x){ return x.onG; }) && subs.some(function(x){ return !x.onG && !x.q; }) ? '<p class="povsubh" style="margin:10px 0 0">Levels and GCSE grades are separate scales.</p>' : '') + '</section>' +
    '<aside class="povcard povctx"><h2>Around the learning</h2><p class="povsubh">Attendance, RPIs, pathway and tests</p>' +
      '<h3>Attendance by half-term</h3>' + povBars(att, {lo:50, hi:100, label:"Attendance", ref:90, labels:true}) +
      '<h3>RPIs by term</h3>' + povBars(rpi, {lo:0, label:"RPIs", labels:true, good:true}) +
      '<h3>Pathway</h3><div class="povsteps">' + (steps.length ? steps.map(function(s, i){ return '<span class="' + (i === steps.length - 1 ? 'now' : '') + '">' + esc(s) + (i === steps.length - 1 && moves.length ? ' · ' + esc(povMonth(moves[moves.length - 1].ts).replace(/^(\w{3})\w*/, "$1")) : '') + '</span>'; }).join('<span class="povarrow" aria-hidden="true">→</span>') : '<span class="muted">None set</span>') + '</div>' +
      (tests ? '<h3>Tests</h3><div class="povsteps">' + tests + '</div>' : '') +
    '</aside></div><h3 class="povdetail">Details</h3></section>';
}
