/* ----- V43.1: the case study, from the start to now ----- */
/* the case in one line: what has got better, then what needs attention, worked out from the figures */
function caseHeadline(p, F){
  const good = [], bad = [], idx = curIndex(), rate = curCfg().rate;
  if(F.attA && F.attB && F.attA !== F.attB){ const d = F.attB.r.num - F.attA.r.num; if(d >= 2) good.push("attendance is up"); else if(d <= -2) bad.push("attendance is down"); }
  if(F.rpiA && F.rpiB && F.rpiA !== F.rpiB){ const d = F.rpiB.r.num - F.rpiA.r.num; if(d < 0) good.push("RPIs are down"); else if(d > 0) bad.push("RPIs are up"); }
  const pace = casePace(p.id, F.from, idx), pm = typeof pupilMetrics === "function" ? pupilMetrics(p, idx) : null;
  if(pace != null){
    if(pm && pm.preRate != null && pm.preRate > 0.05 && pace >= pm.preRate * 1.2 && pace >= rate * 0.75) good.push("progress is faster than before joining");
    else if(pace >= rate) good.push("progress is at the pace we expect");
    else if(pace < rate * 0.75) bad.push("progress is below what we expect");
  }
  const qa = F.quals.filter(function(x){ return x.achieved; }).length;
  if(qa) good.push(qa === 1 ? "a qualification is achieved" : qa + " qualifications are achieved");
  if(F.pwA && F.pwZ && F.pwA !== F.pwZ){ if(PATHWAYS.indexOf(F.pwZ) < PATHWAYS.indexOf(F.pwA)) good.push("the pathway has moved towards Attain"); else bad.push("the pathway has moved away from Attain"); }
  /* is it lasting: the same test as "Is the improvement lasting?" in the summary for governors */
  const last2 = function(list){ return list.length >= 2 ? [list[list.length - 2].r.num, list[list.length - 1].r.num] : null; };
  const la = last2(F.att), lr = last2(F.rpi);
  if(la && la[1] < la[0] && good.indexOf("attendance is up") >= 0) bad.push("attendance dipped in the latest period");
  if(lr && lr[1] > lr[0] && good.indexOf("RPIs are down") >= 0) bad.push("RPIs rose in the latest term");
  const list = function(a){ return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; };
  const cap = function(s){ return s.charAt(0).toUpperCase() + s.slice(1); };
  if(!good.length && !bad.length) return {a:"Not enough figures yet to compare with the start.", b:""};
  if(!good.length) return {a:"", b:cap(list(bad.slice(0, 3))) + "."};
  return {a:cap(list(good.slice(0, 3))) + (bad.length ? ", but " : "."), b:bad.length ? list(bad.slice(0, 2)) + "." : ""};
}
/* what followed the first update that something changed after (what happened next, not proof of cause) */
function caseWhy(F, notes){
  const eff = notes.filter(function(n){ const d = (n.data || {}).d || ""; return !F.from || d >= F.from; }).slice().reverse()
    .map(function(n){ const d = n.data || {}; return {d:d.d || "", t:String(d.t || "").split("\n")[0], a:caseAfter(F, d.d || "")}; }).filter(function(x){ return x.a; });
  if(!eff.length) return "";
  const x = eff[0], t = x.t.length > 48 ? x.t.slice(0, 46).replace(/\s+\S*$/, "") + "…" : x.t;
  return "After “" + t + "” (" + fmtDate(x.d) + "): " + x.a + ".";
}
/* the band: the case in one line, and four numbers from the start to now */
function caseBandHtml(p, F, notes){
  const H = caseHeadline(p, F), why = caseWhy(F, notes), idx = curIndex(), rate = curCfg().rate;
  const tile = function(label, big, sub, sub2){ return '<div class="povk"><span class="povkl">' + esc(label) + '</span><span class="povkn">' + big + '</span><span class="povks">' + sub + '</span>' + (sub2 ? '<span class="povks2">' + sub2 + '</span>' : '') + '</div>'; };
  const move = function(d, goodUp, unit){ if(!d) return '<span>no change</span>'; const r = Math.round(Math.abs(d) * 10) / 10; return '<span class="pov-' + ((d > 0) === goodUp ? 'good' : 'bad') + '">' + (d > 0 ? '▲ ' : '▼ ') + r + (unit || '') + '</span>'; };
  let t = "";
  if(F.attB){
    const was = F.attA && F.attA !== F.attB ? F.attA : null;
    t += tile("Attendance", esc(pctxPct(F.attB.r.num)), was ? move(F.attB.r.num - was.r.num, true, " pts") + ' from ' + esc(pctxPct(was.r.num)) : esc(pctxShortTerm(F.attB.r)),
      was ? esc(pctxShortTerm(was.r)) + ' → ' + esc(pctxShortTerm(F.attB.r)) : '');
  } else t += tile("Attendance", "—", "no figures yet", "");
  if(F.rpiB){
    const was = F.rpiA && F.rpiA !== F.rpiB ? F.rpiA : null;
    t += tile("RPIs a term", esc(String(F.rpiB.r.num)), was ? move(F.rpiB.r.num - was.r.num, false, "") + ' from ' + esc(String(was.r.num)) : esc(pctxShortTerm(F.rpiB.r)),
      was ? esc(pctxShortTerm(was.r)) + ' → ' + esc(pctxShortTerm(F.rpiB.r)) : '');
  } else t += tile("RPIs a term", "—", "no figures yet", "");
  const pace = casePace(p.id, F.from, idx), lsubs = F.subs.filter(function(x){ return x.steps != null; }), steps = lsubs.reduce(function(a, x){ return a + x.steps; }, 0);
  const across = lsubs.length + ' subject' + (lsubs.length === 1 ? '' : 's');
  t += tile("Progress", pace != null ? fmtRate(pace) + '<small> levels/yr</small>' : (lsubs.length ? (steps > 0 ? '+' : '') + steps + '<small> steps</small>' : '—'),
    pace != null ? '<span class="pov-' + (pace >= rate ? 'good' : (pace < rate * 0.75 ? 'bad' : 'mid')) + '">' + (pace >= rate ? 'at or above' : (pace < rate * 0.75 ? 'below' : 'a little below')) + '</span> the ' + rate + ' expected' : (lsubs.length ? 'across ' + across : 'no levels yet'),
    lsubs.length ? (steps >= 0 ? '+' : '') + steps + ' steps across ' + across : '');
  const qAch = F.quals.filter(function(x){ return x.achieved; });
  if(qAch.length) t += tile("Qualifications", qAch.length + '<small> achieved</small>', esc(qAch.slice(0, 2).map(function(x){ return qualShort(x.q); }).join(" · ")), F.quals.length + ' taken');
  else if(F.pwA && F.pwZ && F.pwA !== F.pwZ) t += tile("AAA pathway", '<span class="povkw">' + esc(PATHWAY_LABELS[F.pwZ] || F.pwZ) + '</span>', '<span class="pov-' + (PATHWAYS.indexOf(F.pwZ) < PATHWAYS.indexOf(F.pwA) ? 'good">towards' : 'bad">away from') + ' Attain</span>', 'from ' + esc(PATHWAY_LABELS[F.pwA] || F.pwA));
  else t += tile("Curriculum", String(F.secZ) + '<small> secure</small>', F.secZ !== F.secA ? move(F.secZ - F.secA, true, "") + ' since the start' : 'statements secure', '');
  return '<div class="povband cband"><div class="povlead"><span class="povkl">Since ' + esc(fmtDate(F.from) || "the start") + ' in one line</span><p class="povheadline">' + esc(H.a) + (H.b ? '<em>' + esc(H.b) + '</em>' : '') + '</p>' +
    (why ? '<p class="povwhy">' + esc(why) + ' What followed, not proof of cause.</p>' : '') + '</div>' + t + '</div>';
}
/* everything on one time line: attendance, RPIs and the levels gained since the start, with each update,
   pathway move and qualification on its date. Shaded: before the case study. SVG, so it prints as it shows. */
