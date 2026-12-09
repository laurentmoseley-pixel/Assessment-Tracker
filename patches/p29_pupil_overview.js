/* ===================== V42.21: the pupil overview =====================
   One screen per pupil: what the data says in a few written lines, four numbers that each carry a
   comparison, every subject as a small trend line with its status (the ones that need attention
   first), and attendance, RPIs, tests and pathway at the side. The detail that was here before
   follows underneath. Levels and GCSE grades are drawn on their own scales, never joined (V42.20).
   "On track" is each subject's latest result this year, as everywhere else. */
const POV_ORDER = {well:0, behind:1, noresult:2, early:3, baseline:4, nobase:5, none:6, ontrack:7, ahead:8};
const POV_JUDGED = {ahead:1, ontrack:1, behind:1, well:1};
function povSubjects(p, idx){
  const ay = currentAY();
  return (state.subjects || []).filter(function(su){ return isLevelSubjT(su) && !isHidden("ps:" + p.id + "|" + su.id) && takesSubject(p, su, ay); }).map(function(su){
    const S = subjStatus(p, su, idx);
    if(S.qual) return {su:su, S:S, st:S.st, q:S.qual, pts:[]};
    const ser = S.ser || [];
    const onG = !!(ser.length && isGradeResult(ser[ser.length - 1].r));
    const pts = ser.filter(function(x){ return isGradeResult(x.r) === onG; }).slice(-6);
    if(!pts.length) return null;
    return {su:su, S:S, st:S.st, onG:onG, pts:pts};
  }).filter(Boolean).sort(function(a, b){
    const oa = POV_ORDER[a.st] != null ? POV_ORDER[a.st] : 6, ob = POV_ORDER[b.st] != null ? POV_ORDER[b.st] : 6;
    return oa - ob || a.su.name.localeCompare(b.su.name);
  });
}
/* a subject's last few results as a small line, on its own scale, with the expected path dotted */
function povSpark(p, x){
  const pts = x.pts;
  if(!pts.length) return '';
  const val = function(r){ return x.onG ? gradeFraction(r.value) : resultScore(r); };
  const ys = pts.map(function(q){ return val(q.r); });
  const d0 = pts[0].dp.date, d1 = pts[pts.length - 1].dp.date;
  let e0 = null, e1 = null;
  if(x.onG){ const R = gcseRefFinal(p, x.su.id, curIndex()); if(R.v != null){ e0 = ks4PathAt(p, R.v, d0); e1 = ks4PathAt(p, R.v, d1); } }
  else { const sp = x.S.j && x.S.j.start; if(sp && sp.score != null && sp.date){ const r = curCfg().rate; e0 = sp.score + r * Math.max(0, yearsBetween(sp.date, d0) || 0); e1 = sp.score + r * Math.max(0, yearsBetween(sp.date, d1) || 0); } }
  const all = ys.concat(e0 != null ? [e0, e1] : []).filter(function(v){ return v != null && isFinite(v); });
  if(!all.length) return '';
  let lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
  if(hi - lo < 1){ const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
  const W = 150, H = 26, pad = 3, t0 = dateMs(d0), span = Math.max(1, dateMs(d1) - t0);
  const X = function(d){ return pts.length === 1 ? W / 2 : pad + (W - 2 * pad) * (dateMs(d) - t0) / span; };
  const Y = function(v){ return H - pad - (H - 2 * pad) * (v - lo) / (hi - lo); };
  const col = {well:"var(--concern-strong)", behind:"var(--watch-strong)", ontrack:"var(--secure-strong)", ahead:"var(--above-strong)"}[x.st] || "var(--ink-faint)";
  const line = pts.map(function(q, i){ return X(q.dp.date).toFixed(1) + "," + Y(ys[i]).toFixed(1); }).join(" ");
  return '<svg class="povspark" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
    (e0 != null && pts.length > 1 ? '<line x1="' + X(d0).toFixed(1) + '" y1="' + Y(e0).toFixed(1) + '" x2="' + X(d1).toFixed(1) + '" y2="' + Y(e1).toFixed(1) + '" class="povexp"/>' : '') +
    (pts.length > 1 ? '<polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round"/>' : '') +
    '<circle cx="' + X(d1).toFixed(1) + '" cy="' + Y(ys[ys.length - 1]).toFixed(1) + '" r="3" fill="' + col + '"/></svg>';
}
/* the written lines: progress, the subject that needs attention, and the context around them */
function povStory(p, subs, F, pm, onG){
  const lines = [], judged = subs.filter(function(x){ return POV_JUDGED[x.st]; });
  const on = judged.filter(function(x){ return x.st === "ahead" || x.st === "ontrack"; }).length;
  if(judged.length >= 2){
    let t = "On track or ahead in " + on + " of " + judged.length + " subjects";
    if(pm.rmsRate != null && pm.preRate != null && pm.preRate > 0.05){
      const x = pm.rmsRate / pm.preRate;
      t += x >= 1.1 ? ", " + (Math.round(x * 10) / 10) + "× their pace before joining" : (x <= 0.9 ? ", slower than before joining" : ", about their pace before joining");
    }
    if(pm.gapChange != null && Math.abs(pm.gapChange) >= 0.1) t += "; the gap to age has " + (pm.gapChange < 0 ? "closed" : "widened") + " by " + Math.abs(pm.gapChange).toFixed(1) + " years since joining";
    lines.push([on / judged.length >= 0.7 ? "up" : (on / judged.length >= 0.5 ? "dot" : "down"), t + "."]);
  }
  const worst = subs.filter(function(x){ return x.st === "well" || x.st === "behind"; });
  if(worst.length){
    const w = worst[0];
    let t = "";
    if(w.q){ t = w.su.name + ": " + qualTitle(w.q.qual) + (w.q.qnow && w.q.qnow.grade ? ", " + w.q.qnow.grade : "") + (w.st === "well" ? ", down on the drop before" : ", at risk") + "."; }
    else {
      const last = w.pts[w.pts.length - 1];
      let run = 1; for(let i = w.pts.length - 2; i >= 0 && w.pts[i].r.value === last.r.value; i--) run++;
      if(run >= 3) t = w.su.name + " hasn’t moved for " + run + " drops (" + resultLabel(last.r) + " since " + w.pts[w.pts.length - run].dp.name + ")" + (w.st === "well" ? " and is now well behind" : " and is behind") + ".";
      else if(w.onG){ const g = w.S.g; t = w.su.name + ": working at " + gradeWhole(last.r.value) + (g && g.expNow != null ? ", should be about " + gradeLabel(g.expNow) + " by now" : "") + "."; }
      else { const j = w.S.j; t = w.su.name + " is " + (w.st === "well" ? "well behind" : "behind") + ": " + last.r.value + (j && j.expected != null ? ", expected about " + lvlLabel(j.expected) : "") + "."; }
    }
    if(worst.length > 1) t += " Also behind: " + worst.slice(1, 3).map(function(x){ return x.su.name; }).join(" and ") + (worst.length > 3 ? " and " + (worst.length - 3) + " more" : "") + ".";
    lines.push(["down", t]);
  } else if(judged.length) lines.push(["up", "No subject is behind."]);
  const ctx = [];
  if(F.aNow && F.aPrev){ const d = F.aNow.v - F.aPrev.v; if(Math.abs(d) >= 1) ctx.push("attendance " + (d > 0 ? "up " : "down ") + Math.abs(Math.round(d)) + " points on last year, to " + pctxPct(F.aNow.v)); }
  if(F.rNow != null && F.rPrev != null && F.rNow !== F.rPrev) ctx.push("RPIs " + (F.rNow < F.rPrev ? "down" : "up") + " from " + F.rPrev + " to " + F.rNow + " (" + triTermsLabel(F.terms) + ")");
  const ay0 = ayStartDate(currentAY());
  const mv = logsFor(p.id).filter(function(l){ return isRealMove(l) && ay0 && String(l.ts).slice(0, 10) >= ay0; }).sort(function(a, b){ return String(a.ts).localeCompare(String(b.ts)); }).pop();
  if(mv) ctx.push("moved to " + (PATHWAY_LABELS[mv.to] || mv.to) + " in " + fmtDate(String(mv.ts).slice(0, 10)));
  if(ctx.length) lines.push(["dot", ctx.join("; ").replace(/^./, function(c){ return c.toUpperCase(); }) + "."]);
  if(lines.length < 4 && typeof triPatterns === "function"){ const P = triPatterns(p, F); if(P.length) lines.push(["dot", P[0][1]]); }
  return lines;
}
function povBars(vals, opt){
  if(!vals.length) return '<div class="muted small">None recorded</div>';
  const W = 180, H = 46, n = vals.length, bw = Math.min(24, (W - (n - 1) * 6) / n);
  const lo = opt.lo != null ? opt.lo : 0, hi = Math.max(opt.hi != null ? opt.hi : 0, Math.max.apply(null, vals.map(function(v){ return v.v; })), lo + 1);
  return '<svg class="povbars" viewBox="0 0 ' + W + ' ' + (H + 12) + '" role="img" aria-label="' + esc(opt.label + ": " + vals.map(function(v){ return v.l + " " + v.t; }).join(", ")) + '">' +
    vals.map(function(v, i){ const h = Math.max(2, (H - 4) * (Math.max(lo, v.v) - lo) / (hi - lo)), x = i * (bw + 6);
      return '<rect x="' + x.toFixed(1) + '" y="' + (H - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" class="' + (i === n - 1 ? 'povbarnow' : 'povbar') + '"><title>' + esc(v.l + ": " + v.t) + '</title></rect>' +
        (i === n - 1 ? '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H + 11) + '" text-anchor="middle" class="povbart">' + esc(v.t) + '</text>' : ''); }).join("") + '</svg>';
}
function profileOverviewHtml(p){
  if(ENTRY_MODE) return "";
  const idx = curIndex(), F = triFacts(p), subs = povSubjects(p, idx), pm = pupilMetrics(p, idx);
  const dps = shownDrops(), cur = latestStartedDrop(), ci = cur ? dps.findIndex(function(d){ return d.id === cur.id; }) : -1, prev = ci > 0 ? dps[ci - 1] : null;
  const judged = subs.filter(function(x){ return POV_JUDGED[x.st]; }), on = judged.filter(function(x){ return x.st === "ahead" || x.st === "ontrack"; }).length;
  let onPrev = null;
  if(prev && judged.length){ onPrev = 0; subs.forEach(function(x){ const s = subjStatus(p, x.su, idx, prev).st; if(s === "ahead" || s === "ontrack") onPrev++; }); }
  const onG = subs.filter(function(x){ return x.onG; });
  const tile = function(label, big, sub, tone){ return '<div class="povk' + (tone ? ' povk-' + tone : '') + '"><span class="povkl">' + esc(label) + '</span><span class="povkn">' + big + '</span><span class="povks">' + sub + '</span></div>'; };
  let tiles = tile("On track", judged.length ? on + ' of ' + judged.length : '—',
    judged.length ? (onPrev != null && prev ? (on > onPrev ? '↑ from ' + onPrev + ' at ' + esc(prev.name) : (on < onPrev ? '↓ from ' + onPrev + ' at ' + esc(prev.name) : 'the same as at ' + esc(prev.name))) : 'subjects on track or ahead') : 'no judged results yet',
    judged.length ? (on / judged.length >= 0.7 ? "good" : (on / judged.length >= 0.5 ? "" : "bad")) : "");
  tiles += tile("Pace here", pm.rmsRate != null ? fmtRate(pm.rmsRate) + '<small> a year</small>' : '—',
    pm.rmsRate != null ? (pm.preRate != null ? fmtRate(pm.preRate) + ' before joining' : 'levels a year since joining') : 'needs a baseline and a year of levels',
    pm.rmsRate != null && pm.preRate != null ? (pm.rmsRate >= pm.preRate ? "good" : "bad") : "");
  if(onG.length){
    const lk = onG.map(function(x){ const m = subjectMetrics(p, x.su, idx); return {n:x.su.name, g:m.gcse}; }).filter(function(x){ return x.g != null; });
    const n4 = lk.filter(function(x){ return gcseRank(x.g) >= 4; }).length;
    tiles += tile("Likely GCSE", lk.length ? '4+ in ' + n4 + '<small> of ' + lk.length + '</small>' : '—', lk.slice(0, 3).map(function(x){ return esc(x.n) + ' ' + esc(x.g); }).join(' · ') || 'no grades yet', "");
  } else {
    tiles += tile("Against age", pm.behindNow != null ? esc(fmtYears(pm.behindNow)) : '—',
      pm.behindBase != null ? esc(fmtYears(pm.behindBase)) + ' on entry' + (pm.gapChange != null ? (pm.gapChange < -0.05 ? ' · closing' : (pm.gapChange > 0.05 ? ' · widening' : ' · steady')) : '') : 'needs a date of birth',
      pm.gapChange != null ? (pm.gapChange < -0.05 ? "good" : (pm.gapChange > 0.05 ? "bad" : "")) : "");
  }
  if(F.aNow || F.aPrev){
    const A = F.aNow || F.aPrev, dA = F.aNow && F.aPrev ? F.aNow.v - F.aPrev.v : null;
    tiles += tile("Attendance", pctxPct(A.v), dA != null ? (dA >= 0 ? '↑ ' : '↓ ') + Math.abs(Math.round(dA)) + ' pts on ' + esc(F.py) : esc(F.aNow ? F.cy + ' so far' : F.py), A.v >= 95 ? "good" : (A.v < 90 ? "bad" : ""));
  } else {
    const sc = F.summ.filter(function(x){ return x.l.ev.status === "concern"; }).length;
    tiles += tile("Tests", F.summ.length ? (sc ? sc + ' concern' + (sc === 1 ? '' : 's') : 'No concerns') : '—', F.summ.length ? 'latest of ' + F.summ.length : 'no results yet', F.summ.length ? (sc ? "bad" : "good") : "");
  }
  const story = povStory(p, subs, F, pm, onG.length > 0);
  const mark = {up:'<span class="povup" aria-hidden="true">▲</span>', down:'<span class="povdown" aria-hidden="true">▼</span>', dot:'<span class="povdot" aria-hidden="true">●</span>'};
  const row = function(x){
    const now = x.q ? (x.q.qnow && x.q.qnow.grade ? x.q.qnow.grade : (QUAL_STATUS_BY[x.q.qnow.status] || {}).label || "") : (x.onG ? 'G' + gradeWhole(x.pts[x.pts.length - 1].r.value) : x.pts[x.pts.length - 1].r.value);
    const tag = x.q ? qualRowTag(x.q) : curTag(x.st);
    const words = x.su.name + ": " + (x.q ? qualTitle(x.q.qual) + " " + now : (x.onG ? "GCSE grade " : "level ") + now) + ", " + ((CUR_STATUS[x.st] || CUR_STATUS.none).label) + (x.pts.length > 1 ? "; results " + x.pts.map(function(q){ return q.r.value; }).join(", ") : "");
    return '<div class="povrow"><span class="povsub">' + esc(x.su.name) + (x.onG ? ' <span class="muted small">GCSE</span>' : '') + '</span>' +
      (x.q ? '<span class="muted small">' + esc(qualShort(x.q.qual)) + '</span>' : povSpark(p, x)) + '<strong class="povnow">' + esc(now) + '</strong><span>' + tag + '</span><span class="vh">' + esc(words) + '</span></div>';
  };
  const okSubs = subs.filter(function(x){ return x.st === "ontrack" || x.st === "ahead"; }), needSubs = subs.filter(function(x){ return !(x.st === "ontrack" || x.st === "ahead"); });
  const att = triAttSeries(p.id).slice(-6).map(function(x){ return {v:x.r.num, t:pctxPct(x.r.num), l:x.r.period + " " + x.r.year}; });
  const rpi = triRpiSeries(p.id).slice(-6).map(function(x){ return {v:x.r.num, t:String(x.r.num), l:x.r.period + " " + x.r.year}; });
  const moves = logsFor(p.id).filter(isRealMove).sort(function(a, b){ return String(a.ts).localeCompare(String(b.ts)); });
  const path = moves.slice(-3).map(function(l){ return PATHWAY_LABELS[l.to] || l.to; });
  const tests = F.summ.map(function(x){ return '<span class="tag t-' + (x.l.ev.status === "concern" ? 'concern' : (x.l.ev.status === "watch" ? 'watch' : (x.l.ev.status === "secure" ? 'secure' : 'none'))) + '">' + esc(shortAsmName(x.a)) + '</span>'; }).join(" ");
  return '<section class="pov" aria-label="Overview">' +
    '<div class="povtiles">' + tiles + '</div>' +
    (story.length ? '<ul class="povstory">' + story.map(function(l){ return '<li>' + mark[l[0]] + esc(l[1]) + '</li>'; }).join("") + '</ul>' : '') +
    '<div class="povgrid"><div class="povsubs">' +
      (subs.length ? '<div class="povrow povhead"><span>Subject</span><span>Last results · dotted: expected</span><span>Now</span><span></span></div>' + needSubs.concat(okSubs).map(row).join("")
                   : '<div class="empty">No levels or grades yet.</div>') +
    '</div><aside class="povrail">' +
      '<div class="povrl">Attendance</div>' + povBars(att, {lo:50, hi:100, label:"Attendance"}) +
      '<div class="povrl">RPIs</div>' + povBars(rpi, {lo:0, label:"RPIs"}) +
      (tests ? '<div class="povrl">Tests</div><div class="povtests">' + tests + '</div>' : '') +
      '<div class="povrl">Pathway</div><div class="small">' + (path.length ? esc(path.join(" → ")) + (moves.length ? ' <span class="muted">since ' + esc(fmtDate(String(moves[moves.length - 1].ts).slice(0, 10))) + '</span>' : '') : (p.pathway ? esc(PATHWAY_LABELS[p.pathway] || p.pathway) : '<span class="muted">None set</span>')) + '</div>' +
    '</aside></div>' +
    '<h3 class="povdetail">Details</h3></section>';
}
