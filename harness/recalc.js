/* The tracker's figures worked out a second time, from the raw SharePoint lists and the written rules only.
   It shares no code with the tracker, so a mistake in one shows up as a difference from the other.
   Used by tests_figures.js. */
"use strict";
const YEAR = 365.25 * 864e5;
const london = (v) => { if(!v) return ""; const s = String(v); if(!/T/.test(s)) return s.slice(0, 10); return new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/London", year:"numeric", month:"2-digit", day:"2-digit"}).format(new Date(s)); };
const ayOf = (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7); return m >= 9 ? y : y - 1; };
const yrs = (a, b) => (Date.parse(b) - Date.parse(a)) / YEAR;
const mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const FLS = [0.2, 0.4, 0.5, 0.7, 0.8, 1.2, 1.75, 2.4, 2.9, 3.3];
const lvl = (v) => { v = String(v).trim().toUpperCase(); let m = /^FLS\s*(\d+)$/.exec(v); if(m) return FLS[m[1] - 1] == null ? null : FLS[m[1] - 1] - 4; m = /^([1-9])([EDS]?)$/.exec(v); return m ? +m[1] + {"":0, E:0, D:1 / 3, S:2 / 3}[m[2]] : null; };
const grd = (v) => { v = String(v).trim().toUpperCase(); if(v === "U") return 0; const m = /^([1-9])([EDS]?)$/.exec(v); return m ? +m[1] + {"":0, E:0, D:1 / 3, S:2 / 3}[m[2]] : null; };
const whole = (v) => { const g = grd(v); return g == null ? null : Math.floor(g); };
/* years behind age at the end of Year 9 (or 11) -> grade, from the Projected GCSE grade table */
const TABLE = [[7, -1.67], [6, -1], [5, -0.34], [4, 0.34], [3, 1.34], [2, 2.34], [1, 3.5]];
const project = (behind) => { for(const [g, max] of TABLE) if(behind <= max) return g; return 0; };
const QORDER = ["Level 1 Pass", "Level 1 Merit", "Level 1 Distinction", "Level 2 Pass", "Level 2 Merit", "Level 2 Distinction", "Level 2 Distinction*"];
const QWORD = {ontrack:"ontrack", entered:"ontrack", achieved:"ahead", atrisk:"behind", notach:"well", started:"early", notstarted:"early"};
const SPORT = /sport/i, NOT_GCSE = /^(pshe|pse|rshe|reading|phonics|tutor|citizenship|life ?skills|careers|wellbeing|nurture)/i;

