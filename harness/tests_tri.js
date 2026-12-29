/* V42.11: attendance, RPIs and progress together: the top of the pupil profile, its patterns,
   and the governors report's section by attendance band. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_tri.js */
"use strict";
const E = require("./env"), assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const SETUP = `(function(){
  state.pupils.forEach(function(p, i){
    pctxSet(p.id, "att", "2025-26", "Autumn", 70 + (i * 7) % 30, null);
    pctxSet(p.id, "att", "2025-26", "Spring", 72 + (i * 5) % 28, null);
    pctxSet(p.id, "att", "2025-26", "Summer", 74 + (i * 3) % 26, null);
    if(i % 9 !== 8) pctxSet(p.id, "att", "2026-27", "Autumn", 65 + (i * 11) % 35, null);
    if(i % 2 === 0){ pctxSet(p.id, "rpi", "2025-26", "Autumn", i % 5, null); pctxSet(p.id, "rpi", "2025-26", "Spring", 2, null); pctxSet(p.id, "rpi", "2026-27", "Autumn", i % 3, null); }
  });
  calcRev++; revision++;
})()`;

test("The profile's top section: attendance now with the change on last year, RPIs against the same term, tests, and the trend lines", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  const r = JSON.parse(t.ev(`(function(){
    const p = state.pupils[4], d = document.createElement("div"); d.innerHTML = profileGlanceHtml(p);
    const tiles = Array.prototype.map.call(d.querySelectorAll(".tritile"), function(x){ return {l:x.querySelector(".tril").textContent, n:x.querySelector(".trin").textContent.trim(), s:(x.querySelector(".tris") || {}).textContent || "", spark:!!x.querySelector("svg.spark"), cls:x.className}; });
    const a = pctxFind(p.id, "att", "2026-27", "Autumn").num, y = [pctxFind(p.id, "att", "2025-26", "Autumn").num, pctxFind(p.id, "att", "2025-26", "Spring").num, pctxFind(p.id, "att", "2025-26", "Summer").num];
    return JSON.stringify({tiles:tiles, a:a, last:(y[0] + y[1] + y[2]) / 3, rNow:pctxFind(p.id, "rpi", "2026-27", "Autumn").num, rWas:pctxFind(p.id, "rpi", "2025-26", "Autumn").num, pats:d.querySelectorAll(".tripat li").length});
  })()`));
  const [att, rpi, sum] = r.tiles;
  assert.strictEqual(r.tiles.length, 3, "attendance, RPIs, tests");
  assert.ok(/^Attendance 2026-27 so far/.test(att.l));
  assert.ok(att.n.indexOf(String(r.a).replace(/\.0$/, "") + "%") === 0, att.n + " vs " + r.a);
  const d = Math.round((r.a - r.last) * 10) / 10;
  assert.ok(att.s.indexOf((d > 0 ? "+" : d < 0 ? "−" : "") + Math.abs(d) + " pts on 2025-26") === 0, "change on last year: " + att.s);
  assert.ok(att.spark, "attendance trend line");
  assert.ok(/^RPIs Autumn 2026-27/.test(rpi.l) && rpi.n.indexOf(String(r.rNow)) === 0 && rpi.s.indexOf(r.rWas + " in the same term of 2025-26") === 0, JSON.stringify(rpi));
  assert.ok(rpi.spark, "RPI trend line");
  assert.ok(/^Summative tests/.test(sum.l));
  t.close();
});

