# V43.2: Home as the drop's story on one screen; on track this year = each pupil-subject's latest result this
# year (subjStatus, as Progress -> Subjects and the governors report), with entry beside it
import sys
sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
P = "/home/claude/assessment-tracker/src/parts/"
# 1. one definition of on track, drop by drop
rp("d_app.js", "function dropsWithData(idx, subs){", """/* V43.2: on track this year, the one definition: each pupil-subject's latest result this school year, up to
   the drop (subjStatus through subjectRows, as Progress -> Subjects and the governors report). It doesn't
   fall while entry for a drop is still open: entry is shown beside it instead. */
function yearStats(d, idx, subs){
  return memoGet("ystat", d.id, function(){
    const o = {d:d, n:0, ahead:0, ontrack:0, behind:0, well:0, pupils:{}, per:[]};
    subs.forEach(function(su){
      const c = {su:su, n:0, ah:0, on:0, be:0, we:0};
      subjectRows(su, d, idx).forEach(function(r){
        const st = r.status;
        if(["ahead", "ontrack", "behind", "well"].indexOf(st) < 0) return;
        o.n++; o[st]++; c.n++; c[{ahead:"ah", ontrack:"on", behind:"be", well:"we"}[st]]++;
        const pp = o.pupils[r.p.id] = o.pupils[r.p.id] || {well:0, behind:0, wellSubs:[]};
        pp[st === "well" ? "well" : (st === "behind" ? "behind" : "x")] = (pp[st === "well" ? "well" : (st === "behind" ? "behind" : "x")] || 0) + (st === "well" || st === "behind" ? 1 : 0);
        if(st === "well") pp.wellSubs.push(su.name);
      });
      if(c.n){ c.pct = Math.round((c.ah + c.on) / c.n * 100); o.per.push(c); }
    });
    o.per.sort(function(a, b){ return b.pct - a.pct || a.su.name.localeCompare(b.su.name); });
    o.onPct = o.n ? Math.round((o.ahead + o.ontrack) / o.n * 100) : null;
    return o;
  });
}
function dropsWithData(idx, subs){""")
# newly well behind: on the same definition
rp("d_app.js", "  const ps = dropStats(prev, idx, subs), ls = dropStats(last, idx, subs);\n  const newWell", "  const ps = yearStats(prev, idx, subs), ls = yearStats(last, idx, subs);\n  const newWell")
# 2. the hero: the drop in one line, four numbers, two charts, what changed and who needs action
s = open(P + "d_app.js", encoding="utf-8").read()
a = s.index("  const last = drops[drops.length - 1], prev = drops.length > 1 ? drops[drops.length - 2] : null;\n  const series = drops.map(function(d){ return dropStats(d, idx, subs); });")
b = s.index("  /* charts */\n  /* V41.1: a chart with nothing to draw explains itself instead of showing an empty frame */", a)
new = r'''  const last = drops[drops.length - 1], prev = drops.length > 1 ? drops[drops.length - 2] : null;
  const series = drops.map(function(d){ return yearStats(d, idx, subs); });
  const ls = last ? series[series.length - 1] : null, ps = prev ? series[series.length - 2] : null;
  const delta = (ls && ps && ls.onPct != null && ps.onPct != null) ? ls.onPct - ps.onPct : null;
  /* needing attention: well behind in two or more subjects, or a priority in the summative flags */
  const flagMap = pupilSummaries(buildFlagRows());
  attentionList = state.pupils.filter(function(p){
    const lp = ls && ls.pupils[p.id];
    return (lp && lp.well >= 2) || (flagMap[p.id] && flagMap[p.id].priority);
  }).map(function(p){
    const lp = ls && ls.pupils[p.id], why = [];
    if(lp && lp.well >= 2) why.push("well behind in " + lp.wellSubs.slice(0, 3).join(", ") + (lp.wellSubs.length > 3 ? " and " + (lp.wellSubs.length - 3) + " more" : ""));
    if(flagMap[p.id] && flagMap[p.id].priority) why.push("a priority in assessments");
    return {p:p, why:why.join("; "), w:(lp ? lp.well : 0) * 2 + (flagMap[p.id] && flagMap[p.id].priority ? 1 : 0)};
  }).sort(function(a, b){ return b.w - a.w || String(a.p.name).localeCompare(String(b.p.name)); });
  const entryDp = latestDropForEntry() || last, ep = last ? entryProgress(entryDp, idx, subs) : null;
  const pms = state.pupils.map(function(p){ return pupilMetrics(p, idx, subs); });
  const rms = avgOf(pms.map(function(m){ return m.rmsRate; }).filter(function(v){ return v != null; }));
  const pre = avgOf(pms.map(function(m){ return m.preRate; }).filter(function(v){ return v != null; }));
  const closing = pms.filter(function(m){ return m.gapChange != null; });
  const closPct = closing.length ? Math.round(closing.filter(function(m){ return m.gapChange < -0.05; }).length / closing.length * 100) : null;
  const chg = (prev && last) ? changesSince(prev, last, idx, subs) : null;
  const tile = function(o){
    return '<button class="kpi' + (o.cls ? ' ' + o.cls : '') + '" ' + o.go + '><span class="kpil">' + o.label + '<span class="kpiinfo" title="' + esc(o.info) + '" aria-label="How this is worked out: ' + esc(o.info) + '">?</span></span>' +
      '<span class="kpin">' + o.n + '</span>' + (o.delta || "") + (o.spark || "") + '<span class="kpisub">' + o.sub + '</span></button>';
  };
  const dtxt = delta == null ? "" : '<span class="kpid ' + (delta > 0 ? "up" : (delta < 0 ? "down" : "")) + '">' + (delta > 0 ? "↑ " : (delta < 0 ? "↓ " : "")) + Math.abs(delta) + ' pts</span>';
  const ept = ep ? ep.pct : null, H = homeHeadline(ls, ps, prev, ep, entryDp, chg);
  host.innerHTML =
    '<div class="kpis homeband">' +
      '<div class="homelead"><span class="povkl">' + esc(last ? last.name : "This drop") + ' in one line</span><p class="povheadline">' + esc(H.a) + (H.b ? ' <em>' + esc(H.b) + '</em>' : '') + '</p></div>' +
      tile({label:"On track this year", n:ls && ls.onPct != null ? ls.onPct + "%" : "—", delta:dtxt, spark:'<span class="kpisp" style="color:var(--secure-strong)">' + sparkline(series.map(function(s){ return s.onPct; })) + '</span>',
            sub:ls ? (ls.ahead + ls.ontrack) + " of " + ls.n + " pupil-subjects · latest result this year" : "No levels entered yet", go:'data-tab-go="cur"', cls:"k-secure",
            info:"Each pupil-subject's latest result this school year, up to " + (last ? last.name : "the latest drop") + ": ahead or on track means no more than " + curCfg().tolSteps + " step below " + curCfg().rate + " levels a year on from where they started. The same figure as Progress → Subjects and the governors report."}) +
      tile({label:"Entered for " + esc(entryDp ? entryDp.name : "this drop"), n:ept != null ? ept + "%" : "—", sub:ep ? ep.done + " of " + ep.exp + " · " + (ep.exp - ep.done) + " still to enter" : "", go:'data-tab-go="entryprog"', cls:ept != null && ept < 90 ? "k-watch" : "k-above",
            spark:'<span class="kpibar"><span style="width:' + (ept || 0) + '%"></span></span>', info:"Pupil-subjects with a level or GCSE grade for the drop, out of every pupil in each subject they take this year."}) +
      tile({label:"Need attention", n:attentionList.length, sub:"well behind in 2+ subjects, or a priority in assessments", go:'data-act="attention"', cls:attentionList.length ? "k-watch" : "",
            info:"Pupils well behind (a level or more below expected) in two or more subjects on their latest results this year, or flagged as a priority by the summative assessment rules."}) +
      tile({label:"Pace here", n:rms != null ? fmtRate(rms) + '<small> levels/yr</small>' : "—", sub:(pre != null ? "before joining " + fmtRate(pre) : "") + (closPct != null ? (pre != null ? " · " : "") + "gap to age closing for " + closPct + "%" : "") || (rms != null ? paceWord(rms) : "needs dates of birth and start dates"), go:'data-tab-go="rms"', cls:"k-above",
            info:"Levels a year since joining, averaged across pupils (1.00 a year keeps pace with age), against the pace before they joined. Closing: pupils whose distance from age-related expectations is smaller now than when they joined."}) +
    '</div>' +
    '<div class="herogrid">' +
      '<div class="panel" style="margin:0">' + (drops.length >= 1 ? chartCard({id:"trend", title:trendTitle(series), sub:"On track this year at each data drop: each pupil-subject's latest result that year", height:230}) : '<p class="hint">The trend appears after the first data drop with levels.</p>') + '</div>' +
      '<div class="panel" style="margin:0">' + changesHtml(prev, last, chg) + '</div>' +
    '</div>' +
    (last ? '<div class="herogrid" style="margin-top:16px"><div class="panel" style="margin:0">' + chartCard({id:"subjects", title:homeSubjectTitle(ls, last), sub:"On track this year at " + last.name + ", by subject. Click a bar for that subject.", height:Math.max(160, 30 * subs.length + 40)}) + '</div>' +
      '<div class="panel homeatt" style="margin:0"><h3 class="cctitle">' + (attentionList.length ? attentionList.length + ' pupil' + (attentionList.length === 1 ? ' needs' : 's need') + ' action' : 'Nobody needs action') + '</h3>' +
        '<p class="hint" style="margin:2px 0 6px">Well behind in two or more subjects, or a priority in the assessments. Most behind first.</p>' +
        (attentionList.length ? '<ol>' + attentionList.slice(0, 10).map(function(x){ return '<li><button class="linkbtn" data-goto-pupil="' + esc(x.p.id) + '">' + esc(x.p.name) + '</button> <span class="muted sm">Y' + esc(x.p.year) + '</span><span class="why">' + esc(x.why) + '</span></li>'; }).join("") + '</ol>' +
          (attentionList.length > 10 ? '<p style="margin:8px 0 0"><button class="btn ghost sm" data-act="attention">See all ' + attentionList.length + '</button></p>' : '') : '<p class="hint">Nobody is well behind in two or more subjects, and no one is a priority in the assessments.</p>') +
      '</div></div>' : '');
'''
s = s[:a] + new + s[b:]
open(P + "d_app.js", "w", encoding="utf-8").write(s)
# 3. the chart by subject: the same figures as the tile and Progress -> Subjects
s = open(P + "d_app.js", encoding="utf-8").read()
a = s.index("    if(last){\n      const per = subs.map(function(su){\n        let n = 0, on = 0, be = 0, we = 0, ah = 0;")
b = s.index("      if(!per.length) emptyChart(\"subjects\"", a)
s = s[:a] + "    if(last){\n      const per = ls ? ls.per : [];\n" + s[b:]
s = s.replace("""      else mountChart({id:"subjects", title:subjectTitle(last, idx, subs), file:"on_track_by_subject",""", """      else mountChart({id:"subjects", title:homeSubjectTitle(ls, last), file:"on_track_by_subject",""", 1)
open(P + "d_app.js", "w", encoding="utf-8").write(s)
# the drop in one line, and the subject chart's finding as its title
rp("d_app.js", "function subjectTitle(last, idx, subs){", """/* V43.2: Home in one line, from the same figures as the tiles */
function homeHeadline(ls, ps, prev, ep, entryDp, chg){
  if(!ls || ls.onPct == null) return {a:"Nothing to judge yet: the story starts once levels are in.", b:""};
  const d = ps && ps.onPct != null ? ls.onPct - ps.onPct : null, pts = function(n){ return n + " point" + (n === 1 ? "" : "s"); };
  let a = ls.onPct + "% on track this year" + (d == null ? "" : (d === 0 ? ", the same as at " + prev.name : (d > 0 ? ", up " + pts(d) + " since " + prev.name : ", down " + pts(-d) + " since " + prev.name))) + ".";
  const per = ls.per.filter(function(x){ return x.n >= 5; });
  if(per.length >= 2 && per[0].pct !== per[per.length - 1].pct) a += " " + per[0].su.name + " is highest at " + per[0].pct + "%, " + per[per.length - 1].su.name + " lowest at " + per[per.length - 1].pct + "%.";
  const bad = [];
  if(attentionList.length) bad.push(attentionList.length + " pupil" + (attentionList.length === 1 ? " needs" : "s need") + " action");
  if(chg && chg.newWell.length) bad.push(chg.newWell.length + " newly well behind");
  if(ep && ep.exp && ep.pct < 95) bad.push((ep.exp - ep.done) + " still to enter for " + entryDp.name);
  return {a:a, b:bad.length ? bad.join("; ").replace(/^./, function(c){ return c.toUpperCase(); }) + "." : ""};
}
function homeSubjectTitle(ls, last){
  const per = ls ? ls.per : [];
  if(!per.length) return "On track by subject";
  const best = per[0], worst = per[per.length - 1];
  if(best.pct === worst.pct) return (per.length === 1 ? best.su.name : "Every subject") + ": " + best.pct + "% on track this year at " + last.name;
  return best.su.name + " leads at " + best.pct + "% on track; " + worst.su.name + " is lowest at " + worst.pct + "%";
}
function subjectTitle(last, idx, subs){""")
# the trend's title says what the figure is
rp("d_app.js", """  if(!p || p.onPct == null) return l.onPct + "% of pupil-subjects on track at " + l.d.name;
  const d = l.onPct - p.onPct;
  return l.onPct + "% on track at " + l.d.name + (d === 0 ? ", the same as " : (d > 0 ? ", up " + d + " points since " : ", down " + Math.abs(d) + " points since ")) + p.d.name;""",
"""  if(!p || p.onPct == null) return l.onPct + "% of pupil-subjects on track this year at " + l.d.name;
  const d = l.onPct - p.onPct;
  return l.onPct + "% on track this year at " + l.d.name + (d === 0 ? ", the same as " : (d > 0 ? ", up " + d + " points since " : ", down " + Math.abs(d) + " points since ")) + p.d.name;""")
