/* The governors report, case studies and the patterns on the pupil profile: what they say is worked out here again
   from the raw records, in empty, tiny and part-year schools too. Made-up pupils only.
   Run: TRACKER_DIR=../out/next node tests_pub_governors.js [part of a test's name] */
"use strict";
process.env.TZ = "Europe/London";
const E = require("./env"), assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const J = JSON.stringify;
/* one school, one page; every test puts its own pupils, drops and figures in */
let T = null;
const page = async () => { if(!T){ const site = await E.seededSite(); T = await E.openSlt(site.sp); T.ev(`autoSaves = function(){ return false; };`); } return T; };
/* today is fixed for the page's own date function, so "the term is over" can be tried both ways */
const day = (t, d) => t.ev(`todayIso = function(){ return ${J(d)}; };`);
const DROPS = [["d1", "Autumn 2025", "2025-12-05"], ["d2", "Summer 2026", "2026-06-26"], ["d3", "Autumn 2026", "2026-12-04"]];
/* o.pupils: [first, surname, year, {start, pathway, left}]; o.lv: [pupil no, subject, drop, level]; o.ctx: [pupil no, kind, year, period, number] */
async function school(o){
  const t = await page();
  day(t, o.today || "2026-12-29");
  /* a report needs a drop with something in it: one level that is too new to judge */
  if(!o.lv && !o.res && o.pupils.length) o.lv = [[0, "su_english", "d3", "6E"]];
  t.w.__o = J(Object.assign({drops:DROPS, pupils:[], lv:[], ctx:[], res:[], cases:[], notes:[], picks:[], logs:[]}, o));
  t.ev(`(function(){ const o = JSON.parse(window.__o);
    state.settings.dataPoints = o.drops.map(function(d){ return {id:d[0], name:d[1], date:d[2]}; });
    state.settings.cur = Object.assign({}, state.settings.cur, {preset:"", aaaOff:undefined}, o.cur || {});
    const mk = function(x, i){ const e = x[3] || {}; return Object.assign({}, state.__blank || {}, {id:"q" + i, name:x[0] + " " + x[1], firstName:x[0], surname:x[1], year:x[2], dob:e.dob || ((2021 - (x[2] || 9)) + "-01-10"), startDate:e.start || "2025-09-01", pathway:e.pathway || "", group:"", markers:{}, gone:!!e.left}); };
    const all = o.pupils.map(mk); state.pupils = all.filter(function(p){ return !p.gone; }); state.leavers = all.filter(function(p){ return p.gone; });
    state.curResults = o.lv.map(function(x, i){ return {id:"l" + i, pupilId:"q" + x[0], subjectId:x[1], dataPointId:x[2], kind:"level", value:x[3]}; });
    state.baselines = []; state.fwMarks = []; state.qualResults = []; state.hidden = {}; state.pathwayLogs = o.logs.map(function(x, i){ return {id:"pl" + i, pupilId:"q" + x[0], from:x[1], to:x[2], ts:x[3]}; });
    state.assessments = [{id:"as_t", name:"Star Reading", subject:"English", type:"scaled", active:true, cfg:{concernBelow:400, watchBelow:500, declineBy:25}}];
    state.results = o.res.map(function(x, i){ return {id:"r" + i, pupilId:"q" + x[0], assessmentId:"as_t", dataPointId:x[1], value:String(x[2])}; });
    state.pctx = o.ctx.map(function(x, i){ return {id:"c" + i, pupilId:"q" + x[0], kind:x[1], year:x[2], period:x[3], num:x[4]}; });
    o.cases.forEach(function(x){ state.pctx.push({id:"cs" + x[0], pupilId:"q" + x[0], kind:"case", year:"", period:"", num:null, data:{from:x[1], s:x[2]}}); });
    o.notes.forEach(function(x, i){ state.pctx.push({id:"n" + i, pupilId:"q" + x[0], kind:"cnote", year:"2025-26", period:"", num:null, data:{d:x[1], t:x[2], by:x[3]}}); });
    if(o.picks.length || o.comm) state.pctx.push({id:"g1", pupilId:"_school", kind:"gov", year:"2026-27", period:"d3", num:null, data:{picks:o.picks.map(function(x){ return {p:"q" + x[0], t:x[1]}; }), c:o.comm || {}}});
    calcRev++; revision++; caseAnon = false; govDp = o.drop || "d3"; govCmp = ""; govYear = o.year || ""; switchTab("govrep"); renderGovReport(); })()`);
  return t;
}
const txt = (t, sel) => t.ev(`(function(){ const e = document.querySelector(${J(sel)}); return e ? e.textContent : ""; })()`);
const facts = (t) => JSON.parse(t.ev(`JSON.stringify(Array.from(document.querySelectorAll("#govBody .govfacts li")).map(function(x){ return x.textContent; }))`));
const head = (t) => txt(t, "#govBody .povheadline");
const printed = (t, id) => t.ev(`(function(){ const c = document.getElementById(${J(id)}).cloneNode(true); c.querySelectorAll(".noprint").forEach(function(n){ n.remove(); }); return c.textContent; })()`);
const has = (list, want) => assert.ok(list.indexOf(want) >= 0, "wanted: " + want + "\n got: " + list.join("\n      "));
const people = (n, y, more) => Array.from({length:n}, (_, i) => ["Given" + i, "Family" + i, y, Object.assign({}, more)]);

