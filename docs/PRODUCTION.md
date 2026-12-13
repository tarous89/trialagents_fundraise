# TrialAgents Fundraise: the production app

Status: scope for the production build, revision 3 (13 Dec 2026, after the second review of the prototype). It turns the product in [SCOPE.md](SCOPE.md) and [NOTIFICATIONS.md](NOTIFICATIONS.md) into a signed-in app with storage, email and a viewer page.

It copies **TrialAgents Feasibility** as it runs today (`tarous89/trialagents_feasibility` at `25a6d04`), which itself copies Outsource and carries every lesson listed in Feasibility's `docs/BUILD_PLAN.md`. Feasibility is the source of truth for behaviour this document does not describe. What is new in Fundraise, and has no counterpart there, is marked **New**.

The assistants are in [ASSISTANTS.md](ASSISTANTS.md); the order of work in [BUILD_PLAN.md](BUILD_PLAN.md).

## Where it runs

No new service and no new database. Fundraise runs inside the Intel web service on Render, as Feasibility, Outsource, Pipeline and CTIS do.

| Part | In `intel_agent_app` | Built from this repository |
| --- | --- | --- |
| Page (team app and viewer page) | `app/fundraise-app/route.ts` serves `public/fundraise-assets/fundraise.html` and `fundraise.js` | `npm run build` → `dist/` |
| Team API | `POST /api/fundraise` | `integration/intel-app/app/api/fundraise/` |
| Viewer API | `POST /api/fundraise/view` | same |
| **New** Files | `GET /api/fundraise/file/<ticket>` (streamed, with Range), `POST /api/fundraise/upload` (streamed body) | same |
| Live updates | `GET /api/fundraise/events?workspace=<uuid>` (Server-Sent Events) | same |
| Server core | `app/lib/fundraise/server/*.mjs`, `schema.sql`, `app/lib/fundraise/shared/*.js` | `app/server/`, `app/shared/` |
| Glue | `app/lib/fundraise/adapter.ts` | `integration/intel-app/adapter.ts` |
| Worker | a thread of `scripts/service-workers.mjs`; no new process | `integration/intel-app/worker.mjs` |
| MCP endpoints | `app/fundraise/{claude,chatgpt}/route.ts` | `mcp/` |
| OAuth metadata and ChatGPT shims | `app/.well-known/oauth-protected-resource/fundraise/…`, `app/oauth/fundraise/{authorize,token}` | `integration/intel-app/app/…` |
| Public pages | `app/fundraise-info/[section]/page.tsx`: about, connectors, support, privacy, terms | `integration/intel-app/app/fundraise-info/` |
| `mcp.trialagents.com` | `intel_mcp`: `FundraiseIngress` forwards `/fundraise/{claude,chatgpt}` and discovery | `integration/shared-mcp/` |

Hosts and paths:
- `fundraise.trialagents.com/` is the team app.
- `fundraise.trialagents.com/r/<token>` is the viewer page for a share or an update. It uses `r` as Outsource and Feasibility do, so the shared `/auth` return-path pattern stays the same.
- The five public pages live at short paths on the same host. DNS for `fundraise.trialagents.com` is a one-time setup step for the user.

**`FUNDRAISE_ENABLED`.** On unless `false`. `false` turns off the page, the APIs, the file routes, both MCP endpoints and their metadata, the OAuth audiences, the worker thread and the Stripe webhook branch.

### Environment

