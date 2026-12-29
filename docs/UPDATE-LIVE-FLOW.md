# Replace the allow-list in a TrackerAPI flow you already use

For a school whose TrackerAPI flow has the expression from the V42.7 instructions, or an earlier copy of the one below. About 10 minutes. Only one box changes. A school building its flow for the first time should follow the [setup guide](SETUP-GUIDE.md) instead, which already has this.

**Why.** The older expression let the staff passphrase read, change and delete the whole *Pupils* list. It also checked only the first list name in an address, so a longer address might have reached *PupilContext*, or *FlowKeys*, where the passphrases are. Whether SharePoint would have answered that second kind was never tested. The site's name and the list names are now given only for the two exact addresses the tracker sends, so nothing can be added to the end of them.

**What has been checked.** Every request both tracker files make passes the new expression, and the V42.17 and V43.17 files ask for the site and the list names in exactly the same words, and the addresses above are refused, when it is worked out by a test program. **It has not been run in a real flow**, so do the checks below.

## Before you start

1. Choose a time when nobody is entering data. Ask staff to close Staff entry.
2. Open the SLT tracker. Wait for **Saved**, then click **Settings & data → Data & connection → Download a dated backup (.json)**.
3. In SharePoint, open the **FlowKeys** list. The SLT passphrase's row must have **Role** `SLT`. The staff row must not contain `SLT` in Role.
4. Check nobody opens the full tracker, or an old "staff copy" of it, with the **staff** passphrase. Those read the *Pupils* list and will stop loading. Staff entry carries on.

## Change it

1. Go to **make.powerautomate.com**, sign in as the flow's owner, open **TrackerAPI** and click **Edit**.
2. Click **Apply to each**, then the **SP** step inside it.
3. **Keep the old expression first.** Click the purple `if(...)` block in the **Uri** box, copy the whole line, and paste it into Notepad. Save it as `old-expression.txt`. This is your way back.
4. Click the **x** on the purple block, so the **Uri** box is empty.
5. Click in the box, click **fx**, paste the line below, then click **Add**.
6. Change nothing else. Click **Save**, and wait for "Your flow is ready".

```
if(and(not(contains(first(split(item()?['uri'],'?')),'%')),not(contains(item()?['uri'],'..')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'$expand')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'parentweb')),not(contains(toLower(decodeUriComponent(item()?['uri'])),'parentlist')),or(and(startsWith(item()?['uri'],'_api/web/lists/getbytitle('''),equals(length(split(first(split(item()?['uri'],'?')),'/')),5),startsWith(last(split(first(split(item()?['uri'],'?')),'/')),'items'),contains(if(contains(string(first(body('Filter_array'))?['Role']),'SLT'),createArray('Settings','DataDrops','Assessments','Subjects','Pupils','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks','PupilContext'),if(equals(toUpper(item()?['method']),'GET'),createArray('Settings','DataDrops','Assessments','Subjects','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks'),createArray('Results','CurriculumResults','QualResults','StatementMarks','PathwayLog'))),split(concat(item()?['uri'],''''''),'''')[1])),and(contains(string(first(body('Filter_array'))?['Role']),'SLT'),startsWith(item()?['uri'],'_api/web/lists/getbytitle('''),lessOrEquals(length(split(first(split(item()?['uri'],'?')),'/')),6),startsWith(split(concat(first(split(item()?['uri'],'?')),'/////'),'/')[4],'fields'),contains(createArray('Settings','DataDrops','Assessments','Subjects','Pupils','Results','CurriculumResults','Baselines','PathwayLog','Qualifications','QualResults','Frameworks','StatementMarks','PupilContext'),split(concat(item()?['uri'],''''''),'''')[1])),and(contains(string(first(body('Filter_array'))?['Role']),'SLT'),equals(item()?['uri'],'_api/web/lists'),equals(toUpper(item()?['method']),'POST')),and(equals(item()?['uri'],'_api/web/lists?$select=Title&$filter=Hidden eq false&$top=500'),equals(toUpper(item()?['method']),'GET')),and(equals(item()?['uri'],'_api/web?$select=Title,Url'),equals(toUpper(item()?['method']),'GET')))),item()?['uri'],'_api/web/lists/getbytitle(''Blocked by TrackerAPI'')')
```

If it says `Filter_array` is not a valid reference, your passphrase step has another name. In the line above, change `Filter_array` to that name, with `_` in place of each space, and paste again.

## Check it

1. **SLT tracker:** press F5. Pupils and results load. Change one pupil's class, wait for **Saved**, and change it back.
2. **Staff entry:** open it with the staff passphrase and choose a name. The class loads. Enter one level, wait for **All saved**, and clear it.
   - If the class list is empty, open the SLT tracker, make any small change, wait for **Saved**, and try again. That writes the short class list Staff entry uses.
3. **What must be refused:** run the short PowerShell test in [section 6 of the setup guide](SETUP-GUIDE.md#6-prove-it-works), once with each passphrase. With the staff passphrase, line 5 (*Pupils*) must be refused. With both, lines 3 and 4 (*FlowKeys*) must be refused.
   - An older flow may answer a refusal with a different number from the guide's table. What matters is that no list items come back.

If line 3 or 4 returns anything from *FlowKeys*, change both passphrases once it is fixed.

## Also check

In the flow, open the settings of the trigger, *Filter array* and **SP**, and see whether **Secure inputs** and **Secure outputs** are on. If they aren't, passphrases and pupil data can be read in the run history by anyone who can open the flow. Turning them on hides the detail you need to find faults, so do it last.

## Undo it

Repeat steps 1, 2, 4, 5 and 6, pasting the line from `old-expression.txt`. Or open the flow's page, choose **Version history** if it is offered, and restore the version before. No data in SharePoint is changed by either.