test("Leavers count in both years, and RPIs are down only when about as many pupils have figures and the term is over", async () => {
  const P = people(12, 9); [10, 11].forEach((i) => { P[i][3] = {left:true}; });
  const ctx = [];
  for(let i = 0; i < 12; i++){ ctx.push([i, "rpi", "2026-27", "Autumn", i >= 10 ? 8 : 1], [i, "rpi", "2025-26", "Autumn", i >= 10 ? 9 : 2]); ctx.push([i, "att", "2026-27", "Aut2", i >= 10 ? 60 : 90], [i, "att", "2025-26", "Year", i >= 10 ? 60 : 92]); }
  let t = await school({pupils:P, ctx});
  /* by hand: this year 10 x 1 + 2 x 8 = 26; last year 10 x 2 + 2 x 9 = 38. Attendance (900 + 120) / 12 = 85, last (920 + 120) / 12 = 86.7 */
  let f = facts(t);
  has(f, "26 RPIs in Autumn 2026-27, involving 12 pupils. In the same term of 2025-26: 38, involving 12 pupils.");
  has(f, "RPI figures are recorded for 12 pupils in 2026-27 and 12 in 2025-26. This includes 2 pupils who have left.");
  has(f, "Average attendance in 2026-27 so far is 85%, across 12 pupils with figures (86.7% across 12 in 2025-26). This includes 2 pupils who have left.");
  has(f, "2 pupils (17%) are below 90%, against 2 (17%) in 2025-26.");
  has(f, "Three pupils account for 65% of these RPIs.");   /* 8 + 8 + 1 = 17 of 26 */
  assert.ok(/restrictive physical interventions \(RPIs\) are down to 26 from 38 in the same term last year/i.test(head(t)), head(t));
  assert.ok(/attendance is down 1\.7 points on 2025-26, at 85%/i.test(head(t)), head(t));
  /* the list behind the figure shows the pupils who left */
  assert.ok(t.ev(`Object.keys(WHO).some(function(k){ return /^RPIs 2026-27: 26/.test(WHO[k].title) && WHO[k].list.length === 12 && WHO[k].list.filter(function(x){ return x.note === "Has left"; }).length === 2; })`), "leavers in the list");
  /* the same figures with the term still going: given plainly */
  t = await school({pupils:P, ctx, today:"2026-12-10"});
  assert.ok(!/down|up /.test(head(t)), head(t));
  assert.ok(head(t).indexOf("26 restrictive physical interventions (RPIs) are recorded in Autumn so far, involving 12 pupils (38 involving 12 in the same term of 2025-26).") >= 0, head(t));
  has(facts(t), "RPIs aren’t called up or down here, because the term isn’t over.");
});

test("One pupil's figures against thirty: no fall in RPIs and no collapse in attendance is announced", async () => {
  const ctx = [[0, "rpi", "2026-27", "Autumn", 3], [0, "att", "2026-27", "Aut2", 70]];
  for(let i = 0; i < 30; i++){ if(i < 10) ctx.push([i, "rpi", "2025-26", "Autumn", 4]); ctx.push([i, "att", "2025-26", "Year", 95]); }
  const t = await school({pupils:people(30, 9), ctx}), h = head(t);
  assert.ok(!/ up | down /.test(h), h);
  assert.ok(h.indexOf("Attendance is 70% across 1 pupil, and was 95% across 30 in 2025-26.") >= 0, h);
  assert.ok(h.indexOf("3 restrictive physical interventions (RPIs) are recorded in Autumn, involving 1 pupil (40 involving 10 in the same term of 2025-26).") >= 0, h);
});