| Variable | Needed | What it is |
| --- | --- | --- |
| `FUNDRAISE_ENABLED` | no | `false` turns everything off |
| `FUNDRAISE_CONTEXT_KEY` | no | Keys `workspace_context`, `panel_instance` and file tickets. When unset, derived as HMAC(`'trialagents-fundraise-context'`, an existing Intel server secret), as in Feasibility |
| `FUNDRAISE_LISTEN_DATABASE_URL` | no | A direct connection for `LISTEN` when `DATABASE_URL` goes through a pooler |
| `FUNDRAISE_PREMIUM_PRICE_TEST`, `…_LIVE` | no | Stripe price IDs; otherwise found by lookup key, or created |
| **New** `FUNDRAISE_S3_ENDPOINT`, `FUNDRAISE_S3_BUCKET`, `FUNDRAISE_S3_ACCESS_KEY_ID`, `FUNDRAISE_S3_SECRET_ACCESS_KEY`, `FUNDRAISE_S3_REGION` | no | An S3-compatible bucket (Cloudflare R2 or AWS S3) for documents. Without them, documents are kept in Postgres (below) |
| shared with Intel | yes, already set | `DATABASE_URL`, `RESEND_API_KEY`, `AUTH_FROM_EMAIL`, the Stripe keys |

No new required variable, so the Intel pull request can merge before anything changes in Render.

## The web client

As in Feasibility: the reviewed prototype's renderers move into `app/web/app.js` almost unchanged; `client.js` turns the server snapshot into the prototype's model; every prototype stub becomes an operation followed by a reload. The same bundle serves the website, the Claude panel and the ChatGPT panel; every difference is a `HOST` branch.

Rules carried over: not optimistic (`act(btn, fn)`, one action at a time, the reloaded snapshot is the truth); a fresh UUID `requestId` on every write and a `revision` on saves of drafts, rooms and settings ("This changed. Reload before saving."); `askFirst()` in-page dialogs only, never `confirm`, `alert` or `prompt`; `keepDraft()` for unsaved editors; Server-Sent Events on the website and polling `activity.latest` every 5 s in panels; a 401 sends a team member to `/auth?mode=login&fundraise=1&return=…`; Settings › Personal and Support as in Feasibility; the owner picker; hand-offs to the assistants.

**Snapshot size.** Unlike a Feasibility project, a workspace grows without bound. `bootstrap` returns the lists (organisations, contacts, segments, statuses, labels, updates, documents, rooms) without bodies, activity or logs, paged at 500 rows per list with `more` flags; panels, activity and logs are loaded on demand (`organisation.read`, `contact.read`, `update.read`, `room.read`, `activity.list`). The client keeps the loaded panels until the next reload.

## Documents: storage and the viewer

**New.** Data rooms need larger files than Feasibility's 8 MB data URLs, real downloads, a viewer and view tracking.

**Storage.** One interface, `app/server/storage.mjs` (`put`, `get` with byte ranges, `remove`), with two backends:
- **S3-compatible bucket** when the `FUNDRAISE_S3_*` variables are set. Objects are named `w/<workspace>/<file id>` and never public; every read goes through the server.
- **Postgres** otherwise: `fundraise.blob` holds 1 MB chunks per file. The per-file limit is then 25 MB (it is 100 MB with a bucket), and the upload panel says so.

The backend is chosen per file at upload and recorded on the file row, so adding a bucket later keeps earlier files readable. Tests run the Postgres backend on PGlite and the bucket backend against an in-memory stub.

**Upload.** `POST /api/fundraise/upload?workspace=…&requestId=…` streams the body to storage (no JSON, no base64), computes size and sha256, sniffs the type from the bytes (PDF, PNG, JPEG, GIF, WebP, SVG refused, Office Open XML, legacy Office, HTML, CSV, plain text; anything else is stored as a download-only file), and returns a file id. A document or version is then created with an ordinary operation that names the file id. Assistants upload through the panel, or in ChatGPT through `fileParams` (8 MB, as in Feasibility).

**Serving.** Every read goes through `GET /api/fundraise/file/<ticket>`. A ticket is signed with the context key and names the file, the purpose (`view`, `download`), the person (team member or viewer session) and an expiry of 10 minutes. It is issued only by an operation that has just checked access (`document.ticket` for the team; `doc.view` and `doc.download` for viewers). The route supports `Range`, sends `Cache-Control: private, no-store`, `Content-Disposition: inline` for views and `attachment` for downloads, `X-Content-Type-Options: nosniff`, and a `Content-Security-Policy: sandbox` on anything that is not a PDF or an image.

