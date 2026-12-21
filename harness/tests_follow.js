/* V43.13: follow-through on Subjects, Subject dashboard and Core subjects: every figure that opens a list opens
   exactly the pupils it counts, and a name in the list opens their profile. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_follow.js */
"use strict";
const E = require("./env"), assert = require("assert");
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
(async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp);
  const check = (tab) => JSON.parse(t.ev(`(function(){
    const out = {n:0, lists:0, bad:[], dead:[]}, pane = document.getElementById("tab-${tab}");
    if(pane.querySelector(".renderfail")) out.bad.push(pane.querySelector(".renderfail").textContent);
    pane.querySelectorAll("[data-who]").forEach(function(b){
      out.n++; const W = WHO[b.getAttribute("data-who")]; if(!W || !W.list.length){ out.dead.push(b.textContent || b.title); return; }
      if(new Set(W.list.map(function(x){ return x.p.id; })).size !== W.list.length) out.bad.push("twice: " + W.title);
      /* a mark says how many it is: "English: 11 well behind", "..., 9 pupils"; a figure in the text starts with it */
      const lab = b.getAttribute("aria-label") || b.title || "", tx = b.textContent.trim(); let want = null, m;
      if((m = /, (\\d+) pupils?$/.exec(lab)) || (m = /, grade [U\\d]: (\\d+) pupil/.exec(lab)) || (m = /: (\\d+) (?!%)/.exec(lab))) want = +m[1];
      else if(!lab && (m = /^(\\d+) of (\\d+)( with a result| pupils)?$/.exec(tx))) want = /target|likely GCSE/.test(W.title) ? +m[2] : +m[1];
      else if(!lab && (m = /^\\d+% \\((\\d+) of (\\d+)\\)$/.exec(tx))) want = +m[2];
      else if(!lab && (m = /^(\\d+) (without|to enter|well behind|a concern|still learning|to check|pupils?|with no|still to enter)/.exec(tx))) want = +m[1];
      if(want != null){ out.lists++; if(want !== W.list.length) out.bad.push(W.title + " [" + (lab || tx) + "] says " + want + ", lists " + W.list.length); }
    });
    return JSON.stringify(out); })()`));
  for(const [tab, name] of [["cur", "Subjects"], ["subjdash", "Subject dashboard"], ["core", "Core subjects"]]){
    t.ev(`switchTab("${tab}")`); const r = check(tab);
    ok(r.n > 20 && !r.dead.length && !r.bad.length, name + ": " + r.n + " figures open a list; " + r.lists + " say how many, and all match " + r.bad.concat(r.dead).slice(0, 5).join(" | "));
  }
  /* every subject's dashboard, and one subject and one year on the others */
  const subs = JSON.parse(t.ev("JSON.stringify(sdSubjectList().map(function(s){ return s.id; }))")); let bad = [];
  t.ev("switchTab('subjdash')");
  subs.forEach((id) => { t.ev(`sdSubject = "${id}"; renderSubjDash();`); const r = check("subjdash"); bad = bad.concat(r.bad, r.dead); });
  ok(!bad.length, subs.length + " subject dashboards match " + bad.slice(0, 5).join(" | "));
  t.ev(`(function(){ coreYear = "11"; switchTab("core"); renderCore(); })()`); let r = check("core");
  ok(r.n > 5 && !r.bad.length && !r.dead.length, "Core subjects for one year group matches " + r.bad.join(" | "));
  t.ev(`(function(){ coreYear = ""; curSubject = "su_english"; switchTab("cur"); renderCurriculum(); })()`); r = check("cur");
  ok(r.n >= 3 && !r.bad.length && !r.dead.length, "one subject on Subjects matches " + r.bad.join(" | "));
  /* who changed: the movers add up to the change in the count */
  ok(t.ev(`(function(){ sdSubject = "su_english"; switchTab("subjdash"); renderSubjDash(); const D = sdLast, on = function(rs){ return rs.filter(function(x){ return x.status === "ahead" || x.status === "ontrack"; }).length; };
    const M = whoMoved(D.rows, D.prevRows), isOn = function(x){ return x.r && (x.r.status === "ahead" || x.r.status === "ontrack"); };
    let d = 0; M.forEach(function(x){ const wasOn = /^Was (ahead|on track)/i.test(x.note); d += (isOn(x) ? 1 : 0) - (wasOn ? 1 : 0); }); return d === on(D.rows) - on(D.prevRows); })()`), "the pupils under the change since last drop account for all of it");
  ok(t.ev(`(function(){ const b = document.querySelector("#tab-subjdash .wholink"); b.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter", bubbles:true})); const o = !!document.querySelector("#modalScrim .whotable"); closeModal(true); return o; })()`), "a figure opens from the keyboard too");
  /* a name opens the profile and shuts the list */
  ok(t.ev(`(function(){ const b = document.querySelector("#tab-subjdash .sjseg.behind, #tab-subjdash .sjseg.well"), n = WHO[b.getAttribute("data-who")].list.length; b.click();
    const rows = document.querySelectorAll("#modalScrim .whotable tbody tr").length, nm = document.querySelector("#modalScrim [data-goto-pupil]"), id = nm.getAttribute("data-goto-pupil"); nm.click();
    return rows === n && !document.getElementById("modalScrim") && activeTab === "pupil" && document.getElementById("profilePupil").value === id; })()`), "clicking a colour lists its pupils, and a name opens their profile");
  t.close(); console.log(pass + " checks passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
