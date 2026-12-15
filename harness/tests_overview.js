/* V42.21: the pupil overview. Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_overview.js */
"use strict";
const E = require("./env"), assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const only = process.argv[2] || "";
const SU = (n) => "su_" + n.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 12);

test("Four numbers, the story and every subject: counts agree with each subject's status", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const p = state.pupils.filter(function(x){ return x.year == 8; })[0], idx = curIndex();
    switchTab("pupil"); document.getElementById("profilePupil").value = p.id; renderProfile();
    const ov = document.querySelector("#profileBody .pov");
    const tiles = Array.prototype.map.call(ov.querySelectorAll(".povband .povk"), function(k){ return k.querySelector(".povkl").textContent + "=" + k.querySelector(".povkn").textContent; });
    let on = 0, judged = 0;
    (state.subjects || []).forEach(function(su){ if(!isLevelSubjT(su) || isHidden("ps:" + p.id + "|" + su.id) || !takesSubject(p, su, currentAY())) return; const s = subjStatus(p, su, idx).st; if(["ahead","ontrack","behind","well"].indexOf(s) >= 0){ judged++; if(s === "ahead" || s === "ontrack") on++; } });
    const rows = Array.prototype.map.call(ov.querySelectorAll(".povc"), function(c){ return c.querySelector(".povcn").textContent + "|" + c.querySelector(".povcs").textContent; });
    return JSON.stringify({tiles:tiles, on:on, judged:judged, rows:rows, story:ov.querySelector(".povheadline") ? 1 : 0, old:document.querySelectorAll("#profileBody .trigrid").length, detail:!!ov.querySelector(".povdetail")});
  })()`));
  assert.ok(r.tiles[0] === "On track=" + r.on + " of " + r.judged, "On track tile: " + r.tiles[0] + " vs " + r.on + " of " + r.judged);
  assert.ok(r.story === 1, "the term in one line");
  assert.strictEqual(r.tiles.length, 4);
  assert.ok(r.rows.length >= r.judged, "a row per subject");
  /* the ones that need attention come first */
  const rank = (s) => /Well behind/.test(s) ? 0 : (/Behind/.test(s) ? 1 : (/On track|Ahead/.test(s) ? 3 : 2));
  const ranks = r.rows.map((x) => rank(x.split("|")[1]));
  assert.ok(ranks.every((v, i) => !i || ranks[i - 1] <= v || ranks[i - 1] === 2 || v === 2), "worst first: " + r.rows.join(", "));
  assert.strictEqual(r.old, 0, "the old tiles are gone");
  assert.ok(r.detail, "the detail follows under Details");
  t.close();
});

test("A subject stuck on one level for three drops is named in the story", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const sid = "${SU("Science")}";
    const p = state.pupils.filter(function(x){ return x.year == 8 && state.curResults.filter(function(r){ return r.pupilId === x.id && r.subjectId === sid && r.kind === "level"; }).length >= 4; })[0];
    /* the last three Science results the same, and low */
    const recs = state.curResults.filter(function(x){ return x.pupilId === p.id && x.subjectId === sid && x.kind === "level"; })
      .sort(function(a, b){ return String(byId(state.settings.dataPoints, a.dataPointId).date).localeCompare(String(byId(state.settings.dataPoints, b.dataPointId).date)); });
    recs.slice(-3).forEach(function(x){ x.value = "2E"; });
    calcRev++; revision++;
    switchTab("pupil"); document.getElementById("profilePupil").value = p.id; renderProfile();
    const story = [document.querySelector("#profileBody .povheadline").textContent, (document.querySelector("#profileBody .povwhy") || {}).textContent || ""];
    const first = document.querySelector("#profileBody .povc .povcn").textContent;
    return JSON.stringify({story:story, first:first, n:recs.length});
  })()`));
  assert.ok(r.n >= 3, "has Science results");
  assert.ok(/Science/.test(r.story[0]) && /Science hasn.t moved for \d drops \(2E since/.test(r.story[1]), r.story.join(" | "));
  assert.strictEqual(r.first, "Science", "and it is the first row");
  t.close();
});