const CTL_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function caseLevelsGained(F){
  /* at each data drop, the average change since each subject's starting level, in levels (levels only: V42.20) */
  const byD = {}, nm = {};
  F.subs.forEach(function(x){
    if(!x.a || x.a.score == null) return;
    x.ser.forEach(function(s){
      if(isGradeResult(s.r)) return;
      const v = resultScore(s.r), d = String(s.dp.date || "").slice(0, 10);
      if(v == null || !d) return;
      (byD[d] = byD[d] || []).push(v - x.a.score); nm[d] = s.dp.name;
    });
  });
  return Object.keys(byD).sort().map(function(d){ const l = byD[d]; return {d:d, name:nm[d], v:l.reduce(function(s, v){ return s + v; }, 0) / l.length, n:l.length}; });
}
function caseEvents(p, F, notes){
  return notes.map(function(n){ const d = n.data || {}; return {d:String(d.d || "").slice(0, 10), k:"note", t:String(d.t || "").split("\n")[0]}; })
    .concat(F.logs.filter(function(l){ return l.to && l.to !== l.from; }).map(function(l){ return {d:String(l.ts).slice(0, 10), k:"aaa", t:"AAA pathway: " + (l.from ? (PATHWAY_LABELS[l.from] || l.from) + " → " : "") + (PATHWAY_LABELS[l.to] || l.to)}; }))
    .concat(F.quals.filter(function(x){ return x.achieved; }).map(function(x){ const a = qualAchievedAt(p.id, x.q.id); return a && a.date ? {d:String(a.date).slice(0, 10), k:"qual", t:"Achieved " + qualTitle(x.q)} : null; }).filter(Boolean))
    .filter(function(e){ return e.d && (!F.from || e.d >= F.from); })
    .sort(function(a, b){ return a.d < b.d ? -1 : (a.d > b.d ? 1 : 0); });
}
function caseTimelineHtml(p, F, notes){
  const DAY = 864e5, YEAR = 365.25 * DAY, rate = curCfg().rate, tf = F.from ? dateMs(F.from) : null;
  const LG = caseLevelsGained(F), EV = caseEvents(p, F, notes);
  if(!F.att.length && !F.rpi.length && LG.length < 2) return "";
  const all = [].concat(F.att.map(function(x){ return x.d; }), F.rpi.map(function(x){ return x.d; }), LG.map(function(x){ return x.d; }), EV.map(function(e){ return e.d; })).filter(Boolean).sort();
  let t0 = dateMs(all[0]);
  if(tf != null) t0 = Math.min(Math.max(t0, tf - YEAR), tf - 60 * DAY);   /* up to a year before the start */
  let t1 = Math.max(dateMs(all[all.length - 1]), dateMs(todayIso()));
  t1 += (t1 - t0) * 0.02;
  const inWin = function(d){ const m = dateMs(d); return m >= t0 && m <= t1; };
  const att = F.att.filter(function(x){ return inWin(x.d); }), rpi = F.rpi.filter(function(x){ return inWin(x.d); });
  const lg = LG.filter(function(x){ return inWin(x.d); }), ev = EV.filter(function(e){ return inWin(e.d); });
  const W = 1000, L = 128, R = 72, PW = W - L - R;
  const X = function(ms){ return L + (ms - t0) / (t1 - t0) * PW; }, f = function(v){ return v.toFixed(1); };
  const lanes = [];
  if(att.length) lanes.push({k:"att", h:104});
  if(rpi.length) lanes.push({k:"rpi", h:76});
  if(lg.length >= 2) lanes.push({k:"lv", h:120});
  if(!lanes.length) return "";
  const EVH = 44, lane = {};
  let y = EVH; lanes.forEach(function(l){ l.y = y; y += l.h; lane[l.k] = l; });
  const AX = y, H = AX + 28;
  const n1 = function(v){ return Math.round(v * 10) / 10; }, sgn = function(v){ const r = n1(v); return (r > 0 ? "+" : (r < 0 ? "−" : "")) + Math.abs(r).toFixed(1); };
  const lab = function(l, a, b){ return '<text class="ctl-lab" x="0" y="' + (l.y + 22) + '">' + esc(a) + '</text>' + b.map(function(x, i){ return '<text class="ctl-sub" x="0" y="' + (l.y + 38 + i * 14) + '">' + esc(x) + '</text>'; }).join(""); };
  const line = function(pts, cls){ return pts.length > 1 ? '<polyline class="' + cls + '" points="' + pts.map(function(q){ return f(q.x) + "," + f(q.y); }).join(" ") + '"/>' : ''; };
  /* grey up to the start, in colour from the last point before it */
  const twoTone = function(pts, cls){
    if(tf == null) return line(pts, cls);
    let i = 0; while(i < pts.length && pts[i].ms < tf) i++;
    return line(pts.slice(0, Math.min(pts.length, i + 1)), cls + " b") + line(pts.slice(Math.max(0, i - 1)), cls);
  };
  let s = "";
  if(tf != null && X(tf) > L) s += '<rect class="ctl-before" x="' + L + '" y="0" width="' + f(X(tf) - L) + '" height="' + AX + '"/>';
  lanes.forEach(function(l){ s += '<line class="ctl-sep" x1="0" x2="' + W + '" y1="' + l.y + '" y2="' + l.y + '"/>'; });
  if(lane.att){
    const l = lane.att, vs = att.map(function(x){ return x.r.num; }), lo = Math.min(80, Math.floor((Math.min.apply(null, vs) - 2) / 10) * 10), hi = 100;
    const Y = function(v){ return l.y + 10 + (hi - v) / (hi - lo) * (l.h - 20); };
    const pts = att.map(function(x){ return {x:X(dateMs(x.d)), y:Y(x.r.num), ms:dateMs(x.d), x0:x}; });
    s += lab(l, "Attendance", ["dotted line: 90%"]) +
      '<line class="ctl-ref" x1="' + L + '" x2="' + (W - R) + '" y1="' + f(Y(90)) + '" y2="' + f(Y(90)) + '"/>' + twoTone(pts, "ctl-line") +
      pts.map(function(q){ return '<circle class="ctl-dot' + (tf != null && q.ms < tf ? ' b' : '') + '" cx="' + f(q.x) + '" cy="' + f(q.y) + '" r="4"><title>' + esc(pctxShortTerm(q.x0.r) + ": " + pctxPct(q.x0.r.num)) + '</title></circle>'; }).join("") +
      '<text class="ctl-val" x="' + (W - R + 12) + '" y="' + f(pts[pts.length - 1].y + 4) + '">' + esc(pctxPct(att[att.length - 1].r.num)) + '</text>';
  }
  if(lane.rpi){
    const l = lane.rpi, mx = Math.max(4, Math.max.apply(null, rpi.map(function(x){ return x.r.num; })));
    let gap = 60; for(let i = 1; i < rpi.length; i++) gap = Math.min(gap, X(dateMs(rpi[i].d)) - X(dateMs(rpi[i - 1].d)));
    const bw = Math.max(6, Math.min(24, gap * 0.55)), base = l.y + l.h - 10, top = l.y + 20;
    s += lab(l, "RPIs a term", tf != null ? ["grey: before the start"] : []);
    rpi.forEach(function(x){
      const cx = X(dateMs(x.d)), hg = x.r.num / mx * (base - top), b = tf != null && dateMs(x.d) < tf;
      s += '<rect class="ctl-bar' + (b ? ' b' : '') + '" x="' + f(cx - bw / 2) + '" y="' + f(base - Math.max(hg, 1.5)) + '" width="' + f(bw) + '" height="' + f(Math.max(hg, 1.5)) + '" rx="2"><title>' + esc(pctxShortTerm(x.r) + ": " + x.r.num + " RPI" + (x.r.num === 1 ? "" : "s")) + '</title></rect>' +
        '<text class="ctl-barlab" x="' + f(cx) + '" y="' + f(base - Math.max(hg, 1.5) - 4) + '">' + x.r.num + '</text>';
    });
    s += '<line class="ctl-zero" x1="' + L + '" x2="' + (W - R) + '" y1="' + base + '" y2="' + base + '"/>' +
      '<text class="ctl-val" x="' + (W - R + 12) + '" y="' + (base - 2) + '">' + rpi[rpi.length - 1].r.num + '</text>';
  }
  if(lane.lv){
    const l = lane.lv, z = lg[lg.length - 1], expAt = function(ms){ return tf != null ? rate * Math.max(0, ms - tf) / YEAR : null; };
    const vs = lg.map(function(x){ return x.v; }).concat([0], tf != null ? [expAt(t1)] : []);
    const lo = Math.min.apply(null, vs) - 0.15, hi = Math.max(0.5, Math.max.apply(null, vs)) + 0.15;
    const Y = function(v){ return l.y + 14 + (hi - v) / (hi - lo) * (l.h - 28); };
    const pts = lg.map(function(x){ return {x:X(dateMs(x.d)), y:Y(x.v), ms:dateMs(x.d), x0:x}; });
    s += lab(l, "Levels gained", ["since the start, on", "average · dotted:", "expected"]) +
      '<line class="ctl-zero" x1="' + L + '" x2="' + (W - R) + '" y1="' + f(Y(0)) + '" y2="' + f(Y(0)) + '"/>' +
      (tf != null ? '<line class="ctl-exp" x1="' + f(X(tf)) + '" y1="' + f(Y(0)) + '" x2="' + f(X(t1)) + '" y2="' + f(Y(expAt(t1))) + '"/>' : '') + twoTone(pts, "ctl-lv") +
      pts.map(function(q){ return '<circle class="ctl-lvdot' + (tf != null && q.ms < tf ? ' b' : '') + '" cx="' + f(q.x) + '" cy="' + f(q.y) + '" r="4"><title>' + esc((q.x0.name || fmtDate(q.x0.d)) + ": " + sgn(q.x0.v) + " levels on average, " + q.x0.n + " subject" + (q.x0.n === 1 ? "" : "s")) + '</title></circle>'; }).join("") +
      '<text class="ctl-val" x="' + (W - R + 12) + '" y="' + f(Y(z.v) + 4) + '">' + sgn(z.v) + '</text>' +
      (tf != null ? '<text class="ctl-sub" x="' + (W - R + 12) + '" y="' + f(Y(z.v) + 19) + '">exp ' + sgn(expAt(dateMs(z.d))) + '</text>' : '');
  }
  /* the start, and each event on its date */
  if(tf != null){
    const sx = X(tf);
    s += '<line class="ctl-start" x1="' + f(sx) + '" x2="' + f(sx) + '" y1="4" y2="' + AX + '"/>' +
      '<text class="ctl-tag" x="' + f(sx + 7) + '" y="14">Case study starts ' + esc(fmtDate(F.from)) + '</text>' +
      (sx - L > 64 ? '<text class="ctl-tag" x="' + (L + 7) + '" y="14">Before</text>' : '');
  }
  let lastX = -99;
  ev.forEach(function(e, i){
    const ex = X(dateMs(e.d)), mx = Math.max(ex, lastX + 20); lastX = mx;
    s += '<line class="ctl-evline" x1="' + f(ex) + '" x2="' + f(ex) + '" y1="' + (EVH - 4) + '" y2="' + AX + '"/>' +
      '<g class="ctl-ev ctl-ev-' + e.k + '"><circle cx="' + f(mx) + '" cy="29" r="9"/><text x="' + f(mx) + '" y="33">' + (i + 1) + '</text><title>' + esc(fmtDate(e.d) + ": " + e.t) + '</title></g>';
  });
  /* the dates: term starts, or Septembers over a long span */
  const T = [];
  for(let yy = new Date(t0).getFullYear(); yy <= new Date(t1).getFullYear(); yy++) [0, 3, 8].forEach(function(m){ const ms = new Date(yy, m, 1).getTime(); if(ms >= t0 && ms <= t1) T.push(ms); });
  T.sort(function(a, b){ return a - b; });
  const few = T.length > 9;
  s += '<line class="ctl-axline" x1="' + L + '" x2="' + (W - R) + '" y1="' + AX + '" y2="' + AX + '"/>';
  T.filter(function(ms){ return !few || new Date(ms).getMonth() === 8; }).forEach(function(ms){
    const d = new Date(ms), tx = X(ms);
    s += '<line class="ctl-tick" x1="' + f(tx) + '" x2="' + f(tx) + '" y1="' + AX + '" y2="' + (AX + 5) + '"/><text class="ctl-axis" x="' + f(tx) + '" y="' + (AX + 19) + '">' + CTL_MONTHS[d.getMonth()] + " " + (few ? d.getFullYear() : String(d.getFullYear()).slice(2)) + '</text>';
  });
  const words = [];
  if(att.length) words.push("attendance " + (att.length > 1 ? pctxPct(att[0].r.num) + " to " : "") + pctxPct(att[att.length - 1].r.num));
  if(rpi.length) words.push("RPIs " + (rpi.length > 1 ? rpi[0].r.num + " to " : "") + rpi[rpi.length - 1].r.num + " a term");
  if(lg.length >= 2) words.push("levels gained since the start " + sgn(lg[lg.length - 1].v) + " on average" + (tf != null ? ", expected " + sgn(rate * Math.max(0, dateMs(lg[lg.length - 1].d) - tf) / YEAR) : ""));
  if(ev.length) words.push(ev.length + " update" + (ev.length === 1 ? "" : "s") + " and events marked");
  const tbl = function(cap, head, rows){ return '<table class="compact"><caption>' + esc(cap) + '</caption><thead><tr>' + head.map(function(h, i){ return '<th' + (i ? ' class="num"' : '') + '>' + esc(h) + '</th>'; }).join("") + '</tr></thead><tbody>' +
    rows.map(function(r){ return '<tr>' + r.map(function(c, i){ return '<td' + (i ? ' class="num"' : '') + '>' + esc(c) + '</td>'; }).join("") + '</tr>'; }).join("") + '</tbody></table>'; };
  return '<section class="povcard ctlcard"><h2>Progress since ' + esc(fmtDate(F.from) || "the start") + ', on one time line</h2>' +
    '<p class="povsubh">Attendance, RPIs and levels share the dates along the bottom. Shaded: before the case study. Numbered: updates' + (ev.some(function(e){ return e.k === "aaa"; }) ? ', pathway moves' : '') + (ev.some(function(e){ return e.k === "qual"; }) ? ', qualifications' : '') + '.</p>' +
    '<div class="ctlwrap"><svg class="ctl" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc("Time line: " + words.join("; ") + ".") + '">' + s + '</svg></div>' +
    (ev.length ? '<ol class="ctlkey">' + ev.map(function(e, i){ return '<li><span class="ctlk ctl-ev-' + e.k + '" aria-hidden="true">' + (i + 1) + '</span><span><strong>' + esc(fmtDate(e.d)) + '</strong> ' + esc(e.t.length > 90 ? e.t.slice(0, 88).replace(/\s+\S*$/, "") + "…" : e.t) + '</span></li>'; }).join("") + '</ol>' : '') +
    '<details class="ctlfig noprint"><summary class="small">The figures behind the time line</summary><div class="ctlfigs">' +
      (att.length ? tbl("Attendance", ["Period", "Attendance"], att.map(function(x){ return [pctxShortTerm(x.r), pctxPct(x.r.num)]; })) : '') +
      (rpi.length ? tbl("RPIs", ["Term", "RPIs"], rpi.map(function(x){ return [pctxShortTerm(x.r), String(x.r.num)]; })) : '') +
      (lg.length >= 2 ? tbl("Levels gained since the start", ["Data drop", "On average", "Subjects"], lg.map(function(x){ return [x.name || fmtDate(x.d), sgn(x.v), String(x.n)]; })) : '') +
    '</div></details></section>';
}