test("A year group of under 5 has no attendance or RPI figures; under 10 in view, or any pupil compared, is marked confidential", async () => {
  const P = people(20, 9).concat(people(3, 4)), ctx = P.map((_, i) => [i, "att", "2026-27", "Aut2", 91]).concat(P.map((_, i) => [i, "rpi", "2026-27", "Autumn", 7]));
  let t = await school({pupils:P, ctx, year:"4"}), all = printed(t, "tab-govrep");
  assert.strictEqual((all.match(/Too few pupils to report without identifying them/g) || []).length, 2, all.slice(0, 900));
  assert.ok(!/91%|21|Three pupils/.test(all.replace(/2021/g, "")), all);
  assert.ok(/Confidential/.test(all));
  t = await school({pupils:P, ctx});
  assert.ok(!/Confidential/.test(printed(t, "tab-govrep")) && !/Too few pupils/.test(printed(t, "tab-govrep")));
  t = await school({pupils:P.map((x, i) => i ? x : [x[0], x[1], x[2], {pathway:"attend"}]), ctx, picks:[[0, ""]]});
  assert.ok(/Confidential/.test(printed(t, "tab-govrep")));
  t = await school({pupils:people(8, 9), ctx:ctx.filter((c) => c[0] < 8)});
  assert.ok(/Confidential/.test(printed(t, "tab-govrep")) && /56 RPIs in Autumn 2026-27/.test(printed(t, "tab-govrep")), "a small school keeps its report");
  assert.ok(/They can still identify a pupil or their family/.test(txt(t, "#govBody .noprint.note")), "read before sharing");
});

test("Percentages by attendance group, average changes and rankings wait for enough pupils; a share of RPIs says what it is a share of", async () => {
  const ctx = [], res = [], lv = [];
  /* 12 pupils at 96%, 11 at 70%, 1 with RPIs and no attendance figure */
  for(let i = 0; i < 24; i++){ if(i < 23) ctx.push([i, "att", "2026-27", "Aut2", i < 12 ? 96 : 70]); ctx.push([i, "rpi", "2026-27", "Autumn", i < 12 ? 1 : (i < 23 ? 2 : 6)]);
    lv.push([i, "su_english", "d1", "6E"], [i, "su_english", "d3", i % 2 ? "7E" : "6E"]); if(i < 3) res.push([i, "d2", 420]); if(i < 13) res.push([i, "d3", i < 6 ? 520 : 380]); if(i < 4) res.push([i, "d1", 400]); }
  let t = await school({pupils:people(24, 9), ctx, res, lv}), f = facts(t);
  /* by hand: with an attendance figure 12 x 1 + 11 x 2 = 34, of which 22 below 90% = 65% */
  has(f, "Of the 34 RPIs for pupils on roll with an attendance figure, 22 (65%) involved pupils attending below 90%.");
  has(f, "Pupils attending 95% or more are on track or ahead in 50% of their subjects; pupils attending below 80%, 45%.");   /* odd-numbered pupils moved a level: 6 of 12, 5 of 11 */
  assert.ok(!f.some((x) => /secure among/.test(x)), "one tested pupil below 80%: no percentage\n" + f.join("\n"));
  has(f, "Star Reading: 46% secure and 54% a concern, of the 13 pupils tested (54% of 24).");
  assert.ok(!f.some((x) => /Highest/.test(x)), "one subject: nothing to rank");
  /* the average move needs 5 tested twice in the year */
  t = await school({pupils:people(24, 9), res:[0, 1, 2, 3].map((i) => [i, "a1", 400]).concat([0, 1, 2, 3, 4, 5].map((i) => [i, "d3", 420])), drops:DROPS.slice(0, 2).concat([["a1", "Aut1 2026", "2026-10-09"]], DROPS.slice(2))});
  assert.ok(!facts(t).some((x) => /on average/.test(x)), facts(t).join("\n"));
  has(facts(t), "Star Reading: The two drops don’t hold the same pupils: 2 pupils tested now weren’t at Aut1 2026. That moves the figures too.".replace("The two", "the two"));
  t = await school({pupils:people(24, 9), res:[0, 1, 2, 3, 4].map((i) => [i, "a1", 400 + i]).concat([0, 1, 2, 3, 4].map((i) => [i, "d3", 420])), drops:DROPS.slice(0, 2).concat([["a1", "Aut1 2026", "2026-10-09"]], DROPS.slice(2))});
  assert.ok(facts(t).some((x) => /The 5 pupils tested again since moved \+18 points on average/.test(x)), facts(t).join("\n"));   /* 20, 19, 18, 17, 16 */
});

