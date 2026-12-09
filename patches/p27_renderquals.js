function renderQuals(){
  if(!state) return;
  const host = document.getElementById("qualsBody"), dSel = document.getElementById("qlDrop"), ySel = document.getElementById("qlYear"), gSel = document.getElementById("qlGroup");
  if(!host) return;
  const dps = shownDrops();
  fillSelect(dSel, dps.map(function(d){ return {v:d.id, l:d.name}; }), dSel.value || (dps.length ? dps[dps.length - 1].id : ""));
  const yrs = {}, grps = {};
  state.pupils.forEach(function(p){ if(p.year !== "" && p.year != null) yrs[p.year] = true; if(p.group) grps[p.group] = true; });
  fillSelect(ySel, Object.keys(yrs).sort(function(a, b){ return a - b; }).map(function(y){ return {v:y, l:"Year " + y}; }), null, "All years");
  if(gSel) fillSelect(gSel, Object.keys(grps).sort().map(function(g){ return {v:g, l:g}; }), null, "All groups");
  const dp = byId(dps, dSel.value);
  const pool = qlPool();
  /* V42.19: GCSE sits with the qualifications */
  const G = dp ? gcseQualData(dp, pool) : null, gOn = !!(G && G.T.on);
  if(!quals().length && !gOn){
    host.innerHTML = '<div class="empty"><p><strong>No qualifications set up yet.</strong></p><p>Track BTEC, ASDAN, Functional Skills and Entry Level Certificates here: started, on track, achieved, units and grades, at every data drop. GCSE grades show here once pupils are on GCSE grades.</p>' +
      '<p><button class="btn" data-act="goto-qual-settings">Set up qualifications</button> <button class="btn ghost" data-act="qual-fs-ladders">Add Functional Skills ladders</button></p></div>';
    return;
  }
  if(!dp){ host.innerHTML = '<div class="empty">No data drops yet.</div>'; return; }
  const S = qualSummary(dp.id, pool);
  fillTypeFilter(document.getElementById("qlType"), quals(), gOn);
  const find = fieldVal("qlFind"), tf = fieldVal("qlType");
  let gRows = gOn ? G.subs.filter(function(su){ const B = G.bySub[su.id]; return B.on && B.data; }) : [];
  const qlTotal = S.byQual.length + gRows.length;
  if(find || tf){
    const keep = {}; qualFilter(S.byQual.map(function(r){ return r.q; }), find, tf).forEach(function(q){ keep[q.id] = true; });
    S.byQual = S.byQual.filter(function(r){ return keep[r.q.id]; });
    gRows = tf && tf !== "gcse" ? [] : gcseFilterItems(gRows.map(function(su){ return {name:gcseEntryName(su), su:su}; }), find).map(function(x){ return x.su; });
  }
  const nShown = S.byQual.length + gRows.length;
  let uasAy = 0, uasOn = false;
  activeQuals().forEach(function(q){
    if(q.type !== "uas") return;
    uasOn = true;
    pool.forEach(function(p){ const at = qualAchievedAt(p.id, q.id); if(at && acYearOf(at.date) === currentAY()) uasAy++; });
  });
  const tile = function(label, n, sub, cls){ return '<div class="kpi' + (cls ? " " + cls : "") + '"><span class="kpil">' + esc(label) + '</span><span class="kpin">' + n + '</span><span class="kpisub">' + sub + '</span></div>'; };
  let html = '<div class="kpis">' +
    (activeQuals().length ?
      tile("Working towards", Object.keys(S.pupilsLive).length, S.live + " qualification" + (S.live === 1 ? "" : "s") + " in progress") +
      tile("On track", S.live ? Math.round(100 * S.ontrack / S.live) + "%" : "—", S.ontrack + " on track or entered") +
      tile("At risk", S.atrisk, S.atrisk ? "need a plan" : "none flagged") +
      tile("Achieved this year", S.achievedAy, esc(currentAY())) +
      tile("Certificates to chase", S.certs, "achieved, certificate not in") +
      (uasOn ? tile("UAS awards this year", uasAy, esc(currentAY())) : '') : '') +
    (gOn ?
      tile("GCSE on track", G.T.judged ? Math.round(100 * G.T.ontrack / G.T.judged) + "%" : "—",
        G.T.judged ? G.T.ontrack + " of " + G.T.judged + " grades · " + G.T.pupils + " pupil" + (G.T.pupils === 1 ? "" : "s") : "no targets or baselines yet") +
      tile("GCSE grade 4+", G.T.graded ? Math.round(100 * G.T.g4 / G.T.graded) + "%" : "—",
        G.T.emOf ? "English and maths 4+: " + G.T.em + " of " + G.T.emOf : G.T.g4 + " of " + G.T.graded + " grades") : '') + '</div>';
  /* by qualification: GCSE subjects first, then the qualifications set up in Settings */
  const order = ["achieved","entered","ontrack","started","atrisk","notstarted","notach","withdrawn"];
  const BAR = {achieved:"var(--above)", entered:"var(--watch)", ontrack:"var(--secure)", started:"var(--line-strong)", atrisk:"var(--concern)", notstarted:"var(--line-soft)", notach:"var(--concern)", withdrawn:"var(--line-soft)"};
  html += '<div class="panel"><div class="panelhead"><h2>By qualification at ' + esc(dp.name) + '</h2>' + (nShown < qlTotal ? '<span class="muted small" style="margin-left:8px">' + nShown + ' of ' + qlTotal + '</span>' : '') + '</div>' +
    (nShown ? '<div class="tablewrap"><table><thead><tr><th>Qualification</th><th class="num">Pupils</th><th style="min-width:220px">Status</th><th class="num">Achieved</th><th>Grades</th><th></th></tr></thead><tbody>' +
      gRows.map(function(su){ return gcseQualRowHtml(G, su); }).join("") +
      S.byQual.map(function(row){
        const bar = order.filter(function(k){ return row.by[k]; }).map(function(k){
          return '<span style="width:' + (100 * row.by[k] / row.on) + '%;background:' + BAR[k] + '" title="' + esc(QUAL_STATUS_BY[k].label) + ': ' + row.by[k] + '"></span>'; }).join("");
        const words = order.filter(function(k){ return row.by[k]; }).map(function(k){ return QUAL_STATUS_BY[k].label + " " + row.by[k]; }).join(", ");
        return '<tr><td><strong>' + esc(qualTitle(row.q)) + '</strong><div class="muted small">' + esc((QUAL_TYPES[row.q.type] || QUAL_TYPES.other).label) + (row.q.board ? " · " + esc(row.q.board) : "") + '</div></td>' +
          '<td class="num">' + row.on + '</td><td><div class="stackbar" role="img" aria-label="' + esc(words) + '">' + bar + '</div><div class="muted small">' + esc(words) + '</div></td>' +
          '<td class="num">' + row.achieved + '</td><td class="small">' + esc(Object.keys(row.grades).map(function(g){ return g + " ×" + row.grades[g]; }).join(", ") || "—") + '</td>' +
          '<td><button class="btn subtle sm" data-qual-open="' + esc(row.q.id) + '">Update</button></td></tr>';
      }).join("") + '</tbody></table></div>'
    : '<div class="empty">' + (find || tf ? 'Nothing matches your search.' : 'Nobody is on a qualification at ' + esc(dp.name) + (ySel.value ? ' in Year ' + esc(ySel.value) : '') + ' yet.') + '</div>') + '</div>';
  /* V42.19: the GCSE report, one row per pupil */
  if(gOn && (!tf || tf === "gcse")) html += gcseReportHtml(G);
  /* ladders: Functional Skills and Entry Level, one row per pupil, one column per strand */
  const strands = {};
  activeQuals().forEach(function(q){ if(q.type === "fs" || q.type === "elc") (strands[q.name] = strands[q.name] || []).push(q); });
  const names = Object.keys(strands).sort();
  if(names.length){
    const rows = pool.map(function(p){
      const cells = names.map(function(n){
        let best = null, working = null;
        strands[n].forEach(function(q){
          const r = qualAt(p.id, q.id, dp.id); if(!r) return;
          if(r.status === "achieved"){ if(!best || (QUAL_LEVEL_RANK[q.level] || 0) > (QUAL_LEVEL_RANK[best.q.level] || 0)) best = {q:q, r:r}; }
          else if(QUAL_LIVE[r.status] || r.status === "notstarted"){ if(!working || (QUAL_LEVEL_RANK[q.level] || 0) > (QUAL_LEVEL_RANK[working.q.level] || 0)) working = {q:q, r:r}; }
        });
        if(!best && !working) return null;
        return (best ? '<span class="tag t-above">★ ' + esc(qualLevelLabel(best.q.level) || best.r.grade || "Achieved") + '</span> ' : '') +
               (working ? '<span class="muted small">working on</span> ' + esc(qualLevelLabel(working.q.level)) + ' ' + qualStatusTag(working.r.status) + (working.r.due ? ' <span class="muted small">' + esc(fmtDate(working.r.due)) + '</span>' : '') : '');
      });
      return cells.some(Boolean) ? '<tr><td><a href="#" data-goto-pupil="' + esc(p.id) + '">' + esc(p.name) + '</a> <span class="muted">Y' + esc(String(p.year)) + '</span></td>' + cells.map(function(c){ return '<td>' + (c || '<span class="muted">—</span>') + '</td>'; }).join("") + '</tr>' : "";
    }).filter(Boolean);
    html += '<div class="panel"><div class="panelhead"><h2>Functional Skills and Entry Level ladders</h2></div><p class="hint">Highest level achieved (★) and what each pupil is working on now, with the exam date where there is one.</p>' +
      (rows.length ? '<div class="tablewrap"><table><thead><tr><th>Pupil</th>' + names.map(function(n){ return '<th>' + esc(n) + '</th>'; }).join("") + '</tr></thead><tbody>' + rows.join("") + '</tbody></table></div>'
                   : '<div class="empty">Nobody is on these yet.</div>') + '</div>';
  }
  /* leavers: what each pupil in the oldest year group leaves with, GCSE included (V42.19) */
  const top = Object.keys(yrs).map(Number).filter(function(n){ return !isNaN(n); }).sort(function(a, b){ return b - a; })[0];
  const ly = ySel.value || (top != null ? String(Math.min(top, 11)) : "");
  const gv = gSel ? gSel.value : "";
  const lp = state.pupils.filter(function(p){ return String(p.year) === ly && (!gv || p.group === gv); }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  if(lp.length){
    const GL = ySel.value ? G : gcseQualData(dp, lp), gById = {};
    if(GL) GL.rows.forEach(function(r){ gById[r.p.id] = r; });
    html += '<div class="panel"><div class="panelhead"><h2>What Year ' + esc(ly) + ' are on track to leave with</h2><span class="spacer"></span><button class="btn subtle sm noprint" data-act="quals-xlsx"><svg class="ic sm"><use href="#i-down"/></svg>Excel</button></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Pupil</th><th class="num">Achieved</th><th class="num">In progress</th><th>Qualifications</th></tr></thead><tbody>' +
      lp.map(function(p){
        let a = 0, w = 0;
        const gr = gById[p.id];
        const gItems = gr ? GL.subs.map(function(su){
          const c = gr.cells[su.id]; if(!c || c.qual) return "";
          return '<span class="qchip">' + esc(gcseEntryName(su)) + ' ' + (c.value ? gqTag(c) + '<span class="vh"> ' + esc(GQ_BY[c.key].label) + '</span>' : '<span class="muted">no grade yet</span>') + '</span>';
        }).filter(Boolean) : [];
        if(gr){ a += gr.exams; w += gr.live; }
        const items = activeQuals().map(function(q){
          const r = qualAt(p.id, q.id, dp.id); if(!r || r.status === "withdrawn") return "";
          if(r.status === "achieved") a++; else if(QUAL_LIVE[r.status]) w++;
          return '<span class="qchip">' + esc(qualTitle(q)) + ' ' + qualStatusTag(r.status, r.status === "achieved" && r.grade ? "· " + esc(r.grade) : "") + '</span>';
        }).filter(Boolean);
        const all = gItems.concat(items);
        return '<tr><td><a href="#" data-goto-pupil="' + esc(p.id) + '">' + esc(p.name) + '</a></td><td class="num">' + a + '</td><td class="num">' + w + '</td><td>' + (all.join(" ") || '<span class="muted">None recorded</span>') + '</td></tr>';
      }).join("") + '</tbody></table></div></div>';
  }
  host.innerHTML = html;
}
function qualsWorkbook(){
  const dp = byId(state.settings.dataPoints, fieldVal("qlDrop"));
  if(!dp) return;
  qualsWorkbookFor(dp, qlPool(), [fieldVal("qlYear") ? "Year " + fieldVal("qlYear") : "", fieldVal("qlGroup")].filter(Boolean).join(" "));
}
/* V42.19: GCSE grid, GCSE by subject and GCSE detail, then the qualifications, for the pupils chosen */
function qualsWorkbookFor(dp, pool, label){
  withXlsx(function(){
    const wb = XLSX.utils.book_new(), G = gcseQualData(dp, pool);
    const num = function(v){ const s = String(v == null ? "" : v); return /^\d+$/.test(s) ? Number(s) : s; };
    const add = function(name, rows){
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = rows[0].map(function(h, i){ let w = String(h).length; rows.forEach(function(r){ if(r[i] != null) w = Math.max(w, String(r[i]).length); }); return {wch:Math.min(44, Math.max(8, w + 2))}; });
      XLSX.utils.book_append_sheet(wb, ws, name);
    };
    const qualTxt = function(c){ const r = c.qual.rec; return qualShort(c.qual.q) + ": " + (r.grade || (QUAL_STATUS_BY[r.status] || {}).label || ""); };
    const otherTxt = function(r, shownQ){
      return activeQuals().map(function(q){
        if(shownQ[q.id]) return "";
        const rec = qualAt(r.p.id, q.id, dp.id); if(!rec || rec.status === "withdrawn") return "";
        return q.name + " (" + (rec.grade || (QUAL_STATUS_BY[rec.status] || {}).label || "") + ")";
      }).filter(Boolean).join("; ");
    };
    if(G.rows.length){
      const cols = G.subs, em = G.em.length === 2;
      const grid = [["Pupil","Year","Group"].concat(cols.map(function(su){ return su.name; }), ["GCSE grades","Grade 4+","Grade 5+"], em ? ["English and maths 4+"] : [], ["Other qualifications"])];
      G.rows.forEach(function(r){
        const shownQ = {};
        const cells = cols.map(function(su){ const c = r.cells[su.id]; if(!c) return ""; if(c.qual){ shownQ[c.qual.q.id] = true; return qualTxt(c); } return num(c.value); });
        grid.push([r.p.name, num(yearAt(r.p, G.ay)), r.p.group || ""].concat(cells, [r.graded, r.g4, r.g5], em ? [r.em == null ? "" : (r.em ? "Yes" : "No")] : [], [otherTxt(r, shownQ)]));
      });
      add("GCSE grid", grid);
      const GR = ["U","1","2","3","4","5","6","7","8","9"];
      const bs = [["Subject","Pupils on GCSE","On a course instead","With a grade","Average grade","Grade 4+","Grade 5+"].concat(GQ_ST.map(function(s){ return s[1]; }), GR.map(function(g){ return "Grade " + g; }))];
      cols.forEach(function(su){
        const B = G.bySub[su.id];
        bs.push([gcseEntryName(su), B.on, B.qual, B.graded, B.graded ? Math.round(10 * B.sum / B.graded) / 10 : "", B.g4, B.g5]
          .concat(GQ_ST.map(function(s){ return B.by[s[0]] || 0; }), GR.map(function(g){ return (B.now[g] || 0) + (B.exam[g] || 0); })));
      });
      add("GCSE by subject", bs);
      const det = [["Pupil","Year","Group","Subject","Course","Grade now","From drop", G.prevDp ? "Grade at " + G.prevDp.name : "Previous grade","Change","Target","Expected grade","Judged against","Status","Exam result","Grade used, as a number (U = 0)"]];
      G.rows.forEach(function(r){
        cols.forEach(function(su){
          const c = r.cells[su.id]; if(!c) return;
          const lead = [r.p.name, num(yearAt(r.p, G.ay)), r.p.group || "", su.name];
          if(c.qual){
            const rec = c.qual.rec;
            det.push(lead.concat([qualTitle(c.qual.q), rec.grade || "", (byId(state.settings.dataPoints, rec.dataPointId) || {}).name || "", "", "", "", "", "", (QUAL_STATUS_BY[rec.status] || {}).label || "", "", ""]));
            return;
          }
          det.push(lead.concat(["GCSE", c.pred && !c.stale ? num(c.pred.value) : "", c.pdp && !c.stale ? c.pdp.name : "", num(c.prev), c.delta == null ? "" : c.delta,
            c.target ? num(c.target.value) : "", c.exp != null ? num(c.exp) : "", c.ref === "target" ? "Target" : (c.ref === "expected" ? "Expected grade" : ""),
            GQ_BY[c.key].label, c.act ? num(c.act.value) : "", c.v == null ? "" : c.v]));
        });
      });
      add("GCSE detail", det);
    }
    if(quals().length || !G.rows.length){
      const rows = [["Pupil","Year","Group","Qualification","Type","Board","Level","Status","Units done","Credits","Grade","Certificate","Exam / due date","Note","Recorded at"]];
      pool.slice().sort(function(a, b){ return (a.year - b.year) || String(a.name).localeCompare(String(b.name)); }).forEach(function(p){
        quals().forEach(function(q){
          const r = qualAt(p.id, q.id, dp.id); if(!r) return;
          const u = qualUnitsDone(q, r);
          rows.push([p.name, p.year, p.group || "", q.name, (QUAL_TYPES[q.type] || QUAL_TYPES.other).label, q.board || "", qualLevelLabel(q.level), (QUAL_STATUS_BY[r.status] || {}).label || "",
            u.of ? u.n + " of " + u.of : "", u.ofCredits ? u.credits + " of " + u.ofCredits : "", r.grade || "", r.status === "achieved" ? (r.cert ? "Yes" : "No") : "", r.due || "", r.note || "",
            (byId(state.settings.dataPoints, r.dataPointId) || {}).name || ""]);
        });
      });
      add("Qualifications", rows);
    }
    const out = XLSX.write(wb, {bookType:"xlsx", type:"array"});
    downloadBlob("qualifications_" + (dp.name + (label ? " " + label : "")).replace(/[^A-Za-z0-9]+/g, "_") + ".xlsx", new Blob([out], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  });
}

