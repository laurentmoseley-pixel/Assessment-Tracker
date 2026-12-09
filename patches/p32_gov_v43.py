# V43.2: the governors report: the drop in one line, one chart per question, commentary out of the way until used
import sys
sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
NEW = r'''/* ----- V43.2: the governors report in one line, and a chart for each question ----- */
function govHeadline(G, H, S, C){
  const good = [], bad = [], on = govOn(G.k), was = H ? govOn(H.k) : null, pts = function(d){ return d + " point" + (d === 1 ? "" : "s"); };
  if(on != null){
    if(was == null) good.push(on + "% of pupil-subjects are on track or ahead");
    else if(on === was) good.push("on track holds at " + on + "%");
    else if(on > was) good.push("on track is up " + pts(on - was) + " to " + on + "%");
    else bad.push("on track is down " + pts(was - on) + " to " + on + "%");
  }
  S.slice(0, 3).forEach(function(s){
    const v = govPct(s.b.secure, s.b.n), w = s.w && s.w.n ? govPct(s.w.secure, s.w.n) : null;
    if(v == null || w == null) return;
    const d = v - w, nm = shortAsmName(s.a) + " secure";
    if(d >= 2) good.push(nm + " is up " + pts(d) + " to " + v + "%"); else if(d <= -2) bad.push(nm + " is down " + pts(-d) + " to " + v + "%");
  });
  if(C.attNow && C.attPrev){
    const d = Math.round((C.attNow.avg - C.attPrev.avg) * 10) / 10;
    if(d >= 1) good.push("attendance is up " + d + " points on " + C.py); else if(d <= -1) bad.push("attendance is down " + (-d) + " points on " + C.py + ", at " + pctxPct(C.attNow.avg));
  }
  if(C.rpiNow && C.rpiPrev && C.rpiNow.tot !== C.rpiPrev.tot){
    const same = "the same " + (C.terms.length === 1 ? "term" : "terms") + " last year";
    if(C.rpiNow.tot < C.rpiPrev.tot) good.push("RPIs are down to " + C.rpiNow.tot + " from " + C.rpiPrev.tot + " in " + same);
    else bad.push("RPIs are up to " + C.rpiNow.tot + " from " + C.rpiPrev.tot + " in " + same);
  }
  const list = function(a){ return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; };
  const cap = function(s){ return s.charAt(0).toUpperCase() + s.slice(1); };
  if(!good.length && !bad.length) return {a:"Not enough figures yet to sum up this drop.", b:""};
  if(!good.length) return {a:"", b:cap(list(bad.slice(0, 3))) + "."};
  return {a:cap(list(good.slice(0, 3))) + (bad.length ? ", but " : "."), b:bad.length ? list(bad.slice(0, 3)) + "." : ""};
}
function govShortDrop(n){ return String(n || "").replace("Autumn", "Aut").replace("Spring", "Spr").replace("Summer", "Sum").replace(/ 20(\d\d)$/, " $1"); }
/* on track or ahead at each of the last six drops: the same figure as the headline, drop by drop */
function govTrendSvg(pts, label){
  if(pts.length < 2) return '<p class="muted small">The trend shows from the second drop.</p>';
  const W = 460, H = 158, T = 24, B = 30, n = pts.length, vs = pts.map(function(p){ return p.v; });
  const lo = Math.max(0, Math.floor((Math.min.apply(null, vs) - 8) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max.apply(null, vs) + 2) / 10) * 10 + (Math.max.apply(null, vs) >= 98 ? 0 : 0));
  const X = function(i){ return 30 + i * (W - 60) / (n - 1); }, Y = function(v){ return T + (Math.max(hi, lo + 1) - v) / Math.max(1, hi - lo) * (H - T - B); };
  let s = '<line class="govbase" x1="0" x2="' + W + '" y1="' + (H - B) + '" y2="' + (H - B) + '"/>' +
    '<text class="govreft" x="0" y="' + (Y(hi) - 8).toFixed(1) + '">' + hi + '%</text><line class="govgrid" x1="0" x2="' + W + '" y1="' + Y(hi).toFixed(1) + '" y2="' + Y(hi).toFixed(1) + '"/>' +
    '<text class="govreft" x="0" y="' + (Y(lo) - 4).toFixed(1) + '">' + lo + '%</text>' +
    '<polyline class="govline" points="' + pts.map(function(p, i){ return X(i).toFixed(1) + "," + Y(p.v).toFixed(1); }).join(" ") + '"/>';
  pts.forEach(function(p, i){
    s += '<circle class="govdot' + (i === n - 1 ? ' now' : '') + '" cx="' + X(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (i === n - 1 ? 5 : 4) + '"><title>' + esc(p.l + ": " + p.v + "% (" + p.k.judged + " judged)") + '</title></circle>' +
      '<text class="govv" x="' + X(i).toFixed(1) + '" y="' + (Y(p.v) - 10).toFixed(1) + '">' + p.v + '%</text><text class="govt" x="' + X(i).toFixed(1) + '" y="' + (H - B + 17) + '">' + esc(govShortDrop(p.l)) + '</text>';
  });
  return '<svg class="govsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label + ": " + pts.map(function(p){ return p.l + " " + p.v + "%"; }).join(", ")) + '">' + s + '</svg>';
}
/* last year against this year, period by period: last year grey, this year in colour with its value */
function govColsSvg(groups, opt){
  const vs = []; groups.forEach(function(g){ if(g.a != null) vs.push(g.a); if(g.b != null) vs.push(g.b); });
  if(!vs.length) return '<p class="muted small">No figures yet.</p>';
  const W = 460, H = 158, T = 24, B = 30, n = groups.length, both = groups.some(function(g){ return g.a != null; });
  const lo = opt.lo != null ? opt.lo : 0, hi = Math.max(opt.hi || 0, Math.max.apply(null, vs) * 1.12, lo + 1);
  const slot = W / n, bw = Math.min(28, slot * (both ? 0.3 : 0.45));
  const Y = function(v){ return T + (hi - Math.max(lo, Math.min(hi, v))) / (hi - lo) * (H - T - B); };
  let s = '<line class="govbase" x1="0" x2="' + W + '" y1="' + (H - B) + '" y2="' + (H - B) + '"/>';
  (opt.refs || []).forEach(function(r){ if(r.v > lo && r.v < hi) s += '<line class="govref' + (r.cls ? ' ' + r.cls : '') + '" x1="0" x2="' + W + '" y1="' + Y(r.v).toFixed(1) + '" y2="' + Y(r.v).toFixed(1) + '"/><text class="govreft" x="' + W + '" y="' + (Y(r.v) - 4).toFixed(1) + '" text-anchor="end">' + esc(r.t) + '</text>'; });
  groups.forEach(function(g, i){
    const cx = slot * (i + 0.5), xb = both ? cx + 2 : cx - bw / 2;
    if(g.a != null) s += '<rect class="govcol a" x="' + (cx - bw - 2).toFixed(1) + '" y="' + Y(g.a).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1.5, H - B - Y(g.a)).toFixed(1) + '" rx="3"><title>' + esc(opt.ya + " " + g.l + ": " + opt.fmt(g.a)) + '</title></rect>';
    if(g.b != null) s += '<rect class="govcol b' + (opt.cls ? ' ' + opt.cls : '') + '" x="' + xb.toFixed(1) + '" y="' + Y(g.b).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1.5, H - B - Y(g.b)).toFixed(1) + '" rx="3"><title>' + esc(opt.yb + " " + g.l + ": " + opt.fmt(g.b)) + '</title></rect>' +
      '<text class="govcolv" x="' + (xb + bw / 2).toFixed(1) + '" y="' + (Y(g.b) - 5).toFixed(1) + '">' + esc(opt.fmt(g.b)) + '</text>';
    s += '<text class="govt" x="' + cx.toFixed(1) + '" y="' + (H - B + 17) + '">' + esc(g.l) + '</text>';
  });
  const words = groups.filter(function(g){ return g.b != null || g.a != null; }).map(function(g){ return g.l + ": " + (g.b != null ? opt.fmt(g.b) : "none yet") + (g.a != null ? " (" + opt.fmt(g.a) + " in " + opt.ya + ")" : ""); }).join("; ");
  return '<svg class="govsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.label + ", " + opt.yb + ": " + words) + '">' + s + '</svg>' +
    '<p class="govleg"><span><span class="k b' + (opt.cls ? ' ' + opt.cls : '') + '"></span>' + esc(opt.yb) + '</span>' + (both ? '<span><span class="k a"></span>' + esc(opt.ya) + '</span>' : '') + (opt.note ? '<span>' + esc(opt.note) + '</span>' : '') + '</p>';
}
/* attendance by half-term and RPIs by term, this year and last, for the pupils in the report */
function govCtxSeries(pupils, C){
  const keep = {}, att = {}, rpi = {};
  pupils.forEach(function(p){ keep[p.id] = true; });
  (state.pctx || []).forEach(function(r){
    if(!keep[r.pupilId] || r.num == null || isNaN(r.num) || (r.year !== C.cy && r.year !== C.py)) return;
    const k = r.year + "|" + r.period;
    if(r.kind === "att" && PCTX_HT.indexOf(r.period) >= 0) (att[k] = att[k] || []).push(+r.num);
    if(r.kind === "rpi" && PCTX_TERMS.indexOf(r.period) >= 0) rpi[k] = (rpi[k] || 0) + (+r.num);
  });
  const a = PCTX_HT.map(function(h){ const x = att[C.py + "|" + h], y = att[C.cy + "|" + h]; return {l:h, a:x ? avgOf(x) : null, b:y ? avgOf(y) : null}; });
  const r = PCTX_TERMS.map(function(t){ const x = rpi[C.py + "|" + t], y = rpi[C.cy + "|" + t]; return {l:t, a:x != null ? x : null, b:y != null ? y : null}; });
  return {att:a.filter(function(g){ return g.a != null || g.b != null; }), rpi:r.filter(function(g){ return g.a != null || g.b != null; })};
}
'''
rp("d_app.js", "/* ---- the page ---- */\nfunction govFactsHtml(items){", NEW + "/* ---- the page ---- */\nfunction govFactsHtml(items){")
# commentary: the summary box stays open; the others fold away until there is something in them
rp("d_app.js", """function govBox(key, comm){
  const v = comm[key] || "";
  return '<div class="govbox"><label class="fld noprint" style="width:100%">Our commentary<textarea class="govtxt" data-gov-c="' + key + '" rows="3" maxlength="' + PCTX_CASE_MAX + '" placeholder="What this means, what we are doing about it, and what governors may want to ask"></textarea></label>' +
    '<div class="govprint" data-gov-print="' + key + '">' + (v ? '<strong>Commentary.</strong> ' + esc(v) : '') + '</div></div>';
}""", """function govBox(key, comm){
  const v = comm[key] || "";
  const ta = '<textarea class="govtxt" data-gov-c="' + key + '" rows="3" maxlength="' + PCTX_CASE_MAX + '" placeholder="What this means, what we are doing about it, and what governors may want to ask"' + (key === "sum" ? '' : ' aria-label="Our commentary"') + '></textarea>';
  /* V43.2: the summary box stays open; the others fold away until they have something in them */
  return '<div class="govbox">' + (key === "sum" ? '<label class="fld noprint" style="width:100%">Our commentary' + ta + '</label>' :
      '<details class="govcomm noprint"' + (v ? ' open' : '') + '><summary>Our commentary' + (v ? '' : ' <span class="muted">· none yet</span>') + '</summary>' + ta + '</details>') +
    '<div class="govprint" data-gov-print="' + key + '">' + (v ? '<strong>Commentary.</strong> ' + esc(v) : '') + '</div></div>';
}""")
# the headline: the drop in one line above the same numbers
rp("d_app.js", """  const on = govOn(G.k), onWas = H ? govOn(H.k) : null;
  h += '<section class="govsec"><h2>Headlines</h2><div class="stats">' +""", """  const on = govOn(G.k), onWas = H ? govOn(H.k) : null, GH = govHeadline(G, H, S, C);
  h += '<section class="govsec"><h2 class="vh">Headlines</h2><div class="stats govband"><div class="govlead"><span class="povkl">' + esc(dp.name) + ' in one line' + (cmp ? ', against ' + esc(cmp.name) : '') + '</span>' +
    '<p class="povheadline">' + esc(GH.a) + (GH.b ? '<em>' + esc(GH.b) + '</em>' : '') + '</p></div>' +""")