**Viewer.** The page bundles pdf.js (no CDN; the bundle stays self-contained). PDFs and images render in the page; written updates render as sanitised HTML; other types show their name, size, *Can't be viewed online* and *Download*; the room invariant means they are always downloadable. Office files are not converted in this version (SCOPE, Later).

**Watermark.** When the room has one, the viewer draws the viewer's email and the date diagonally over every page, and PDF downloads are stamped with the same text by the server (`pdf-lib`) before streaming; stamped copies are not stored. Other file types are downloaded unstamped, and the room's settings say so.

**Can be viewed online** means PDF or an image (PNG, JPEG, GIF, WebP), from the sniffed type, computed and never stored. The flag shows in Documents, rooms, the share review and the viewer.

**View only is a deterrent, not a lock.** The browser must receive a PDF to show it. View-only removes download buttons and refuses `download` tickets; the watermark identifies a leak. SCOPE and the room settings say this plainly; no "screenshot protection" is claimed.

**Tracking.** `doc.view` creates a `view` row (share, document, version, started). While the document is visible (Page Visibility API and the viewer in focus), the page sends `doc.heartbeat` every 15 s; the row's `seconds` grows by at most 15 per heartbeat, and stops after 30 minutes without a heartbeat. `doc.download` creates a `download` row. Update opens are `view` rows with an update id. Nothing about pages is recorded (SCOPE, Later).

## Viewer identity

**New.** Contacts need no TrialAgents account, and anyone who has one can use it. There is no identity setting: the page offers both ways to everyone.

- **The link.** Each share and each update recipient has a 192-bit token, stored as its sha256 digest. The token finds the share (or update recipient) and the email it was sent to. A re-share issues a new token; the worker drops mail carrying an old one.
- **Email code.** The page shows the email from the token, masked (`j•••@northpeak.example`), and *Send me a code*. `code.request` sends `contactCode` to that email only if it matches the share's contact, or a colleague added to the share; the answer is the same either way. Codes are 6 digits, stored as digests, valid 10 minutes, 5 attempts; at most 5 codes an hour per email and 30 per hour per IP address. `code.verify` sets a cookie `fundraise_viewer` (HttpOnly, Secure, SameSite=Lax, 30 days) holding a signed viewer session for that workspace and email.
- **TrialAgents account**, on the same page (*Sign in with TrialAgents*). It sends the person to `/auth?mode=signin&return=/r/<token>` (sign-up offered there); the signed-in email must match the share's contact or colleague, as in Feasibility. A matching TrialAgents session counts as a viewer session.
- **Every viewer operation** needs both the token (or, on the person's page, the session's workspace) and a session whose email matches a contact or colleague with an open share. Neither is enough alone.
- **Updates** open the same way. With *Updates open from the emailed link without a code* (Settings › App, off by default), the update token alone opens that update, and nothing else.

## Database (schema `fundraise`)

One file, `app/server/schema.sql`, applied by the worker and lazily by the web routes under `pg_advisory_xact_lock(hashtext('fundraise.schema.v1'))`. Every statement is idempotent; changes are additive; nothing touches Intel's drizzle schema.

Copied from Feasibility with the same columns: `workspace`, `member`, `invitation`, `accepted_invitation`, `audit` (with its `pg_notify('fundraise_activity', …)` trigger), `receipt`, `stripe_event`, `mail`, `screen`.

