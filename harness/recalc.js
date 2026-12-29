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
  const pupils = L.Pupils.filter((p) => p.IsActive !== false).map((p) => ({id:p.Title, name:p.PupilName, year:+p.YearGroup, group:p.TeachingGroup, dob:london(p.DOB), start:london(p.StartDate)}));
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
      /* before joining, an estimate: levels gained since 1E on 1 September of Year 1, over the years from then to the first level.
         Only for a first level of 1E or more, dated within half a year of the start date, with half a year of schooling behind it */
      if(set.schBefore !== "0" && p.start && b.x >= 1 && Math.abs(yrs(p.start, b.date)) <= 0.5){ const schooled = yrs((now + 1 - p.year) + "-09-01", b.date); if(schooled >= 0.5) o.before = (b.x - 1) / schooled; }
    }
    const ex = ser.filter((x) => x.kind === "actual").pop();
    if(qual(p, s, tests) || p.year > 11) o.likely = null; else if(ex) o.likely = whole(ex.v); else if(last.isG) o.likely = last.kind === "actual" ? whole(last.v) : Math.max(0, Math.min(9, Math.round(last.x + ks4Rate * left(last.d.date, end(p, 11)))));
    else if(s.isG && p.year >= +set.curGcseProjFrom){ const e = p.year <= 9 ? 9 : 11; o.likely = project(e + 2 / 3 - (last.x + pace * left(last.d.date, end(p, e)))); }
    return o;
  };
  /* a pupil over their subjects: the pace here takes in every subject with one; the pace before joining is only ever set beside
     the pace here in those same subjects, so a subject with one and not the other is left out of both sides */
  const pupilPace = (p, only) => { const m = (only || subjects).map((s) => measure(p, s)).filter((x) => x && x.here != null), two = m.filter((x) => x.before != null); return {here:mean(m.map((x) => x.here)), before:mean(two.map((x) => x.before)), beside:mean(two.map((x) => x.here)), n:m.length, matched:two.length}; };
  const entered = (p, s, D) => { const q = qualFor[s.id], l = q && (qr[p.id + "|" + q] || []).filter((r) => dropBy[r.DataDropId].date <= D.date).sort((a, b) => dropBy[a.DataDropId].i - dropBy[b.DataDropId].i); const r = l && l[l.length - 1];
    if(r && r.QualStatus !== "withdrawn") return l.some((x) => x.DataDropId === D.id && x.QualGrade); return !!((recs[p.id + "|" + s.id] || {})[D.id]); };
  /* tests: each pupil's latest result in each, against the thresholds set for it, and the move since the one before */
  const n = (v) => { const m = /^\s*-?\d+(\.\d+)?\s*$/.exec(String(v)); return m ? +m[0] : null; };
  const months = (v) => { const m = /^(\d+)\.(\d\d)$/.exec(String(v)); return m ? +m[1] * 12 + +m[2] : null; };
  const oldMonths = (dob, d) => dob ? (+d.slice(0, 4) - +dob.slice(0, 4)) * 12 + +d.slice(5, 7) - +dob.slice(5, 7) - (+d.slice(8, 10) < +dob.slice(8, 10) ? 1 : 0) : null;
  /* a band: no meanings set, or not on the test's own scale, is never called secure (null) */
  const bandOf = (c, v) => { const w = String(v).trim().toLowerCase(), bad = low(c.concernValues), eye = low(c.watchValues), all = low(c.options); if(bad.length + eye.length === 0) return null; if(bad.includes(w)) return "concern"; if(eye.includes(w)) return "watch"; return all.length && !all.includes(w) ? null : "secure"; };
  const low = (v) => String(v || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  const testsNow = []; L.Assessments.filter((a) => a.IsActive !== false).forEach((a) => { const c = JSON.parse(a.ConfigJson || "{}"), T = a.ScoreType, by = {};
    L.Results.forEach((r) => { if(r.AssessmentId === a.Title && r.ResultValue != null && r.ResultValue !== "" && live[r.PupilId] && dropBy[r.DataDropId]) (by[r.PupilId] = by[r.PupilId] || []).push({v:r.ResultValue, d:dropBy[r.DataDropId]}); });
    Object.keys(by).forEach((pid) => { const l = by[pid].sort((x, y) => x.d.i - y.d.i), e = l[l.length - 1], b = l[l.length - 2]; let st = "none", drop = false; const x = n(e.v), y = b ? n(b.v) : null;
      if(/^(sas|scaled|percentile)$/.test(T)){ const lim = n(c.concernBelow), eye = n(c.watchBelow), by = n(c.declineBy); if(x != null && !(lim == null && eye == null)) st = lim != null && x < lim ? "concern" : eye != null && x < eye ? "watch" : "secure"; drop = x != null && y != null && by != null && y - x >= by; }   /* nothing to judge by: never secure */
      else if(T === "rawmark"){ if(x != null) st = x < c.passMark ? "concern" : x < c.passMark + c.watchMargin ? "watch" : "secure"; drop = c.declineBy != null && x != null && y != null && y - x >= c.declineBy; }
      else if(T === "number"){ const k = c.direction === "lower" ? -1 : 1; if(x != null && !(n(c.concernAt) == null && n(c.watchAt) == null)) st = x * k < c.concernAt * k ? "concern" : x * k < c.watchAt * k ? "watch" : "secure"; drop = x != null && y != null && (y - x) * k >= c.declineBy; }
      else if(T === "age"){ const m = months(e.v), o = oldMonths(live[pid].dob, e.d.date); if(m != null && o != null) { const far = n(c.concernMonths), some = n(c.watchMonths); if(far != null || some != null) st = far != null && o - m >= far ? "concern" : some != null && o - m >= some ? "watch" : "secure"; } const m0 = b ? months(b.v) : null; drop = m != null && m0 != null && m0 - m >= (n(c.declineBy) || 1); }   /* a fall of so many months, any fall where the test has no number */
      else if(T === "band"){ const w = e.v.toLowerCase(), sc = low(c.options); st = bandOf(c, w) || "none"; drop = !!b && sc.indexOf(w) >= 0 && sc.indexOf(w) < sc.indexOf(b.v.toLowerCase()); }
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
  const statusOf = (a, v, p, d) => { const c = JSON.parse(a.ConfigJson || "{}"), T = a.ScoreType, x = metric(a, v, p, d); if(T === "band") return low(c.concernValues).includes(String(v).toLowerCase()) ? "concern" : ""; if(x == null) return ""; if(T === "age") return n(c.concernMonths) != null && -x >= n(c.concernMonths) ? "concern" : ""; if(T === "rawmark") return x < c.passMark ? "concern" : ""; if(T === "number") return (c.direction === "lower" ? x > c.concernAt : x < c.concernAt) ? "concern" : ""; return x < c.concernBelow ? "concern" : ""; };
  const testsByPath = {}; L.Assessments.filter((a) => a.IsActive !== false && a.ScoreType !== "passfail").forEach((a) => { const o = testsByPath[a.Title] = {}; L.Results.forEach((r) => { const p = live[r.PupilId], d = dropBy[r.DataDropId]; if(r.AssessmentId !== a.Title || !p || !d || ayOf(d.date) !== now || r.ResultValue == null || r.ResultValue === "") return; const m = metric(a, r.ResultValue, p, d.date); if(m == null) return; const c = o[pathAt(p, d.date)] = o[pathAt(p, d.date)] || {n:0, sum:0, conc:0}; c.n++; c.sum += m; if(statusOf(a, r.ResultValue, p, d.date) === "concern") c.conc++; }); });
  /* V43.16: GCSE and other qualifications as they stood at a drop */
  const gcseAt = (p, s, D) => { if(!onGcse(p, s, ayOf(D.date)) || yearIn(p, ayOf(D.date)) > 11) return null; if(qual(p, s, D)) return {k:"qual"};
    const all = series(p, s).filter((x) => x.d.date <= D.date), l = all.filter((x) => x.isG), ex = l.filter((x) => x.kind === "actual").pop(); if(ex) return {k:"result", v:whole(ex.v)};
    const e = l.pop(); if(!e) return {k:"nograde"}; const lastOne = all[all.length - 1]; if(ayOf(e.d.date) < ayOf(D.date)) return {k:"stale"};
    if(lastOne !== e) return {k:"nojudge", v:whole(e.v)}; const st = status(p, s, D); return {k:JUDGED.includes(st) ? st : "nojudge", v:whole(e.v)}; };
  /* levels gained since each subject's starting point less those expected, averaged; and anything entered after a date */
  const gains = (p) => { const l = subjects.map((s) => { if(qual(p, s, tests)) return null; const all = series(p, s), e = all[all.length - 1], b = base(p, s, all); if(!e || e.isG || !b || b.isG || (!b.set && b.d.id === e.d.id)) return null; return {g:e.x - b.x, w:rate * Math.max(0, yrs(b.date, e.d.date))}; }).filter(Boolean); return l.length ? {d:mean(l.map((x) => x.g)) - mean(l.map((x) => x.w))} : null; };
  const anyAfter = (p, d) => L.CurriculumResults.some((r) => r.PupilId === p.id && r.CurValue && dropBy[r.DataDropId] && dropBy[r.DataDropId].date > d) || L.Results.some((r) => r.PupilId === p.id && r.ResultValue && dropBy[r.DataDropId] && dropBy[r.DataDropId].date > d);
  const LIVE = ["started", "ontrack", "atrisk", "entered"];
  const qualsAt = (D) => { const o = []; L.Qualifications.forEach((q) => { if(q.IsActive === false) return; pupils.forEach((p) => { const l = (qr[p.id + "|" + q.Title] || []).filter((r) => dropBy[r.DataDropId] && dropBy[r.DataDropId].date <= D.date).sort((a, b) => dropBy[a.DataDropId].i - dropBy[b.DataDropId].i), r = l[l.length - 1]; if(!r) return;
      const first = l.filter((x) => x.QualStatus === "achieved")[0]; o.push({q:q.Title, p:p.id, st:r.QualStatus, live:LIVE.includes(r.QualStatus), cert:!!r.Certificate, grade:r.QualGrade || "", won:r.QualStatus === "achieved" ? ayOf(dropBy[first.DataDropId].date) : null}); }); }); return o; };
  /* V43.17: curriculum statements. Key statements count where a level has any; a level needs enough of them looked at
     (cover), and is secure at the secure share with none "not yet"; a judgement changed since the date is read from its history */
  const FC = {dev:40, secure:70, cover:50, staleDays:180}; Object.keys(FC).forEach((k) => { const v = set["fw" + k[0].toUpperCase() + k.slice(1)]; if(v != null && v !== "") FC[k] = +v; });
  const fws = {}; (L.Frameworks || []).filter((r) => r.IsActive !== false).forEach((r) => { const f = fws[r.FrameworkId] = fws[r.FrameworkId] || {id:r.FrameworkId, name:r.FwName, sid:r.SubjectId || "", kind:r.FwKind, levels:{}}; const l = f.levels[r.LevelId] = f.levels[r.LevelId] || {id:r.LevelId, name:r.LevelName, map:r.LevelMap || "", o:r.LevelOrder, st:[]}; l.st.push(...JSON.parse(r.StatementsJson || "[]").filter((s) => !s[6]).map((s) => ({id:s[0], text:s[3], key:!!s[4]}))); });
  Object.values(fws).forEach((f) => { f.levels = Object.values(f.levels).filter((l) => l.st.length).sort((a, b) => a.o - b.o); f.gcse = f.kind === "exam" || /\bGCSE\b/i.test(f.name); });
  const marks = {}; (L.StatementMarks || []).forEach((r) => { marks[r.PupilId + "|" + r.FrameworkId] = {m:JSON.parse(r.MarksJson || "{}"), why:JSON.parse(r.ReasonsJson || "{}")}; });
  const markAt = (p, f, sid, d) => { const m = ((marks[p.id + "|" + f.id] || {}).m || {})[sid]; if(!m) return null; const all = [[m[0], m[1] || ""]].concat((m[5] || []).map((x) => [x[0], x[1] || ""])); const ok = d ? all.filter((x) => x[1] <= d) : all; ok.sort((a, b) => a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0); return ok[0] || null; };
  const STEP = {E:0, D:1, S:2}, suggest = (p, f, d) => {
    const lv = f.levels.filter((l) => l.map).map((l) => { const ks = l.st.some((s) => s.key) ? l.st.filter((s) => s.key) : l.st, m = ks.map((s) => markAt(p, f, s.id, d)), seen = m.filter(Boolean).length, sec = m.filter((x) => x && x[0] === 3).length, share = Math.round(100 * sec / ks.length); return {l, ok:Math.round(100 * seen / ks.length) >= FC.cover, band:share >= FC.secure && !m.some((x) => x && x[0] === 0) ? "S" : share >= FC.dev ? "D" : "E"}; });
    if(!lv.length) return null; let top = -1; lv.forEach((x, i) => { if(x.ok && x.band === "S") top = i; });
    const hit = lv[top + 1] && lv[top + 1].ok ? lv[top + 1] : top >= 0 ? lv[top] : lv.find((x) => x.ok); if(!hit) return {none:true};
    const g = /^G(\d)$/.exec(hit.l.map); return g ? {level:hit.l, kind:"predicted", v:hit.band === "S" ? g[1] : +g[1] > 1 ? String(g[1] - 1) : "U"} : {level:hit.l, kind:"level", v:hit.l.map + hit.band}; };
  const today = london(new Date().toISOString()), winEnd = {}; Object.keys(set).forEach((k) => { if(/^win_/.test(k)) winEnd[k.slice(4)] = (JSON.parse(set[k] || "{}") || {}).t; });
  const step = (v, k) => { v = String(v).trim().toUpperCase(); if(k === "predicted") return whole(v); const f = /^FLS\s*(\d+)$/.exec(v); if(f) return +f[1] - 11; const m = /^([1-9])([EDS]?)$/.exec(v); return m ? (m[1] - 1) * 3 + (m[2] ? STEP[m[2]] : 0) : null; };
  const fwOf = (p, s) => { const l = Object.values(fws).filter((f) => f.sid === s.id && f.levels.some((x) => x.map)); if(l.length < 2) return l[0]; const g = onGcse(p, s, now), h = l.filter((f) => f.gcse === g); return h[0] || l[0]; };
  /* entered beside suggested at a drop, on sign-offs up to the end of its entry window */
  const moderate = (D) => { const end = winEnd[D.id] && winEnd[D.id] > D.date ? winEnd[D.id] : D.date, asOf = end < today ? end : today, o = {}; pupils.forEach((p) => subjects.forEach((s) => {
    if(qual(p, s, D)) return; const f = fwOf(p, s), mk = f && marks[p.id + "|" + f.id]; if(!mk || !Object.keys(mk.m).length) return; const g = onGcse(p, s, ayOf(D.date)), x = suggest(p, f, asOf); if(!x) return;
    if(!x.none && (x.kind === "predicted") !== g) return; const e = ((recs[p.id + "|" + s.id] || {})[D.id] || {})[g ? "predicted" : "level"]; if(x.none && !e) return;
    let k = x.none ? "thin" : !e ? "missing" : ""; if(!k){ const a = step(e, x.kind), b = step(x.v, x.kind), d = a == null || b == null ? 0 : a - b; k = Math.abs(d) > 1 ? (mk.why[D.id] ? "explained" : "unexplained") : d ? "near" : "match"; } o[p.id + "|" + s.id] = k + " " + (x.none ? "" : x.v); })); return o; };
  /* coverage of each statement: the pupils working in its level, how many looked at, secure, and secure too long ago */
  const cover = (f) => { const o = {}; f.levels.forEach((l) => { const ks = l.st.some((s) => s.key) ? l.st.filter((s) => s.key) : l.st, ps = pupils.filter((p) => { const x = f.levels.some((y) => y.map) ? suggest(p, f, null) : null; return x && !x.none ? x.level === l : ks.some((s) => markAt(p, f, s.id)); });
    if(ps.length) l.st.forEach((s) => { const m = ps.map((p) => markAt(p, f, s.id)); o[s.id] = [ps.length, m.filter(Boolean).length, m.filter((x) => x && x[0] === 3).length, m.filter((x) => x && x[0] === 3 && x[1] && (Date.now() - Date.parse(x[1])) / 864e5 > FC.staleDays).length]; }); }); return o; };
  /* taught or not, by age on 31 August */
  const ageAug = (p) => p.dob ? now - +p.dob.slice(0, 4) - (+p.dob.slice(5, 7) > 8 ? 1 : 0) : p.year + 4;
  const taught = (f) => { const o = {}; pupils.forEach((p) => { const r = [0, 0, 0]; f.levels.forEach((l) => { const b = /(\d+)\D+(\d+)/.exec(l.name), a = ageAug(p); if(a < +b[1]) return; l.st.forEach((s) => { const m = markAt(p, f, s.id), ok = m && m[0] === 3; r[0]++; if(ok) r[1]++; else if(a >= +b[2]) r[2]++; }); }); o[p.id] = r; }); return o; };
  /* attendance and physical interventions: the whole-year figure, else half-terms (by sessions where all have them), else terms */
  const HT = ["Aut1", "Aut2", "Spr1", "Spr2", "Sum1", "Sum2"], TM = ["Autumn", "Spring", "Summer"], AT = {Aut1:[0, "10-15"], Aut2:[0, "12-10"], Autumn:[0, "11-15"], Spr1:[1, "02-10"], Spr2:[1, "03-30"], Spring:[1, "03-01"], Sum1:[1, "05-20"], Sum2:[1, "07-15"], Summer:[1, "06-15"]};
  const ctx = {}; (L.PupilContext || []).forEach((r) => { if(live[r.PupilId] && r.CtxNum != null) (ctx[r.PupilId + "|" + r.CtxKind] = ctx[r.PupilId + "|" + r.CtxKind] || []).push({y:r.AcademicYear, t:r.CtxPeriod, v:+r.CtxNum, s:JSON.parse(r.CtxJson || "null") || {}, d:AT[r.CtxPeriod] ? (+r.AcademicYear.slice(0, 4) + AT[r.CtxPeriod][0]) + "-" + AT[r.CtxPeriod][1] : ""}); });
  const attend = (p, y) => { const l = (ctx[p.id + "|att"] || []).filter((x) => x.y === y), w = l.find((x) => x.t === "Year"); if(w) return w.v; let h = l.filter((x) => HT.includes(x.t)); if(!h.length) h = l.filter((x) => TM.includes(x.t)); if(!h.length) return null; if(h.every((x) => x.s.possible > 0)) return 100 * h.reduce((n, x) => n + (x.s.present != null ? x.s.present : x.s.possible * x.v / 100), 0) / h.reduce((n, x) => n + x.s.possible, 0); return mean(h.map((x) => x.v)); };
  const holds = (p, y, terms) => { const l = (ctx[p.id + "|rpi"] || []).filter((x) => x.y === y && terms.includes(x.t)); return l.length ? l.reduce((n, x) => n + x.v, 0) : null; };
  /* a case study, from a start date: the figure before it (else the first after) and the latest */
  const story = (p, from) => { const o = {}; ["att", "rpi"].forEach((k) => { const l = (ctx[p.id + "|" + k] || []).filter((x) => x.d).sort((a, b) => a.d < b.d ? -1 : 1), b = l.filter((x) => x.d < from); o[k] = l.length ? [(b[b.length - 1] || l[0]).v, l[l.length - 1].v] : null; });
    let a = 0, z = 0; Object.values(fws).forEach((f) => { const m = (marks[p.id + "|" + f.id] || {}).m || {}; Object.keys(m).forEach((sid) => { if(m[sid][0] === 3) z++; const x = markAt(p, f, sid, from); if(x && x[0] === 3) a++; }); }); o.sec = [a, z];
    o.sub = {}; o.gap = {}; subjects.forEach((s) => { const l = series(p, s).filter((x) => !x.isG), e = l[l.length - 1]; if(!e) return; const b = l.filter((x) => x.d.date <= from).pop(), sb = setBase[p.id + "|" + s.id]; const st = b ? {x:b.x, d:b.d.date, v:b.v} : sb && sb.x != null && sb.date <= from ? {x:sb.x, d:sb.date, v:sb.v} : {x:l[0].x, d:l[0].d.date, v:l[0].v};
      /* below level 1 then and now: a step is one FLS step, and there is no gap to age */
      const small = [st.v, e.v].map((v) => /^\s*FLS\s*\d+\s*$/i.test(v) ? parseInt(String(v).replace(/\D/g, ""), 10) : 0); if(small[0] && small[1]){ o.sub[s.id] = small[1] - small[0]; return; }
      o.sub[s.id] = Math.round((e.x - st.x) * 3); const f = forAge(p, st.d), g = forAge(p, e.d.date); if(/^(English|Maths|Science)$/.test(s.name) && f != null && g != null && Math.abs(e.x - st.x) <= 3 * Math.max(0.5, yrs(st.d, e.d.date)) /* more than three levels a year is a wrong level */) o.gap[s.id] = (g - e.x) - (f - st.x); }); return o; };
  /* test results: each pupil's latest in a school year, by the year group they were in */
  const judge = (a, r) => { const c = JSON.parse(a.ConfigJson || "{}"), T = a.ScoreType, p = live[r.PupilId], v = r.ResultValue, d = dropBy[r.DataDropId].date, x = metric(a, v, p, d); if(T === "band") return bandOf(c, v); if(x == null) return null;
    if((/^(sas|scaled|percentile|level)$/.test(T) && n(c.concernBelow) == null && n(c.watchBelow) == null) || (T === "number" && n(c.concernAt) == null && n(c.watchAt) == null)) return null;
    if(T === "age"){ const far = n(c.concernMonths), some = n(c.watchMonths); return far == null && some == null ? null : far != null && -x >= far ? "concern" : some != null && -x >= some ? "watch" : "secure"; } if(T === "rawmark") return x < c.passMark ? "concern" : x < c.passMark + c.watchMargin ? "watch" : "secure"; const k = T === "number" && c.direction === "lower" ? -1 : 1, lo = T === "number" ? c.concernAt : c.concernBelow, w = T === "number" ? c.watchAt : c.watchBelow; return x * k < lo * k ? "concern" : x * k < w * k ? "watch" : "secure"; };
  const yearOf = (ay) => { const o = {}; L.Assessments.filter((a) => a.IsActive !== false).forEach((a) => { const by = {}; L.Results.forEach((r) => { const d = dropBy[r.DataDropId]; if(r.AssessmentId === a.Title && r.ResultValue && live[r.PupilId] && d && ayOf(d.date) === ay && (!by[r.PupilId] || dropBy[by[r.PupilId].DataDropId].i < d.i)) by[r.PupilId] = r; });
    o[a.Title] = Object.values(by).map((r) => ({p:r.PupilId, y:yearIn(live[r.PupilId], ay), st:judge(a, r)})); }); return o; };
  /* still missing this school year: a test somebody has sat, for the year groups set for it (or those that have sat it) */
  const missing = () => { const o = {}; const y = yearOf(now); L.Assessments.filter((a) => a.IsActive !== false).forEach((a) => { const l = y[a.Title]; if(!l.length) return; const set = String(JSON.parse(a.ConfigJson || "{}").years || "").split(",").map((x) => +x.replace(/\D/g, "")).filter(Boolean), ys = set.length ? set : l.map((x) => x.y); pupils.forEach((p) => { if(ys.includes(p.year) && !l.some((x) => x.p === p.id)) o[p.id] = (o[p.id] || 0) + 1; }); }); return o; };
  return {fws, moderate, cover, taught, attend, holds, story, yearOf, missing, suggest, gains, anyAfter, RANK, pathNow, pathAt, logs, moves, around, testsAround, testsByPath, gcseAt, qualsAt, tests:testsNow, priority, drops, pupils, subjects, status, measure, pupilPace, entered, series, base:(p, s) => base(p, s, series(p, s)), targets, mean, JUDGED, whole, onGcse, now, ayOf, set,
    lastDrop:drops.filter((d) => L.CurriculumResults.some((r) => r.DataDropId === d.id && r.Kind !== "target" && r.CurValue)).pop()};
};