test("On track is not called up or down until about 80% of the drop is entered, and equal subjects are not ranked", async () => {
  const full = [], P = people(12, 9);
  const subs = JSON.parse((await page()).ev(`JSON.stringify(state.subjects.filter(isLevelSubjT).map(function(s){ return s.id; }))`));
  P.forEach((_, i) => subs.forEach((s) => { full.push([i, s, "d1", "6E"], [i, s, "d2", "6E"], [i, s, "d3", "7E"]); }));
  let t = await school({pupils:P, lv:full});
  assert.ok(/On track is up 100 points to 100%/.test(head(t)), head(t));
  assert.ok(!facts(t).some((x) => /Highest|entered/.test(x)), facts(t).join("\n"));
  /* one pupil's levels in the new drop: 1 of 12 = 8% */
  t = await school({pupils:P, lv:full.filter((x) => x[2] !== "d3" || x[0] === 0)});
  assert.ok(!/ up | down /.test(head(t)) && /Autumn 2026 is 8% entered, too soon to compare/.test(head(t)), head(t));
  assert.ok(facts(t).some((x) => /^This drop is 8% entered, so it’s too soon to compare with Summer 2026/.test(x)), facts(t).join("\n"));
  assert.ok(!/since Summer 2026/.test(txt(t, "#govBody .govband")), "no change on the tile");
  const all = txt(t, "#govBody");
  assert.ok(/Pupil-subjects on track \(at least 0\.8 of a level a year\)/.test(all) && /1\.0 a year keeps pace with age/.test(all), "what on track means");
});

test("A report for an earlier drop uses that term's figures only, and says which", async () => {
  const P = people(10, 9), ctx = [];
  P.forEach((_, i) => { ctx.push([i, "att", "2025-26", "Aut1", 90], [i, "att", "2025-26", "Aut2", 80], [i, "att", "2025-26", "Sum1", 40], [i, "rpi", "2025-26", "Autumn", 1], [i, "rpi", "2025-26", "Summer", 9]); });
  const t = await school({pupils:P, ctx, lv:P.map((_, i) => [i, "su_english", "d1", "6E"]), drop:"d1"}), f = facts(t);
  has(f, "Average attendance in Autumn 2025-26 is 85%, across 10 pupils with figures.");
  has(f, "10 RPIs in Autumn 2025-26, involving 10 pupils.");
  assert.ok(!/so far/.test(txt(t, "#govBody")) && /Pupils on roll today/.test(txt(t, "#govBody")));
  /* the charts agree: nothing after Autumn */
  assert.ok(!t.ev(`Array.from(document.querySelectorAll("#govBody svg.govsvg")).some(function(s){ return /Sum1: \\d|Summer: \\d/.test(s.getAttribute("aria-label")); })`));
});

test("With no RPIs ever recorded and no attendance, those parts are left out; an empty school doesn't break", async () => {
  let t = await school({pupils:people(12, 9), res:[[0, "d3", 500]]});
  assert.ok(!/RPI|restrictive/i.test(txt(t, "#govBody")), "no RPIs: " + (txt(t, "#govBody").match(/.{40}RPI.{40}/) || [""])[0]);
  assert.ok(!/go together/.test(txt(t, "#govBody")), "no empty table");
  t = await school({pupils:[], lv:[], res:[]});
  assert.ok(/No results or levels yet/.test(txt(t, "#govBody")));
  t = await school({pupils:people(1, 9), lv:[[0, "su_english", "d3", "6E"]]});
  assert.ok(/Not enough/.test(head(t)), head(t));
});

const WORDS = {barriers:"Bryn finds mornings hard. Bryn’s mum helps BRYN; Tarrow-Lee is anxious. Bryn Tarrow-Lee will rest.", support:"Brynmor Hall is booked.", impact:"", next:""};
const CASE = {pupils:[["Bryn", "Tarrow-Lee", 8, {pathway:"attend"}]].concat(people(10, 9)), cases:[[0, "2025-09-01", WORDS]], notes:[[0, "2026-01-05", "Bryn began mentoring with Kerra", "J Smithson"]],
  ctx:[[0, "att", "2025-26", "Aut1", 60], [0, "att", "2026-27", "Aut1", 90], [0, "rpi", "2025-26", "Autumn", 6], [0, "rpi", "2026-27", "Autumn", 2]], lv:[[0, "su_english", "d1", "5E"], [0, "su_english", "d3", "6E"]]};
