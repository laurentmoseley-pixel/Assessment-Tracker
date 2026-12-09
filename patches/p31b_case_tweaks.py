# V43.1: time line tweaks: levels gained carry each subject's latest level forward; event lines behind the data
import sys
sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
rp("d_app.js", """function caseLevelsGained(F){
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
}""", """function caseLevelsGained(F){
  /* at each data drop, the average change since each subject's starting level, in levels (levels only: V42.20).
     Each subject counts with its latest level up to that date, so a drop that only some subjects have entered
     doesn't swing the average, and the last point is the steps tile over three. */
  const subs = [], nm = {};
  F.subs.forEach(function(x){
    if(!x.a || x.a.score == null) return;
    const pts = [];
    x.ser.forEach(function(s){
      if(isGradeResult(s.r)) return;
      const v = resultScore(s.r), d = String(s.dp.date || "").slice(0, 10);
      if(v == null || !d) return;
      pts.push({d:d, v:v - x.a.score}); nm[d] = s.dp.name;
    });
    if(pts.length) subs.push(pts.sort(function(a, b){ return a.d < b.d ? -1 : (a.d > b.d ? 1 : 0); }));
  });
  return Object.keys(nm).sort().map(function(d){
    const l = subs.map(function(pts){ let v = null; pts.forEach(function(q){ if(q.d <= d) v = q.v; }); return v; }).filter(function(v){ return v != null; });
    return {d:d, name:nm[d], v:l.reduce(function(s, v){ return s + v; }, 0) / l.length, n:l.length};
  });
}""")
rp("d_app.js", """  lanes.forEach(function(l){ s += '<line class="ctl-sep" x1="0" x2="' + W + '" y1="' + l.y + '" y2="' + l.y + '"/>'; });
  if(lane.att){""", """  lanes.forEach(function(l){ s += '<line class="ctl-sep" x1="0" x2="' + W + '" y1="' + l.y + '" y2="' + l.y + '"/>'; });
  /* each event's date runs down behind the figures */
  ev.forEach(function(e){ const ex = X(dateMs(e.d)); s += '<line class="ctl-evline" x1="' + f(ex) + '" x2="' + f(ex) + '" y1="' + (EVH - 4) + '" y2="' + AX + '"/>'; });
  if(lane.att){""")
rp("d_app.js", """    s += '<line class="ctl-evline" x1="' + f(ex) + '" x2="' + f(ex) + '" y1="' + (EVH - 4) + '" y2="' + AX + '"/>' +
      '<g class="ctl-ev ctl-ev-' + e.k + '">""", """    s += '<g class="ctl-ev ctl-ev-' + e.k + '">""")
rp("d_app.js", """    s += lab(l, "Levels gained", ["since the start, on", "average · dotted:", "expected"]) +""",
               """    s += lab(l, "Levels gained", ["since the start,", "on average", "dotted: expected"]) +""")
print("p31b applied")