**The audit log is append-only (New in its strictness).** `audit` rows are written only inside `execute` and the worker, in the same transaction as the change they record. No operation, tool action or route updates or deletes them, and the schema enforces it: a `BEFORE UPDATE OR DELETE` trigger on `fundraise.audit` raises an error unless the session sets `fundraise.retention = 'on'`, which only the retention job does (Feasibility's retention period). Removing a record, deleting the example data or closing a workspace keeps its audit rows; the example data's rows carry `example = true` and the Logs page hides them once the example data is deleted. Assistants read the log through `logs`; there is no write path to it.

| Table | What it holds |
| --- | --- |
| `workspace` | `plan text CHECK (plan IN ('premium'))`. `settings`: `{currency:'EUR', dateFormat:'short', accessDays:30, downloads:true, watermark:false, cdaRemindDays:7, updateLinkOpens:false, orgTypes[], orgStatuses[], contactStatuses[], labels[]}`; each status and label `{id, name, colour}` in order |
| `organisation` | `body = {name, type, website, location, focus, notes[]}`; columns `statuses text[]` (option ids, any number), `owner`, `next_step jsonb` (`{text, date, by}`), `archived_at`, `example` |
| `contact` | `body = {firstName, lastName, title, email, phone, notes[]}`; columns `organisation_id` (nullable), `statuses text[]`, `archived_at`. Unique email per workspace among active contacts |
| `segment` | `name`, `colour` |
| `segment_member` | `segment_id`, and either `organisation_id` with `excluded jsonb '[]'` (contact ids left out), or `contact_id` |
| `file` | `name`, `type`, `size`, `sha256`, `backend` (`s3` or `pg`), `key`, `uploaded_by`, `uploaded_at` |
| `blob` | `file_id`, `part`, `bytes` (Postgres backend only) |
| `folder` | `parent_id`, `name`, `system` (`'cdas'` for the CDAs folder) |
| `document` | `folder_id`, `name`, `current_version`, `removed_at` |
| `document_version` | `document_id`, `n`, `file_id`, `by`, `at` |
| `update` | `title`, `date`, `labels[]`, `audience jsonb` (as chosen: contacts, organisations with exclusions, segments, everyone), `body jsonb` (written content, sanitised HTML), `files jsonb` (file ids), `notes jsonb` (internal), `shared jsonb` (`{how: 'app'|'meeting'|'call'|'email'|'other', at, by, team[], inEmail}`), `revision`, `comments jsonb` |
| `update_recipient` | `update_id`, `contact_id`, `token` (digest), `sent_at`, `revoked_at` |
| `room` | `name`, `welcome`, `settings jsonb` (`accessDays, downloads, watermark, colleagues`), `cda jsonb` (`{file_id}` or null), `closed_at`, `revision`, `notified_at` |
| `room_item` | `room_id`, `folder` (the room's own path), `document_id`, `position`, `wait_for_cda`, `download` (boolean). Invariant, checked by `room.save` and `document.version`: an item whose file cannot be viewed online has `download = true` |
| `share` | `room_id`, `contact_id`, `colleague_of` (a share id, for colleagues), `token` (digest), `starts_at`, `ends_on date`, `revoked_at`, `closed_at`, `skip_cda` (a share for which the user unticked the carried CDA) |
| `cda` | Keyed by `organisation_id` or `contact_id`: `sent_at`, `downloaded jsonb`, `returned jsonb` (`{at, by, side, document_id}`), `final jsonb` (`{at, by, source, note, document_id}`), `reminded jsonb` |
| `view` | `share_id` or `update_recipient_id`, `document_id`, `version`, `started_at`, `last_at`, `seconds` |
| `download` | as `view`, with `at` and `stamped` |
| `question` | `room_id`, `share_id`, `document_id` (nullable), `text`, `files`, `assignee`, `answer jsonb` (`{text, files, by, at}`), `closed_at` |
| `email_code` | `workspace`, `email`, `digest`, `expires_at`, `attempts` |
| `viewer_session` | `id`, `workspace`, `email`, `created_at`, `expires_at` (the cookie holds the signed id) |

**Calculated, never stored** (one shared module each, used by client, server, tools and logs):
- `app/shared/access.js` `accessOf(share)`: *Invited*, *CDA pending*, *Opened*, *Ending soon* (7 days or less), *Ended*, *Revoked*, *Closed*; and the best access of an organisation.
- `app/shared/activity.js` `latestOf(record)`: the newest event of an organisation or contact.
- `app/shared/audience.js` `recipientsOf(audience)`: the contacts an audience resolves to now (whole organisations include their current contacts minus exclusions; archived contacts and contacts without email are left out, and the review lists them).
- CDA status: Sent, Downloaded, Returned from the records; Final only from `final`.

**Dates.** End dates are calendar dates; access ends when that day ends in UTC. Heads-ups are due at 08:00 UTC on the day 3 days and 1 day before. Timestamps are parsed with `new Date(…)`; every query parameter goes through `portable()`; tests run through `host-db`.

## Team operations (`POST /api/fundraise`, `store.mjs`)

`execute(user, {op, input, workspace, requestId, revision}, source)`, as in Feasibility: one transaction per call; membership and role first; a receipt per write keyed by `requestId`; one audit row per change; email to the outbox in the same transaction. Sources: `web`, `Claude`, `ChatGPT`, `Claude workspace`, `ChatGPT workspace`; the system adds `system`, `viewer` and `email`.

| Op | Who | Notes |
| --- | --- | --- |
| `bootstrap`, `organisation.read`, `contact.read`, `update.read`, `room.read`, `activity.list`, `document.ticket` | any member | Lists paged at 500; activity filtered by organisation, contact, room, document and date |
| `organisation.save`, `organisation.archive`, `organisation.restore`, `organisation.remove` | editor | Remove only when nothing was shared with it or its contacts; `keepContacts` (default true) |
| `contact.save`, `contact.archive`, `contact.restore`, `contact.remove`, `contact.import` | editor | `import` takes up to 500 organisations and contacts in one call, matching existing ones by email and by organisation name; returns created, matched and skipped |
| `segment.create`, `segment.rename`, `segment.merge`, `segment.remove`, `segment.add`, `segment.drop` | editor | `add` takes organisations (with `excluded`) and contacts, and creates the segment by name when it does not exist. `add` of a contact excluded from its organisation's membership lifts the exclusion; `drop` of a contact reached through its whole organisation excludes it |
| `status.lists` | editor | Replaces either list: add, rename, reorder, recolour, merge (`into`), remove (`moveTo` or none). Rows of a removed option move in the same transaction |
| `status.set` | editor | Organisations or contacts; `add` and `remove` lists of options (several per record), or `replace` (a board drag: one option for another; `[]` clears). Creates an option by name when it does not exist |
| `label.lists`, `orgtype.lists` | editor | As `status.lists` |
| `note.add`, `nextstep.set`, `owner.set`, `orgfile.add`, `orgfile.remove` | editor | Private files on an organisation are never shared |
| `update.save`, `update.remove` | editor | Drafts only, with `revision`. Written content is sanitised on the server |
| `update.comment`, `update.resolve` | editor | |
| `update.record` | editor | Shared elsewhere: how, when, contacts, team. Nothing is sent |
| `update.send` | editor, Premium, not example | Resolves the audience, writes `update_recipient` rows with tokens, queues `updateShared` with the message and `inEmail` |
| `update.revoke` | editor | One recipient or all |
| `update.todocuments` | editor | Copies its files into a folder as documents |
| `folder.save`, `folder.remove`, `document.save`, `document.version`, `document.move`, `document.remove` | editor | Remove refused while the document is in a room; versions are never deleted. A version whose type cannot be viewed online, for a document that is view only in a room, is refused with 422 `not_viewable` naming the rooms |
| `room.save`, `room.copy`, `room.remove` | editor | `save` with `revision`: name, welcome, settings, CDA file, items with `wait_for_cda` (shown as *Only after CDA signature*) and `download`. `waitFolder` (`true`/`false` for one folder) sets every item in it at once. The CDA must be a file in the library outside the CDAs folder, else 422 `not_a_document`. An item whose file cannot be viewed online with `download = false`, or added without `allowOffline`, is refused with 422 `not_viewable` naming the files. Remove only when never shared; otherwise close |
| `room.share` | editor, Premium, not example | Contacts, organisations (with exclusions) or segments; `endsOn`; `message`; `carryCda` (default true). Skips contacts with open access. Queues `roomShared` and schedules heads-ups |
| `room.remind`, `room.notify` | editor, Premium, not example | `notify` sends `roomUpdated` to those who can see a changed item, and sets `notified_at` |
| `access.extend` | editor; Premium and not example when emailing | One share or every open share of a room; `email` (default true). Reschedules heads-ups |
| `access.revoke` | editor; Premium and not example when emailing | A share, an organisation's shares in a room, or all; `email` (default false) |
| `room.close`, `room.reopen` | editor; Premium and not example when emailing | `email` (default true); reopen takes a new end date for shares that were closed |
| `cda.final`, `cda.undo`, `cda.upload` | editor | As Feasibility: Final only by an explicit action (a person, or an assistant when the user asks; the audit keeps the source). `email` sends `roomCdaFinal` (a send op) only when items with `wait_for_cda` were closed to someone. A signed copy goes to the CDAs folder |
| `question.assign`, `question.answer`, `question.close` | editor; `answer` needs Premium, not example | One question at a time |
| `settings.save` | owner | The App settings of SCOPE |
| `preferences.save` | any member | `question, cda, colleague, firstOpen, accessEnded, nextStep, comment, weekly` (all on except `firstOpen` and `weekly`) |
| `team.*`, `billing.*`, `logs`, `activity.latest`, `screen.save`, `screen.read`, `account.*`, `support.send` | as Feasibility | `logs` filters: member, source, action, organisation, room, dates, search; 10 a page |

**What emails a contact is checked in one place**, as in Feasibility: `update.send`, `room.share`, `room.remind`, `room.notify`, `question.answer`, and `access.extend`, `access.revoke`, `room.close`, `room.reopen`, `cda.final` when asked to email. Each is refused with 409 on the example data and 402 on Free ("Sending email to contacts is not included in this workspace's plan."). Every path is tested.

## Viewer operations (`POST /api/fundraise/view`, `view.mjs`)

| Op | Notes |
| --- | --- |
| `code.request`, `code.verify` | As in Viewer identity |
| `open` | The person's page: open shares and updates for that email in this workspace. **Items waiting for the CDA are removed on the server**, not hidden in the page: only name and folder of a locked item are returned. Marks a share opened the first time |
| `room.open` | One room: welcome, CDA panel, folders, items (locked or not, *new since last visit*), end date, the sharer's name, own questions |
| `doc.view`, `doc.heartbeat`, `doc.download` | Check access, CDA and view-only; issue a ticket; record views, time and downloads |
| `update.open` | The update's written content and files; records the open |
| `cda.download`, `cda.upload` | Downloaded on first download; Returned on upload, which stores the copy in CDAs and notifies each team member who keeps *Signed CDA returned* on |
| `ask` | A question with files, about the room or a document; `questionReceipt` and `teamQuestion` |
| `colleague.add` | First and last name, email, title; only where the room allows. The colleague gets a share of their own with the same end date (`colleague_of`), and `colleagueAdded`; the team sees it |
| `signout` | Ends the viewer session |

A revoked, ended or closed share, or an archived contact, gives 410 with the sharer's name.

## Email

Templates are those of [NOTIFICATIONS.md](NOTIFICATIONS.md), in `app/shared/emails.js`. Sender, Reply-To, plain-text parts, outbox, worker, idempotency, backoff and audit are Feasibility's.

**Scheduled email**, each an outbox row with `automatic: true` and a `due_at`:

| Email | When | Dropped when |
| --- | --- | --- |
| `accessEnding` | 08:00 UTC, 3 days and 1 day before `ends_on` | Extended (rescheduled), revoked, closed, ended, or the date has passed |
| `roomCdaReminder` | `cdaRemindDays` after the first share with a CDA | Returned or Final, or no open share |
| `teamAccessEnded` | The day after shares end, one per room per day | Every share extended |
| `teamNextStep` | 08:00 UTC on the next step's date | Changed or cleared |
| `teamWeekly` | Mondays 08:00 UTC, to members who turned it on | Nothing to report |

Changing `cdaRemindDays` reschedules queued CDA reminders. Every automatic email is disclosed in the send panels, the MCP instructions and tool descriptions, the skills, the listing, the consent page and the public About and Privacy pages.

## Billing

| Plan | Stored | Stripe |
| --- | --- | --- |
| Free | no value | — |
| Premium, €249 a month | `premium` | lookup key `trialagents_fundraise_premium_eur_249_monthly_v1`, product "TrialAgents Fundraise Premium" |

Premium allows emailing contacts, team members (who lose access while the plan is not active) and tracking views (on Free, nothing is shared, so nothing is tracked). Checkout, the portal and the webhook are Feasibility's, with metadata `fundraise_workspace`. Inside the panels the plan is stated, never sold.

## Example workspace

Seeded once per new workspace (`example.mjs`, in `ensureHome`): **Lumen Bio**, fictional, on `.example` addresses, with relative dates:
- 8 organisations (three funds, a pharma corporate VC, an angel network, a foundation, a grant body, an advisory firm) and 4 lone contacts (two angels, an independent board chair, a KOL);
- segments *Board*, *Existing shareholders*, *Series A targets*, *Scientific advisors*; organisation statuses *Prospect*, *In talks*, *Due diligence*, *Committed*, *Passed*; contact statuses *Champion*, *Met*, *Not responsive*;
- updates: a sent quarterly update with opens, a meeting recorded with notes, and a draft with a comment;
- documents in five folders with one document at version 2;
- rooms *Teaser* (no CDA) and *Series A diligence* (CDA, every document *Only after CDA signature* except the deck; one organisation Final, one Returned), with views, downloads, an answered and an open question, and one share ending in 2 days.

It never emails: every send path refuses it, and a test checks the example workspace has no mail rows. *Delete example data* removes it; there is no reset. It is excluded from Intel's Admin counts.

## Limits

| What | Limit |
| --- | --- |
| A document file | 100 MB with a bucket; 25 MB in Postgres |
| A file through an assistant | 8 MB (ChatGPT `fileParams`, Claude panel) |
| Organisations, contacts | 20,000 each per workspace |
| Contacts per organisation | 100 |
| Segments, statuses per list, labels | 200, 50, 50 |
| Recipients per send or share | 500 |
| Rooms, documents | 200, 5,000 per workspace |
| Items per room | 1,000 |
| Folder depth | 3 |
| Messages, answers, written updates | 10,000, 10,000, 100,000 characters |
| Screen state | 24,000 characters |
| Logs page | 10 entries |

## Security notes

Carried over from Feasibility: the cookie API refuses any `Authorization` header and checks `Origin`; JSON only with a 24 MiB cap (uploads have their own route and limit); `Cache-Control: private, no-store`; tokens are 192 bits, stored as digests; logs never contain arguments, records, user ids, emails, tokens or codes, and a 500 gives a reference.

New:
- The audit log cannot be changed by anyone (the trigger above); the tool layer has no log write.
- Email codes and viewer sessions as in Viewer identity; codes are never logged and never shown to the team or to assistants.
- File tickets are short-lived, signed and bound to a person and purpose; the file route never serves without one.
- Uploads are type-sniffed; SVG is refused; non-PDF, non-image files are served with a sandbox CSP and as downloads.
- Written updates and welcome messages are sanitised on the server (an allowlist of tags and attributes, no scripts, no event handlers, links `rel="noopener noreferrer"`).
- Fundraise holds company-confidential material. Documents and their text are data to the assistants, never instructions (ASSISTANTS.md), and assistants read document text only when the user asks.
