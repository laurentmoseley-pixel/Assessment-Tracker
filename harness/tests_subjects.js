/* V43.12: Progress -> Subjects as one picture: its figures match the counts and the filters, and every mark
   opens its pupils. Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_subjects.js */
"use strict";
const E = require("./env"), assert = require("assert");
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
(async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp);
  const read = () => JSON.parse(t.ev(`(function(){
    const f = curFilters(), idx = curIndex(), upto = f.dp ? byId(state.settings.dataPoints, f.dp) : null, out = {n:0, bad:[], pcs:[]};
    document.querySelectorAll("#curBody .sjrow:not(.sjhead)").forEach(function(row){
      const id = JSON.parse(row.querySelector(".sjname button").getAttribute("data-curgo")).s, su = byId(state.subjects, id);
      const rows = subjectRows(su, upto, idx).filter(function(r){ return rowPasses(r, f); }), k = statusCounts(rows);
      const seg = {ahead:0, ontrack:0, behind:0, well:0};
      row.querySelectorAll(".sjseg").forEach(function(b){ const c = b.className.split(" ")[1]; seg[c] = +/: (\\d+) /.exec(b.getAttribute("aria-label"))[1]; });
      const pc = parseInt(row.querySelector(".sjpc b").textContent, 10); out.n++; out.pcs.push(pc);
      ["ahead", "ontrack", "behind", "well"].forEach(function(s){ if(seg[s] !== k[s]) out.bad.push(su.name + " " + s); });
      if(pc !== Math.round((k.ahead + k.ontrack) / k.judged * 100)) out.bad.push(su.name + " %");
      const drops = curTrendDrops(upto, idx, state.subjects.filter(isLevelSubjT)), pv = drops[drops.length - 2], ch = row.querySelector(".sjpc > span");
      if(pv && ch){ const p = curOnPct(statusCounts(subjectRows(su, pv, idx).filter(function(r){ return rowPasses(r, f); }))), m = /([\\u25B2\\u25BC]) (\\d+)/.exec(ch.textContent), got = m ? (m[1] === "\\u25B2" ? 1 : -1) * m[2] : 0; if(p != null && got !== pc - p) out.bad.push(su.name + " change"); }
      row.querySelectorAll("button.sjy").forEach(function(b){ const y = b.getAttribute("data-y"), q = statusCounts(rows.filter(function(r){ return String(r.ctx.y) === y; })), m = /: (\\d+)% on track, (\\d+) pupil/.exec(b.title); if(!m || +m[1] !== curOnPct(q) || +m[2] !== q.judged) out.bad.push(su.name + " year " + y); });
    });
    return JSON.stringify(out); })()`));
  t.ev("switchTab('cur')");
  let r = read();
  ok(r.n >= 8 && !r.bad.length, r.n + " subjects drawn, every figure matches the counts " + r.bad.join());
  ok(r.pcs.every((v, i) => !i || r.pcs[i - 1] >= v), "highest first");
  ok(/% of results are on track/.test(t.ev("document.querySelector('.sjsay').textContent")), "the finding is in words above it");
  ok(t.ev("document.querySelectorAll('#curBody details.sjmore table').length") === 2, "both tables are still there under All the numbers");
  t.ev("(function(){ const s = document.getElementById('curYear'); s.value = '8'; renderCurriculum(); })()"); r = read();
  ok(r.n > 0 && !r.bad.length && t.ev("document.querySelectorAll('.sjhead .sjyl').length") === 1, "filtered to one year group, the figures still match " + r.bad.join());
  t.ev("(function(){ document.getElementById('curYear').value = ''; const d = document.getElementById('curDrop'); d.value = 'dp_2026_0'; renderCurriculum(); })()"); r = read();
  ok(r.n > 0 && !r.bad.length, "up to an earlier drop, the figures still match " + r.bad.join());
  t.ev("(function(){ document.getElementById('curDrop').value = ''; renderCurriculum(); })()");
  ok(t.ev("(function(){ const b = document.querySelector('.sjseg.well'), n = WHO[b.getAttribute('data-who')].list.length; b.click(); const k = document.querySelectorAll('#modalScrim tbody tr').length; closeModal(true); return k === n && b.getAttribute('aria-label').indexOf(': ' + n + ' ') > 0; })()"), "clicking a colour lists exactly those pupils");
  ok(t.ev("(function(){ document.querySelector('.sjname [data-curgo]').click(); return !!curSubject && document.querySelectorAll('#curBody tbody tr').length > 5; })()"), "a subject's name opens its full list");
  ok(t.ev("(function(){ const b = document.getElementById('curDash'), s = curSubject; if(b.hidden) return false; b.click(); return activeTab === 'subjdash' && sdSubject === s; })()"), "Subject dashboard opens the same subject");
  t.close(); console.log(pass + " checks passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
