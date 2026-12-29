# 23-minute check before staff use V42.13

You need:
- the SLT tracker on your laptop
- **Staff entry** on a second computer, or in a second browser profile on the same one
- the SLT and staff passphrases
- one teacher on the staff list (you can use yourself)

Every change below is small and you undo it at the end.

**Before you start:** copy the current `assessment_tracker_V39.html` and `assessment_tracker_staff_entry_V39.html` somewhere safe (for example a folder called `V41.26 backup`). That's your way back (see the end).

## 1. Put the files in place (1 minute)

1. Copy the new SLT file into your SLT folder and choose **Replace**. Do the same for the Staff entry file in its own folder.
2. Open the SLT tracker and enter the passphrase.
   - The menu should say **V42.13**.
3. Watch the save chip at the top.
   - It may say **Waiting to send…** for a few seconds the first time. That's the one-time repairs from V42.0 onwards.
   - It should then say **Saved**.
4. Click the chip.
   - **What's waiting to send** should say **Nothing is waiting**.

## 2. Data checks (1 minute)

1. Go to **Set up → Data checks** and scroll to the bottom.
2. Note what the three new sections say. All three should normally show **All clear**:
   - **Saved twice in SharePoint**
   - **Staff subject lists that couldn't be read whole**
   - **Changes waiting because SharePoint refused them**
3. If **Saved twice** lists anything, click **Remove the older copies**. The tracker already uses the newest copy, so nothing on screen changes.

## 3. Staff entry opens on the right class (2 minutes)

1. On the second computer, open Staff entry, enter the staff passphrase and choose the test teacher.
2. Check it opens on **Levels**, on that teacher's own subject, with their pupils.
3. Type a level for one pupil and press **Enter**.
   - The chip should say **All saved ·** followed by the time.
4. Type **FLS3** for another pupil and press **Enter**.
   - It should be accepted. FLS used to be cut off after three letters.

## 4. Two people at once (2 minutes)

1. Leave Staff entry open.
2. In the SLT tracker, open the pupil from step 3 and add an **x** to the end of their name.
3. Wait for **Saved**, then press **F5** to reload the SLT tracker.
   - The level the teacher typed should still be there.
   - The name should end in **x**.
4. On **Sign off**, sign off one statement for a pupil in Staff entry. In the SLT tracker, sign off a **different** statement for the **same pupil**.
5. Wait for both to say saved, then reload the SLT tracker.
   - Both sign-offs should be there.
6. In Staff entry, change one level, wait for **Saved**, then change it **back** to what it was and wait for **Saved** again. Reload the SLT tracker.
   - It should show the level Staff entry shows now.

## 5. A dropped connection (2 minutes)

1. In the SLT tracker, turn Wi-Fi off and change one level.
   - The chip should say **Not saved yet — retrying**.
2. Close the tab.
3. Turn Wi-Fi back on and open the tracker again.
   - A blue banner should say **This browser held 1 change… Sending it now**.
4. Check two things:
   - your level is there
   - the teacher's level from step 3 is still there

## 6. Qualifications and older copies (1 minute)

1. Go to **Enter data → Qualifications** and pick a BTEC with two or more pupils.
2. Check that **Set everyone shown to…** is there.
3. Choose a status, click **Apply**, then click **Cancel** on the question.
   - Nothing should change.
4. If a pupil is on two qualifications for one subject (for example BTEC Home Cooking Level 1 and Level 2), open **Enter levels** for that subject.
   - The grade box beside them should be for the one they're doing now.
   - Their pupil page should list both, in the Qualifications section.
5. If an old V41 copy is still about (for example in Downloads), open it.
   - It should show the red **This is an older copy** message and refuse to save.

## 7. GCSE, statements and the drop export (2 minutes)

1. In the SLT tracker, go to **Enter data → Qualifications** and choose **GCSE English** and the current drop.
   - The grades already entered should be there.
   - Check two or three pupils against what you'd expect. These grades haven't moved; they're just entered here now.
2. Type a grade now for one pupil and press **Enter**.
   - The status should update against their target.
