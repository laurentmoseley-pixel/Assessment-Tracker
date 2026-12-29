/* V43.2: Home as the drop's story, and one definition of on track. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_home.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const only = process.argv[2] || "";
const drawn = async (t) => {
  t.ev(`switchTab("dashboard"); heroRev = -1; renderHomeHero();`);
  await L.until(() => t.ev(`!!document.querySelector("#homeHero .homeband")`), 20000);
};

test("On track this year is the same figure as Progress → Subjects and the governors report, counted from each pupil-subject's latest result this year", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  await drawn(t);
  const r = JSON.parse(t.ev(`(function(){
    const idx = curIndex(), subs = (state.subjects || []).filter(isLevelSubjT), drops = dropsWithData(idx, subs), last = drops[drops.length - 1];
    /* worked out here from subjStatus, pupil by pupil */
    let on = 0, n = 0;
    subs.forEach(function(su){ subjectRows(su, last, idx).forEach(function(r){ if(["ahead","ontrack","behind","well"].indexOf(r.status) >= 0){ n++; if(r.status === "ahead" || r.status === "ontrack") on++; } }); });
    const k = Array.prototype.filter.call(document.querySelectorAll("#homeHero .kpi"), function(b){ return /On track this year/.test(b.textContent); })[0];
    const head = document.querySelector("#homeHero .homelead .povheadline").textContent;
    govDp = last.id; govCmp = ""; govYear = ""; switchTab("govrep"); renderGovReport();
    const gov = Array.prototype.filter.call(document.querySelectorAll("#govBody .stats .stat"), function(s){ return /Pupil-subjects on track/.test(s.textContent); })[0].querySelector(".n").textContent;
    return JSON.stringify({n:k.querySelector(".kpin").textContent, sub:k.querySelector(".kpisub").textContent, on:on, all:n, gov:gov, head:head, drop:last.name});
  })()`));
  const pct = Math.round(r.on / r.all * 100) + "%";
  assert.strictEqual(r.n, pct, "tile " + r.n + " against " + pct);
  assert.ok(r.sub.indexOf(r.on + " of " + r.all + " pupil-subjects") === 0, r.sub);
  assert.strictEqual(r.gov, r.n, "the governors report says the same");
  assert.ok(r.head.indexOf(pct + " on track this year") === 0, "the one line starts with it: " + r.head);
  t.close();
});

test("A drop half entered doesn't pull on track down: results from earlier this year still count, and entry shows beside it", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  await drawn(t);
  const before = JSON.parse(t.ev(`(function(){
    const idx = curIndex(), subs = (state.subjects || []).filter(isLevelSubjT), drops = dropsWithData(idx, subs), last = drops[drops.length - 1];
    return JSON.stringify({pct:yearStats(last, idx, subs).onPct, last:last.id, ay:acYearOf(last.date)});
  })()`));
  /* clear half of the latest drop's levels: on track this year barely moves, because each pupil-subject keeps an earlier result this year */
  t.ev(`(function(){
    const ids = {}; (state.curResults || []).filter(function(r){ return r.dataPointId === ${JSON.stringify(before.last)} && r.kind === "level"; }).forEach(function(r, i){ if(i % 2 === 0) ids[r.id] = true; });
    state.curResults = state.curResults.filter(function(r){ return !ids[r.id]; }); calcRev++; markDirty();
  })()`);
  await drawn(t);
  const after = JSON.parse(t.ev(`(function(){
    const idx = curIndex(), subs = (state.subjects || []).filter(isLevelSubjT), last = byId(state.settings.dataPoints, ${JSON.stringify(before.last)});
    const ys = yearStats(last, idx, subs), ds = dropStats(last, idx, subs);
    const ent = Array.prototype.filter.call(document.querySelectorAll("#homeHero .kpi"), function(b){ return /Entered for/.test(b.textContent); })[0];
    return JSON.stringify({pct:ys.onPct, n:ys.n, dropOnly:ds.n, ent:ent ? ent.querySelector(".kpisub").textContent : ""});
  })()`));
  assert.ok(Math.abs(after.pct - before.pct) <= 5, "on track this year held: " + before.pct + " → " + after.pct);
  assert.ok(after.n > after.dropOnly, "it counts more pupil-subjects than the drop alone: " + after.n + " vs " + after.dropOnly);
  assert.ok(/^\d+ of \d+ · \d+ still to enter$/.test(after.ent), "entry beside it: " + after.ent);
  t.close();
});

test("Home on one screen: four numbers, who needs action (most behind first), and the rest folded away with what it holds", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  await drawn(t);
  t.ev(`renderDashboard()`);
  const r = JSON.parse(t.ev(`(function(){
    const kpis = Array.prototype.map.call(document.querySelectorAll("#homeHero .homeband .kpi .kpil"), function(k){ return k.childNodes[0].textContent; });
    const items = Array.prototype.map.call(document.querySelectorAll("#homeHero .homeatt ol li"), function(li){ return li.querySelector(".why").textContent; });
    const more = Array.prototype.map.call(document.querySelectorAll("#tab-dashboard details.homemore"), function(d){ return d.open; });
    return JSON.stringify({kpis:kpis, items:items, total:attentionList.length, more:more, line:document.getElementById("homeSummLine").textContent,
      w:attentionList.map(function(x){ return x.w; })});
  })()`));
  assert.deepStrictEqual(r.kpis.map((k) => k.replace(/ for .*$/, "")), ["On track this year", "Entered", "Need attention", "Pace here"]);
  assert.ok(r.items.length === Math.min(6, r.total), "the top six: " + r.items.length + " of " + r.total);
  assert.ok(r.w.every((v, i) => !i || r.w[i - 1] >= v), "most behind first");
  assert.ok(r.items.every((x) => /well behind in |a priority in assessments/.test(x)), "each with its reason: " + r.items.slice(0, 3).join(" | "));
  assert.deepStrictEqual(r.more, [false, false, false], "the rest starts folded");
  assert.ok(/^\d+ concern flags? · \d+ priority pupils? · \d+ declining$/.test(r.line), "the folded summative part says what it holds: " + r.line);
  t.close();
});

(async () => {
  let fails = 0;
  for(const tc of tests){
    if(only && tc.name.indexOf(only) < 0) continue;
    try { await tc.fn(); console.log("ok   " + tc.name); }
    catch(e){ fails++; console.log("FAIL " + tc.name + "\n     " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n     ") : e)); }
  }
  console.log(fails ? fails + " failed" : "all passed");
  process.exit(fails ? 1 : 0);
})();