test("A pupil's name comes out of every case study text on the report, and out of the case study when the name is left out", async () => {
  const t = await school(Object.assign({picks:[[0, "concern"]], comm:{sum:"Bryn has done well this term."}}, CASE));
  let p = printed(t, "tab-govrep");
  assert.ok(!/\bBryn\b|Tarrow|BRYN/.test(p), (p.match(/.{40}(Bryn\b|Tarrow|BRYN).{40}/) || [""])[0]);
  assert.ok(/Pupil A finds mornings hard\. Pupil A’s mum helps Pupil A; Pupil A is anxious\. Pupil A will rest\./.test(p), p.slice(p.indexOf("Barriers")).slice(0, 200));
  assert.ok(/Brynmor Hall is booked/.test(p), "only whole words");
  assert.ok(/Pupil A has done well this term/.test(p) && /Needs more support/.test(p) && !/A concern/.test(p));
  assert.ok(!/Year 8|Y8/.test(txt(t, "#govBody table.govcmp") + txt(t, "#govBody .govgrid:last-of-type")), "no year group beside a letter");
  assert.strictEqual(t.ev(`document.querySelector('[data-gov-c="sum"]').value`), "Bryn has done well this term.", "what was typed is kept");
  /* the case study page, with and without the name */
  t.ev(`(function(){ casePid = "q0"; caseAnon = false; switchTab("cases"); renderCases(); })()`);
  assert.ok(/Bryn Tarrow-Lee/.test(txt(t, "#caseBody")) && /J Smithson/.test(txt(t, "#caseBody")));
  t.ev(`(function(){ caseAnon = true; renderCases(); })()`);
  const c = t.ev(`document.getElementById("caseBody").innerHTML`);
  assert.ok(!/\bBryn\b|Tarrow|BRYN|Smithson/.test(c), (c.match(/.{60}(Bryn\b|Tarrow|BRYN|Smithson).{40}/) || [""])[0]);
  assert.ok(/This pupil began mentoring with Kerra/.test(c), "the update, without the name");
  assert.ok(/They can still identify a pupil or their family/.test(c));
  /* nothing typed was changed underneath */
  assert.strictEqual(t.ev(`pctxCase("q0").data.s.barriers`), WORDS.barriers);
});

test("Case study: exactly 90% is still persistent absence, RPIs are given without a verdict, and too few subjects give no verdict on pace", async () => {
  const t = await school(CASE);
  t.ev(`(function(){ casePid = "q0"; switchTab("cases"); renderCases(); })()`);
  const c = txt(t, "#caseBody");
  assert.ok(/Attendance up 30 points\. 60% \(Aut1 2025-26\) to 90% \(Aut1 2026-27\)/.test(c) && !/out of persistent absence/.test(c), c.slice(c.indexOf("Attendance"), c.indexOf("Attendance") + 700));
  assert.ok(/Has the use of physical intervention changed\?6 in Autumn 2025-26, 2 in Autumn 2026-27\./.test(c) && !/dysregulation/.test(c), c.slice(c.indexOf("Has the use"), c.indexOf("Has the use") + 200));
  assert.ok(/1 levels a year, from 1 subject with enough time between results/.test(c), c.slice(c.indexOf("Too few"), c.indexOf("Too few") + 160));
  /* starts after the latest figure: something earlier exists, and it says so */
  t.ev(`(function(){ pctxCase("q0").data.from = "2026-12-20"; renderCases(); })()`);
  assert.ok(/no figure since the case study began/.test(txt(t, "#caseBody")) && !/nothing earlier to compare with/.test(txt(t, "#caseBody")));
});

test("Below level 1, the steps gained are said first and no expected rate is held against them", async () => {
  const t = await school({pupils:[["Isla", "Penrow", 6, {start:"2025-09-01"}]].concat(people(4, 6)), cases:[[0, "2025-09-01", {}]],
    lv:[["su_english", "FLS3", "FLS5"], ["su_maths", "FLS3", "FLS4"], ["su_science", "FLS5", "FLS7"]].reduce((a, x) => a.concat([[0, x[0], "d1", x[1]], [0, x[0], "d3", x[2]]]), [])});
  t.ev(`(function(){ casePid = "q0"; switchTab("cases"); renderCases(); })()`);
  const h = txt(t, "#caseBody .povheadline"), c = txt(t, "#caseBody");
  ["English (FLS3 to FLS5)", "Maths (FLS3 to FLS4)", "Science (FLS5 to FLS7)"].forEach((x) => assert.ok(h.indexOf(x) >= 0, h));
  assert.ok(/^They have moved up in/.test(h) && !/below what we expect|widened/.test(c), h);
  const pov = t.ev(`(function(){ const d = document.createElement("div"); d.innerHTML = profileOverviewHtml(byId(state.pupils, "q0")); return d.textContent; })()`);
  assert.ok(/Working below Level 1: moved up in 3 of 3 subjects/.test(pov) && /Small steps\+5/.test(pov) && !/yrs behind/.test(pov), pov.slice(0, 400));   /* 2 + 1 + 2 */
});