module.exports = function recalc(L){
  const set = {}; L.Settings.forEach((x) => { set[x.Title] = x.SettingValue; });
  const rate = +set.curRate, tol = +set.curTolSteps, far = +set.curWellSteps, minYears = +set.curMinYears, cap = +set.curPaceCap, minDrops = +set.curPaceMinDrops, now = +String(set.academicYear).slice(0, 4), ks4Rate = set.curKs4Rate ? +set.curKs4Rate : 1;
  const drops = L.DataDrops.map((d) => ({id:d.Title, name:d.DropName, date:london(d.DropDate)})).sort((a, b) => a.date < b.date ? -1 : 1), dropBy = {}; drops.forEach((d, i) => { d.i = i; dropBy[d.id] = d; });
  const pupils = L.Pupils.filter((p) => p.IsActive !== false).map((p) => ({id:p.Title, name:p.PupilName, year:+p.YearGroup, group:p.TeachingGroup, dob:london(p.DOB)}));
  const subjects = L.Subjects.filter((s) => s.IsActive !== false).map((s) => ({id:s.Title, name:s.SubjectName}));
  const live = {}; pupils.forEach((p) => { live[p.id] = p; });
  const recs = {}, graded = new Set(), targets = {};
  L.CurriculumResults.forEach((r) => {
    if(r.CurValue == null || r.CurValue === "") return;
    if(r.Kind !== "level") graded.add(r.SubjectId);
    if(r.Kind === "target"){ targets[r.PupilId + "|" + r.SubjectId] = r.CurValue; return; }
    if(!dropBy[r.DataDropId]) return;
    const k = r.PupilId + "|" + r.SubjectId, a = recs[k] = recs[k] || {}, b = a[r.DataDropId] = a[r.DataDropId] || {}; b[r.Kind] = r.CurValue;
  });
  subjects.forEach((s) => { s.gcse = !NOT_GCSE.test(s.name) || graded.has(s.id); s.isG = !NOT_GCSE.test(s.name); });
  const yearIn = (p, ay) => p.year - (now - ay);
  const onGcse = (p, s, ay) => s.gcse && yearIn(p, ay) >= +set.gcseFrom;
  /* one result a drop, oldest first */
  const series = (p, s) => { const a = recs[p.id + "|" + s.id] || {}; return drops.filter((d) => a[d.id]).map((d) => {
    const r = a[d.id], g = onGcse(p, s, ayOf(d.date)); let kind = r.level != null ? "level" : (r.predicted != null ? "predicted" : "actual");
    if(r.level != null && r.predicted != null && g) kind = "predicted"; if(r.actual != null) kind = "actual";
    const isG = kind !== "level" || (g && !/^FLS/i.test(r[kind])); return {d, v:r[kind], kind, isG, x:isG ? grd(r[kind]) : lvl(r[kind])}; }).filter((x) => x.x != null); };
  const setBase = {}; L.Baselines.forEach((b) => { setBase[b.PupilId + "|" + b.SubjectId] = {v:b.BaseValue, x:lvl(b.BaseValue), date:london(b.BaseDate), isG:false, set:true}; });
  const base = (p, s, ser) => { const b = setBase[p.id + "|" + s.id]; if(b && b.x != null) return b; const f = ser[0]; return f ? {v:f.v, x:f.x, date:f.d.date, isG:f.isG, d:f.d} : null; };
  const end = (p, y) => (now + (y - p.year) + 1) + "-07-20";
  const left = (d, e) => Math.max(0, yrs(d, e));
  const finalGrade = (p, s, b) => b == null ? null : (b.isG ? Math.min(9, Math.round(b.x + ks4Rate * left(b.date, end(p, 11)))) : project(9 + 2 / 3 - (b.x + rate * left(b.date, end(p, 9)))));
  const gradeWord = (diff) => diff >= 1 - 1e-9 ? "ahead" : diff >= -0.5 - 1e-9 ? "ontrack" : diff >= -1.5 - 1e-9 ? "behind" : "well";
  /* qualifications in place of a level */
  const qualFor = {}; L.Qualifications.forEach((q) => { if(q.IsActive === false || !/^(btec|cg)$/.test(q.QualType)) return; const sid = q.SubjectId || (SPORT.test(q.QualName) ? (subjects.find((s) => /^PE$/i.test(s.name)) || {}).id : ""); if(sid) qualFor[sid] = q.Title; });
  const qr = {}; L.QualResults.forEach((r) => { (qr[r.PupilId + "|" + r.QualId] = qr[r.PupilId + "|" + r.QualId] || []).push(r); });
  const qual = (p, s, D) => { const q = qualFor[s.id]; if(!q) return null; const l = (qr[p.id + "|" + q] || []).filter((r) => dropBy[r.DataDropId] && dropBy[r.DataDropId].date <= D.date).sort((a, b) => dropBy[a.DataDropId].i - dropBy[b.DataDropId].i); const r = l[l.length - 1]; if(!r || r.QualStatus === "withdrawn") return null;
    const g = l.filter((x) => x.QualGrade).map((x) => QORDER.indexOf(x.QualGrade)); if(g.length < 2) return QWORD[r.QualStatus]; const a = g[g.length - 1], b = g[g.length - 2]; return a > b ? "ahead" : a < b ? "well" : r.QualStatus === "atrisk" ? "behind" : "ontrack"; };
  /* where a pupil stands in a subject, on everything entered up to drop D */
  const status = (p, s, D) => {
    const q = qual(p, s, D); if(q) return q;
    const all = series(p, s), ser = all.filter((x) => x.d.date <= D.date), last = ser[ser.length - 1];
    if(!last) return targets[p.id + "|" + s.id] ? "none" : null;
    const b = base(p, s, all);
    if(!last.isG && b.isG) return "nobase";
    if(ayOf(last.d.date) < ayOf(D.date)) return "noresult";
    if(last.isG){
      if(!b.set && b.d.id === last.d.id) return "baseline";
      const f = finalGrade(p, s, b); if(f == null) return "none";
      if(last.kind === "actual") return gradeWord(whole(last.v) - f);
      return gradeWord(last.x - Math.max(0, f - ks4Rate * left(last.d.date, end(p, 11))));
    }
    if(!b.set && b.d.id === last.d.id) return "baseline";
    const span = Math.max(0, yrs(b.date, last.d.date)); if(span < minYears) return "early";
    const steps = Math.round((last.x - (b.x + rate * span)) * 30) / 10;
    return steps >= 1 ? "ahead" : steps >= -tol ? "ontrack" : steps > -far ? "behind" : "well";
  };
  /* a qualification is looked at up to the latest drop holding anything */
  const tests = drops.filter((d) => L.Results.some((r) => r.DataDropId === d.id && r.ResultValue) || L.QualResults.some((r) => r.DataDropId === d.id) || L.CurriculumResults.some((r) => r.DataDropId === d.id && r.CurValue && r.Kind !== "target")).pop();
  /* against age, pace and the likely grade */
  const fraction = (d) => { const y = ayOf(d); return Math.max(0, Math.min(1, (Date.parse(d) - Date.parse(y + "-09-01")) / (Date.parse((y + 1) + "-07-20") - Date.parse(y + "-09-01")))); };
  const forAge = (p, d) => { const y = yearIn(p, ayOf(d)); return y < 1 ? null : y + 2 / 3 * fraction(d); };
  const measure = (p, s) => {
    const ser = series(p, s), last = ser[ser.length - 1], o = {}; if(!last) return null;
    const lv = ser.filter((x) => !x.isG), l = lv[lv.length - 1], b = base(p, s, ser);
    if(!last.isG){ const a = forAge(p, last.d.date); if(a != null) o.behind = a - last.x; }
    let pace = rate;
    if(b && !b.isG){
      const t = l ? yrs(b.date, l.d.date) : null, a0 = forAge(p, b.date), a1 = l ? forAge(p, l.d.date) : null;
      if(a0 != null && a1 != null) o.gap = (a1 - l.x) - (a0 - b.x);
      if(t > 0){ const n = lv.filter((x) => x.d.date >= b.date).length + (b.set ? 1 : 0); if(t >= 1 && n >= minDrops) pace = Math.max(0, Math.min(cap, (l.x - b.x) / t)); }
      if(t != null && t >= 0.5) o.here = (l.x - b.x) / t;
      const before = p.dob ? yrs(p.dob, b.date) - 5 : null; if(before != null && before >= 0.5) o.before = Math.max(0, b.x) / before;
    }
    const ex = ser.filter((x) => x.kind === "actual").pop();
    if(qual(p, s, tests)) o.likely = null; else if(ex) o.likely = whole(ex.v); else if(last.isG) o.likely = last.kind === "actual" ? whole(last.v) : Math.max(0, Math.min(9, Math.round(last.x + ks4Rate * left(last.d.date, end(p, 11)))));
    else if(s.isG && p.year >= +set.curGcseProjFrom){ const e = p.year <= 9 ? 9 : 11; o.likely = project(e + 2 / 3 - (last.x + pace * left(last.d.date, end(p, e)))); }
    return o;
  };
  const entered = (p, s, D) => { const q = qualFor[s.id], l = q && (qr[p.id + "|" + q] || []).filter((r) => dropBy[r.DataDropId].date <= D.date).sort((a, b) => dropBy[a.DataDropId].i - dropBy[b.DataDropId].i); const r = l && l[l.length - 1];
    if(r && r.QualStatus !== "withdrawn") return l.some((x) => x.DataDropId === D.id && x.QualGrade); return !!((recs[p.id + "|" + s.id] || {})[D.id]); };
  /* tests: each pupil's latest result in each, against the thresholds set for it, and the move since the one before */
  const n = (v) => { const m = /^\s*-?\d+(\.\d+)?\s*$/.exec(String(v)); return m ? +m[0] : null; };
  const months = (v) => { const m = /^(\d+)\.(\d\d)$/.exec(String(v)); return m ? +m[1] * 12 + +m[2] : null; };
  const oldMonths = (dob, d) => dob ? (+d.slice(0, 4) - +dob.slice(0, 4)) * 12 + +d.slice(5, 7) - +dob.slice(5, 7) - (+d.slice(8, 10) < +dob.slice(8, 10) ? 1 : 0) : null;
  const low = (v) => String(v || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  const testsNow = []; L.Assessments.filter((a) => a.IsActive !== false).forEach((a) => { const c = JSON.parse(a.ConfigJson || "{}"), T = a.ScoreType, by = {};
    L.Results.forEach((r) => { if(r.AssessmentId === a.Title && r.ResultValue != null && r.ResultValue !== "" && live[r.PupilId] && dropBy[r.DataDropId]) (by[r.PupilId] = by[r.PupilId] || []).push({v:r.ResultValue, d:dropBy[r.DataDropId]}); });
    Object.keys(by).forEach((pid) => { const l = by[pid].sort((x, y) => x.d.i - y.d.i), e = l[l.length - 1], b = l[l.length - 2]; let st = "none", drop = false; const x = n(e.v), y = b ? n(b.v) : null;
      if(/^(sas|scaled|percentile)$/.test(T)){ if(x != null) st = x < c.concernBelow ? "concern" : x < c.watchBelow ? "watch" : "secure"; drop = x != null && y != null && y - x >= c.declineBy; }
      else if(T === "rawmark"){ if(x != null) st = x < c.passMark ? "concern" : x < c.passMark + c.watchMargin ? "watch" : "secure"; drop = c.declineBy != null && x != null && y != null && y - x >= c.declineBy; }
      else if(T === "number"){ const k = c.direction === "lower" ? -1 : 1; if(x != null) st = x * k < c.concernAt * k ? "concern" : x * k < c.watchAt * k ? "watch" : "secure"; drop = x != null && y != null && (y - x) * k >= c.declineBy; }
      else if(T === "age"){ const m = months(e.v), o = oldMonths(live[pid].dob, e.d.date); if(m != null && o != null) st = o - m >= c.concernMonths ? "concern" : o - m >= c.watchMonths ? "watch" : "secure"; const m0 = b ? months(b.v) : null; drop = m != null && m0 != null && m < m0; }
      else if(T === "band"){ const w = e.v.toLowerCase(), sc = low(c.options); st = low(c.concernValues).includes(w) ? "concern" : low(c.watchValues).includes(w) ? "watch" : "secure"; drop = !!b && sc.indexOf(w) >= 0 && sc.indexOf(w) < sc.indexOf(b.v.toLowerCase()); }
      testsNow.push({pid, a:a.Title, st, drop}); }); });
  const priority = pupils.filter((p) => { const l = testsNow.filter((x) => x.pid === p.id), c = l.filter((x) => x.st === "concern").length; return c >= +(set.minConcerns || 2) || (String(set.declineCounts) !== "false" && c >= 1 && l.some((x) => x.drop)); }).map((p) => p.id);
  const JUDGED = ["ahead", "ontrack", "behind", "well"];
  /* V43.16: AAA pathways, from the pupil's record and the pathway log */
  const RANK = {attend:0, attune_school:1, attune_learn:2, attain:3}, pathNow = {}; L.Pupils.forEach((p) => { pathNow[p.Title] = p.Pathway || ""; });
  const logs = {}; (L.PathwayLog || []).forEach((l) => { if(live[l.PupilId]) (logs[l.PupilId] = logs[l.PupilId] || []).push({id:l.Title, pid:l.PupilId, at:String(l.LoggedAt), d:london(l.LoggedAt), from:l.FromPathway || "", to:l.ToPathway || "", why:l.Reason}); });
  Object.values(logs).forEach((l) => l.sort((a, b) => a.at < b.at ? -1 : 1));
  const pathAt = (p, d) => { const l = logs[p.id]; if(!l) return pathNow[p.id]; const b = l.filter((x) => x.d <= d); return b.length ? b[b.length - 1].to : l[0].from || l[0].to; };
  const moves = [].concat(...Object.values(logs)).filter((l) => l.from && l.to && l.from !== l.to && l.why !== "imported" && l.from in RANK && l.to in RANK).map((l) => Object.assign({up:RANK[l.to] > RANK[l.from]}, l));
  /* levels a year before a move and since it: the same subjects both sides, half a year or more each side */
  const around = (p, d) => { const b = [], a = []; let short = false;
    subjects.forEach((s) => { const pts = series(p, s).filter((x) => !x.isG).map((x) => ({d:x.d.date, x:x.x})), sb = setBase[p.id + "|" + s.id]; if(sb && sb.x != null && (!pts.length || sb.date < pts[0].d)) pts.unshift({d:sb.date, x:sb.x});
      const pre = pts.filter((x) => x.d <= d), post = pts.filter((x) => x.d > d); if(!pre.length || !post.length) return; const p0 = pre[0], p1 = pre[pre.length - 1], p2 = post[post.length - 1], y0 = yrs(p0.d, p1.d), y1 = yrs(p1.d, p2.d);
      if(y0 >= 0.5 && y1 >= 0.5){ b.push((p1.x - p0.x) / y0); a.push((p2.x - p1.x) / y1); } else if(pre.length > 1) short = true; });
    return b.length ? {before:mean(b), after:mean(a), n:b.length} : {short}; };
  const metric = (a, v, p, d) => { const T = a.ScoreType, c = JSON.parse(a.ConfigJson || "{}"); if(T === "passfail") return null; if(T === "age"){ const m = months(v), o = oldMonths(p.dob, d); return m == null || o == null ? null : m - o; } if(T === "band"){ const i = low(c.options).indexOf(String(v).toLowerCase()); return i < 0 ? null : i + 1; } return n(v); };
  const better = (a) => a.ScoreType === "number" && JSON.parse(a.ConfigJson || "{}").direction === "lower" ? -1 : 1;
  const testsAround = (p, d) => { const o = {better:0, worse:0, same:0}; L.Assessments.filter((a) => a.IsActive !== false).forEach((a) => { const l = L.Results.filter((r) => r.PupilId === p.id && r.AssessmentId === a.Title && r.ResultValue != null && r.ResultValue !== "" && dropBy[r.DataDropId]).map((r) => ({i:dropBy[r.DataDropId].i, d:dropBy[r.DataDropId].date, m:metric(a, r.ResultValue, p, dropBy[r.DataDropId].date)})).filter((x) => x.m != null).sort((x, y) => x.i - y.i);
      const b = l.filter((x) => x.d <= d).pop(), e = l.filter((x) => x.d > d).pop(); if(!b || !e) return; const g = (e.m - b.m) * better(a); o[g > 0 ? "better" : g < 0 ? "worse" : "same"]++; }); return o; };
  /* this school year's tests, by the pathway the pupil was on that day: {assessment: {pathway: {n, sum, conc}}} */
  const statusOf = (a, v, p, d) => { const c = JSON.parse(a.ConfigJson || "{}"), T = a.ScoreType, x = metric(a, v, p, d); if(T === "band") return low(c.concernValues).includes(String(v).toLowerCase()) ? "concern" : ""; if(x == null) return ""; if(T === "age") return -x >= c.concernMonths ? "concern" : ""; if(T === "rawmark") return x < c.passMark ? "concern" : ""; if(T === "number") return (c.direction === "lower" ? x > c.concernAt : x < c.concernAt) ? "concern" : ""; return x < c.concernBelow ? "concern" : ""; };
  const testsByPath = {}; L.Assessments.filter((a) => a.IsActive !== false && a.ScoreType !== "passfail").forEach((a) => { const o = testsByPath[a.Title] = {}; L.Results.forEach((r) => { const p = live[r.PupilId], d = dropBy[r.DataDropId]; if(r.AssessmentId !== a.Title || !p || !d || ayOf(d.date) !== now || r.ResultValue == null || r.ResultValue === "") return; const m = metric(a, r.ResultValue, p, d.date); if(m == null) return; const c = o[pathAt(p, d.date)] = o[pathAt(p, d.date)] || {n:0, sum:0, conc:0}; c.n++; c.sum += m; if(statusOf(a, r.ResultValue, p, d.date) === "concern") c.conc++; }); });
  /* V43.16: GCSE and other qualifications as they stood at a drop */
  const gcseAt = (p, s, D) => { if(!onGcse(p, s, ayOf(D.date))) return null; if(qual(p, s, D)) return {k:"qual"};
    const all = series(p, s).filter((x) => x.d.date <= D.date), l = all.filter((x) => x.isG), ex = l.filter((x) => x.kind === "actual").pop(); if(ex) return {k:"result", v:whole(ex.v)};
    const e = l.pop(); if(!e) return {k:"nograde"}; const lastOne = all[all.length - 1]; if(ayOf(e.d.date) < ayOf(D.date)) return {k:"stale"};
    if(lastOne !== e) return {k:"nojudge", v:whole(e.v)}; const st = status(p, s, D); return {k:JUDGED.includes(st) ? st : "nojudge", v:whole(e.v)}; };
  /* levels gained since each subject's starting point less those expected, averaged; and anything entered after a date */
  const gains = (p) => { const l = subjects.map((s) => { if(qual(p, s, tests)) return null; const all = series(p, s), e = all[all.length - 1], b = base(p, s, all); if(!e || e.isG || !b || b.isG || (!b.set && b.d.id === e.d.id)) return null; return {g:e.x - b.x, w:rate * Math.max(0, yrs(b.date, e.d.date))}; }).filter(Boolean); return l.length ? {d:mean(l.map((x) => x.g)) - mean(l.map((x) => x.w))} : null; };
  const anyAfter = (p, d) => L.CurriculumResults.some((r) => r.PupilId === p.id && r.CurValue && dropBy[r.DataDropId] && dropBy[r.DataDropId].date > d) || L.Results.some((r) => r.PupilId === p.id && r.ResultValue && dropBy[r.DataDropId] && dropBy[r.DataDropId].date > d);
  const LIVE = ["started", "ontrack", "atrisk", "entered"];
  const qualsAt = (D) => { const o = []; L.Qualifications.forEach((q) => { if(q.IsActive === false) return; pupils.forEach((p) => { const l = (qr[p.id + "|" + q.Title] || []).filter((r) => dropBy[r.DataDropId] && dropBy[r.DataDropId].date <= D.date).sort((a, b) => dropBy[a.DataDropId].i - dropBy[b.DataDropId].i), r = l[l.length - 1]; if(!r) return;
      const first = l.filter((x) => x.QualStatus === "achieved")[0]; o.push({q:q.Title, p:p.id, st:r.QualStatus, live:LIVE.includes(r.QualStatus), cert:!!r.Certificate, grade:r.QualGrade || "", won:r.QualStatus === "achieved" ? ayOf(dropBy[first.DataDropId].date) : null}); }); }); return o; };
  return {gains, anyAfter, RANK, pathNow, pathAt, logs, moves, around, testsAround, testsByPath, gcseAt, qualsAt, tests:testsNow, priority, drops, pupils, subjects, status, measure, entered, series, base:(p, s) => base(p, s, series(p, s)), targets, mean, JUDGED, whole, onGcse, now, ayOf, set,
    lastDrop:drops.filter((d) => L.CurriculumResults.some((r) => r.DataDropId === d.id && r.Kind !== "target" && r.CurValue)).pop()};
};
