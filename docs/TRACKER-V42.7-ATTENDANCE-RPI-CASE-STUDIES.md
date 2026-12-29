# Tracker V42.7–42.8: attendance, RPIs and case studies (SLT only)

## What's new

- **Pupils → Attendance, RPI and case studies:**
  - download the Excel template and import it
  - every pupil's attendance this year, latest half-term, RPIs this year and over the same terms last year, and whether they have a case study
  - filter to pupils below 90%, pupils with RPIs this year, or pupils with a case study
- **Each pupil's page:**
  - attendance by school year and period, with the year so far worked out (whole-year figure, or half-terms weighted by sessions)
  - RPIs by term, with ▲/▼ against the same term last year
  - a link to their case study
- **Pupils → Case studies (V42.8):** choose a pupil and set when the case study starts. The page then shows:
  - **Summary for governors**, worked out from the figures:
    - a headline
    - findings with their evidence (attendance against the school average, RPIs, progress against the expected rate, against before they joined and against other pupils, strongest and slowest subjects, statements secured, qualifications, AAA pathway)
    - what followed each update on the timeline (shown as what happened next, not proof of cause)
    - answers to the questions governors ask
    - the gaps in the evidence
  - **progress since the start:** tiles for attendance, RPIs, levels, curriculum, qualifications and pathway
  - **charts:** attendance, RPIs each term, and levels in every subject, with the start marked
  - **tables:** levels at the start against now, and qualifications
  - **the story:** five boxes (Starting point, Barriers and needs, Support and interventions, Impact and progress, Next steps)
  - **a timeline:** your dated updates, AAA pathway changes and qualifications achieved
  - **printing:** Print, or **Print for governors**, which leaves the name out
- **Staff entry never reads any of this.**

## Setting it up (about 10 minutes, once)

Everything is kept in one new SharePoint list, **PupilContext**. The TrackerAPI flow only lets SLT passphrases reach it.

### 1. Mark the SLT passphrase in FlowKeys
1. Open the **FlowKeys** list in SharePoint.
2. On each SLT passphrase row, set **Role** to `SLT`. Leave the staff row as **Teacher/TA**.

### 2. Update the TrackerAPI flow
1. Go to **make.powerautomate.com** and open **TrackerAPI**, then click **Edit**.
2. Click **Apply to each**, then the **SP** step inside it.
3. In the **Uri** box, hover over the purple `if(...)` block and click its **x**, so the box is empty.
4. Click in the box, click **fx**, paste the expression below (one line), then click **Add**.

```
if(and(not(contains(first(split(item()?['uri'],'?')),'%')),not(contains(item()?['uri'],'..')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'$expand')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'parentweb')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'parentlist')),or(and(startsWith(item()?['uri'],'_api/web/lists/getbytitle('''),equals(length(split(first(split(item()?['uri'],'?')),'/')),5),startsWith(last(split(first(split(item()?['uri'],'?')),'/')),'items'),contains(if(contains(string(first(body('Filter_array'))?['Role']),'SLT'),createArray('Settings','DataDrops','Assessments','Subjects','Pupils','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks','PupilContext'),if(equals(toUpper(item()?['method']),'GET'),createArray('Settings','DataDrops','Assessments','Subjects','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks'),createArray('Results','CurriculumResults','QualResults','StatementMarks','PathwayLog'))),split(concat(item()?['uri'],''''''),'''')[1])),and(contains(string(first(body('Filter_array'))?['Role']),'SLT'),startsWith(item()?['uri'],'_api/web/lists/getbytitle('''),lessOrEquals(length(split(first(split(item()?['uri'],'?')),'/')),6),startsWith(split(concat(first(split(item()?['uri'],'?')),'/////'),'/')[4],'fields'),contains(createArray('Settings','DataDrops','Assessments','Subjects','Pupils','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks','PupilContext'),split(concat(item()?['uri'],''''''),'''')[1])),and(contains(string(first(body('Filter_array'))?['Role']),'SLT'),equals(item()?['uri'],'_api/web/lists'),equals(toUpper(item()?['method']),'POST')),and(equals(item()?['uri'],'_api/web/lists?$select=Title&$filter=Hidden eq false&$top=500'),equals(toUpper(item()?['method']),'GET')),and(equals(item()?['uri'],'_api/web?$select=Title,Url'),equals(toUpper(item()?['method']),'GET')))),item()?['uri'],'_api/web/lists/getbytitle(''Blocked by TrackerAPI'')')
```

5. Click **Save** and wait for "Your flow is ready".
   - If it says `Filter_array` is not a valid reference, your passphrase step has another name. In the expression, change `Filter_array` to that step's name, with `_` for each space.

**This expression was replaced in December 2026.** The first one let the staff passphrase read and change the whole *Pupils* list, and checked only the first list name in an address. If your flow was updated before then, follow [UPDATE-LIVE-FLOW.md](UPDATE-LIVE-FLOW.md).

What it allows:
- a passphrase whose FlowKeys row has Role **SLT**: the tracker's 14 lists and their columns
- either passphrase: the site's name and the names of its lists, by the two exact addresses the tracker sends
- any other passphrase: read what Staff entry reads (never *Pupils* or *PupilContext*), and change only *Results*, *CurriculumResults*, *QualResults*, *StatementMarks* and *PathwayLog*

### 3. Make the list
1. Put the two files in your school's SLT folder, choosing **Replace**.
2. Open the tracker, then go to **Set up → Settings & data → Set up the SharePoint lists**.
3. Wait for **Done**. It should say **PupilContext** was created, and that the other lists were already there.

### 4. Check
1. Open **Pupils**. The **Attendance, RPI and case studies** panel should show no orange "Not saved to SharePoint yet" note.
2. Open staff entry once and check it loads as normal.

## Importing

1. Click **Download the template**, then fill in the **Attendance** and/or **RPI** sheets.
   - **Attendance:** one row per pupil per period. A period is a half-term (Aut1–Sum2), a term, or Year. Give either the %, or the possible and attended sessions.
   - **RPI:** one row per pupil per term, with the number of RPIs. 0 counts as a figure.
2. Click **Import attendance and RPIs** and choose the file. The preview shows:
   - new, changed and unchanged figures
   - rows it left out, and why
   - names it couldn't match, which you pick from a list or leave out
3. Press **Import**.

Importing again updates the same pupil, year and period, so it's safe to import a fuller sheet later.

## Data protection (for the DPIA)

- **Stored:**
  - attendance % by pupil, school year and period, with sessions if given
  - RPI counts by pupil, school year and term
  - case study text, and dated updates with the name of the person who wrote them
- **Where:** the PupilContext list on the school SharePoint site. The tracker's browser copy is encrypted with the SLT passphrase.
- **Who can see it:**
  - SLT only, enforced by the flow (Role SLT) as well as by the app
  - staff entry never requests it
  - governors see case studies only as printouts, with the name left out if chosen
- **Removal:** deleting a pupil for good removes their attendance, RPIs and case study, along with their other records. Deleted items stay in the SharePoint recycle bin for 93 days.
- **Not a safeguarding record:** RPIs should still be recorded and reported in the school's own systems. These are summary counts for the overall picture.
