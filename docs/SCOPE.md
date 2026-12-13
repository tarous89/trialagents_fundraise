# TrialAgents Fundraise: scope and interface decisions

Status: revision 5 (13 Dec 2026). Agreed with the user in three rounds on 12 Dec 2026, then revised after two reviews of the prototype on 13 Dec 2026; the decisions are listed at the end. The order of work is in [BUILD_PLAN.md](BUILD_PLAN.md).

## What it is

Fundraise is a CRM for sharing information with the people around a biotech company: investors, board members, advisors, experts and KOLs, and grant bodies. It does three jobs:

1. **One list of everyone.** Organisations with their contacts, and individuals (contacts with no organisation). The user sorts them into **segments** they create, and gives each organisation and each contact any number of **statuses** from lists they create.
2. **Updates.** An update is anything shared: a monthly email, a board pack, a deck walked through in a meeting. The AI drafts them. An update is sent via TrialAgents, or recorded as shared elsewhere.
3. **Data rooms.** Documents are uploaded once to a library. Any number of rooms are built from it. A room is shared with anyone on the list for a set period, with an optional CDA. The user sees who opened, viewed and downloaded what, and answers their questions.

There are no projects and no rounds: one list, segments and statuses.

On fundraise.trialagents.com, and in Claude and ChatGPT, on the same data.

**"The user"** always means a person on the team, working in the app or through an assistant. Nothing about segments, statuses, labels or folders comes predefined.

## How it relates to Outsource and Feasibility

Fundraise is built on TrialAgents Feasibility: the same shell, settings, team, audit, emails, outbox, panels and assistant tools. The differences:

| Feasibility | Fundraise |
| --- | --- |
| One project per feasibility exercise | No projects. One list per workspace (one company) |
| Site: an institution with contacts | Organisation with contacts, or a contact with no organisation (an angel, an independent board member) |
| Stage: automatic from the records, or a decision | **Statuses**: two lists the user creates, one for organisations and one for contacts; a record can have several. Access status per room is automatic, as stages are |
| No grouping beyond stage | **Segments** the user creates; an organisation (whole or some contacts) or a contact can be in any number |
| Questionnaire, answered once | **Update** (one way) and **data room** (ongoing access) |
| CDA attached to a questionnaire | CDA attached to a data room; **a final CDA belongs to the organisation** (or to the contact who has none) and counts for every room shared with them later |
| What waits for the CDA: overview, documents (each with its own lock), questions | Each document in the room has its own switch, *Only after CDA signature*; *All* and *None* per folder |
| Deadline per questionnaire: reminders 7 and 1 days before, extend, close, reopen | **Access period** per share: heads-up 3 and 1 days before, extend, close, reopen; access ends by itself on the end date |
| Site page: emailed link + TrialAgents account | Viewer page: emailed link, then **either** an email code (no account) **or** a TrialAgents account under the same email, whichever the person prefers |
| Site questions before submitting, follow-ups after | Questions in a room, at any time while access lasts; always private |
| Response tracking: opened, submitted | View tracking: opened, each document viewed and for how long, downloads, last visit |
| Files: 8 MB, kept in Postgres | Documents up to 100 MB with versions, kept in object storage, shown in an in-page viewer with an optional watermark ([PRODUCTION.md](PRODUCTION.md#documents-storage-and-the-viewer)) |

Reused unchanged: the CDA statuses and the rule that only a person (or an assistant when the user asks) marks a CDA final; the editable emails with the automatic greeting; colleagues; team roles; Settings › Logs; the example workspace that never emails; the four assistant tools and the panel; the design rules.

## Structure

**Sidebar:** Overview · Investors · Updates · Data rooms · Documents · Settings. There is no Segments tab and no Meetings tab. The icon left of *TrialAgents · Fundraise* hides and shows the sidebar, as in Feasibility.

| Object | Rules |
| --- | --- |
| Organisation | Name, type (from the user's list in Settings › App, starting with: investor fund, angel network, pharma or corporate, grant body, advisory firm, other), website, location, focus (free text), **organisation statuses** (any number), segments, owner (a team member), next step with a date, notes, private files (never shared), and its contacts |
| Contact | First and last name, title, email, phone, the organisation they belong to or none, **contact statuses** (any number), segments, notes. Added by hand or imported by an assistant. An assistant can also add professional names and email addresses it finds in public sources at a member's request |
| Segment | A name the user creates. Members are organisations (all their contacts, including contacts added later, minus any the user unticks) or contacts. Used as a filter, a column, and an audience |
| Status list | Two lists per workspace: organisation statuses and contact statuses. Each option has a name and a colour, in an order. An organisation can have any number of organisation statuses, and a contact any number of contact statuses, including none |
| Update | Title, date, labels (the user's list), audience, content (written, or files), internal notes, and how it was shared: via TrialAgents, or recorded as shared elsewhere. Draft until sent or recorded; **a sent update is not edited** |
| Document | A file in the library, in a folder, with versions. PDF and images **can be viewed online**; Word, Excel, PowerPoint and HTML files cannot (see *Downloads* below) |
| Data room | A name, a welcome message, documents from the library arranged in the room's own folders, settings, the people it is shared with, their activity, and their questions |
| Share | One contact's access to one room: who shared it, from when, until when (the **end date**), and its automatic status |
| CDA | One per organisation (or per contact with no organisation): Sent, Downloaded, Returned or **Final** |
| Question | Asked by a contact in a room, about the room or one document; private to that contact and their colleagues in the room |

## Labels the app sets

Every label the app shows by itself follows a fixed rule on the records, so the app, the server, the assistants and the log always agree. None is set by an assistant's judgement; assistants set only what a person can set (statuses, segments, labels), and the log records who did it.

| Label | Where | Rule |
| --- | --- | --- |
| *Revoked*, *Closed*, *Ended*, *CDA pending*, *Ending soon*, *Opened*, *Invited* | Access, per share | The first that applies, in this order: revoked; room closed; end date before today; the room has a CDA, a document is marked *Only after CDA signature* and the CDA is not Final (and this share does not skip it); end date within 7 days; opened at least once; otherwise Invited |
| *Sent*, *Downloaded*, *Returned*, *Final* | CDA, per organisation or individual | Final if marked final; otherwise Returned if a signed copy was uploaded; otherwise Downloaded if a contact downloaded it; otherwise Sent |
| *New*, *New version* | Room documents (team) and the viewer | Added, or given a new version, after the date people were last told (team) or after the contact's last visit (viewer) |
| *Can't be viewed online* | Documents, rooms, the viewer | The file type is not PDF or an image |
| *Overdue*, due today | Next step | Its date is before today, or today |
| *Draft*, *Sent*, how it was shared | Updates | The update's state; recorded updates show how (meeting, call, own email, other) |
| *Drafted by …* | Updates | The assistant that saved the draft; it goes when a person edits it |
| *Some contacts* (dashed chip) | Segments cell of an organisation | Some of its contacts are in the segment, but not the whole organisation |
| Needs your attention | Overview | An open question; a returned CDA not yet final; a share ending within 7 days, or CDA pending and ending within 7 days; a share that ended in the last 3 days; a next step due today or overdue; a draft with an unresolved comment |
| Most engaged | Overview | Time spent on documents in rooms in the last 7 days, per organisation (or individual), most first, top 5 |
| Latest activity | Investors | The newest event of the record (room shared or opened, document viewed or downloaded, update sent, recorded or opened, question asked or answered, CDA returned or final) |

## Pages

### Overview

Everything on Overview is calculated from the records; no assistant writes it.

- **Needs your attention:** unanswered questions; signed CDAs to confirm; access ending in the next 7 days, or ended yesterday; next steps due or overdue; drafts waiting for review (a draft with an unresolved comment).
- **Recent activity:** room opened, documents viewed and downloaded, update opened, question asked, CDA returned, colleague added. Each with who and when, in one subtle label.
- **Most engaged, last 7 days:** the organisations and individuals with the most time in rooms and updates, with the room and the top documents.
- **Organisations by status:** a small bar per status.

### Investors

Two views with a toggle: **Organisations** and **Contacts**. The tab holds everyone: investors, board members, advisors, experts and KOLs, grant bodies.

The page has one button, **Add investor**, and two toggles: *Organisations* or *Contacts* on the left, and a lighter *Table* or *Board* switch on the right. The pencil that opens *Edit statuses* or *Edit segments* shows on its column heading while the pointer is anywhere in that column. Assistant buttons are not on the page: they are in the header, and noted in the *Add investor* panel.

**Columns (Organisations):** Name (type, location and contacts under it) · Status · Segments · Latest activity · Data rooms · Next step (with the organisation's owner under it).
**Columns (Contacts):** Name (title under it) · Organisation · Status · Segments · Latest activity · Data rooms. Actions are in the record's panel and in the selection bar, not in a column.

**Sorting.** Every table in the app sorts by any column heading: one click sorts up, the next down. Empty values always go last. Statuses sort in the list's order; dates by date.

- **Latest activity** is calculated: the newest event (room opened, update opened, question asked, update sent or recorded, CDA returned) with when.
- **Access** is calculated, one chip per room shared: *Invited*, *CDA pending*, *Opened*, *Ending soon* (7 days or less), *Ended*, *Revoked*. For an organisation, the best status among its contacts, with the count.
- **Actions** are visible buttons in the panels and the selection bar, never in a ⋯ menu: *Share room*, *Send update*, *Record update*, *Confirm CDA*, and in the bar *Add to segment*, *Set status*, *Set owner*.
- **Filters:** type, status, segment, owner, room access, "no activity for 30 days".
- **The board** shows organisations (or contacts) in columns by status. A record with several statuses shows in each of their columns, with *Also …* on the card. Dragging a card from one column to another swaps that status; dropping it on *No status* clears its statuses.
- Ticking rows shows a bar: *Add to segment*, *Set status*, *Share room*, *Send update*, *Set owner*.

**Adding.** *Add investor* opens a side panel with two tabs: **Organisation** (name, type, status, website, location, focus, and an optional first contact) and **Individual** (a person in an organisation, or an individual such as an angel or an advisor). A note under the form says the user can also ask Claude or ChatGPT to add investors (from a spreadsheet or a list of names, or by finding organisations with sources), and links to both.

**Segments.** Click a Segments cell (or the segments in a panel): a list of segments with a tick each, and a box to type a new one; Enter creates it and ticks it. For an organisation, a tick means the whole organisation; a segment that only some of its contacts are in shows a dash, and ticking it makes the whole organisation a member. For a contact reached through its whole organisation, unticking excludes that contact. The pencil beside the *Segments* heading opens *Edit segments*. For many at once, *Add to segment* in the selection bar opens a side panel:
- pick existing segments, or type a new name (creates it);
- for each ticked organisation, *Whole organisation* (the default; contacts added later are included) or *Some contacts* with a tick per contact;
- ticked contacts are added individually.

*Edit segments* renames, merges and deletes segments. An assistant can create and fill segments.

**Statuses.** A record can have several statuses. Click a Status cell (or the statuses in a panel): a list shows the options with a tick each, and a box to type a new one; Enter creates the option and ticks it. The list stays open for more ticks. *Set status* does the same for every ticked row (a dash shows an option some of them have; ticking it gives it to all). *Edit statuses*, from the pencil beside the *Status* heading or the bottom of the list, renames, reorders, recolours, merges and deletes options; deleting asks which option to give its records instead (or none). The organisation list and the contact list are separate and shared by every organisation, or every contact, in the workspace. Every change is in the log with who and when. Assistants can create options and set statuses.

**Organisation panel** (click a name anywhere): summary, status and segments, contacts (each with their status, access and last visit), next step, owner, *Updates* (every update sent to or recorded with them, opened or not), *Data rooms* (access per contact, document by document activity, end dates), *Questions*, *CDA*, notes and comments, private files, and a **communication log** built from everything sent, received, recorded and changed. A **contact panel** shows the same for one contact, and its details are edited in place, each saving on its own: organisation (or *Individual*), email (checked to be an address), title, phone, name, status and segments. There is no separate edit form. Moving a contact to another organisation brings it under that organisation's segments and CDA.

**Adding and removing.** An organisation or contact can be removed only if nothing was shared with it; otherwise it can be **archived** (hidden from lists and audiences, history kept). Removing an organisation keeps its contacts as individuals unless the user removes them too.

### Updates

An update is anything shared. A meeting is an update recorded as shared in a meeting.

- **New update** opens a side panel for the title and labels, with a note that the user can also ask Claude or ChatGPT to draft it; *Start writing* opens the draft.
- **Labels:** the user's own list (for example Board meeting, Monthly, Ad hoc), created from the label field the same way as statuses.
- **Audience:** contacts, organisations (whole or some contacts), segments, or everyone. The final recipient list (contacts with an email, not archived) is shown before sending, with the count.
- **Content:**
  - **Written:** formatted text in the app (headings, lists, tables, links, images). Drafted by an assistant or typed.
  - **Files:** one or more files (PDF, PowerPoint, Word, Excel, HTML, images).
  - Both can be combined.
- **Internal notes:** never shown to the audience; a meeting's outcome and next steps go here.

**Sharing.**
1. **Send via TrialAgents.** Each recipient gets an email with the user's message (written in advance, editable) and a *View update* button that opens the update on their viewer page, where they read the text, view the files, and download them if allowed. Files are never attached to emails, as in Outsource and Feasibility. For a written update, *Put the full text in the email* is an option (the email then carries the text as well as the button; opens of the email itself are not tracked).
2. **Record as shared elsewhere:** how (meeting, call, own email, other), when, who was there (contacts) and who from the team. Nothing is sent; each contact's log shows it.

**Drafting.** There are no built-in templates and no assistant buttons on the list or the draft. The user asks an assistant for an update ("the Q4 update for Board", "a follow-up for Northpeak after today's call"); it drafts from earlier updates, recorded updates, documents and what the user gives it, and saves a draft. Team members comment on a draft (each comment with name and date); a draft with an unresolved comment shows on Overview.

**After sending.** A sent update is not edited; a correction is a new update. Its online access can be revoked for one contact or for everyone (the email already delivered stays in their inbox). *Add to Documents* copies an update's files into the library so they can go into a room.

**Tracking:** per recipient, delivered, opened (first and last), files viewed (time) and downloaded.

**Updates list:** title, labels, audience summary, shared (sent or recorded, how and when), opened (n of m), and *View*. Filters: label, segment, organisation, sent or recorded, date.

### Documents

- **Folders** are created by the user or an assistant, nested at most three levels. There is no default structure; an assistant can suggest one that fits the company.
- **CDAs** is the one folder the app makes, the first time a signed CDA is uploaded. Every signed copy (from the user or from a contact) is kept there, named after the organisation and the date.
- **Upload** opens a side panel: the folder, the files (drag and drop, many at once, up to 100 MB each), a line on which files can be viewed online, and a note that the user can also ask Claude or ChatGPT to sort the library into folders. **New version** replaces the current file and keeps the earlier versions (downloadable by the team, never shown to contacts). Every room that holds the document shows its current version.
- Each document shows its size, type, versions, who uploaded it and when, and **Used in** (the rooms it is in, with links). A file that cannot be viewed online is flagged *Can't be viewed online* wherever it appears.
- A document in a room cannot be deleted until it is taken out of every room (the dialog lists them).

### Data rooms

Rooms have no owners. Any team member who can edit works in any room, and team emails about a room go to each member who keeps that email on in their own preferences.

The list shows each room with its documents, people with access (opened / invited), CDA (on or off), questions open, and last activity. *New room* and *Copy room* (documents, folders and settings; not people).

Each room has five tabs: **Documents · Settings · People · Activity · Questions**. *Preview as a contact* shows the viewer page read-only, before or after the CDA.

**Documents.** *Add documents* opens a side panel: upload, or pick from the library (with a note that the user can ask Claude or ChatGPT to choose). Documents are grouped by folder. Each document row has two switches: *Only after CDA signature* (when the room has a CDA) and *Download*. Above the list, a short card names the CDA: *Documents marked “Only after CDA signature” open once you confirm the signed CDA.* Each folder heading shows how many are marked and has *All* and *None*. There is no preset that picks documents by position.

**Downloads and files that cannot be viewed online.** PDF and images open in the viewer; Word, Excel, PowerPoint and HTML files cannot be viewed online, so people can only download them.
- Adding such a file to a room needs *Let people download files that can't be viewed online* ticked in the panel; without it the app refuses with an error that names the files and says why. The user decides: allow the download, upload a PDF version instead, or leave it out.
- Turning *Download* off for such a file is refused with an error: nobody could open it. The switch stays on.
- A new version of another type is checked the same way when it is uploaded.
- So a document in a room is never both not viewable online and not downloadable.

**Settings.**

| Setting | Options | Default |
| --- | --- | --- |
| Access period | An end date for each share; the room's default length | 30 days (Settings › App) |
| CDA | Off, or a CDA file attached | Off |
| CDA | A document from the library, chosen from a searchable list (type to search, or open the list); empty means no CDA | None |
| Only after CDA signature | Per document; all or none for a folder | New documents are marked (a tick in *Add documents*) |
| Downloads | *Download* per document; this setting is the default for documents added later. Files that cannot be viewed online are always downloadable | Allowed (Settings › App) |
| Watermark | On or off: the viewer's email and the date over every page, on screen and on downloaded PDFs | Off (Settings › App) |
| Colleagues | Contacts may add a colleague, or not | May add |
| Welcome message | Text shown at the top of the room | Empty |

**People.** One row per contact with access: organisation, status (*Invited*, *CDA pending*, *Opened*, *Ending soon*, *Ended*, *Revoked*), first and last visit, visits, end date, and actions.

- ***Share:*** pick contacts, organisations (whole or some contacts) or segments; set the end date (default from the room); edit the message; review the recipients and send. A contact who already has access is skipped, and the review says so.
- ***Remind:*** a contact who has not opened the room, or whose CDA is not final.
- ***Extend:*** a new end date for one contact or for everyone in the room; an email with the new date is offered, ticked by default.
- ***Revoke:*** one contact, an organisation, or everyone; immediate; a short notice email is offered, off by default.
- ***Close room:*** ends everyone's access now; a closing email is offered, ticked by default. ***Reopen:*** a new end date for those whose access was closed; the email is ticked by default.
- ***Re-share*** gives a revoked or ended contact access again with a new end date.
- **Colleagues** added by a contact show here with *Added by …*; the team can revoke them like anyone else.

**Access period.** Every share has an end date. On that date (end of day, UTC) access ends by itself: the contact can no longer open the room, and the team is notified (each member who keeps *Access ended* on). The contact gets no email that day: the two heads-ups already told them the date and how to ask for more time. **3 days and 1 day before**, the contact is emailed a heads-up with the date and who to contact. Extending moves the heads-up emails. A heads-up whose date has passed is not sent. Every extension, end, close and reopen is in the log.

**The CDA.** As in Feasibility; there is no e-signature in the app.
- The user attaches the CDA file to the room. The contact sees the room's name, the welcome message, the CDA panel (*Download CDA*, *Upload signed CDA*) and every document not marked *Only after CDA signature*, as normal; documents marked *Only after CDA signature* show as locked cards, *Available after CDA signature*.
- **Statuses**, per organisation (or individual): **Sent** when a room with a CDA is first shared; **Downloaded** when a contact downloads it; **Returned** when a contact uploads a signed copy, or the user uploads one received another way; **Final** only when the user marks it, at any time, with or without a document ("signed outside the app"). Undo returns it to the status the records show.
- A signed copy uploaded by anyone goes to Documents › CDAs.
- **A final CDA counts for every room**: sharing another room with a CDA to the same organisation opens it fully at once, and the share review says so. The user can untick that for one share.
- When the user marks a CDA final and documents were closed to someone, an email telling the contacts the room is now fully open is offered, ticked by default.
- A CDA reminder goes automatically after the days in Settings › App (default 7; 0 turns it off), and by hand with *Remind*.
- Every change is in the log with who, when and the source (app, Claude, ChatGPT).

**When the room changes.** After documents are added or replaced, a banner shows on the room: *3 documents added, 1 replaced since you last notified people. Notify people with access?* (ticked by default when the banner is opened). One email lists what is new; only contacts who can see a changed document get it (a locked document counts as visible only once their CDA is final).

**Activity.** Per contact: each document viewed, time spent, versions seen, downloads, with dates. Per document: who viewed it, total time, downloads. Filters: organisation, document, date. This feeds Latest activity, Access and Overview.

**Questions.** A contact asks a question about the room or about one document, with files. Questions are **private**: only that contact and the colleagues they added to the room see the question and its answer. A question can be assigned to a team member, answered with files, and closed. The contact is emailed the answer; the email code already proves their address, so no account is needed. An assistant can draft an answer from the room's documents and name the documents it used; the user sends it.

### The viewer page

What a contact sees, at fundraise.trialagents.com/r/&lt;token&gt;:

1. **Identity.** Everyone is offered both ways, on one page: *Send me a code* (their email is filled in from the link; they enter the code and are in) or *Sign in with TrialAgents* (sign in or sign up with the invited email). Either way the browser remembers them for 30 days.
2. **Their page for this company:** every room shared with them and still open, and every update sent to them, newest first.
3. **A room:** the welcome message; the CDA panel if there is one; the room's folders and documents, with *New since your last visit*; locked cards for documents only available after CDA signature; *Ask a question* and *My questions*; *Add a colleague* where allowed; the room's end date and the name of the team member who shared it, to contact.
4. **A document:** PDF and images open in the page's viewer, with a watermark when the room has one; *Download* shows when allowed. Other formats show *Download it to open it on your computer*.
5. **An update:** the written text and the files, viewed in the same viewer.

They never see other contacts, the team's notes, statuses, segments, or anything not shared with them. A revoked, ended or closed share shows *Your access to this room has ended* and the name of the team member who shared it.

### Settings

Personal · App · Team · Logs · Billing · Notifications · Support, as in Feasibility.

**App:** sender name; default access period (30 days); default downloads and watermark; CDA reminder days (7); organisation types; the two status lists and the label list (also editable where they are used); *Updates open from the emailed link without a code* (off by default: when on, a forwarded email lets someone else read the update as the recipient); the assistant connections.

**Logs:** the team audit history, filtered by member, source (app, Claude, ChatGPT), action, organisation, room and date range; 10 entries a page. **The log is protected:** it is written only by the server, as a side effect of each action, and nobody (owner, editor or assistant) can edit or delete an entry. Removing a record or deleting the example data keeps its entries.

## Permissions

| Who | Can |
| --- | --- |
| Owner | Everything, plus settings, team, billing |
| Editor | Organisations, contacts, segments, statuses, updates, documents, rooms: send, share, extend, revoke, close, mark CDAs final, answer questions |
| Read-only | See everything and set their own notification preferences; change nothing |
| Contact (outside) | Only the rooms and updates shared with them, while access lasts; their own questions; adding a colleague where allowed |

There is no access control by document or by room inside the team.

## Emails

All emails follow [NOTIFICATIONS.md](NOTIFICATIONS.md). The user sees and can edit every message to a contact before it is sent, except the automatic ones (email codes, heads-ups, CDA reminders, receipts), which are listed wherever sending is offered. Every message field opens already written, as the email would read, with the user's sign-off; the user edits it or sends it as it is. A message is sent as written; when it has no greeting, each recipient gets "Dear &lt;their name&gt;," automatically, and the details and button are appended below it.

## Claude and ChatGPT

As in Feasibility: four tools (open, read, edit, send), the panel, and the same server as the website. Details in [ASSISTANTS.md](ASSISTANTS.md).

**The assistants can do every action a team member can do in the app**, with the permissions of the person who connected them (a read-only member's assistant changes nothing): every action in the app goes through the same server actions, and each has a tool action. The one thing nobody can change is the log; the assistants can read it.

In the app, the assistants are offered in the header (*Open in Claude*, *Open in ChatGPT*) and as a note in every panel that adds something (an investor, an update, documents, a room, documents in a room), never as buttons on lists or tables.

The assistant imports lists; creates segments, statuses and labels and fills them; suggests organisations to approach by web search, with sources; drafts updates, follow-ups and answers; builds folders and rooms; and summarises engagement. It never sends, shares, extends, revokes or closes with an email without first showing the user the recipients and the message (or opening the send drawer); never marks a CDA final unless the user asks; never looks up anyone's contact details.

## Plans

| Plan | Price | Includes |
| --- | --- | --- |
| Free | €0 | The list, segments, statuses, documents, building rooms, drafting updates, recording updates shared elsewhere, previewing as a contact, the assistants |
| Premium | €249 / month | Everything in Free, plus everything that emails a contact (sending updates, sharing rooms, reminders, extensions, answers, CDA emails), tracking, questions, team members and the team audit log |

On Free, the send and share buttons open a short explanation of the plans. Inside the assistants' panels the plan is stated, never sold.

## Example workspace

Every new workspace gets one fictional company, **Lumen Bio** ("Example data"), with organisations, contacts, segments and statuses, three updates (one sent, one recorded as a meeting, one draft with a comment), documents with versions, two rooms (a teaser with no CDA; a diligence room with a CDA, one organisation Final and one Returned), activity, and an open question. It never emails anyone. *Delete example data* removes it.

## Design rules

Feasibility's rules apply unchanged: bold only for item names; one name-and-date label; small-capital green labels; one colour and icon per event kind; visible actions; no sidebar counters; a tinted frame for internal-only content (internal notes on updates, private files on organisations). Event kinds and colours: update (blue), room shared (green), document viewed or downloaded (teal), question (purple), CDA (brown), access ending or ended (orange), status or segment change (grey).

## Decisions (12 Dec 2026)

1. No projects and no rounds: one list per workspace.
2. Segments are created by the user only (manually or through an assistant), with no predefined segments and no Segments tab. Organisations are added whole or by contact.
3. Two status lists, one for organisations and one for contacts, created by the user, shared by the whole workspace, easy to create inline, in bulk and through an assistant.
4. Advisors, experts, KOLs, board members and grant bodies are in the same list as investors.
5. Meetings are updates recorded as shared in a meeting. No Meetings tab.
6. No update templates in the app; assistants draft.
7. No tranches or milestones.
8. No crossover-fund warning.
9. No default folder structure; the CDAs folder is the only one the app makes.
10. Staged disclosure uses Feasibility's *Wait for CDA*, as is.
11. CDA as in Feasibility: no e-signature; download, sign, upload or sign outside; the user marks it final, with or without a copy; signed copies go to Documents › CDAs.
12. Every share has an access period (default 30 days), extended, closed and reopened as Feasibility's deadline; contacts are emailed 3 days and 1 day before it ends.
13. Every recipient can open with an email code or with a TrialAgents account; there is no setting for it.
14. Questions are private.
15. Updates are delivered by link (*View update*), with the full text in the email as an option for written updates.
16. No access control inside the team. No link to Pipeline.
17. Free and Premium, €249 a month.

After the first review of the prototype (13 Dec 2026):

18. Data rooms have no owners; team emails go to each team member by their own preferences.
19. Every table sorts by any column, up or down.
20. The Investors page has one *Add investor* button with *Organisation* and *Individual* tabs; *Edit statuses* and *Edit segments* sit on their column headings.
21. A record can have several statuses and several segments, ticked straight in their cells.
22. Assistant buttons appear only in the header and as a note in the panels that add something.
23. Every label the app sets follows a fixed rule (*Labels the app sets*); presets that need judgement, such as *All but the first*, are gone.
24. Files that cannot be viewed online are flagged; the user decides whether they can be downloaded, and a file that could be neither viewed nor downloaded is refused with an error.
25. The assistants can do every action a team member can; the log is protected from everyone.

After the second review (13 Dec 2026):

26. A contact with no organisation is an *Individual*, everywhere.
27. A contact's details are edited in its panel, each field saving on its own; there is no separate edit form.
28. Updates are sent *via TrialAgents*.
29. Every message to contacts opens already written, with the sign-off; the user edits it or sends it as it is.
30. The room and workspace identity settings are gone: everyone is offered both an email code and a TrialAgents account.
31. Contacts get no email the day after their access ends: the heads-ups 3 days and 1 day before cover it. The team's *Access ended* email stays.
32. The CDA wording is *Only after CDA signature* (per document) and *Available after CDA signature* (to the contact); the CDA is chosen from a searchable list of documents; the room-wide *Every document waits* and *Nothing waits* are gone.

## Later

- Custom views (Outsource's and Feasibility's assistant-built dashboards) on the list, updates and activity.
- Email and calendar sync.
- Page-by-page analytics; viewing Office files without downloading (server-side conversion to PDF).
- Scheduled sending of updates.
- Importing CSV or Excel in the app itself (assistants import today).