# the rest of Home folds away under two headings, each with its finding
rp("d_app.js", """  document.getElementById("dashContext").textContent =
    state.pupils.length ? ("Based on the most recent result each pupil has for each assessment, across " +
      orderedDataPoints().length + " data drops.")
    : "No pupils yet — add them on the Pupils tab, or import a list from your MIS.";""",
"""  document.getElementById("dashContext").textContent =
    state.pupils.length ? (state.pupils.length + " pupils · " + orderedDataPoints().length + " data drops")
    : "No pupils yet — add them on the Pupils tab, or import a list from your MIS.";
  /* V43.2: the summative picture, folded under Home's story, says what it holds */
  const sl = document.getElementById("homeSummLine");
  if(sl) sl.textContent = rows.length ? counts.concern + " concern flag" + (counts.concern === 1 ? "" : "s") + " · " + priority.length + " priority pupil" + (priority.length === 1 ? "" : "s") + " · " + declines.length + " declining" : "no results yet";""")
rp("b_body.html", """    <div id="homeHero"></div>
    <h2 class="sectionhead">Progress since joining</h2>
    <div class="panel" id="dashRmsPanel" style="margin-bottom:16px">""", """    <div id="homeHero"></div>
    <details class="homemore" id="homeMoreRms"><summary>Progress before and at Red Moor</summary><div class="homemorebody">
    <div class="panel" id="dashRmsPanel" style="margin-bottom:0">""")
