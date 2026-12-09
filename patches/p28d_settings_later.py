# V42.20 follow-up (applied after p28c): settings added in V42.20 are written only once they differ from
# the default or already exist, so opening data saved by an older version doesn't want to save at once.
import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
rp(F, """    .forEach(function(s){ out.Settings[s[0]] = {Title:s[0], SettingValue:spText(s[1])}; });""",
      """    .forEach(function(s){
      /* V42.20: settings added later are only written once they differ from the default (or already
         exist), so opening data saved by an older version doesn't want to save straight away */
      if(SETTING_LATER[s[0]] != null && String(s[1]) === String(SETTING_LATER[s[0]]) && !(spBaseline && spBaseline.Settings && spBaseline.Settings[s[0]])) return;
      out.Settings[s[0]] = {Title:s[0], SettingValue:spText(s[1])};
    });""")
rp(F, """let spBaseline = null;          /* the lists as we last loaded or saved them */""",
      """let spBaseline = null;          /* the lists as we last loaded or saved them */
const SETTING_LATER = {curKs4Grades:"working", curKs4Rate:"1"};   /* V42.20: written only when changed */""")
# GCSE report label: with predicted grades judged against the target, show T and the target
rp(F, """  const ref = c.expNow != null ? 'exp ' + esc(gradeLabel(c.expNow)) : (c.target ? 'T ' + esc(c.target.value) : '');""",
      """  const ref = c.ref === "target" && !ks4Working() && c.target ? 'T ' + esc(c.target.value) : (c.expNow != null ? 'exp ' + esc(gradeLabel(c.expNow)) : (c.target ? 'T ' + esc(c.target.value) : ''));""")
rp(F, """    '<br>Grades are working-at grades. Under each one, <strong>exp</strong>: where they should be working now to reach their expected grade (or target) by the end of Year 11'""",
      """    (ks4Working() ? '<br>Grades are working-at grades. Under each one, <strong>exp</strong>: where they should be working now to reach their expected grade (or target) by the end of Year 11'
      : '<br>Under each grade, what it is judged against: <strong>T</strong> the target, <strong>exp</strong> the grade expected from their baseline')""")

# GCSE report words: predicted grades say "against the target"
rp(F, '  if(GQ_JUDGED[c.key]) bits.push(GQ_BY[c.key].label + (c.expNow != null ? ": should be working at about " + gradeLabel(c.expNow) + " now" : "") + (c.ref === "target" ? " on the way to the target" : " on the way to the expected grade" + (c.exp != null ? " " + c.exp : "")) + " by the end of Year 11");', '  if(GQ_JUDGED[c.key]) bits.push(!ks4Working() ? GQ_BY[c.key].label + (c.ref === "target" ? " against the target" : " against the expected grade" + (c.exp != null ? " " + c.exp : ""))\n    : GQ_BY[c.key].label + (c.expNow != null ? ": should be working at about " + gradeLabel(c.expNow) + " now" : "") + (c.ref === "target" ? " on the way to the target" : " on the way to the expected grade" + (c.exp != null ? " " + c.exp : "")) + " by the end of Year 11");')