# the questions
rp("d_app.js", """  h += '<section class="govsec"><h2>Summative tests</h2>' +""", """  h += '<section class="govsec"><h2>How are pupils doing in the tests?</h2>' +""")
rp("d_app.js", """  h += '<section class="govsec"><h2>Progress in subjects</h2>' +
    (G.k.judged ?""", """  /* V43.2: on track at each of the last six drops, beside what the figures say */
  const trend = drops.slice(0, drops.indexOf(dp) + 1).slice(-6).map(function(d){ const k = d.id === dp.id ? G.k : govProg(d, pupils).k; return {l:d.name, v:govOn(k), k:k}; }).filter(function(x){ return x.v != null; });
  h += '<section class="govsec"><h2>Are pupils making the progress we expect?</h2>' +
    '<div class="govq"><div><p class="govqh">On track or ahead at each drop</p>' + govTrendSvg(trend, "Pupil-subjects on track or ahead") + '</div><div>' + govFactsHtml(govFactsProg(G, H, cmp)) + '</div></div>' +
    (G.k.judged ?""")
rp("d_app.js", """      '<p class="hint">On track or ahead means making at least ' + rate + ' of a level a year, judged as on Progress → Subjects up to ' + esc(dp.name) + '. Changes are in percentage points.</p>' : '') +
    govFactsHtml(govFactsProg(G, H, cmp)) + govBox("prog", comm) + '</section>';""", """      '<p class="hint">On track or ahead means making at least ' + rate + ' of a level a year, judged as on Progress → Subjects up to ' + esc(dp.name) + '. Changes are in percentage points.</p>' : '') +
    govBox("prog", comm) + '</section>';""")