test("The profile compares only terms recorded in both years, states no cause, and counts subjects not judged yet", async () => {
  const lv = [["su_english", "6E", "6E"], ["su_maths", "6E", "6E"], ["su_science", "6E", "7E"]].reduce((a, x) => a.concat([[0, x[0], "d1", x[1]], [0, x[0], "d3", x[2]]]), []);
  let t = await school({today:"2027-04-20", pupils:[["Rowan", "Dell", 9, {}]], lv, ctx:[[0, "rpi", "2025-26", "Autumn", 1], [0, "rpi", "2026-27", "Autumn", 1], [0, "rpi", "2026-27", "Spring", 2], [0, "att", "2026-27", "Aut1", 80]]});
  const pat = () => t.ev(`(function(){ const p = byId(state.pupils, "q0"), d = document.createElement("div"); d.innerHTML = profileGlanceHtml(p) + profileOverviewHtml(p); return d.textContent; })()`);
  let s = pat();
  assert.ok(!/RPIs are up|RPIs up|1 → 3/.test(s), s);                       /* the same term is 1 and 1 */
  assert.ok(/Attendance is 80% and they’re behind in 2 of 3 subjects\. Worth looking at the two together/.test(s) && !/likely part of the gap|doesn’t explain/.test(s), s.slice(0, 700));
  t = await school({today:"2027-04-20", pupils:[["Rowan", "Dell", 9, {}]], lv:lv.filter((x) => x[1] === "su_science").concat([[0, "su_english", "d3", "6E"], [0, "su_maths", "d3", "6E"]]), ctx:[[0, "att", "2026-27", "Aut1", 80]]});
  s = t.ev(`povHeadline(povSubjects(state.pupils[0], curIndex()), {rmsRate:null, preRate:null}).a`);
  assert.strictEqual(s, "On track or ahead in 1 of 1 subject (2 not judged yet), with no subject behind.");
  s = pat(); assert.ok(!/RPI/.test(s) && /Persistent absence is missing 10% or more/.test(s));
  /* an impossible change is for checking, never a rate */
  assert.ok(!/Faster/.test(t.ev(`povHeadline(povSubjects(state.pupils[0], curIndex()), {rmsRate:-24.96, preRate:0.5}).a`)));
});

test("A school without AAA pathways sees no pathway block, move or old pathway wording", async () => {
  const t = await school({pupils:[["Rowan", "Dell", 9, {pathway:"attend"}]], logs:[[0, "attain", "attend", "2026-10-01T09:00:00Z"]], cases:[[0, "2025-09-01", {}]], lv:[[0, "su_english", "d1", "6E"], [0, "su_english", "d3", "7E"]], ctx:[[0, "att", "2026-27", "Aut2", 97]]});
  const see = () => t.ev(`(function(){ const p = state.pupils[0], d = document.createElement("div"); casePid = "q0"; switchTab("cases"); renderCases(); d.innerHTML = profileGlanceHtml(p) + profileOverviewHtml(p); return d.textContent + txtOf(document.getElementById("caseBody")); function txtOf(x){ return x.textContent; } })()`);
  assert.ok(/They have moved from Attain to Attend/.test(see()) && !/away from|towards Attain/.test(see()), "a move is said, not judged");
  t.ev(`window.__aaa = aaaOn; aaaOn = function(){ return false; }; calcRev++; revision++;`);
  try { assert.ok(!/Pathway|Attend\b|moved from Attain/.test(see()), (see().match(/.{40}(Pathway|Attend\b).{40}/) || [""])[0]); }
  finally { t.ev(`aaaOn = window.__aaa;`); }
});

(async () => {
  let pass = 0, fail = 0;
  for(const x of tests.filter((q) => !process.argv[2] || q.name.toLowerCase().indexOf(process.argv[2].toLowerCase()) >= 0)){
    const t0 = Date.now();
    try { await x.fn(); pass++; console.log("PASS  " + x.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + x.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 24).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
