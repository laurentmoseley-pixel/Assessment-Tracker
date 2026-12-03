# Tracker V42.9: Governors report (SLT only)

## What it is

**Home → Governors report** is the governance pack for one data drop. You choose:
- the **data drop**
- what to **compare it with** (the drop before, by default, or nothing)
- the **pupils**: the whole school or one year group

It has five sections. Each has **What the figures say**, written from the figures, and an **Our commentary** box for you. Each drop's report keeps its own commentary.

1. **Headlines:**
   - pupils on roll
   - pupil-subjects making expected progress
   - each Star test's share secure
   - attendance this year so far
   - RPIs

   Each one shows the change since the comparison.
2. **Summative tests:**
   - Star Reading and Star Maths, shown as secure, watch and concern bars for both drops
   - how many pupils were tested
   - how far the pupils tested again have moved

   Choose different tests under *Choose the tests in this report*. The choice applies to every report.
3. **Progress in subjects:** on track or ahead in each subject and overall, with the change since the comparison. It's the same judgement as Progress → Subjects: at least 0.8 of a level a year.
4. **Attendance and RPIs:**
   - average attendance this year against last year, and how many pupils are below 90%
   - RPIs against the same terms last year, and how many pupils were involved
5. **Pupils compared by AAA pathway:**
   - Add pupils (two from each pathway compares well) and label any as *Doing well* or *A concern*.
   - They're grouped by pathway and named only as **Pupil A, B, C**.
   - Each has attendance and RPIs (last year in brackets), subjects on track, levels a year since their baseline, and their Star results.
   - Each pupil's case study follows: the summary worked out from the figures, then barriers, what we're doing, impact and next steps.
   - The next drop's report starts with the same pupils until you change them.

**Print for governors** prints the whole report without the controls. Pupil names are never printed. They show only in the list where you choose the pupils.

## Setting it up

**There's nothing to set up.**
- The report is saved in the **PupilContext** list from V42.7, against the school rather than a pupil.
- The TrackerAPI flow already lets only SLT passphrases reach that list. If you did the V42.7 flow step, the report is SLT only.
- No lists, columns or flow changes are needed.

## Getting the data in for January

1. **Star Reading and Star Maths:** enter or import them as summative results at each data drop, under Enter data → Assessment results.
   - The report uses each pupil's latest result this school year, up to the drop.
   - The thresholds come from Set up → Assessments.
2. **Levels:** the drop's levels, as usual.
3. **Attendance and RPIs:** use Pupils → Pupil list → Download the template, then Import attendance and RPIs.
   - Include the **UPN** column. Rows are matched by UPN first, then by name.
   - Any rows that can't be matched are listed for you to pick or leave out.
4. **Case studies:** write them under Pupils → Case studies. The comparison shows their story boxes.

## Data protection (for the DPIA)

- **Stored:** the commentary for each drop, which pupils were chosen and their labels, and the tests chosen. The pupil figures aren't copied: they're read from the tracker when the page opens.
- **Who can see it:** SLT only. Staff entry has no Governors report and never requests PupilContext.
- **What governors see:** the printout, with pupils as letters. Small cohorts can still be recognisable from year group and figures. Check before sharing beyond governors.
- **Going back to V42.8:** older copies don't load the report and never remove it. It's still there when you return to V42.9.