3. Go to **Enter data → Levels**, choose English and Year 11.
   - Each pupil should have a box marked **GCSE**, showing the grade you typed in step 2.
   - Change that pupil's grade here and press **Enter**. Go back to **Qualifications → GCSE English**: it should show the new grade.
   - There should be no **Include GCSE years for levels** tick box.
   - Now choose PSHE (or another subject that isn't a GCSE) and Year 11. The pupils should be listed with level boxes, not GCSE boxes.
4. Open a Year 10 or 11 pupil who did Key Stage 3 levels.
   - Their **Qualifications** section should list their GCSEs.
   - Under **Curriculum statements**, the subject should show their GCSE grade first, with Key Stage 3 marked *before GCSE*.
5. On **Enter levels**, click **Export *this drop* (every subject)** and open the file in Excel.
   - Check a few rows against the tracker.
   - BTEC pupils should say **On track**, **At risk** or similar.

## 8. Governors report (3 minutes)

1. In the SLT tracker, go to **Home → Governors report**.
   - It should open on the latest drop, compared with the one before.
2. Check **Pupil-subjects on track** against **Progress → Subjects** with the same drop chosen under *Up to*. The two percentages should match.
3. Check one Star figure by hand: pick a test, count the pupils at or above its watch threshold, and compare with *secure*.
4. Type a sentence in one **Our commentary** box. Wait for **Saved**, then reload the page. The sentence should still be there.
5. Under **Pupils compared by AAA pathway**, add two pupils and label one *Doing well*.
   - They should appear as Pupil A and Pupil B, grouped under their pathways.
   - Click **Print for governors** and look at the preview: letters in place of the pupils' names. Read the commentary and case study boxes yourself: the tracker can't take out nicknames or family names.
6. Open **Staff entry**. There should be no Governors report.

## 9. GCSE sign-offs (2 minutes)

1. Open the profile of a Year 10 or 11 pupil with Maths sign-offs. Under **Curriculum statements**, Maths should show:
   - their grade now
   - **GCSE criteria: … of … secure**, with Level 10 and Level 11 listed
   - where they got to before GCSE
   - next steps from **Level 10** (or Level 11)
2. Open a Year 9 pupil's profile. Maths should still show their level and pre-GCSE next steps.

## 10. Attendance, RPIs and the patterns (2 minutes)

1. Import attendance (Pupils → Pupil list), then open a pupil's profile.
2. Under their name, the tiles should show:
   - **Attendance:** the same as *Year so far* in their Attendance table further down.
   - **RPIs:** the same as their RPI table.
   - **Summative tests:** their latest results.
3. Read **What the data says together** and check it against their figures.
4. In **Governors report**, check **Do attendance, RPIs and progress go together?**: the pupils in its groups should add up to everyone with an attendance figure this year.

## 11. Tests beside the levels, and Alt (2 minutes)

1. Go to **Enter data → Levels**, choose **Maths** and the latest drop. Star Maths should appear beside the levels.
2. Type a score for one pupil and press Enter. It should show *Secure*, *Watch* or *Concern*.
3. For a pupil who did a GCSE paper instead, click **Alt**, keep "GCSE paper" and press **Save**.
   - The box should become "GCSE paper · Alternative".
   - On their profile, Star Maths should no longer be listed as missing.
4. Click **Undo** to take it back, unless it's real.
5. In **Staff entry**, check a teacher sees their subject's test beside the levels.

## 12. PSHE coverage (2 minutes)

1. Go to **Set up → Settings & data → Curriculum frameworks → Make a subject a coverage tracker**, choose **PSHE** and press **Make it coverage**.
2. Check PSHE no longer appears on **Enter data → Levels** or **Progress → Subjects**.
3. Import the PSHE list with the criteria workbook (Kind: Coverage, with the age in the Level column).
4. In **Enter data → Sign off**, choose *PSHE coverage* and tap one box. It should show **T**.
5. That pupil's profile should show PSHE as "… of … taught".

## 13. Who does what, and BTEC rows on Enter levels (3 minutes)

1. Go to **Pupils → Who does what** and choose a year group.
   - Each pupil should have a box per subject showing Levels, GCSE, a qualification (for example BTEC L1/2) or Not taking, matching what you know.
2. Pick a pupil you can put back afterwards. Change one subject from **Levels** to **Not taking**.
   - On **Enter data → Levels** and **Sign off** for that subject, the pupil should no longer be listed.
   - Change it back to **Levels**: they should be back, with their earlier levels still there.
3. Change a Year 10 or 11 pupil's Science (or another subject with a BTEC) to the BTEC.
   - On **Enter data → Levels**, Science, their row should have the BTEC grade box, and Status should say **Started**.
   - Change them back to **GCSE**. Under **Qualifications**, the BTEC should show them as **Withdrawn** from this drop.
4. On **Enter data → Levels**, choose a subject with BTEC pupils.
   - Their Status should say the qualification's status (On track, At risk and so on), not just "BTEC L2".
   - Previous should show their last grade, and **Statements suggest** should show a dash.

## 14. V42.17: Staff entry, BTEC U, case study chart, one box per subject (4 minutes)

1. Save something in the SLT tracker. Then open a **Staff entry** file you downloaded before today's SLT file (but V42.17 or later), change a level and wait for **Saved**.
   - It should save, with no "older copy" message. (Staff entry files from before V42.17 will still say it's an older copy. That happens once.)
2. In **Enter data → Levels**, choose a subject with BTEC pupils. Open a BTEC grade box.
   - **U (ungraded)** should be first, above Pass. Choose it: it should save as U.
3. Open a case study for a Year 10 or 11 pupil who has GCSE grades.
   - On **Levels over time**, GCSE grades should be triangles, with a **GCSE** scale (G1–G9) on the right. The left scale shouldn't say "beyond 9S".
4. Open a pupil's **Pupil settings**.
   - Each subject should have one **Doing this year** box (Not taking, Levels, GCSE or a BTEC), with no separate Show tick or Add a subject. Change one and check **Who does what** shows the same.
5. In **Who does what**, scroll right past the subjects.
   - Any qualification that isn't a subject's route (ASDAN, Functional Skills and so on) should have its own column: Taking or Not taking.
   - **Show** should narrow the page to one subject or qualification.
6. In **Enter data → Qualifications**, choose a BTEC and the current drop, then **Add pupils**.
   - It should open Who does what for that subject. With an earlier drop chosen, it should open the old Add pupils box instead.

## 15. V42.18: Entry progress (2 minutes, SLT tracker only)

1. Go to **Home → Entry progress** and choose the current drop.
   - A subject taught as a BTEC, where every BTEC pupil has a grade on Enter levels, should no longer show 0% for those years.
2. Click a percentage under 100%.
   - A list of the pupils still to enter should open, with what they do, their last result and their teacher.
3. Click **Enter them on Enter levels**.
   - Enter levels should open on that subject, drop and year with **Not yet entered only** ticked, listing the same pupils.

## 16. V42.19: GCSE on Progress → Qualifications (3 minutes, SLT tracker only)

1. Go to **Progress → Qualifications** and choose the current drop and **Year 11**.
   - Each GCSE subject should have a row in **By qualification**, with pupils, status, exam results and grades now. **GCSE on track** and **GCSE grade 4+** tiles should be there.
2. Scroll to **GCSE grades by pupil**.
   - One row per pupil: the grade now in each subject, coloured, with T (target) or exp (expected grade) under it. A BTEC pupil shows the BTEC grade in that subject.
3. Click **Excel**.
   - The workbook should have GCSE grid, GCSE by subject, GCSE detail and Qualifications, Year 11 only.
4. Click **Update** on a GCSE row.
   - Enter data → Qualifications should open on that GCSE subject, drop and year.
5. On **Enter data → Qualifications**, choose **GCSE – all subjects at once (grid)** and click **See the report**.
   - Progress → Qualifications should open at the same drop, year and group.

## 17. V42.20: progress across the move to GCSE (3 minutes, SLT tracker only)

1. Open a Year 11 pupil's profile who has levels in Year 9 and GCSE grades since.
   - Levels a year and the gap to age should reflect their levels only, and not jump at the first GCSE grade.
   - The chart should not join their last level to their first grade with a line.
2. Open a Year 10 pupil's PSHE (or another non-GCSE subject) on the profile.
   - Their PSHE results should show as levels, not grades.
3. Go to **Set up → Data checks**.
   - **First GCSE grade doesn't fit the last level** should list only pupils with a large mismatch.
   - **Download for checking (codes, not names)** should give a workbook with codes P001 and so on, and no names.

## 18. V43.0: the new look and the pupil overview (3 minutes, SLT tracker only)

1. Open the SLT tracker.
   - The menu should be a slim dark rail of icons on the left. Point at an icon: its name should show. The badges (missing results, set-up items) should still show.
   - Click through **Home**, **Progress**, **Qualifications**, **Governors report**, **Enter data** and **Set up**: each page should be wider, with its headline numbers in one band.
   - Switch to the dark theme and back: everything should stay readable.
2. Open **Pupils → Pupil profile** for a pupil with several subjects.
   - At the top: one line about the term (what's going well, then what needs attention), the reason under it, and four numbers, each with a comparison.
   - Below: a card per subject with the result now, its status and a small trend line. Subjects that need attention come first.
   - **Around the learning** should show attendance, RPIs, the pathway and tests, and the earlier detail should be below **Details**.
3. Open a Year 11 pupil on GCSE grades.
   - **Likely GCSE 4+** should replace **Against age**, and their GCSE subjects should show grade trends only.
4. Open **Staff entry**: it should look as it did before.

## 19. V43.1: the case study (2 minutes, SLT tracker only)

1. Open **Pupils → Case studies** and choose a pupil with a case study (or start one for a pupil with attendance, RPIs and levels).
   - At the top: one line about what has got better and what needs attention, then attendance, RPIs, progress and a fourth number, each from the start to now.
   - **Progress since …, on one time line:** attendance, RPIs and levels gained share the same dates, the time before the case study is shaded, and each update is numbered on its date with a key below.
   - Add an update dated last month: it should appear on the time line with the next number.
2. Click **Print for governors**: the time line, the four numbers and the summary should print, with no name.

## 20. V43.2: Home and the governors report (3 minutes, SLT tracker only)

1. Open **Home**.
   - At the top: the drop in one line, then **On track this year**, **Entered for …**, **Need attention** and **Pace here**.
   - **On track this year** should be the same as **Pupil-subjects on track** in the governors report for the same drop, and as **On track or ahead** on Progress → Subjects.
   - The list of pupils who need action should be beside the chart by subject, most behind first. Click a name: their profile opens.
   - The two headings at the bottom should be folded, each saying what it holds. Open them: the earlier Home sections are inside.
2. Open **Home → Governors report**.
   - At the top: the drop in one line, then the same headline numbers as before.
   - **Are pupils making the progress we expect?** should show on track at each drop, ending at the headline figure.
   - **Attendance and restrictive physical interventions** should show attendance by half-term and RPIs by term, this year beside last year.
   - Type in a folded **Our commentary**, then **Print for governors**: the commentary should print.

## 21. Tidy up (1 minute)

Undo everything you changed:
- remove the **x** from the pupil's name
- clear the test levels (including FLS3), the level from step 5 and the GCSE grade from step 7
- clear both test sign-offs
- clear the commentary and remove the two pupils from step 8 (or keep them if they're real)

Wait for **Saved**.

## If anything fails

Don't give the new version to staff. Pass the step number and a screenshot, including the chip and any message, to whoever looks after the tracker.

**Going back to V41.26:**

1. Put your backup files back in place.
2. Old SLT copies lock once a newer one has saved. To unlock them:
   1. In SharePoint, open the **Settings** list.
   2. Find the item whose SettingKey is **appBuild**.
   3. Change its SettingValue to the version you're going back to, for example `42.16`.
   - From V42.17, **Staff entry files don't lock when a newer SLT tracker saves**. They lock only if the **dataFormat** setting is higher than their own (it's 1 now, and changes only if the way data is stored changes). Staff entry files from before V42.17 still lock on **appBuild**, so staff need the V42.17 Staff entry file once.

V42.13 keeps all data in the same lists and columns, so earlier versions read everything V42.13 saved, but before V42.13 a coverage framework is read as a levelled one. Before V42.12, an alternative assessment (ALT) shows as a result that isn't a number. Versions before V42.9 don't show the governors report, but they leave it untouched in PupilContext. In those versions, GCSE grades are back on Enter levels. Statement descriptors (V42.5) aren't shown there, and editing a framework in an older version drops that framework's descriptors, so import the descriptor workbook again after going back. It ignores the extra class-list check.