rp("b_body.html", """      <div class="stats" id="dashRms"></div>
    </div>
    <h2 class="sectionhead">Summative assessments</h2>
    <div class="stats" id="dashStats"></div>""", """      <div class="stats" id="dashRms"></div>
    </div></div></details>
    <details class="homemore" id="homeMoreSumm"><summary>Summative assessments, pathways and year on year <span class="sumline" id="homeSummLine"></span></summary><div class="homemorebody">
    <p class="hint" style="margin:0 0 10px">Based on the most recent result each pupil has for each assessment.</p>
    <div class="stats" id="dashStats"></div>""")
rp("b_body.html", """      <h2>Picture by pupil group</h2>
      <p class="hint">Taken from the markers on the master list. The concern rate is the share of that group's results that are a concern; compare it with the whole-school figure on the top row.</p>
      <div id="dashByGroup"></div>
    </div>
  </section>""", """      <h2>Picture by pupil group</h2>
      <p class="hint">Taken from the markers on the master list. The concern rate is the share of that group's results that are a concern; compare it with the whole-school figure on the top row.</p>
      <div id="dashByGroup"></div>
    </div>
    </div></details>
  </section>""")
rp("a_head_css.html", ".govprint{display:none}", """.govprint{display:none}
/* V43.2: Home as the drop's story */
.kpis.homeband{grid-template-columns:minmax(280px,1.5fr) repeat(4,minmax(0,1fr))}
body.v43 .kpis.homeband{grid-template-columns:minmax(280px,1.5fr) repeat(4,minmax(0,1fr))}
.homelead{padding:16px 18px;background:var(--surface2,var(--panel))}
.homelead .povheadline{font-size:16px}
.kpi .kpin small{font-size:13px;font-weight:500;color:var(--ink-soft)}
.homeatt ol{list-style:none;margin:4px 0 0;padding:0}
.homeatt li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;padding:7px 0;border-top:1px solid var(--line)}
.homeatt li:first-child{border-top:0}
.homeatt .why{flex:1 1 100%;color:var(--ink-soft);font-size:12.5px}
details.homemore{margin:16px 0 0;border:1px solid var(--line);border-radius:16px;background:var(--panel)}
details.homemore>summary{cursor:pointer;padding:14px 18px;font-weight:650;font-size:15px;min-height:24px}
details.homemore[open]>summary{border-bottom:1px solid var(--line)}
.homemorebody{padding:16px 18px}
.homemore .sumline{font-weight:500;color:var(--ink-soft);font-size:13px;margin-left:8px}
@media(max-width:1200px){body.v43 .kpis.homeband,.kpis.homeband{grid-template-columns:repeat(2,minmax(0,1fr))}.kpis.homeband>.homelead{grid-column:1/-1}body.v43 .kpis.homeband>.kpi{border-top:1px solid var(--line)}}
@media(max-width:600px){body.v43 .kpis.homeband,.kpis.homeband{grid-template-columns:1fr}}
@media print{details.homemore{display:none}}""")
print("p33 applied")
