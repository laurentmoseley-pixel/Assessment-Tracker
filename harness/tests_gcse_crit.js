/* V42.10: a pupil on GCSE in a subject works on its GCSE criteria (Level 10 and 11 from EfL), not the
   pre-GCSE levels: on the profile, in the class Next steps view and export, the ticks view, and the
   level the sign-off grid opens on. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_gcse_crit.js */
"use strict";
const E = require("./env"), assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const SU = (n) => "su_" + n.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 12);
/* Maths gets Level 10 and Level 11 as EfL brings them in: GCSE criteria, counting as no level */
const SETUP = `(function(){
  const fw = state.frameworks.filter(function(f){ return f.id === "fw_ma"; })[0];
  fw.levels.forEach(function(l, i){ l.map = String(i + 1); });
  [10, 11].forEach(function(n){ fw.levels.push({id:"L" + n, name:"Level " + n, map:"", equiv:"GCSE criteria", statements:[0, 1, 2, 3, 4].map(function(k){ return {id:"fw_ma_" + n + "_" + k, strand:"Number", ref:n + "." + k, text:"GCSE criterion " + k + " at Level " + n, key:k < 4, ht:"", retired:false}; })}); });
  calcRev++; revision++;
  const ma = "${SU("Maths")}";
  const onG = state.pupils.filter(function(x){ const r = fwRow(x.id, "fw_ma"); return usesGcse(x, currentAY(), ma) && r && Object.keys(r.marks).length; });
  const ks3 = state.pupils.filter(function(x){ const r = fwRow(x.id, "fw_ma"); return !usesGcse(x, currentAY(), ma) && r && Object.keys(r.marks).length; });
  return JSON.stringify({g:onG.map(function(p){ return p.id; }), k:ks3.map(function(p){ return p.id; })});
})()`;
const row = (t, pid) => t.ev(`(function(){ const d = document.createElement("div"); d.innerHTML = profileFwHtml(byId(state.pupils, ${JSON.stringify(pid)})); const r = Array.prototype.filter.call(d.querySelectorAll("tr"), function(tr){ return /Maths framework/.test(tr.children[0].textContent); })[0]; return r ? r.textContent : ""; })()`);

test("A pupil on GCSE: their grade now, GCSE criteria secure, where they got to before GCSE, and next steps from Level 10", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const S = JSON.parse(t.ev(SETUP));
  assert.ok(S.g.length && S.k.length, "made-up school has both");
  const pid = S.g[0], txt = row(t, pid);
  assert.ok(/GCSE criteria: 0 of 8 secure/.test(txt), "counts the GCSE criteria key statements: " + txt);
  assert.ok(/Level 10: 0 of 4 · Level 11: 0 of 4/.test(txt), "by level");
  assert.ok(/Next in Level 10 \(GCSE criteria\)/.test(txt) && /GCSE criterion 0 at Level 10/.test(txt), "next steps from Level 10");
  assert.ok(!/at level [1-5] for Maths/.test(txt), "no pre-GCSE statements in the next steps");
  assert.ok(!/No GCSE statements are set up/.test(txt), "no 'not set up' message");
  const pre = JSON.parse(t.ev(`JSON.stringify((function(){ const fw = fwById("fw_ma"); fw.levels = fw.levels.filter(function(l){ return l.map; }); calcRev++; const s = fwSuggest(${JSON.stringify(pid)}, fw, null); return s; })())`));
  t.close();
  /* where they got to before GCSE is the same suggestion as without the GCSE levels */
  const t2 = await E.openSlt(site.sp);
  JSON.parse(t2.ev(SETUP));
  if(pre && !pre.none) assert.ok(new RegExp("Reached " + pre.value + " before GCSE").test(row(t2, pid)), "reached " + pre.value);
  /* securing all of Level 10's key statements moves the next steps on to Level 11 */
  t2.ev(`(function(){ [0, 1, 2, 3].forEach(function(k){ fwSet(${JSON.stringify(pid)}, "fw_ma", "fw_ma_10_" + k, 3); }); calcRev++; revision++; })()`);
  const txt2 = row(t2, pid);
  assert.ok(/GCSE criteria: 4 of 8 secure/.test(txt2) && /Level 10: 4 of 4/.test(txt2), txt2);
  assert.ok(/Next in Level 11 \(GCSE criteria\)/.test(txt2) && /GCSE criterion 0 at Level 11/.test(txt2), "on to Level 11");
  t2.close();
});

