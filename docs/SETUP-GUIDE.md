# Setting up the Assessment Tracker in your school

For the person who looks after your school's Microsoft 365. You need to be comfortable with SharePoint permissions and with Power Automate. The two files come from the tracker's [release page or front page](../README.md#use-it-in-your-school).

**What has been checked.** The steps inside the tracker, and the exact expressions in this guide, were run against a made-up SharePoint site. **Nothing here has been run on a real Microsoft 365 tenant yet.** Steps marked **[Not proven]** depend on how Microsoft's service behaves: check them in section 6 before any real pupil goes in. Screen names in Power Automate change from time to time.

## 1. Choose where the data lives

| | Local Excel or CSV | SharePoint |
|---|---|---|
| Who can use it | One person at a time, on one computer | SLT together, and teachers through Staff entry |
| What you need | A browser. Edge or Chrome saves into the workbook; others download a new copy each time | Microsoft 365, a Power Automate licence that covers premium triggers, and an afternoon |
| Protection | Whoever has the file has the data. The workbook isn't encrypted | A passphrase, the flow link and SharePoint permissions |

Start with Local Excel and made-up pupils to see if it suits you. You can move the data to SharePoint later (end of section 7).

### The local route

1. Open `assessment_tracker_V39.html` in Edge or Chrome.
2. In **Set up the tracker**, give the school's name, keep **Local Excel**, choose **Standard** (or **Specialist, with AAA pathways**), and choose **Start empty**.
3. Go to **Set up → Settings & data → Subjects & qualifications**. It starts with 14 common subjects: add yours and remove any you don't teach before importing levels.
4. Import your pupils, then your levels (section 7).
5. Click **Save**. Edge and Chrome ask where to put the workbook, then save into it as you work. Use an encrypted or school-managed drive.
6. Next time, open the tracker and choose **Reopen**, or **Open workbook…**.

For CSV, choose **CSV files** in step 2. Nothing is saved until you click **Export CSV files**.

## 2. Before you build the SharePoint route

**Licence.** The flow starts with *When an HTTP request is received*, which is a premium trigger. A Microsoft 365 licence covers standard connectors only ([Power Automate licensing FAQ][lic]).
- The FAQ says that when a premium flow is invoked by many people, either each of them needs Premium or the flow needs a **Process** licence. It also says one Premium licence on a shared account used by many people isn't compliant.
- It doesn't name the HTTP trigger. **Ask your reseller in writing.** A Process licence on this one flow is the reading least likely to be wrong.

**Daily limits.** Every trigger and action counts as a request ([request limits][req]). The current page gives 40,000 a day per Premium user and 250,000 per Process licence. Higher transition limits apply now, and start to end from April 2027.
- Every open tracker or Staff entry page checks for changes once a minute while it is on screen. With this flow that is about 12 actions.
- 20 people with it on screen for 5 hours is about 72,000 actions a day. That is over the Premium figure and within the Process figure. Ask staff to close the page when they finish.

**Decisions.** Before real data goes in, your data protection lead should have agreed a DPIA. The lists can hold names, dates of birth, UPNs, SEND, safeguarding markers, attendance and restraint counts.

**An IT policy can block this.** Check that your data loss prevention policy allows the HTTP request trigger and SharePoint together, and that people can open local HTML files.

You will create:

| Thing | Purpose |
|---|---|
| A flow account, such as `tracker-flow@yourschool` | Owns the flow and its SharePoint connection, so it survives staff leaving |
| A new SharePoint site for the data | Holds the lists. Only the flow account and one or two administrators can open it |
| A folder for the SLT file | SLT only |
| A folder for the Staff entry file | Teachers only |
| Two passphrases | One for SLT, one for staff |

## 3. Make the site and the passphrase list

1. Create a **new** SharePoint site, for example *Assessment data*. **Don't reuse a site.** The tracker's lists have ordinary names such as *Results* and *Settings*. If a list of that name is already there without the tracker's columns, the tracker asks before touching it: choose Cancel.
2. Make the flow account an owner. Remove everyone else except your administrators. Teachers and SLT **don't** need access to this site: the flow reads and writes for them. Anyone who can open the site can read every pupil without a passphrase.
3. Set the site's regional settings to the United Kingdom.
4. Create a list called **FlowKeys**. The tracker doesn't make this one.
   - Use the **Title** column for the passphrase.
   - Add a single-line text column called **Role**.
5. Add two rows:

| Title | Role |
|---|---|
| your SLT passphrase | `SLT` |
| your staff passphrase | `Staff` |

Make each passphrase at least five random words, and make them different. There are no accounts behind them, so length is the protection. Capitals should be treated as different. **[Not proven]**

### The lists the tracker makes

Don't create these by hand. **Set up the SharePoint lists** (section 5) makes 14 lists and 133 columns. This table is for checking.

| List | Title column is shown as | Columns | Made unique | Also indexed |
|---|---|---|---|---|
| **Settings** | SettingKey | *text:* SettingValue | Title | – |
| **DataDrops** | DataDropId | *text:* DropName, AcademicYear; *date:* DropDate | Title | – |
| **Assessments** | AssessmentId | *text:* AssessmentName, Subject, ScoreType; *note:* ConfigJson; *yes/no (Yes):* IsActive; *number:* SortOrder | Title | – |
| **Subjects** | SubjectId | *text:* SubjectName, YearGroups; *yes/no (Yes):* IsActive; *number:* SortOrder | Title | – |
| **Qualifications** | QualId | *text:* QualName, QualType, Board, QualLevel, SubjectId; *note:* UnitsJson; *yes/no (Yes):* IsActive; *number:* SortOrder | Title | – |
| **Frameworks** | FwRowId | *text:* FrameworkId, FwName, SubjectId, FwKind, FwVersion, LevelId, LevelName, LevelMap, Equivalence; *number:* LevelOrder, Part; *note:* StatementsJson; *yes/no (Yes):* IsActive | Title | FrameworkId |
| **Pupils** | PupilId | *text:* PupilName, Surname, FirstName, Initials, TeachingGroup, Tutor, Form, UPN, Gender, Ethnicity, PriorEducation, Pathway; *number:* YearGroup; *date:* DOB, StartDate; *note:* Notes; *yes/no (Yes):* IsActive; *yes/no (No):* sen, ehcp, asd, eal, pp, fsm6, ppPaid, lac, prevLac, cp, cin, tac, sw, sgo, adopted, partTime, offsite | Title | – |
| **Results** | ResultId | *text:* PupilId, AssessmentId, DataDropId, ResultValue, AcademicYear, ResultKey, PupilName, AssessmentName, DropName; *note:* ContextJson | Title, ResultKey | PupilId, AssessmentId, DataDropId, AcademicYear |
| **CurriculumResults** | CurResultId | *text:* PupilId, SubjectId, DataDropId, Kind, CurValue, CurKey, AcademicYear, PupilName, SubjectName; *note:* ContextJson | Title, CurKey | PupilId, SubjectId, DataDropId, AcademicYear |
| **Baselines** | BaselineId | *text:* PupilId, SubjectId, BaseValue, Source, BaseKey; *date:* BaseDate | Title, BaseKey | PupilId |
| **PathwayLog** | LogId | *text:* PupilId, LoggedAt, FromPathway, ToPathway, Reason, LoggedBy, LogType, PupilName; *note:* Notes, ActionTaken | Title | PupilId |
| **QualResults** | QualResultId | *text:* PupilId, QualId, DataDropId, QualStatus, QualGrade, QualKey, AcademicYear, PupilName, QualName; *note:* UnitsDone, QualNote; *yes/no (No):* Certificate; *date:* DueDate | Title, QualKey | PupilId, QualId, DataDropId |
| **StatementMarks** | MarkRowId | *text:* PupilId, FrameworkId, MarkKey, PupilName, FwName; *note:* MarksJson, ReasonsJson | Title, MarkKey | PupilId, FrameworkId |
| **PupilContext** | CtxId | *text:* PupilId, CtxKind, AcademicYear, CtxPeriod, CtxKey, PupilName; *number:* CtxNum; *note:* CtxJson | Title, CtxKey | PupilId |

*Text* is one line, up to 255 characters. *Note* is plain multi-line text. Numbers have no decimals. Dates are date only. SharePoint stores the column `fsm6` as `_x0066_sm6`: that is expected. Never rename a list or a column.

## 4. Build the TrackerAPI flow

Sign in to [make.powerautomate.com](https://make.powerautomate.com) **as the flow account**. Create an **Instant cloud flow** called `TrackerAPI` with the trigger **When an HTTP request is received**.

Rename each step exactly as shown, because later steps refer to those names. Where a box needs an expression, open the **fx** editor and paste the whole line.

### What goes in and out

The tracker sends a POST with a plain-text body that holds JSON:

```json
{"key":"the passphrase","calls":[
  {"i":0,"method":"GET","uri":"_api/web/lists/getbytitle('Pupils')/items?$select=Id,Title&$top=5000"},
  {"i":1,"method":"POST","uri":"_api/web/lists/getbytitle('Subjects')/items","body":{"Title":"su_art","SubjectName":"Art"}},
  {"i":2,"method":"PATCH","uri":"_api/web/lists/getbytitle('Subjects')/items(7)","body":{"SubjectName":"Art and design"}},
  {"i":3,"method":"DELETE","uri":"_api/web/lists/getbytitle('Subjects')/items(9)"}]}
```

| Outcome | Status | Body |
|---|---|---|
| Everything worked | 200 | `[{"i":0,"ok":true,"b":{…what SharePoint sent…}}, …]`, in any order. `b` is `""` when SharePoint sends nothing back |
| Wrong passphrase | 403 | `{"error":"forbidden"}`. The tracker asks for it again |
| SharePoint refused any request | 502 | `{"error":{"code":"SharePointRefused","message":"…"}}`. The other requests still ran. The tracker finds out which ones, and retries the rest one at a time |

> **Never answer 200 when a request failed.** The tracker checks each answer for an error, but older copies took a failed read as an empty list, and then saved an empty class list. The steps below answer 502 instead.

The four methods are the only ones used. Set-up also sends `POST _api/web/lists`, `POST …/fields/createfieldasxml` and `PATCH …/fields/getbyinternalnameortitle('…')`. Checks use exactly two more addresses: `GET _api/web?$select=Title,Url` and `GET _api/web/lists?$select=Title&$filter=Hidden eq false&$top=500`.

### The steps

**1. Trigger: When an HTTP request is received**
- **Who can trigger the flow?** Choose **Anyone**. The tracker sends no Microsoft sign-in, so the tenant options refuse it. Microsoft describes *Anyone* as open to whoever has the link ([HTTP trigger authentication][oauth]). That is why the next steps matter.
- Leave the JSON schema empty. Set the method to **POST** if it is offered.
- In **Settings**, leave concurrency control off, and turn on **Secure outputs** once section 6 works.

**2. Compose**, renamed `Request`. The body arrives as plain text, so this turns it into JSON ([content types][ct]):

<!-- expr:request -->
```
json(string(triggerBody()))
```

**3. SharePoint: Get items**, renamed `Get keys`. Choose your site and the **FlowKeys** list.

**4. Filter array**. Leave the name as `Filter array`.
- From: the **value** output of *Get keys*.
- Choose **Edit in advanced mode**, then paste this with an `@` in front:

<!-- expr:filter -->
```
and(not(empty(item()?['Title'])),equals(item()?['Title'],outputs('Request')?['key']))
```

**5. Condition**, renamed `Known`. Left side is the expression below; it must be **equal to** `true`:

<!-- expr:known -->
```
not(equals(length(body('Filter_array')),0))
```

**6. In the False branch: Response.** Status `403`. Header `Content-Type` = `application/json`. Body `{"error":"forbidden"}`.

Everything else goes in the **True** branch.

**7. Compose**, renamed `Role`:

<!-- expr:role -->
```
if(contains(string(first(body('Filter_array'))?['Role']),'SLT'),'SLT','STAFF')
```

**8. Apply to each**, over the expression `outputs('Request')?['calls']`. In **Settings**, turn concurrency on and set it to **10**. The default is 1 and the most is 50 ([limits][lim]). Answers carry their number, so their order doesn't matter.

**9. Inside the loop, SharePoint: Send an HTTP request to SharePoint**, renamed `SP`. This action can run any SharePoint request its account is allowed to make ([SharePoint connector][sp]), so the address box holds the list of what is permitted.

- **Site Address:** your data site.
- **Method:** the expression `item()?['method']` (choose *Enter custom value*).
- **Uri:**

<!-- expr:uri -->
```
if(and(not(contains(first(split(item()?['uri'],'?')),'%')),not(contains(item()?['uri'],'..')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'$expand')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'parentweb')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'parentlist')),or(and(startsWith(item()?['uri'],'_api/web/lists/getbytitle('''),equals(length(split(first(split(item()?['uri'],'?')),'/')),5),startsWith(last(split(first(split(item()?['uri'],'?')),'/')),'items'),contains(if(equals(outputs('Role'),'SLT'),createArray('Settings','DataDrops','Assessments','Subjects','Pupils','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks','PupilContext'),if(equals(toUpper(item()?['method']),'GET'),createArray('Settings','DataDrops','Assessments','Subjects','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks'),createArray('Results','CurriculumResults','QualResults','StatementMarks','PathwayLog'))),split(concat(item()?['uri'],''''''),'''')[1])),and(equals(outputs('Role'),'SLT'),startsWith(item()?['uri'],'_api/web/lists/getbytitle('''),lessOrEquals(length(split(first(split(item()?['uri'],'?')),'/')),6),startsWith(split(concat(first(split(item()?['uri'],'?')),'/////'),'/')[4],'fields'),contains(createArray('Settings','DataDrops','Assessments','Subjects','Pupils','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks','PupilContext'),split(concat(item()?['uri'],''''''),'''')[1])),and(equals(outputs('Role'),'SLT'),equals(item()?['uri'],'_api/web/lists'),equals(toUpper(item()?['method']),'POST')),and(equals(item()?['uri'],'_api/web/lists?$select=Title&$filter=Hidden eq false&$top=500'),equals(toUpper(item()?['method']),'GET')),and(equals(item()?['uri'],'_api/web?$select=Title,Url'),equals(toUpper(item()?['method']),'GET')))),item()?['uri'],'_api/web/lists/getbytitle(''Blocked by TrackerAPI'')')
```

- **Headers** (switch the box to text mode first):

<!-- expr:headers -->
```
if(or(equals(toUpper(item()?['method']),'PATCH'),equals(toUpper(item()?['method']),'DELETE')),json('{"Accept":"application/json;odata=nometadata","Content-Type":"application/json;odata=nometadata","IF-MATCH":"*"}'),json('{"Accept":"application/json;odata=nometadata","Content-Type":"application/json;odata=nometadata"}'))
```

- **Body:**

<!-- expr:body -->
```
if(equals(item()?['body'],null),'',string(item()?['body']))
```

- In **Settings**, set **Retry policy** to **None**. The tracker does its own retries, and checks first that a save hasn't already landed. A blind retry could add an item twice.

What the Uri expression allows:

| Passphrase | Can do |
|---|---|
| SLT | Read and change items in the 14 lists, create lists, and add or change their columns |
| Staff | Read 12 lists (not *Pupils* or *PupilContext*). Change items only in *Results*, *CurriculumResults*, *QualResults*, *StatementMarks* and *PathwayLog* |
| Either | See the site's name and the names of its lists, by the two exact addresses the tracker sends. Nothing in *FlowKeys*, other lists, files or site users, and no way round through a list's parent site |

Staff names, years and classes reach Staff entry through a short class list kept in *Settings*. **The staff passphrase isn't limited to one teacher's pupils.** Staff entry shows each teacher only their own, but the flow would answer for any pupil in those lists.

**10. Inside the loop, Compose**, renamed `Answer`. Set **Run after** *SP* to **is successful**, **has failed** and **has timed out**. **[Not proven]**

<!-- expr:answer -->
```
setProperty(setProperty(setProperty(json('{}'),'i',item()?['i']),'ok',equals(actions('SP')?['status'],'Succeeded')),'b',coalesce(body('SP'),''))
```

**11. After the loop, Filter array**, renamed `Refused`. Set it to run after the loop **is successful** or **has failed**.
- From: the expression `outputs('Answer')`. After a loop this gives one entry for each request. It is widely used ([an example][compose]) but Microsoft doesn't document it. **[Not proven]**
- Advanced mode, with an `@` in front:

<!-- expr:refused -->
```
equals(item()?['ok'],false)
```

**12. Condition**, renamed `All done`: the expression `length(body('Refused'))` is equal to `0`.

- **True: Response.** Status `200`. Header `Content-Type` = `application/json`. Body: the expression `outputs('Answer')`.
- **False: Response.** Status `502`. Same header. Body:

<!-- expr:error -->
```
setProperty(json('{}'),'error',setProperty(setProperty(json('{}'),'code','SharePointRefused'),'message',string(first(body('Refused'))?['b'])))
```

**13. Protect the run history.** Turn on **Secure outputs** on the trigger. Turn on **Secure inputs** and **Secure outputs** for *Request*, *Get keys*, *Filter array*, *Role*, *SP*, *Answer*, *Refused* and the Responses, wherever each is offered. Otherwise pupil data and passphrases can be read in the run history, which is kept for about a month ([secure inputs and outputs][sec], [limits][lim]). Do this after section 6 works, because it also hides the detail you need to find faults.

**14. Save.** Open the trigger again and copy its **HTTP URL**. This is the **flow link**. Treat it like a password.

Don't put a Response inside the loop or in a parallel branch: it isn't supported there ([Response action][resp]). Microsoft moved these addresses to `api.powerplatform.com` in November 2025, so any older `logic.azure.com` address needs replacing ([announcement thread][url]).

## 5. Connect the tracker and make the lists

1. Open `assessment_tracker_V39.html`. In **Set up the tracker**, give the school's name, choose **SharePoint (Power Automate)**, then Standard or Specialist, then **Connect to SharePoint**. What you typed is kept for the new lists.
2. Paste the flow link and choose **Switch to SharePoint**. If you skipped the window, the same box is under **Set up → Settings & data → Data & connection**: on the SharePoint card, **Use the data in SharePoint…**.
3. Enter the **SLT** passphrase. Leave **Remember it on this computer** unticked on any shared computer.
4. You should see *Could not load from SharePoint … does not exist*. That is right: the lists aren't there yet.
5. In **Connect to SharePoint**, click **Connect**. It should name your data site. **If it names any other site, stop** and correct step 9 of the flow.
6. Click **2. Set up the SharePoint lists**. If it says the site already has a list of that name, choose Cancel: you are on a site that is used for something else. Otherwise it creates the lists, adds the columns, then makes the ID columns indexed and unique. Allow about 10 minutes. It must end with **Done**.
7. If it stops, wait 2 minutes and click it again. It only adds what is missing.
8. Click it once more. It should say the lists and columns are already there.

## 6. Prove it works

**The flow alone, from PowerShell.** Replace the first two values:

```powershell
$url = 'YOUR FLOW LINK'
$key = 'YOUR PASSPHRASE'
function Ask($k, $method, $uri) {
  $b = @{ key = $k; calls = @(@{ i = 0; method = $method; uri = $uri }) } | ConvertTo-Json -Depth 5
  try { (Invoke-WebRequest $url -Method Post -ContentType 'text/plain; charset=utf-8' -Body $b -UseBasicParsing).Content }
  catch { "HTTP " + [int]$_.Exception.Response.StatusCode }
}
Ask $key 'GET' '_api/web?$select=Title,Url'
Ask 'wrong' 'GET' '_api/web?$select=Title,Url'
Ask $key 'GET' "_api/web/lists/getbytitle('FlowKeys')/items"
Ask $key 'GET' "_api/web/lists/getbytitle('Settings')/ParentWeb/Lists/getbytitle('FlowKeys')/items"
Ask $key 'GET' "_api/web/lists/getbytitle('Pupils')/items?`$select=Id&`$top=1"
```

| Line | SLT passphrase | Staff passphrase |
|---|---|---|
| 1 | Your data site's name | Your data site's name |
| 2 | HTTP 403 | HTTP 403 |
| 3 and 4 | HTTP 502 | HTTP 502 |
| 5 | An answer with `"ok":true` | HTTP 502 |

If line 3 or 4 returns a list, **turn the flow off** until the Uri expression is right.

**From the tracker, with made-up pupils:**

1. Add a subject and two pupils. Wait for **Saved**, press F5, and check they are still there.
2. Look at the *Pupils* list in SharePoint. The dates of birth should be the right day.
3. Change a pupil's class, wait for **Saved** and reload. This proves updates (PATCH).
4. Delete a made-up pupil and reload. This proves removals.
5. Open the tracker on a second computer, change two different pupils at the same time, and check both changes are kept.
6. Click **Reload from SharePoint** (Settings & data → Data & connection).

**If something fails**

| What you see | Look at |
|---|---|
| *no connection to the TrackerAPI flow* | The flow is on, and the link is complete. In the browser's developer console, a message about CORS means the reply lacks permission for web pages: add the header `Access-Control-Allow-Origin` = `*` to all three Responses. Add it only if you see that message. **[Not proven]** |
| *the flow replied 401*, or the passphrase is never accepted | **Who can trigger the flow?** must be **Anyone**. Check for spaces in FlowKeys |
| *did not send back a list of answers* | The body of the 200 Response must be `outputs('Answer')` |
| *the flow replied 502* | Read the message in brackets. It is SharePoint's own. *Blocked by TrackerAPI* means the Uri expression refused the request |
| *the flow took longer than 2 minutes* | Microsoft's limit for a reply ([limits][lim]). Wait 2 minutes, then try again |
| 429 or *throttled* | SharePoint allows 600 calls a minute for each connection ([SharePoint connector][sp]). Wait, then carry on |

## 7. Bring your school in

Do these in this order.

1. **School.** Settings & data → **School**: name, short name, initials, logo, colour, Standard or Specialist. Hide any pupil markers you don't want to hold.
2. **Subjects.** Settings & data → **Subjects & qualifications**. Fourteen common ones are there. Add yours, and delete any you don't teach, before importing levels.
   - **Year groups** beside each subject says who takes it. Blank means everyone. Fill it in for subjects some years don't take, or sixth formers and others count as missing in all of them.
   - **GCSE** is ticked for subjects with a GCSE. If your older pupils work on levels and not GCSE grades, as in many special schools, untick it for those subjects, or raise **GCSE grades from** in step 3. A plain level such as 2D stays a level, but a bare 2 is read as a GCSE grade.
3. **Rules.** Settings & data → **Rules**. These change every on-track figure, so check each one before you share anything, above all if you skipped the set-up window. Levels run 1E to 9S in thirds. If your school doesn't use that scale, decide now if this tracker suits you.
   - **Expected progress** and **Rounding margin**. The set-up window suggests 1 level a year with a margin of 1 step for Standard, and 0.8 of a level with half a step for Specialist. 1.0 keeps pace with age.
   - **GCSE grades from**: the year group that moves from levels to grades.
   - **GCSE grades are**: choose **Working-at grades** if teachers enter where a pupil is now, or **Predicted end-of-Year-11 grades** if they enter where the pupil will finish. It starts as working-at, even if you import a file of predicted grades. The wrong choice moves the on-track figure by several points.
   - **GCSE pupils judged against**: the grade expected progress leads to, or their GCSE target.
4. **Data drops.** Settings & data → **School** → **Data drops**. Two are there already. Rename or remove them, then add yours with their dates.
5. **Pupils.** Enter data → **Import & export**, type **Pupils**. Paste from Excel with the heading row.
   - Recognised headings include Surname, Forename, UPN, Year, Class, Tutor, DOB, Start date, Gender, SEN, EHCP, EAL, PP, FSM6 and LAC.
   - Markers can say Yes, Y, True, 1 or X. In the SEN column, `K` and `E` are understood too. Anything else is listed in the report and left as it was.
   - Year groups can be numbers, `R` for Reception or `N` for Nursery.
   - Pupils are matched by UPN first. Include it: two pupils with the same name and no UPN can't be told apart, and the report says so.
6. **Baselines**, then **Curriculum levels**, one drop at a time.
   - Under **Data drop**, check it says **All rows are one drop**, and choose the drop.
   - Read the preview. Names it can't match are listed and left out.
7. **GCSE grades and targets**, if you use them: the same page, one type at a time. GCSE targets don't belong to a drop.
8. **Test results.** Look at **Set up → Assessments** first: each test has its own kind of score, and its own limits for concern and watch. Then import **Summative assessment results** and read the preview. If your teacher assessment uses words such as WTS, EXS and GDS, put your own words in that assessment's settings before importing.
9. **Attendance and RPIs**, if you use them, are on another page: **Pupils → Pupil list → Attendance, RPI and case studies**. Click **Download the template**, fill it in, then **Import attendance and RPIs**. RPIs are restrictive physical interventions.
10. Open **Data checks** and work through it. Compare five pupils with your old records.

Large first imports: more than 300 changes wait for you. The save message at the top says **Big save waiting**: click it to check and send them. Do one year group at a time and let each finish. SharePoint's limit of 600 calls a minute means 10,000 results take at least 17 minutes.

### Pupils who join or leave during the year

- **Joining:** add them on **Pupils → Pupil list**, with a start date, then give them a baseline in each subject. Progress is measured from the baseline. Without one, their first level becomes the baseline, and they show as *Too early* for about 5 months.
- **Leaving:** on **Pupils → Pupil list**, press **Left** beside their name. They come out of every page and current figure, and their data is kept under **Leavers** until you delete it. If they come back, bring them back from there.

### Moving from Local Excel instead

1. Settings & data → Data & connection → SharePoint → **Move my data here…**
2. Paste the link, export the backup, then **Move my data**. **It replaces whatever the lists hold.** It must end with *Moved and checked*.

## 8. The two files, and who gets them

| File | For | Keep it in |
|---|---|---|
| `assessment_tracker_V39.html` | SLT | A folder only SLT can open |
| `assessment_tracker_staff_entry_V39.html` | Teachers | A folder only teaching staff can open |

Keep both names as they are, even though the version inside changes.

1. In the connected SLT tracker, go to **Data & connection** and click **Download my copy with the link built in**. Save it over the SLT file.
2. Settings & data → **School** → **Staff**: add each member of staff, tick their subjects, and give year groups or teaching groups. **Leaving both blank gives them every pupil.**
3. Under **Data drops**, set the **Staff entry window** from and to dates.
4. Under **Staff**, click **Download staff entry file**. Put it in the staff folder.
5. Give teachers only this file. The SLT file won't load with the staff passphrase.

Both files now hold the flow link. Never email them or put them on a public site.

**Opening them.** SharePoint usually downloads an HTML file instead of showing it ([discussion][html]). Sync the folder with OneDrive and open the file from File Explorer, or have staff download it once. **[Not proven]** Tablets don't do this well: test yours.

**First use by a teacher.** Open the file, enter the staff passphrase, choose their name. They see only their pupils and subjects, and only drops whose window is open. **Choosing a name isn't a sign-in**: anyone with the staff passphrase can choose any name. Staff entry ticks **Remember it on this computer** for you. **Untick it on any shared or classroom computer**, or the next person can open Staff entry without the passphrase. Staff entry has no sign-out button: if it was left ticked, clear the browser's saved site data on that computer (Ctrl+Shift+Delete, time range *All time*, with *Cookies and other site data* ticked) **[Not proven]**.

**Seeing what teachers entered.** An SLT tracker that is already open doesn't pick up Staff entry's saves by itself. Click **Reload from SharePoint**.

## 9. Each data drop

1. Take a backup.
2. Add the drop and its date.
3. Set the Staff entry window. Tell staff the dates.
4. Follow **Home → Entry progress** to see what is missing.
5. When the window closes, reload and work through **Data checks** before sharing figures.

### Each September

1. Settings & data → **School** → **Start the new school year…**. It shows how many pupils move up and who leaves, downloads a backup, then moves the school year and every year group together. Don't change the academic year by hand: earlier results would then read as the wrong year group.
2. More than 300 changes wait for you, so in most schools the save message says **Big save waiting**. Click it, check the list and send. Keep the page open until it says **Saved**.
3. Import your September pupil list for the new classes and new pupils. The import doesn't mark anyone as left: check for pupils who are in the tracker but not in your list, and press **Left** beside them.
   - Until the first drop of the new year has levels, Home shows last school year's figures and says which year they are for.
4. Add the year's data drops, set their Staff entry windows, check **Staff**, then download a new Staff entry file only if the changelog asks for it.

## 10. Backups

- Before each data drop and each new version, click **Download a dated backup (.json)**, and **Export a backup to Excel** if you want a readable copy. These files hold names and sensitive data and **aren't encrypted**. Keep them in the SLT folder and delete them on your retention schedule.
- **To restore:** **Import a tracker_data.js or backup file…** It replaces everything in the tracker and the lists. It shows how many pupils the file holds before you agree. A backup from an older version can hold care and child protection markers with each saved result. The tracker takes those off as it opens the file; the markers on each pupil's own record are kept.
- **One item changed by mistake:** use its version history in SharePoint, if versioning is on for that list.
- **Deleted items** go to the site's recycle bin (93 days).
- Practise a restore once with made-up data. A backup never tested isn't a backup.

## 11. Changing passphrases and the link

- **Passphrase:** change the row in *FlowKeys*. Everyone is asked for the new one at their next save. Do it when someone with it leaves, and at least once a year. Until you do, someone who has left can still use it.
- **Flow link:** if a file or the link gets out, change both passphrases straight away. Then get a new link by regenerating the key ([Microsoft's steps][sas]), or by making a copy of the flow and deleting the old one. Download and replace both files.
- A flow with no runs for 90 days, or that keeps failing for 14 days, is turned off ([limits][lim]). Check it in the last week of the summer holiday.

## 12. Updating to a new version

1. Read the changelog. Make sure every open tracker says **Saved**, and take a backup.
2. Copy both current files into a folder called *previous version*.
3. Open the new SLT file, connect it (section 5, steps 2 and 3), and check a few pupils.
4. Click **Set up the SharePoint lists** if the changelog asks for it. It never removes anything.
5. Download the copy with the link built in, and replace the SLT file. Download a new Staff entry file only if the changelog says so.
6. Once the new version has saved, older SLT files say *This is an older copy* and won't save. That is deliberate.

**To go back:** put the old file back. In the *Settings* list, change the **appBuild** row to the older version number, for example `43.17`. If data was damaged, restore the backup as well.

If you began with a blank copy made for your school, its browser storage is separate from the standard file's. The first time you open the standard file, it asks for the link and passphrase again.

## 13. Taking it out

1. Export a backup if you must keep the records.
2. Turn the flow off. Every copy stops reading and saving at once.
3. On each computer, delete the files and clear the browser's site data. An SLT browser can keep an encrypted copy for up to 14 days after it was last used; **Sign out of this computer** clears it.
4. Delete the flow, the files and the data site. Empty the site's recycle bin if the data must go now.
5. Remove the flow account and its licence.

## Things this guide could not prove

1. That the flow runs as written in the current designer, including `outputs('Answer')` after the loop, and `Answer` running after `SP` fails.
2. That web pages can read the replies without an extra header, from a synced file and from a web address.
3. That SharePoint accepts these headers for creating lists, columns and unique indexes. The request shapes are the tracker's own.
4. How long Set up takes on a real site. The tracker's own notes say about 5 seconds a column.
5. The licence position for this trigger.

Section 6 settles 1 to 3 for your school in about 20 minutes.

[lic]: https://learn.microsoft.com/en-us/power-platform/admin/power-automate-licensing/faqs
[req]: https://learn.microsoft.com/en-us/power-platform/admin/api-request-limits-allocations
[oauth]: https://learn.microsoft.com/en-us/power-automate/oauth-authentication
[ct]: https://learn.microsoft.com/en-us/azure/logic-apps/logic-apps-content-type
[lim]: https://learn.microsoft.com/en-us/power-automate/limits-and-config
[sp]: https://learn.microsoft.com/en-us/connectors/sharepoint/
[compose]: https://sharepains.com/2019/07/09/compose-actions-inside-apply-to-each-steps-in-microsoft-flow/
[sec]: https://learn.microsoft.com/en-us/power-automate/guidance/coding-guidelines/use-secure-inputs-outputs-triggers
[resp]: https://learn.microsoft.com/en-us/azure/connectors/connectors-native-reqres
[url]: https://learn.microsoft.com/en-us/answers/questions/5606972/your-flow-has-a-new-trigger-url
[html]: https://techcommunity.microsoft.com/t5/sharepoint/open-html-files-in-browser-sharepoint-online/td-p/130620
[sas]: https://learn.microsoft.com/en-us/power-automate/regenerate-sas-key