rp("d_app.js", """  h += '<section class="govsec"><h2>Attendance and RPIs</h2><div class="govgrid">' +
    '<div class="govcard"><strong>Attendance</strong>' + (C.attNow ? '<p class="govbig">' + pctxPct(C.attNow.avg) + ' <span class="small muted">' + esc(C.cy) + ' so far</span></p><p class="small">' + govPl(C.attNow.below, "pupil") + ' below 90% (' + govPct(C.attNow.below, C.attNow.n) + '%)</p>' : '<p class="muted small">No figures yet</p>') +
      (C.attPrev ? '<p class="small muted">' + esc(C.py) + ': ' + pctxPct(C.attPrev.avg) + ', ' + C.attPrev.below + ' below 90%</p>' : '') + '</div>' +
    '<div class="govcard"><strong>Restrictive physical interventions</strong>' + (C.rpiNow ? '<p class="govbig">' + C.rpiNow.tot + ' <span class="small muted">' + esc(govTermsLabel(C)) + ' ' + esc(C.cy) + '</span></p><p class="small">' + govPl(C.rpiNow.who, "pupil") + ' involved</p>' : '<p class="muted small">No figures yet</p>') +
      (C.rpiPrev ? '<p class="small muted">Same ' + (C.terms.length === 1 ? 'term' : 'terms') + ' of ' + esc(C.py) + ': ' + C.rpiPrev.tot + ', ' + govPl(C.rpiPrev.who, "pupil") + '</p>' : '') + '</div></div>' +""",
"""  /* V43.2: attendance by half-term and RPIs by term, this year beside last year */
  const CS = govCtxSeries(pupils, C), attLo = Math.max(0, Math.min(60, Math.floor((Math.min.apply(null, [90].concat(CS.att.map(function(g){ return Math.min(g.a == null ? 100 : g.a, g.b == null ? 100 : g.b); }))) - 10) / 10) * 10));
  h += '<section class="govsec"><h2>Are pupils in school, and safe?</h2><div class="govq">' +
    '<div><p class="govqh">Attendance by half-term' + (C.attNow ? ': ' + pctxPct(C.attNow.avg) + ' so far, ' + govPl(C.attNow.below, "pupil") + ' below 90%' : '') + '</p>' +
      govColsSvg(CS.att, {label:"Average attendance by half-term", ya:C.py, yb:C.cy, lo:attLo, hi:100, fmt:function(v){ return pctxPct(v); },
        refs:[{v:90, t:"90%", cls:"pa"}].concat(C.attPrev && !CS.att.some(function(g){ return g.a != null; }) ? [{v:C.attPrev.avg, t:C.py + ": " + pctxPct(C.attPrev.avg)}] : [])}) + '</div>' +
    '<div><p class="govqh">RPIs by term' + (C.rpiNow ? ': ' + govPl(C.rpiNow.tot, "RPI") + ' so far, ' + govPl(C.rpiNow.who, "pupil") + ' involved' : '') + '</p>' +
      govColsSvg(CS.rpi, {label:"Restrictive physical interventions by term", ya:C.py, yb:C.cy, lo:0, hi:4, cls:"rpi", fmt:function(v){ return String(Math.round(v)); }}) + '</div></div>' +""")