test("A Year 11 on GCSE: grade trend only (no levels joined in), Likely GCSE instead of against age", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const p = state.pupils.filter(function(x){ return x.year == 11; })[0];
    switchTab("pupil"); document.getElementById("profilePupil").value = p.id; renderProfile();
    const ov = document.querySelector("#profileBody .pov");
    const en = Array.prototype.filter.call(ov.querySelectorAll(".povc"), function(c){ return /^English/.test(c.querySelector(".povcn").textContent); })[0];
    return JSON.stringify({tiles:Array.prototype.map.call(ov.querySelectorAll(".povband .povk .povkl"), function(k){ return k.textContent; }), en:en ? en.querySelector(".vh").textContent : ""});
  })()`));
  assert.ok(r.tiles.indexOf("Likely GCSE 4+") >= 0, r.tiles.join(","));
  assert.ok(/GCSE grade/.test(r.en), r.en);
  const vals = (r.en.split("results ")[1] || "").split(", ").filter(Boolean);
  assert.ok(vals.length && vals.every((v) => /^(U|[1-9][EDS]?)$/.test(v)), "grades only: " + vals.join(","));
  t.close();
});

test("Staff entry has no overview", async () => {
  const site = await E.seededSite();
  const s = await E.openStaff(site.sp, "st_101");
  const r = s.ev(`(function(){ return typeof profileOverviewHtml === "function" ? profileOverviewHtml(state.pupils[0]) : "x"; })()`);
  assert.strictEqual(r, "");
  s.close();
});

test("V43.3: a GCSE grade U beats an old level left at the same drop, and Data checks offer to clear the level", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const sid = "${SU("English")}", cur = latestStartedDrop(), ay = currentAY();
    const p = state.pupils.filter(function(x){ return usesGcse(x, ay, sid) && takesSubject(x, byId(state.subjects, sid), ay); })[0];
    state.curResults = state.curResults.filter(function(r){ return !(r.pupilId===p.id && r.subjectId===sid && r.dataPointId===cur.id); });
    state.curResults.push({id:"t_lv", pupilId:p.id, subjectId:sid, dataPointId:cur.id, kind:"level", value:"5E"});
    state.curResults.push({id:"t_pr", pupilId:p.id, subjectId:sid, dataPointId:cur.id, kind:"predicted", value:"U"});
    revision++;
    const idx = curIndex(), ser = levelSeries(p.id, sid, idx), last = ser[ser.length - 1].r;
    switchTab("pupil"); document.getElementById("profilePupil").value = p.id; renderProfile();
    const card = Array.prototype.filter.call(document.querySelectorAll("#profileBody .povc"), function(c){ return c.querySelector(".povcn").textContent === "English"; })[0];
    const qc = qualityChecks().filter(function(x){ return x.id === "levelgcse"; })[0];
    const flagged = qc.items.filter(function(i){ return i.key === "levelgcse2:t_lv"; }).length;
    qualityFix("level-del-gcse", "t_lv", true);
    const left = state.curResults.filter(function(r){ return r.pupilId===p.id && r.subjectId===sid && r.dataPointId===cur.id; }).map(function(r){ return r.kind + "=" + r.value; });
    return JSON.stringify({last:last.kind + "=" + last.value, card:card.querySelector(".povcv").textContent, st:card.querySelector(".povcs").textContent, flagged:flagged, left:left});
  })()`));
  assert.strictEqual(r.last, "predicted=U", "the GCSE grade now is the drop's result");
  assert.strictEqual(r.card, "U", "the card shows U, not G5");
  assert.ok(!/On track|Ahead/.test(r.st), "a U isn't on track: " + r.st);
  assert.strictEqual(r.flagged, 1, "Data checks list the old level");
  assert.deepStrictEqual(r.left, ["predicted=U"], "removing it keeps the GCSE grade");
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
