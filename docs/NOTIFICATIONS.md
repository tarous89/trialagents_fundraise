# TrialAgents Fundraise: emails and notifications

Status: scope for review, revision 2 (13 Dec 2026, after the second review of the prototype: the contact's *Access ended* email is gone, every message field opens written, and every contact can open with an email code or a TrialAgents account). Production sends through the same outbox as Feasibility, Outsource and Pipeline (below).

## Sender

Every email comes from the deployment's verified sender in `AUTH_FROM_EMAIL` (`fundraise@trialagents.com` when it is not set). The display name is the organization's name followed by "via TrialAgents":

```
From: "Lumen Bio via TrialAgents" <fundraise@trialagents.com>
```

- The organization name is set in Settings › App › Sender name. When it is empty, the acting user's name is used.
- Emails to contacts carry `Reply-To` set to the person who acted (for automatic emails: the team member who shared the room, or the update's sender), so a reply reaches a person.
- Team notifications carry no Reply-To; they link back into the app.

## Layout

Feasibility's layout with "TrialAgents Fundraise" beside the mark: a 620px white card, a green eyebrow, a 26px heading, a facts box (room, access until, CDA, update) and one green button. Templates live in `app/shared/emails.js`, used by the prototype and the server; the build writes every one to `dist/emails/` for review.

**Personalisation, as in Feasibility.** Messages the user edits are sent as written. When the text does not start with a greeting (Dear, Hello, Hi), each recipient gets "Dear &lt;first and last name&gt;," above it, so one message to many contacts is still addressed to each. The details box and the button are always appended below the message. The user's message is never altered otherwise.

Every email to a contact ends with: who sent it, why they received it, and that the link is personal ("This link is for you. Forwarding it does not give access: the page asks for a code sent to your email.").

## Emails to contacts

Sent only when someone acts, except those marked *automatic*. For the others, the user sees and can edit the message before anything is sent. The message field opens already written, as the email would read, with the user's sign-off (*Kind regards*, name, organisation); the user changes it or sends it as it is. Answers to questions are the exception: the answer is the message, so its field starts empty.

| Template | Sent when | To | Button |
| --- | --- | --- | --- |
| `contactCode` | *Automatic.* A contact asks for an email code on the viewer page | That email, if it has a share or an update in this workspace (otherwise nothing is sent, and the page says the same either way) | None; the 6-digit code, valid 10 minutes |
| `roomShared` | *Share* | Each contact shared with | Open the data room |
| `roomUpdated` | *Notify people with access?* after documents change, ticked by default | Contacts with access who can see a changed document | Open the data room |
| `roomReminder` | *Remind*: not opened yet, or CDA not final (asks for the CDA) | That contact | Open the data room / Open the CDA |
| `roomCdaReminder` | *Automatic.* The CDA reminder days (Settings › App, default 7) after the first share with a CDA, while the CDA is neither returned nor final | Contacts of that organisation with access to a room that has a CDA | Open the CDA |
| `roomCdaFinal` | Offered, ticked by default: the user marks a CDA final and documents marked *Only after CDA signature* were closed to someone | Contacts of that organisation with access | Open the data room |
| `accessEnding` | *Automatic.* **3 days and 1 day before** a share's end date, 08:00 UTC | That contact | Open the data room |
| `accessExtended` | *Extend* or *Reopen*, ticked by default | Each contact whose end date moved | Open the data room |
| `roomClosed` | *Close room*, ticked by default | Every contact whose access was open | None |
| `accessRevoked` | *Revoke*, offered, off by default | Each contact revoked | None |
| `questionAnswer` | The team answers a question | The contact who asked, and colleagues they added to the room | Open the question |
| `questionReceipt` | *Automatic.* A contact asks a question | The contact who asked | Open the question |
| `colleagueAdded` | A contact adds a colleague on the viewer page | The colleague | Open the data room |
| `updateShared` | *Send* on an update | Each recipient | View update (and the full text above it, when *Put the full text in the email* is ticked) |

## Emails to the team

| Template | Sent when | To | Preference |
| --- | --- | --- | --- |
| `teamInvite` | An owner invites someone (Premium) | The invitee | Always sent |
| `teamQuestion` | A contact asks a question | Each team member who keeps it on; once assigned, only the assignee | New question |
| `teamCdaReturned` | A contact uploads a signed CDA | Each team member who keeps it on | Signed CDA returned |
| `teamColleague` | A contact adds a colleague | Each team member who keeps it on | Colleague added |
| `teamFirstOpen` | A contact opens a room for the first time | Each team member who keeps it on | First open (off by default) |
| `teamAccessEnded` | On the day after shares end (one email per room per day) | Each team member who keeps it on | Access ended |
| `teamNextStep` | 08:00 UTC on a next step's date | The organisation's owner | Next step due |
| `teamComment` | Someone comments on an update draft | The draft's author | Draft comment |
| `teamWeekly` | Mondays: questions open, CDAs to confirm, access ending this week, most engaged | Each member who turned it on | Weekly summary (off by default) |

Preferences are per member, in Settings › Notifications, each with a preview built from the workspace's data.

## Confirming before sending

- The composer is the confirmation for a message to one contact.
- *Share*, *Send update*, *Notify people*, *Extend* for everyone and *Close room* end in a review step that names the count ("Share with 7 contacts at 3 organisations").
- Revocation notices are opt-in; closing and extension emails are opt-out; both are shown before the action.
- Answers go to one question at a time.

## Delivery (production)

Feasibility's outbox:

- The action writes a row to a `fundraise.mail` outbox in the same transaction: template, recipient, context, `category` and `due_at`.
- A worker sends due rows through Resend with an `Idempotency-Key` per row, retrying with backoff `least(3600, 30 × (attempts + 1))` seconds.
- Before a team email, the worker checks `member.preferences[category] !== false`. Contact emails have no category.
- Contact emails need Premium at the time of the action, except `contactCode` and `questionReceipt`, which follow from what was already shared.
- Scheduled rows are dropped when they no longer apply:
  - `accessEnding` once the share is extended (rescheduled), revoked, closed or ended, or its date has passed;
  - `roomCdaReminder` once the CDA is returned or final, or the share no longer open;
  - `teamAccessEnded` once the share was extended before its end date;
  - `teamNextStep` once the next step is changed or cleared.
- Link-bearing mail whose share token is no longer current (re-shared) is dropped.
- Every sent email is recorded in the contact's communication log and in Settings › Logs.
