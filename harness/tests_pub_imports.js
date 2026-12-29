/* What another school's lists look like: pupils who share a name, dates in every spelling, blank cells, Reception and
   Nursery, impossible results, data drops still to come and a sixth form. Made-up pupils only.
   Run: TRACKER_DIR=../out/next node tests_pub_imports.js */
"use strict";
process.env.TZ = process.env.TZ || "Europe/London";
const E = require("./env"), L = E.L;
let fails = 0, n = 0; const ok = (c, m) => { n++; if(!c) fails++; console.log((c ? "ok   " : "FAIL ") + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? "" : ": got " + JSON.stringify(a) + ", expected " + JSON.stringify(b)));
(async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp), j = (c) => JSON.parse(t.ev(`(function(){ ${c} })()`));
  const fresh = () => t.ev(`state.pupils = []; state.leavers = []; state.results = []; state.curResults = []; state.baselines = []; state.qualResults = []; state.fwMarks = []; state.pathwayLogs = []; markDirty(); renderAll();`);
  const imp = (rows) => { t.w.__csv = rows.map((r) => r.join("\t")).join("\n"); return j(`document.getElementById("pupilCsvText").value = window.__csv; applyPupilCsv(); return JSON.stringify({txt:document.getElementById("pupilCsvReport").textContent,
    p:state.pupils.map(function(p){ return [p.name, String(p.year == null ? "" : p.year), p.upn || "", p.dob || "", p.startDate || ""]; }), full:state.pupils});`); };
  /* 1. names */
  fresh();
  const H = ["Name", "Year", "UPN", "Date of birth"];
  let r = imp([H, ["Smith, Jack", "7", "U100", "01/02/2015"], ["Smith, Jack", "10", "U200", "01/02/2012"]]);
  eq(r.p.map((p) => [p[1], p[2]]), [["7", "U100"], ["10", "U200"]], "two pupils with one name and two UPNs stay two");
  r = imp([H, ["Smith, Jack", "8", "u100", ""], ["Smith, Jack", "11", "U200", ""]]);
  eq(r.p.map((p) => [p[1], p[2].toUpperCase(), p[3]]), [["8", "U100", "2015-02-01"], ["11", "U200", "2012-02-01"]], "importing them again updates each by UPN");
  r = imp([["Name", "Year"], ["Jack Smith", "9"]]);
  ok(r.p.length === 2 && r.p.every((p) => p[1] !== "9") && /more than one pupil is called/i.test(r.txt), "a name two pupils share is reported, not guessed");
  eq(j(`return JSON.stringify([findPupilByName("Jack Smith"), findPupilByName(""), findPupilByName("!!!")]);`), [null, null, null], "no guess from a shared or an empty name");
  r = j(`io.kind = "levels"; io.sheets = null; io.rows = ioParseText("Name\\tEnglish\\nJack Smith\\t4D"); io.headRow = 0; ioGuess(); const x = ioRecords(); switchTab("data"); renderIo(); return JSON.stringify([x.recs.length, x.unmatched, document.getElementById("ioBody").textContent.indexOf("add the UPN") >= 0]);`);
  ok(r[0] === 0 && /more than one pupil has this name/.test(r[1][0]) && r[2], "levels for a shared name are listed as a problem");
  r = j(`io.rows = ioParseText("Name\\tUPN\\tEnglish\\nJack Smith\\tU200\\t4D\\nJack Smith\\tU999\\t5D"); ioGuess(); const x = ioRecords(); return JSON.stringify([x.recs.map(function(q){ return q.p.upn; }), x.unmatched.length]);`);
  eq(r, [["U200"], 1], "with a UPN they go to the right pupil, and a UPN nobody has goes to nobody");
  fresh();
  r = imp([["Name", "Year"], ["王小明", "3"], ["李雷", "4"], ["محمد علي", "5"], ["Zoë Bright", "6"], ["Thomas, James", "7"], ["James, Thomas", "8"]]);
  eq(r.p.length, 6, "names in every alphabet, and names that mirror each other, stay separate");
  r = imp([["Name", "Class"], ["Zoe Bright", "6B"], ["李雷", "4C"]]);
  eq([r.p.length, r.full[3].group, r.full[1].group], [6, "6B", "4C"], "accents don't stop a match");
  r = imp([["Name", "Date of birth"], ["Fern, Ola", "01/05/2014"], ["Fern, Ola", "09/09/2016"], ["Fern, Ola", "01/05/2014"]]);
  ok(r.p.filter((p) => p[0] === "Fern, Ola").length === 2 && /more than one row/.test(r.txt), "same name, two dates of birth: two pupils; a repeated row is reported");
  r = imp([["Name", "Date of birth"], ["Zoe Bright", "09/09/2016"]]); r = imp([["Name", "Date of birth", "Year"], ["Zoe Bright", "10/10/2010", "11"]]);
  ok(r.p[3][1] === "6" && /different date of birth/.test(r.txt), "same name, another date of birth and no UPN: reported, not overwritten");
  t.ev(`(function(){ const p = state.pupils.filter(function(x){ return /Ola/.test(x.name); })[0]; p.upn = "L1"; state.pupils = state.pupils.filter(function(x){ return !/Ola/.test(x.name); }); state.leavers = [p]; renderAll(); })()`);
  r = imp([["Name", "UPN"], ["Fern, Ola", "L1"]]);
  ok(!r.p.some((p) => /Ola/.test(p[0])) && /is in Leavers/.test(r.txt), "a leaver is reported, not added again");
  r = imp([["Name", "UPN"], ["Fern, Ola", "L2"]]);
  ok(r.p.some((p) => p[2] === "L2"), "someone else with a leaver's name is added");
  /* 2. blanks and dates */
  fresh();
  const D = ["Surname", "First name", "Year", "Date of birth", "Start date", "Class", "SEN", "PP"];
  imp([D, ["Dunmere", "Arlo", "5", "14/02/2015", "02/09/2024", "5A", "Yes", "Y"]]);
  r = imp([["Name", "Year", "Date of birth", "Start date", "Class", "SEN"], ["Dunmere, Arlo", "", "soon", "", "", ""]]);
  let p = r.full[0];
  eq([p.year, p.dob, p.startDate, p.group, p.sen, p.pp, p.surname, p.firstName], ["5", "2015-02-14", "2024-09-02", "5A", true, true, "Dunmere", "Arlo"], "blank and unreadable cells leave what is there");
  ok(/date of birth “soon” isn’t a date/.test(r.txt) && /Blank cells were left/.test(r.txt), "and the report says so");
  imp([["Name", "PP"], ["Dunmere, Arlo", "No"]]); ok(t.ev("state.pupils[0].pp") === false, "No still turns a marker off");
  const dates = {"14/02/15":"2015-02-14", "14 Feb 2010":"2010-02-14", "2 Sep 2024":"2024-09-02", "01-Feb-14":"2014-02-01", "1/9/24":"2024-09-01", "41000":"2012-04-01", "1 September 2026":"2026-09-01", "16 October 2026":"2026-10-16", "1st June 2026":"2026-06-01",
    "June 1, 2026":"2026-06-01", "Mon 1 June 2026":"2026-06-01", "2015-02-14T00:00:00Z":"2015-02-14", "2015/2/4":"2015-02-04", "31/06/2015":"", "2013-13-45":"", "29/02/2023":"", "29/02/2024":"2024-02-29", "soon":"", "Autumn 2024":"", "3 Smarch 2020":"", "":""};
  t.w.__d = Object.keys(dates); eq(j("return JSON.stringify(window.__d.map(ioDate));"), Object.values(dates), "dates in every usual spelling, never a day early, and impossible ones refused");
  eq(j(`return JSON.stringify([normDate("1 September 2026"), normDate(41000), normDate("31/06/2015"), normDate(new Date(2026, 6, 1))]);`), ["2026-09-01", "2012-04-01", null, "2026-07-01"], "the workbook reader agrees");
  r = imp([["Name", "Date of birth"], ["Moss, Una", "01/01/2040"], ["Reed, Ivo", "31/06/2015"]]);
  ok(r.p[1][3] === "" && r.p[2][3] === "" && /in the future/.test(r.txt) && /31\/06\/2015/.test(r.txt), "future and impossible dates of birth are left out and listed");
  eq(t.ev(`currentAge({dob:"2040-01-01"})`), "", "a date of birth to come gives no age");
  r = j(`io.kind = "baseline"; io.rows = ioParseText("Name\\tBaseline date\\tEnglish\\nDunmere, Arlo\\t31/06/2024\\t2D\\nMoss, Una\\t1 July 2024\\t3D"); io.headRow = 0; ioGuess(); return JSON.stringify(ioRecords().recs.map(function(x){ return x.error || x.date; }));`);
  ok(/isn’t a date/.test(r[0]) && r[1] === "2024-07-01", "a baseline with an impossible date is a problem, not the start date");
  /* the preview says what will happen */
  r = j(`io.kind = "pupils"; io.rows = ioParseText("Name\\tYear\\nDunmere, Arlo\\t6\\nNew, Nia\\tR\\nOdd, Olly\\tBlue"); io.headRow = 0; ioGuess(); renderIo(); return JSON.stringify([document.getElementById("ioBody").textContent, state.pupils.length]);`);
  ok(/2 new pupils, 1 already here to update/.test(r[0]) && /“Blue” isn’t a year group/.test(r[0]) && r[1] === 3, "the preview says how many are new, and what it can't read, before anything changes");
  /* 3. markers */
  r = imp([["Name", "SEN", "EHCP"], ["A, One", "K", "E"], ["A, Two", "SEN support", ""], ["A, Three", "E", "N"], ["A, Four", "N", "Pending"]]);
  eq(r.full.slice(-4).map((x) => [x.sen, x.ehcp]), [[true, true], [true, false], [true, false], [false, false]], "SEN K and E, and EHCP E, are read");
  ok(/“Pending” isn’t yes or no/.test(r.txt), "a marker that can't be read is listed");
  r = imp([["Name", "SEN status"], ["A, Five", "E - EHC plan"], ["A, Six", "K - SEN support"]]);
  eq(r.full.slice(-2).map((x) => [x.sen, x.ehcp]), [[true, true], [true, false]], "with no EHCP column, SEN E is an EHC plan");
  /* 4. Reception and Nursery */
  fresh();
  const Y = [["R", "0"], ["Reception", "0"], ["Year R", "0"], ["N", "-1"], ["Nursery", "-1"], ["Year 1", "1"], ["7", "7"], ["Yr 10", "10"], ["0", "0"], ["-1", "-1"], ["Teal", ""], ["2026", ""]];
  r = imp([["Name", "Year", "Date of birth"]].concat(Y.map((y, i) => ["Child, " + String.fromCharCode(65 + i), y[0], "01/03/" + (2026 - 5 - Math.max(0, +y[1]))])));
  eq(r.p.map((x) => x[1]), Y.map((y) => y[1]), "Reception and Nursery are read however they are written");
  ok(/“Teal” isn’t a year group/.test(r.txt) && /“2026”/.test(r.txt), "and what isn't a year group is listed");
  t.ev(`(function(){ const s = state.subjects[0].id, d = state.settings.dataPoints; state.pupils.forEach(function(p, i){ state.curResults.push({id:uid("cr"), pupilId:p.id, subjectId:s, dataPointId:d[0].id, kind:"level", value:"FLS8"}, {id:uid("cr"), pupilId:p.id, subjectId:s, dataPointId:d[d.length - 1].id, kind:"level", value:i % 2 ? "1E" : "1S"}); }); markDirty(); renderAll(); })()`);
  eq(j(`return JSON.stringify([yearName(0), yearName("-1"), yearName(7), yearName(""), yearShort(0), yearCell("0"), yearsLabel(["0","1","2"]), yearsLabel(["-1","0"]), yearsLabel(["1","2","3"]), pupilYearLabel({year:"0"})]);`),
    ["Reception", "Nursery", "Year 7", "No year", "R", "Reception", "Reception to Year 2", "Nursery, Reception", "Years 1–3", "Reception"], "one helper puts year groups into words");
  r = j(`const o = {}; ["dashboard","pupils","entry","curentry","qualentry","flags","cur","core","rms","aaaprog","aaa","quals","compare","quality","staff","pupil","govrep","coverage","subjdash","altres","whodoes","gaps","progress"].forEach(function(k){ if(!PAGE_RENDER[k]) return; switchTab(k); const h = document.getElementById("tab-" + k); if(!h) return; const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let x = ""; while(w.nextNode()) x += " | " + w.currentNode.nodeValue;
    const m = /Years? 0\\b|Years? -\\d|\\bY0\\b|Y-1|undefined|NaN/.exec(x); o[k] = m ? x.slice(Math.max(0, m.index - 40), m.index + 40) : ""; }); return JSON.stringify(o);`);
  ok(Object.keys(r).length >= 12 && Object.values(r).every((x) => !x), "no page says Year 0 or Year -1 (" + Object.keys(r).length + " pages)" + JSON.stringify(Object.entries(r).filter((x) => x[1])));
  eq(j(`return JSON.stringify([].map.call(document.getElementById("entryYear").options, function(o){ return o.textContent; }));`), ["All years", "Nursery", "Reception", "Year 1", "Year 7", "Year 10"], "year lists run in year order");
  r = j(`const by = function(y){ return state.pupils.filter(function(p){ return String(p.year) === y; })[0]; }, m = function(p){ return subjectMetrics(p, state.subjects[0], curIndex()); };
    return JSON.stringify([m(by("0")), m(by("-1"))].map(function(x){ return [x.gain > 0, x.are, x.gcse, Object.keys(x).filter(function(k){ return typeof x[k] === "number" && isNaN(x[k]); }).length]; }));`);
  eq(r, [[true, null, null, 0], [true, null, null, 0]], "progress for Reception and Nursery works out, with no level for their age below Year 1");
  eq(j(`state.subjects[0].years = "R, 1"; const f = function(y){ return takesSubject({id:"x", year:y}, state.subjects[0]); }; const o = [f("0"), f("1"), f("-1"), f("2")]; state.subjects[0].years = ""; return JSON.stringify(o);`), [true, true, false, false], "a subject set for R, 1 is for Reception and Year 1, not Nursery");
  /* the box on the Pupil list, a save, and a reload */
  t.ev(`switchTab("pupils"); (function(){ const b = document.querySelector('[data-pu="' + state.pupils[6].id + '"][data-f="year"]'); const put = function(x, v){ x.value = v; ["input", "change"].forEach(function(e){ x.dispatchEvent(new Event(e, {bubbles:true})); }); }; put(b, "R"); const c = document.querySelector('[data-pu="' + state.pupils[7].id + '"][data-f="year"]'); put(c, "Teal"); })()`);
  eq(j(`return JSON.stringify([state.pupils[6].year, state.pupils[7].year, document.querySelector('[data-pu="' + state.pupils[0].id + '"][data-f="year"]').value]);`), ["0", "10", "R"], "R in the year box is Reception, and a word that isn't a year is refused");
  eq(j(`const s = spRecords(state).Pupils; return JSON.stringify(state.pupils.slice(0, 5).map(function(p){ return s[p.id].YearGroup; }));`), [0, 0, 0, -1, -1], "saved as numbers in the same column");
  eq(j(`return JSON.stringify(["R", "Nursery", "7", 0, "", "Red"].map(function(y){ return normalisePupil({id:"a", name:"A", year:y}).year; }));`), [0, -1, "7", 0, "", "Red"], "older files load as before, with R and N understood");
  r = j(`const x = tablesToState({Pupils:[{PupilName:"Kit, Bo", YearGroup:"Reception", SEN:"K", EHCP:"E", DOB:"1 September 2020"}, {PupilName:"Kit, Jo", YearGroup:"N"}, {PupilName:"Kit, Mo", YearGroup:"Year 3"}]}); return JSON.stringify([x.state.pupils.map(function(p){ return p.year; }), x.state.pupils[0].sen, x.state.pupils[0].ehcp, x.state.pupils[0].dob]);`);
  eq(r, [[0, -1, 3], true, true, "2020-09-01"], "a workbook reads them the same way");
  t.close();

  /* 5. a new school: subjects from the start, and the drop an entry page opens on */
  const s2 = await E.seededSite(), u = await E.openSlt(s2.sp), k = (c) => JSON.parse(u.ev(`(function(){ ${c} })()`));
  r = k(`const st = starterState(); return JSON.stringify([st.subjects.length, defaultSubjects().length]);`); ok(r[0] === r[1] && r[0] > 5, "a new tracker has its subjects before it is reopened");
  const drops = (extra) => k(`const T = todayIso(), y = +T.slice(0, 4), iso = function(n){ const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    state.settings.dataPoints = [{id:"old", name:"Old", date:iso(-400)}, {id:"now", name:"Now", date:iso(-3)}, {id:"next", name:"Next", date:iso(200)}]; state.meta.academicYear = acYearOf(iso(-3)); state.results = []; state.curResults = []; state.qualResults = []; ${extra || ""}
    ["entryDataPoint","ceDrop","qeDrop","qlDrop"].forEach(function(i){ document.getElementById(i).innerHTML = ""; }); io.dropId = ""; markDirty();
    ["entry","curentry","qualentry","quals","data"].forEach(function(p){ if(PAGE_RENDER[p]) switchTab(p); }); io.rows = []; renderIo();
    return JSON.stringify(["entryDataPoint","ceDrop","qeDrop","qlDrop"].map(function(i){ return document.getElementById(i).value; }).concat([io.dropId, latestStartedDrop().id, latestDataDrop().id]));`);
  eq(drops(), ["now", "now", "now", "now", "now", "now", "now"], "with nothing entered, every page opens on the drop dated today or before, not next summer's");
  eq(drops(`const d = state.settings.dataPoints[2]; d.winFrom = iso(-1); d.winTo = iso(5);`).slice(0, 3), ["next", "next", "next"], "entry pages open on the drop whose window is open");
  eq(k(`state.settings.dataPoints = [{id:"a", name:"A", date:"2090-01-01"}, {id:"b", name:"B", date:"2090-06-01"}]; markDirty(); return JSON.stringify([latestStartedDrop().id, latestDataDrop().id]);`), ["a", "a"], "with every drop still to come, the next one");
  r = k(`io.kind = "pupils"; io.rows = ioParseText("Name\\tStart date\\nA\\t01/09/2024"); ioGuess(); io.kind = "levels"; io.dropFrom = "date"; io.rows = ioParseText("Name\\tEnglish\\nA\\t4D"); ioGuess(); return JSON.stringify(io.dropFrom);`); eq(r, "fixed", "levels after a pupil list with dates go to one drop, not a column that isn't there");
  k(`document.getElementById("dpName").value = "b"; handleAction("dp-add"); return "1";`); ok(/two data drops called b/.test(u.ev(`document.getElementById("toasts").textContent`)), "a second drop with one name is pointed out");
  k(`document.getElementById("suName").value = state.subjects[0].name.toUpperCase(); handleAction("su-add"); return "1";`); ok(/two subjects called/.test(u.ev(`document.getElementById("toasts").textContent`)), "so is a second subject");
  k(`document.getElementById("puName").value = state.pupils[0].name; document.getElementById("puYear").value = "R"; handleAction("pupil-add"); return "1";`); ok(/There are now \d pupils called/.test(u.ev(`document.getElementById("toasts").textContent`)) && u.ev("state.pupils[state.pupils.length - 1].year") === "0", "and a second pupil with one name");
  u.close();

  /* 6. results that can't be right */
  const s3 = await E.seededSite(), w = await E.openSlt(s3.sp), q = (c) => JSON.parse(w.ev(`(function(){ ${c} })()`));
  const A = (type, cfg) => `{type:"${type}", cfg:${JSON.stringify(cfg || {})}}`;
  const cases = [[A("rawmark", {maxMark:40}), "45", null, 1], [A("rawmark", {maxMark:40}), "-1", null, 1], [A("rawmark", {maxMark:40}), "40", "2", 0], [A("sas"), "1000", null, 1], [A("sas"), "39", null, 1], [A("sas"), "100", "98", 0], [A("sas"), "140", "90", 1], [A("sas"), "abc7", null, 1],
    [A("age"), "99.01", null, 1], [A("age"), "-3", null, 1], [A("age"), "8.06", "7.09", 0], [A("age"), "2.11", null, 1], [A("scaled"), "4070", "407", 1], [A("scaled"), "500", "407", 0], [A("percentile"), "150", null, 1], [A("band"), "WTS", null, 0], [A("sas"), "alt", null, 0], [A("sas"), "", null, 0]];
  eq(cases.map((c) => w.ev(`resultDoubt(${c[0]}, ${JSON.stringify(c[1])}, ${JSON.stringify(c[2])}) ? 1 : 0`)), cases.map((c) => c[3]), "impossible and far-off results get a caution, ordinary ones don't");
  r = q(`const a = state.assessments.filter(function(x){ return x.active && x.type === "scaled"; })[0], p = state.pupils[0], d = orderedDataPoints().slice(-1)[0]; setResult(p.id, a.id, d.id, "9000");
    const el = function(i, v){ document.getElementById(i).value = v; }; switchTab("entry"); el("entryAssessment", a.id); el("entryDataPoint", d.id); el("entryYear", ""); el("entryGroup", ""); renderEntry(); const row = document.querySelector('[data-entry="' + p.id + '"]').closest("tr").textContent;
    const sec = qualityChecks().filter(function(s){ return s.id === "oddres"; })[0], hit = sec.items.filter(function(x){ return x.pid === p.id && /9000/.test(x.cells[3]); }).length; switchTab("quality");
    state.pupils[1].upn = "T1"; state.pupils[2].upn = "T2"; io.kind = "results"; io.rows = [["Name", "UPN", a.name], [state.pupils[1].name, state.pupils[1].upn, "-5"], [state.pupils[2].name, state.pupils[2].upn, resultBefore(resultsInOrder(), state.pupils[2].id, a.id, d.date) || "500"]]; io.headRow = 0; io.dropFrom = "fixed"; io.dropId = d.id; io.overwrite = true; ioGuess(); switchTab("data"); renderIo();
    return JSON.stringify([/Check this/.test(row), hit, !!document.querySelector("#qsec-oddres [data-goto-pupil]"), /1 result to check/.test(document.getElementById("ioBody").textContent), resultFor(p.id, a.id, d.id).value, typeof Q_SERIOUS.oddres]);`);
  eq(r, [true, 1, true, true, "9000", "undefined"], "shown beside the box, in Data checks with the pupil, and in the import preview; never blocked");
  /* 7. sixth form */
  r = q(`const old = state.pupils.filter(function(p){ return +p.year >= 12; }), idx = curIndex(), subs = coreSubjects(), G = gcseQualData(orderedDataPoints().slice(-1)[0], state.pupils);
    return JSON.stringify([old.length > 0, old.every(function(p){ return subs.every(function(su){ return coreCell(p, su, idx).likely == null && subjectMetrics(p, su, idx).gcse == null; }); }), G.rows.length > 0 && G.rows.every(function(r){ return +r.p.year <= 11; })]);`);
  eq(r, [true, true, true], "Years 12 and 13 are in no likely GCSE, KS4 or GCSE figure");
  w.close();
  console.log(n - fails + " passed, " + fails + " failed"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