test("Key Stage 3 pupils keep the pre-GCSE next steps; a younger pupil marked early for GCSE switches straight away", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const S = JSON.parse(t.ev(SETUP));
  const k = S.k[0], before = row(t, k);
  assert.ok(!/GCSE criteria/.test(before) && /at level \d for Maths framework/.test(before), "KS3: " + before);
  /* mark them as doing GCSE in Maths early, the way the profile does */
  t.ev(`(function(){ state.gcseBySub = state.gcseBySub || {}; state.gcseBySub[${JSON.stringify(k)} + "|${SU("Maths")}"] = currentAY(); calcRev++; revision++; })()`);
  assert.ok(t.ev(`usesGcse(byId(state.pupils, ${JSON.stringify(k)}), currentAY(), "${SU("Maths")}")`), "now on GCSE");
  const after = row(t, k);
  assert.ok(/GCSE criteria: \d+ of 8 secure/.test(after) && /Next in Level 1[01] \(GCSE criteria\)/.test(after), "switched: " + after);
  /* English has no GCSE criteria in the made-up school, so it is unchanged for them */
  assert.ok(!/GCSE criteria/.test(t.ev(`profileFwHtml(byId(state.pupils, ${JSON.stringify(k)})).split("English framework")[1] || ""`).split("</tr>")[0]), "English unchanged");
  t.close();
});

test("A GCSE framework with Level 9 in it (like English GCSE): GCSE pupils get the Level 10-11 criteria, not Level 9", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const en = "${SU("English")}";
    const p = state.pupils.filter(function(x){ return usesGcse(x, currentAY(), en); })[0];
    const lv = function(n, map, eq){ return {id:"E" + n, name:"Level " + n, map:map, equiv:eq, statements:[0, 1, 2, 3].map(function(k){ return {id:"eg_" + n + "_" + k, strand:"Writing", ref:"", text:"English GCSE L" + n + " s" + k, key:true, ht:"", retired:false}; })}; };
    state.frameworks.push({id:"fw_eg", name:"English GCSE", subjectId:en, kind:"levels", version:"1", active:true, levels:[lv(9, "9", ""), lv(10, "", "GCSE criteria"), lv(11, "", "GCSE criteria")]});
    calcRev++; revision++;
    [0, 1, 2].forEach(function(k){ fwSet(p.id, "fw_eg", "eg_9_" + k, 3); });
    calcRev++; revision++;
    const x = fwNextSteps(p.id, fwById("fw_eg"), 3), d = document.createElement("div"); d.innerHTML = profileFwHtml(p);
    const tr = Array.prototype.filter.call(d.querySelectorAll("tr"), function(tr){ return tr.children[0].textContent === "English GCSE"; })[0];
    return JSON.stringify({stage:fwStage(fwById("fw_eg")), L:x.L && x.L.name, steps:x.steps.map(function(s){ return s.text; }), row:tr ? tr.textContent : ""});
  })()`));
  assert.strictEqual(r.stage, "gcse");
  assert.strictEqual(r.L, "Level 10");
  assert.deepStrictEqual(r.steps, ["English GCSE L10 s0", "English GCSE L10 s1", "English GCSE L10 s2"]);
  assert.ok(/GCSE criteria: 0 of 8 secure/.test(r.row) && !/L9 s/.test(r.row), r.row);
  t.close();
});

test("Class Next steps view, the ticks view, and the grid opening on Level 10 for a GCSE class", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const S = JSON.parse(t.ev(SETUP));
  const r = JSON.parse(t.ev(`(function(){
    const fw = fwById("fw_ma"), ps = state.pupils.filter(function(p){ return ${JSON.stringify(S.g)}.indexOf(p.id) >= 0; }).slice(0, 6);
    const ks = state.pupils.filter(function(p){ return ${JSON.stringify(S.k)}.indexOf(p.id) >= 0; }).slice(0, 2);
    const d = document.createElement("div"); d.innerHTML = fwNextHtml(fw, ps.concat(ks));
    const rows = Array.prototype.map.call(d.querySelectorAll("tbody tr"), function(tr){ return tr.textContent; });
    return JSON.stringify({rows:rows, g:ps.length, tick:(cvLevel(fw, ps[0].id) || {}).name, tickK:(cvLevel(fw, ks[0].id) || {}).name});
  })()`));
  assert.strictEqual(r.rows.filter((x) => /GCSE criteria/.test(x)).length, r.g, "each GCSE pupil on GCSE criteria");
  assert.ok(r.rows.slice(-2).every((x) => !/GCSE criteria/.test(x)), "Key Stage 3 rows as before");
  assert.ok(/^Level 1[01]$/.test(r.tick), "ticks view shows the GCSE criteria level: " + r.tick);
  assert.ok(/^Level [1-5]$/.test(r.tickK), "KS3 ticks view unchanged: " + r.tickK);
  /* the sign-off grid opens on Level 10 for a GCSE class */
  const lev = t.ev(`(function(){ switchTab("fwentry"); fwSel.fw = "fw_ma"; fwSel.level = ""; fwSel.year = String(byId(state.pupils, ${JSON.stringify(S.g[0])}).year); renderFwEntry(); return (fwLevelById(fwById("fw_ma"), fwSel.level) || {}).name; })()`);
  assert.strictEqual(lev, "Level 10");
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