rp("d_app.js", """  return '<section class="govsec"><h2>Attendance, RPIs and progress together</h2>' +""", """  return '<section class="govsec"><h2>Do attendance, RPIs and progress go together?</h2>' +""")
rp("d_app.js", """  h += '<section class="govsec"><h2>Pupils compared by AAA pathway</h2>""", """  h += '<section class="govsec"><h2>How are pupils on each AAA pathway doing?</h2>""")
rp("a_head_css.html", ".govprint{display:none}", """.govprint{display:none}
/* V43.2: the governors report */
.stats.govband{display:flex;flex-wrap:wrap}
.stats.govband>.govlead{flex:1 1 100%;border-left:0;border-bottom:1px solid var(--line);padding:16px 18px;background:var(--surface2,var(--panel))}
.stats.govband>.stat{flex:1 1 150px}
body.v43 .stats.govband>.govlead+.stat{border-left:0}
.govlead .povheadline{margin:6px 0 0;max-width:1100px}
.govq{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:start;margin:4px 0 12px}
.govqh{font-size:13px;font-weight:650;margin:0 0 6px}
.govsvg{width:100%;max-width:600px;height:auto;display:block;overflow:visible}
.govsvg .govbase{stroke:var(--line);stroke-width:1}
.govsvg .govgrid{stroke:var(--line);stroke-width:1;stroke-dasharray:2 4}
.govsvg .govline{fill:none;stroke:var(--brand);stroke-width:2.5;stroke-linejoin:round}
.govsvg .govdot{fill:var(--brand);stroke:var(--panel);stroke-width:1.5}
.govsvg .govv,.govsvg .govcolv{font-size:11.5px;font-weight:650;fill:var(--ink);text-anchor:middle}
.govsvg .govt{font-size:11px;fill:var(--ink-faint);text-anchor:middle}
.govsvg .govreft{font-size:10.5px;fill:var(--ink-soft)}
.govsvg .govref{stroke:var(--ink-faint);stroke-width:1.2;stroke-dasharray:3 4}.govsvg .govref.pa{stroke:var(--concern)}
.govsvg .govcol.a{fill:var(--ink-faint);opacity:.35}.govsvg .govcol.b{fill:var(--brand)}.govsvg .govcol.b.rpi{fill:var(--watch-strong)}
.govleg{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--ink-soft);margin:6px 0 0}
.govleg .k{display:inline-block;width:12px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px;background:var(--brand)}
.govleg .k.a{background:var(--ink-faint);opacity:.35}.govleg .k.rpi{background:var(--watch-strong)}
.govcomm{margin:6px 0 0}.govcomm>summary{cursor:pointer;font-size:12.5px;color:var(--ink-soft);padding:4px 0;min-height:24px}
.govcomm textarea{width:100%;margin-top:6px}
@media(max-width:1000px){.govq{grid-template-columns:1fr}}
@media print{.govq{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.govsvg{max-width:none}}""")
print("p32 applied")