test("The patterns: attendance with progress, attendance with RPIs, tests against levels, pathway fit", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const out = JSON.parse(t.ev(`(function(){
    const p = Object.assign({}, state.pupils[0], {pathway:""});
    const base = {cy:"2026-27", py:"2025-26", aNow:null, aPrev:null, terms:["Autumn"],  cmpTerms:["Autumn"], rNow:null, rPrev:null, on:0, judged:0, behind:[], conflicts:[]};
    const run = function(over, pp){ return triPatterns(pp || p, Object.assign({}, base, over)); };
    return JSON.stringify({
      goodAttBehind: run({aNow:{v:97}, on:2, judged:6}),
      lowAttBehind: run({aNow:{v:82}, on:2, judged:6}),
      lowAttOnTrack: run({aNow:{v:84}, on:7, judged:8}),
      settling: run({aNow:{v:91}, aPrev:{v:85}, rNow:1, rCmp:1, rPrev:4, on:3, judged:6}),
      warning: run({aNow:{v:80}, aPrev:{v:88}, rNow:5, rCmp:5, rPrev:2, on:3, judged:6}),
      rpiUpLearning: run({aNow:{v:93}, aPrev:{v:92}, rNow:5, rCmp:5, rPrev:2, on:7, judged:8}),
      conflict: run({conflicts:[{why:"English: On track in levels, but Star Reading is 380 (Concern, Autumn 2026)"}]}),
      attend: run({aNow:{v:96}, on:3, judged:6}, Object.assign({}, p, {pathway:"attend"})),
      nothing: run({})
    });
  })()`));
  const has = (list, re, tone) => list.some((x) => re.test(x[1]) && (!tone || x[0] === tone));
  assert.ok(has(out.goodAttBehind, /Worth looking at earlier absence, needs and access/, "watch"), JSON.stringify(out.goodAttBehind));
  assert.ok(has(out.lowAttBehind, /Worth looking at the two together/, "concern"));
  assert.ok(has(out.lowAttOnTrack, /with 84% attendance\. Worth finding out/, "good"));
  assert.ok(has(out.settling, /up 6 points on last year and RPIs are down \(4 → 1 RPIs in Autumn, against the same term last year\)\.$/, "good"), JSON.stringify(out.settling));
  assert.ok(has(out.warning, /down 8 points on last year and RPIs are up .*support plan/, "concern"), JSON.stringify(out.warning));
  assert.ok(has(out.rpiUpLearning, /RPIs are up .*learning is holding up/, "watch"));
  assert.ok(has(out.conflict, /Tests and levels disagree\. English: On track in levels, but Star Reading/, "watch"));
  assert.ok(has(out.attend, /Attend pathway with 96% attendance/, "info"));
  assert.deepStrictEqual(out.nothing, [], "no figures, no patterns");
  t.close();
});

test("Governors report: pupils grouped by attendance this year, with progress, RPIs and the first test in each group", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  t.ev(`(function(){ switchTab("govrep"); govDp = ""; govYear = ""; renderGovReport(); })()`);
  const r = JSON.parse(t.ev(`(function(){
    const tab = document.querySelector("#govBody table.govtri"); if(!tab) return JSON.stringify({missing:true});
    const rows = Array.prototype.map.call(tab.querySelectorAll("tbody tr"), function(tr){ return Array.prototype.map.call(tr.children, function(td){ return td.textContent.trim(); }); });
    const want = [0, 0, 0, 0], rp = [0, 0, 0, 0]; let none = 0;
    state.pupils.forEach(function(p){
      const a = pctxFind(p.id, "att", "2026-27", "Autumn"); if(!a){ none++; return; }
      const i = a.num >= 95 ? 0 : (a.num >= 90 ? 1 : (a.num >= 80 ? 2 : 3)); want[i]++;
      const x = pctxFind(p.id, "rpi", "2026-27", "Autumn"); if(x) rp[i] += x.num;
    });
    return JSON.stringify({rows:rows, want:want, rp:rp, noAtt:none, hint:tab.parentNode.nextElementSibling.textContent});
  })()`));
  assert.ok(!r.missing, "section present");
  assert.deepStrictEqual(r.rows.map((x) => +x[1]), r.want, "pupils in each band");
  assert.deepStrictEqual(r.rows.map((x) => x[4] === "–" ? 0 : +x[4]), r.rp, "RPIs in each band");
  assert.ok(new RegExp(r.noAtt + " pupils without an attendance figure").test(r.hint), r.hint);
  assert.ok(/patterns across the school, not causes/.test(t.ev(`document.getElementById("govBody").textContent`)));
  t.close();
});

test("Staff entry never shows attendance, RPIs or the patterns", async () => {
  const site = await E.seededSite();
  const t = await E.openStaff(site.sp, "st_101");
  assert.strictEqual(t.ev(`profileGlanceHtml(state.pupils[0])`), "");
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const x of tests){
    const t0 = Date.now();
    try { await x.fn(); pass++; console.log("PASS  " + x.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + x.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 10).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
