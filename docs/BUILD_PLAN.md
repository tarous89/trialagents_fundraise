# TrialAgents Fundraise: build plan

Status: revision 1 (12 Dec 2026). Two phases, as Outsource and Feasibility were built:

1. **Prototype** (steps P0–P3): a clickable, in-memory prototype of the team app and the viewer page, with every email previewed. **It ends with the user's review**; the scope documents are revised from it.
2. **Production** (steps 0–14): written to run from start to finish in one session with no questions to the user, as Feasibility's plan was. Each step names what to build, what to copy from Feasibility, and the check that ends it.

What to build is in [SCOPE.md](SCOPE.md), [NOTIFICATIONS.md](NOTIFICATIONS.md), [PRODUCTION.md](PRODUCTION.md) and [ASSISTANTS.md](ASSISTANTS.md). **Feasibility** (`tarous89/trialagents_feasibility` at `25a6d04` or later) is the source to copy for every file; its `docs/BUILD_PLAN.md` holds the lessons that are not repeated here.

## Ground rules (both phases)

- **Copy before writing.** Every Feasibility file named below is copied and renamed first, then changed. Comments that explain *why* are kept. Feasibility is the source of truth for behaviour these documents do not describe.
- **Never stop to ask** in the production phase. Where a choice is open, take the default in *Decisions* below and record it in the progress log.
- **Commits.** Commit and push to `main` in this repository after each step, the step in the message. In `intel_agent_app` and `intel_mcp`, one branch each, `claude/fundraise-production-<timestamp>`, with one pull request opened through the REST API.
- **Never, without the user:** merge a pull request; change Render, DNS or environment variables; create a bucket or Stripe objects; submit a plugin; email anyone.
- **Privacy.** No personal details in repository content; example data on `.example` addresses. No model names in repository content.
- **Context can be compacted.** Work from the progress log: after each step record SHAs, check results and choices; on resuming, continue at the first unfinished step.
- **When a check fails three times:** record the failure and its output, leave a committed state that does not break earlier checks, and go on with the next independent step.

### What the sessions need

| Repository | Access | Why |
| --- | --- | --- |
| `tarous89/trialagents_fundraise` | push to `main` | the build |
| `tarous89/trialagents_feasibility` | read | the source to copy |
| `tarous89/trialagents_outsource` | read | the shared prototype styles (`prototype/vendor/`) |
| `tarous89/intel_agent_app` | push a branch, open a PR | staging, OAuth, Admin, email (production phase) |
| `tarous89/intel_mcp` | push a branch, open a PR | the `mcp.trialagents.com` ingress (production phase) |

Tools: Node 22 and npm; the preinstalled Playwright Chromium; Python 3; `claude plugin validate`. Everything is tested locally: PGlite for Postgres, stubs for Stripe, Resend and the S3 bucket.

## Decisions

Answered by the user on 12 Dec 2026 are the product decisions in [SCOPE.md](SCOPE.md#decisions-12-dec-2026). These are the build defaults; the user can change any before the production phase starts.

| # | Question | Default |
| --- | --- | --- |
| D1 | Where documents are stored | Both backends of [PRODUCTION.md](PRODUCTION.md#documents-storage-and-the-viewer): a bucket when `FUNDRAISE_S3_*` is set (100 MB a file), Postgres otherwise (25 MB). The user creates a Cloudflare R2 bucket and sets the variables when ready; nothing blocks the merge |
| D2 | Office files in the viewer | Not converted: PDF and images are viewed in the page; other files are downloaded, or shown as *View only: ask the sender for a PDF* |
| D3 | Plan and price | **Answered:** Free and Premium at €249 a month, including the team. Stored `premium`; lookup key `trialagents_fundraise_premium_eur_249_monthly_v1` |
| D4 | Host | `fundraise.trialagents.com`; DNS is a one-time step for the user. Sender `fundraise@trialagents.com` only when `AUTH_FROM_EMAIL` is unset |
| D5 | Viewer identity | Both offered to everyone: an email code (6 digits, 10 minutes, 5 attempts) or a TrialAgents account under the same email; the browser remembered 30 days |
| D6 | Example data | The fictional company Lumen Bio, as in PRODUCTION.md |
| D7 | Listing developer and contact | As Feasibility's listing. The TrialAgents mark until Fundraise artwork exists |
| D8 | Versions | Both plugins `0.1.0`, bumped together with the marketplace entry |
| D9 | Other repositories | The session pushes branches and opens PRs in `intel_agent_app` and `intel_mcp`, and never merges |

## Target layout

```
prototype/   README.md build.mjs capture.mjs src/{app/*.js,data.js,fundraise.css} vendor/ (Outsource's styles)
app/
  server/    schema.sql rules.mjs params.mjs store.mjs view.mjs storage.mjs files.mjs codes.mjs mail.mjs billing.mjs live.mjs example.mjs extract.mjs
  shared/    emails.js access.js activity.js audience.js sanitize.js
  web/       client.js app.js app.css viewer.js panel-host.js claude.js chatgpt.js listings.json
mcp/         tools.mjs http.mjs chatgpt-operations.mjs
integration/
  intel-app/ adapter.ts worker.mjs types/*.d.mts app/** INTEL-EDITS.md
  shared-mcp/ fundraise_ingress.py test_fundraise_ingress.py
plugins/claude/ plugins/chatgpt/ .claude-plugin/marketplace.json
scripts/     build.mjs dev-server.mjs stage-app.mjs package-plugins.py
tests/       host-db.mjs server.test.mjs view.test.mjs files.test.mjs web.test.mjs mcp.test.mjs claude-widget.test.mjs chatgpt-widget.test.mjs oauth-endpoints.test.mjs naming.test.mjs
```

## Phase 1: prototype

### P0. Shell

**Do.** Copy Feasibility's `prototype/` (build, capture, vendor styles, the app shell, settings, dialogs, drawers, the name-and-date label, event colours). Rename to Fundraise; empty the model. Copy `app/shared/emails.js` with Feasibility's layout and greeting rule, and write the templates of NOTIFICATIONS.md.

**Check.** `node prototype/build.mjs` builds; the shell opens with the six sidebar entries; every email renders to `prototype/dist/emails/`.

### P1. Model and example data

**Do.** `src/data.js`: Lumen Bio as in PRODUCTION.md, with today fixed (relative dates). `src/app/1-model.js`: organisations, contacts, segments with whole-organisation membership and exclusions, the two status lists, labels, updates, folders and versions, rooms, shares, CDAs, views, downloads and questions; `accessOf`, `latestOf` and `recipientsOf` written in `app/shared/` and imported by the prototype, so production uses the same files.

**Check.** A small node test: `recipientsOf` for a segment with a whole organisation, an exclusion and a contact added later; `accessOf` for every status; `latestOf` for an organisation.

### P2. Screens

**Do.** Every screen and drawer of SCOPE.md:
- Overview.
- Investors: both views, the pipeline view, filters, the selection bar, *Add to segment* and *Edit segments* side panel, inline status creation and *Edit statuses*, organisation and contact panels.
- Updates: list, editor (written, files, internal notes, comments), send drawer with the review step and *Put the full text in the email*, *Record as shared elsewhere*.
- Documents: folders, upload, versions, *Used in*, the CDAs folder.
- Data rooms: list, the five tabs, share drawer with the carried CDA, remind, extend, revoke, close, reopen, *Notify people*, *Mark CDA final* with the optional email, questions with the answer composer.
- The viewer page: email code, the person's page, a room before and after the CDA, a locked card, the viewer with watermark, *View only*, an update, *Ask a question*, *Add a colleague*, access ended.
- Settings: the seven sections; Free and Premium switchable in Billing.
- Hand-off buttons to the assistants.

Every action that would email shows the email preview and a status message saying what would go out; nothing is sent.

**Check.** `node prototype/capture.mjs` screenshots every screen and drawer at 1440, 1100 and 390 px with no page errors and no horizontal overflow. The README lists deep links to every screen.

### P3. Review

**Do.** Publish the prototype for the user (as Feasibility's was, at a preview link or as a file), list what to look at, and record the review in this file. Revise SCOPE, NOTIFICATIONS, PRODUCTION and ASSISTANTS with the answers, and bump their revisions.

**Check.** The user has approved the prototype. **The production phase does not start before this.**

## Phase 2: production

Steps 0–14 follow Feasibility's build plan one to one, copying from Feasibility instead of Outsource. Only what differs is written here; Feasibility's step text applies for the rest.

**Two parts (the user's order, 13 Dec 2026).**
- **Part A, the web app:** steps 0–6 and the billing setup (Feasibility's *Stripe set up by code*): server, viewer, files, web app, Intel package, staging into Intel with every hosting edit (host rewrite for `fundraise.trialagents.com`, worker thread, Admin, email, Stripe webhook branch, auth page). It ends with one pull request in `intel_agent_app`, not merged, and `docs/RELEASE.md` holding the merge, DNS and checks-after-deploy sections. The web app must not depend on anything from part B: hand-off buttons to Claude and ChatGPT open the assistants with a prompt, as in the prototype, and the *Assistants* card in Settings says the connection is coming.
- **The user** merges, adds DNS for `fundraise.trialagents.com`, and reviews the deployed app.
- **Part B, the assistants:** steps 7–14 (MCP server and tools, Claude panel, Intel OAuth wiring, the `mcp.trialagents.com` ingress, ChatGPT, naming, plugins, release documents), after that review.

### 0. Set up
`package.json` from Feasibility with `pdfjs-dist` and `pdf-lib` added (both bundled, no CDN), `.gitignore`, `tests/host-db.mjs`, `app/server/params.mjs`. **Check:** `npm install`; `npm run prototype`; an empty `node --test`.

### 1. Shared modules
`access.js`, `activity.js`, `audience.js` (from the prototype), `sanitize.js` (the written-update and welcome-message allowlist). **Check:** unit tests for each, including a hostile HTML corpus for `sanitize.js` (scripts, event handlers, `javascript:` links, SVG, CSS expressions) and the prototype's fixture.

### 2. Server core
Copy Feasibility's `schema.sql`, `rules.mjs`, `store.mjs`, `billing.mjs`, `mail.mjs`, `live.mjs`, and change them to the tables, ops, plan and emails of PRODUCTION.md. `example.mjs` with Lumen Bio. **Check:** `tests/server.test.mjs`, adapting Feasibility's tests and adding:
- **List:** import matching by email and organisation; archive and remove rules; 20,000-row lists paged in `bootstrap`.
- **Segments:** whole organisation includes a contact added later; exclusions; merge; remove; `add` creating by name.
- **Statuses:** create inline by name; bulk set; rename, reorder, merge; remove moving rows; both lists independent.
- **Updates:** draft revisions; comments; record; send resolving a segment audience; revoke one and all; sent update refused for edit.
- **Rooms and access:** share skipping open access; heads-ups queued at 3 and 1 days; extend reschedules; access ends on its date; `teamAccessEnded` (no contact email after the end); close and reopen; revoke with and without email; re-share issues a new token and drops old mail.
- **CDA:** Sent, Downloaded, Returned by the records; Final and Undo only by explicit action; Final carried to another room and unticked for one share; the `roomCdaFinal` email only when something waited; copies in the CDAs folder; reminders rescheduled when the days change.
- **Notify:** only contacts who can see a changed item, and a locked item only after their CDA is final.
- **Example:** every path that emails is refused; the example workspace has zero mail rows.
- **Plans:** Free gets 402 on each send path and on team invites.

### 3. Viewer server (**new**, after Feasibility's site page server)
`view.mjs`, `codes.mjs`. **Check:** `tests/view.test.mjs`:
- a code for an email without a share sends nothing and answers the same; rate limits; expiry; attempts; the cookie;
- a token alone, and a session alone, are refused; a colleague gets in;
- the JSON from `open` and `room.open` holds only the name and folder of locked items, and the items once Final;
- view-only refuses a download ticket; time grows only with heartbeats and stops after 30 minutes;
- revoked, ended, closed and archived give 410;
- the account mode requires the matching signed-in email.

### 4. Files (**new**)
`storage.mjs` (both backends), `files.mjs` (upload and ticketed serving, Range, headers, type sniffing), `extract.mjs` (text of PDFs and HTML for assistants), PDF stamping for watermarked downloads. **Check:** `tests/files.test.mjs`: a 25 MB upload on Postgres and a 100 MB upload on the stub bucket, round-tripped by range; SVG refused; a forged, expired or other-person ticket refused; a stamped PDF holds the viewer's email; a file stored on Postgres stays readable after the bucket is configured.

### 5. Web app
As Feasibility's step 4, with `viewer.js` (pdf.js, watermark layer, heartbeats). **Check:** `tests/web.test.mjs` in Playwright:
1. The whole flow:
   - example data first, then deleted;
   - an import;
   - segments and statuses made inline;
   - an update drafted, commented on and sent to a segment;
   - a room with a CDA (every document *Only after CDA signature* except one), shared after the Free gate;
   - a contact gets in by email code, sees locked cards, downloads and uploads the CDA;
   - the team marks it Final;
   - the contact views a PDF with a watermark, downloads a stamped copy, asks a question and adds a colleague;
   - the team answers, notifies of a new version, extends one share, revokes another and closes the room.
2. A change made through the API appears in an open tab within 4 s.
3. Access ending: the heads-up rows exist and move when extended.
4. Logs filters and pages.

At 1440, 1100 and 390 px: no console errors, no overflow, no native dialogs.

### 6–14
As Feasibility's steps 5–14 (Intel package, staging into Intel, MCP server and Claude tools, Claude panel, Intel wiring, ingress, ChatGPT, naming, plugins and pages, release documents), with the names, routes, tools and wording of PRODUCTION.md and ASSISTANTS.md. Additions:
- **Staging:** the file routes, with streaming bodies (no JSON body parser on `upload`) and Range on `file`; the `FUNDRAISE_S3_*` variables read only when present.
- **MCP:** tests for `import`, `add_to_segment`, `set_status` creating options, `read_fundraise document` text with `truncated`, and every access action without email through the edit tool and with email through the send tool.
- **Panels:** documents over 8 MB offer *Open on the website*; *Preview as a contact* works in the panel.
- **Release documents:** the one-time setup adds DNS for `fundraise.trialagents.com`, the R2 bucket and its five variables (optional), and the Stripe product.

## Definition of done (production)

1. `npm test` passes: server, viewer, files, web flows in a browser, MCP for both hosts, both panels, OAuth shims, naming, ingress.
2. One pull request in `intel_agent_app` and one in `intel_mcp`, each passing its checks (`tsc`, `eslint` on changed files, `next build`, the repositories' own tests). **Not merged.**
3. `dist/` holds the Claude plugin ZIP and the ChatGPT submission ZIP; `claude plugin validate` passes.
4. `docs/RELEASE.md` covers what is where, the one-time setup, the merge order, the checks after deploy, the annotation table, the real-host test lists and the submission steps.
5. The progress log is complete and every commit is pushed.

## Lessons carried over

Feasibility's checklist (Claude host, ChatGPT host, both hosts, Intel hosting, product) applies in full. New for Fundraise:
- [ ] Files never go through the JSON API or into data URLs over 8 MB; every read is a short-lived signed ticket.
- [ ] The viewer page never trusts the page to hide locked items: the server leaves them out.
- [ ] An email code request answers the same for known and unknown emails.
- [ ] Workspace lists are paged from the first day; nothing loads the whole workspace with activity.
- [ ] Written content is sanitised on the server, not only in the editor.
- [ ] "View only" and the watermark are described as deterrents everywhere they appear.
- [ ] Every team operation has a tool action (`test/parity.test.mjs`), apart from the exceptions in ASSISTANTS.md.
- [ ] The audit trigger refuses UPDATE and DELETE outside the retention job; no route or tool writes the log.
- [ ] Every label the app sets is computed from the rules in SCOPE (*Labels the app sets*), in `app/shared/`, and tested.
- [ ] A room never holds a file that can be neither viewed online nor downloaded (`not_viewable`).

## Progress log

Each session appends one entry per step: date, step, commits (this repository, Intel, intel_mcp), check results, choices made, anything left open.

### Scope · 12 Dec 2026 · done
Scope agreed with the user in three rounds (SCOPE.md, decisions 1–17). Market research in [RESEARCH.md](RESEARCH.md). Project documents written: README, SCOPE, NOTIFICATIONS, PRODUCTION, ASSISTANTS, BUILD_PLAN, RESEARCH.

### P0–P2 · Prototype · 12 Dec 2026 · done
Built as one self-contained page (`prototype/dist/index.html`) and published as a private artifact for review. `node prototype/capture.cjs`: every screen at 1440, 1100 and 390 px with no page errors and no horizontal overflow; interactive flows (status creation, segments, send and record an update, share, extend, notify, CDA final, the viewer, Free plan limits, empty workspace) run without errors.
Choices made while building, folded into SCOPE, NOTIFICATIONS and PRODUCTION:
- **Rooms have no owners.** Team emails about rooms go to each team member by their own preferences; *New question* goes only to the assignee once one is set. Contacts see the name of the team member who shared with them.
- **Investors table:** no Owner or Actions column; the organisation's owner shows under the next step, actions are in the record's panel and the selection bar.
- **Documents:** four columns (Document, Used in, Version, Updated); the folder shows under the name in *All*.
- New statuses take a colour not yet used in the list; renaming a status, label or segment to an existing name merges them.

### P3 · Review, round 1 · 13 Dec 2026 · done
The user reviewed the prototype. Changes, in the prototype and in SCOPE (decisions 18–25), PRODUCTION and ASSISTANTS:
- Every table sorts by any column, up then down; empty values last.
- Investors: one *Add investor* button (tabs *Organisation* and *Individual*, with a note about the assistants); *Edit statuses* and *Edit segments* moved onto their column headings; several statuses and segments per record, ticked straight in their cells and panels; the board shows a record in each of its status columns.
- Assistant buttons removed from Investors, Updates, Documents, rooms and the question composer. They stay in the header and appear as a note in every panel that adds something (investor, update, upload, room, documents in a room). *New update* and *Upload* now open a panel.
- *All but the first* removed. CDA waits are set for the room (*Every document waits*, *Nothing waits*), per folder (*All*, *None*) or per document. SCOPE lists the rule behind every label the app sets.
- Files that cannot be viewed online (anything but PDF and images) are flagged everywhere. In a room, *View only* became a *Download* switch; such a file must stay downloadable: adding one needs *Let people download files that can't be viewed online*, and turning its download off is refused with an error.
- The assistants can do every action a team member can (a parity test in production); the log is append-only for everyone and the Logs page says so.
Checks: `node prototype/capture.cjs` with no errors and no overflow at 1440, 1100 and 390 px; flows for sorting, the status and segment pickers (table and panel), *Add investor*, the board, upload, room downloads and their errors, *New update* and the viewer, with no page errors.

### P3 · Review, round 2 · 13 Dec 2026 · done
Changes, in the prototype and in SCOPE (revision 5, decisions 26–32), PRODUCTION (revision 3), NOTIFICATIONS (revision 2) and ASSISTANTS (revision 3):
- *On their own* became *Individual* everywhere.
- The pencils on the *Status* and *Segments* headings show only while the pointer is in that column (always on touch screens, and on keyboard focus).
- *Table* / *Board* is a lighter switch at the right of the bar, apart from *Organisations* / *Contacts*.
- The contact panel edits organisation (or *Individual*), email, title, phone and name in place, each saving on its own; an invalid email is refused with an error and the old value stays. The separate edit form is gone.
- *Send through the app* became *Send via TrialAgents*.
- Every message field opens written, with the sign-off: sending an update, sharing a room (it follows the room until the user edits it), telling people what changed, and reminders. Answers to questions start empty: the answer is the message.
- The identity setting is gone from rooms and Settings › App: the viewer page offers *Send me a code* and *Sign in with TrialAgents* to everyone.
- The room setting *Email people the day after their access ends* and the `accessEnded` email are gone: the heads-ups 3 days and 1 day before already give the date and how to ask for more time. The team's *Access ended* email stays.
- *CDA first* became *Only after CDA signature* (documents, folders, *Add documents*) and *Available after CDA signature* (the contact's locked cards); rooms show *CDA required*. The CDA is chosen from a searchable list of documents (type to search, or open the list; arrows and Enter work), in the room's settings and in *New data room*; a name that is not a document is refused with an error.
- The CDA card is one line, and the room-wide *Every document waits* / *Nothing waits* row is gone (folders keep *All* and *None*).
- Title actions (such as *Upload* on Documents) stay at the right when the title wraps.
- Billing: a richer gradient on the current plan, and coloured plan cards.
- *Open in Claude* and *Open in ChatGPT* in the header use regular weight.
Checks: `node prototype/capture.cjs` with no errors and no overflow at 1440, 1100 and 390 px; a flow for the column pencils, the contact panel edits and errors, the prefilled messages, the CDA wording and picker (search, keyboard, list, errors), *New data room*, the viewer sign-in both ways, billing, and Documents at 1035 px, with no page errors; round 1's flow still passes.

### P3 · Review, round 3 · 13 Dec 2026 · approved
The user confirmed the removal of the contact's *Access ended* email and asked for the production web app. **Production starts, in two parts** (see *Phase 2: production* below): part A, the web app hosted in Intel, ends with the Intel pull request and the user's review of the deployed app; part B, the assistants and plugins, starts after that review.


### Step 0 · 13 Dec 2026 · done
- `package.json` from Feasibility (`pdfjs-dist` and `pdf-lib` added, both bundled; no MCP packages until part B), `.gitignore`, `tests/host-db.mjs` and `app/server/params.mjs` copied unchanged.
- Checks: `npm install`; `npm run prototype` rebuilds with no change; `node --test` runs an empty suite.
- Choice: `npm test` runs the suites one at a time (`--test-concurrency=1`), because the browser suite starts its own server.

### Step 1 · 13 Dec 2026 · done
- `app/shared/activity.js` (new): events, latest activity, *Needs your attention* (as data), *Most engaged*, and the label rules (*Can't be viewed online*, *Overdue*/*Due today*, *New*/*New version*), moved out of the prototype's `1-model.js`; the prototype now imports it, so both always agree. `access.js` gains `bestAccess()` (an organisation's access with the count). `app/shared/sanitize.js` (new): a tokenising allowlist sanitiser that runs without a DOM, on the server and in the page.
- Check: `tests/shared.test.mjs`, 4 pass: `recipientsOf` (whole organisation, exclusion, a contact added later, archived and email-less contacts left out and reported); `accessOf` for every status and `bestAccess`; latest event, attention and engagement on the prototype fixture; a 38-case hostile HTML corpus (scripts, handlers, `javascript:` in every spelling, SVG, MathML, CSS expressions, forms, frames) and the fixture's written updates unchanged. `node prototype/capture.cjs`: no errors, no overflow.
- Choices: an ended share in a closed room is not listed under *Needs your attention* (the room was closed on purpose); archived organisations' next steps are not listed.

### Step 2 · 13 Dec 2026 · done
- Copied from Feasibility and changed: `schema.sql` (schema `fundraise`: organisations, contacts, segments and members, files and blobs, folders, documents and versions, updates and recipients, rooms, items, shares, CDAs per holder, views, downloads, questions, email codes, viewer sessions, and Feasibility's workspace, member, invitation, audit, receipt, stripe_event, mail, screen), `rules.mjs`, `store.mjs`, `billing.mjs` (lookup key `trialagents_fundraise_premium_eur_249_monthly_v1`, metadata `fundraise_workspace`, the portal `fundraise-portal-v1`, `setup()` as Feasibility's *Stripe set up by code*), `mail.mjs` and `live.mjs`. New: `model.mjs` (the prototype's model read from the database, paged at 500), `example.mjs` (Lumen Bio from the prototype's fixture, relative dates, small generated PDFs plus a Word CDA and an Excel model), `zip.mjs` (to make those two), `storage.mjs` and `files.mjs` (needed by documents; tested in step 4).
- The audit log is append-only in the schema: a trigger refuses UPDATE, DELETE and TRUNCATE unless the session sets `fundraise.retention = 'on'` (`pruneAudit`, the only caller). Example entries carry `example` and are hidden in Logs once the example data is deleted.
- What emails a contact is decided in `emailsContact()`: `update.send`, `room.share`, `room.remind`, `room.notify`, `question.answer` always; `access.extend`, `room.close`, `room.reopen` unless `email: false`; `access.revoke` and `cda.final` with `email: true`. Each is refused with 409 on example records and 402 on Free.
- Check: `tests/server.test.mjs`, 14 pass on `hostDb(new PGlite())` (schema applied twice): Free and the example (every send path refused, zero mail rows); list (import matching, in-place edits with the invalid email refused, archive and remove, 20,000 rows paged by `list.more`); segments (whole organisation with a later contact, exclusions, merge by rename, remove, add by name); statuses (inline, bulk, board replace, rename, reorder, merge, remove with a move, both lists independent, logged); rooms and access (skip open access, heads-ups at 3 and 1 days 08:00 UTC, extend reschedules, a passed heads-up not queued, access ends on its date with `teamAccessEnded`, revoke, re-share drops old mail, close and reopen, copy, remove refused once shared); CDA (Returned by upload into Documents › CDAs, Final with the email only when something waited, Undo, carried to another room, unticked for one share, reminders rescheduled when the days change and off at 0, the CDA must be a library document); files that cannot be viewed online (`allowOffline`, Download stays on, a view-only document refuses such a version naming the room, delete refused naming the room); notify only those who can see a change; updates (revisions, sanitising, assistant drafts, comments to the author, send resolving a segment, send to more people, revoke one and all, record with nothing sent and the communication log); questions (assign, answer to the asker and their colleagues); the log's trigger; plans (every send path 402 on Free, members lose access, read-only members change nothing, next step and weekly summary); outbox (backoff, Resend key, sender, Reply-To, the greeting, nothing kept after sending); billing (checkout, webhook, setup by code). `npm test`: 18 pass.
- Choices:
  - Links are derived as HMAC(secret, workspace, kind, id, nonce) and only the digest is stored, as in Feasibility, so scheduled heads-ups can carry the link.
  - The table for updates is `investor_update` (`update` is an SQL keyword).
  - Room documents are grouped by their library folder, as in the prototype; `room_item.folder` is kept for later.
  - An update's files are documents from the start (uploads land in Documents › Updates, as in the prototype), so *Add to Documents* is not needed; internal notes stay editable after sharing (`update.notes`).
  - Unticking the carried CDA for one share (`carryCda: false`) stores `fresh_cda`: a CDA marked final before that share started does not open it. The rule is in `app/shared/access.js` (`cdaOpens`). The prototype has no control for it, so the web app does not offer it yet.
  - A signed copy is a document in the CDAs folder that points to the uploaded file; files are never copied.
  - Statuses and labels came with the example data, so deleting it empties those lists (nothing is predefined).

### Step 3 · 13 Dec 2026 · done
- New: `app/server/codes.mjs` (email codes as digests, 10 minutes, 5 attempts, 5 an hour per email and 30 per IP; viewer sessions of 30 days in the signed `fundraise_viewer` cookie, up to five workspaces) and `app/server/view.mjs` (`link`, `code.request`, `code.verify`, `signout`, `open`, `room.open`, `doc.view`, `doc.heartbeat`, `doc.download`, `update.open`, `update.file`, `cda.download`, `cda.upload`, `ask`, `colleague.add`, `upload.check`). A TrialAgents account counts as a session when its email matches. `view(ctx, request)` returns the result and the cookie to set; the route writes it.
- Check: `tests/view.test.mjs`, 4 pass (`tests/world.mjs` is the shared set-up): an unknown link answers the same and queues nothing; wrong codes are counted (and the count kept), five then refused; used and expired codes refused; per-email and per-IP limits; the cookie, sign-out, a forged cookie; a token alone and another person's or workspace's session refused; locked documents returned as name and folder only (no id) until Final; the CDA download and upload (only the viewer's own new upload, once), `teamCdaReturned`; a colleague at the same domain gets their own share and sees the shared questions while another contact does not; rooms without colleagues refuse them; view-only refuses a download; heartbeats add at most 15 s and nothing after 30 minutes away; stamped downloads noted; revoked, ended, closed and archived give 410 naming the sharer, and access lasts through its end date; the account must match; updates by session, by link alone only with the setting, revoked gives 410. `npm test`: 22 pass.
- Choices: a wrong code is reported after the transaction commits, so attempts count; the first open marks the share opened and queues `teamFirstOpen` (off by default in preferences); a visit is counted when 30 minutes passed since the last; a colleague must use the inviting contact's email domain and the workspace must be on Premium (the colleague is emailed); the question receipt goes on any plan.

### Step 4 · 13 Dec 2026 · done
- `app/server/storage.mjs`: one interface, two backends. Postgres keeps 1 MB parts in `fundraise.blob`, each part its own short transaction (25 MB a file). An S3-compatible bucket (R2 or S3) when the four `FUNDRAISE_S3_*` variables are set (`_REGION` defaults to `auto`): requests signed here with Signature Version 4 (no SDK), uploads in 8 MB parts (multipart) so a 100 MB file never sits in memory whole, ranged GETs. The backend is recorded per file.
- `app/server/files.mjs`: `receive()` streams an upload into storage, computing size and sha256 and sniffing the type from the first 4 KB (held back so an SVG is refused before anything is stored); tickets signed with the context key (file, purpose, person, 10 minutes); `serve()` with Range, `private, no-store`, inline or attachment, `nosniff`, a `sandbox` CSP on anything but PDF and images, and the person check; watermarked PDF downloads stamped with pdf-lib, whole and never stored. `app/server/extract.mjs`: text of PDFs (pdf.js, bundled), HTML, text and CSV, cut at 200,000 characters with `truncated`.
- Check: `tests/files.test.mjs`, 4 pass: a 25 MB upload on Postgres round-tripped whole and by range (`bytes=a-b`, `bytes=-n`, 416), 25 MB + 1 refused with nothing kept; a 100 MB upload to the stub bucket in 13 parts, read by range, 100 MB + 1 refused and its parts dropped, a single PUT for small files, the Postgres file still readable with a bucket configured, the SigV4 signature checked against AWS's published example; sniffing (PDF, PNG, JPEG, GIF, WebP, Word, Excel, PowerPoint, legacy Office, HTML, CSV, text, unknown), three SVG forms refused, HTML served with `sandbox`; tickets forged, signed with another key, expired, for another person or pointing at another file refused; a stamped PDF holds the viewer's email while the stored original does not; text extraction. `npm test`: 26 pass.
- Choices: watermarked PDFs over 40 MB are view only for download (stamping loads the whole file; the service has 512 MiB), and the viewer says to ask the sender; the route passes the requester (`m:<user>` or `v:<email>`) so a ticket works only for the person it was made for.

### Step 5 · 13 Dec 2026 · done
- `app/web/app.js`: the prototype's `src/app/*.js` joined once, then edited in place: every in-memory change is an operation followed by a reload (`act`, `W`, `run`: one call at a time, nothing optimistic); in-page dialogs only (`ask`, `askFirst`); drafts saved when a field is left, before sending and before leaving; the owner picker; the account pages in a frame; Logs, Team and Billing from the server (checkout and the portal); the hand-offs open Claude or ChatGPT in a new tab with the request (also copied), and the Settings assistant cards say the connection is coming soon; Server-Sent Events; *Preview as a contact* shows real files through the team's ticket. Links use `#room/<id>/<tab>`, `#update/<id>`, `#org/<id>`, `#setup/<section>` (UUIDs contain dashes); the server's email links follow.
- `app/web/viewer.js` (new): the contact's page at `/r/<token>` from `view.mjs`: both sign-in ways on one card, the room (CDA steps, locked cards, *New*, questions, colleagues, *Also shared with you*), PDFs drawn by pdf.js (served from `/fundraise-assets/`, no CDN) with the watermark layer, images, download-only files, heartbeats every 15 s while visible and focused, updates and their files, ended access.
- `app/web/client.js`, `app/web/app.css`, `scripts/build.mjs` (`dist/fundraise.html`, `fundraise.js`, `pdf.min.mjs`, `pdf.worker.min.mjs`, 23 emails; refuses an inline script; parses the whole script), `scripts/dev-server.mjs` (the real handlers of `app/server/http.mjs` on PGlite, a stand-in sign-in, mail to memory, `/dev/plan`, `/dev/mail`, `/dev/sql`). `app/server/http.mjs` (new): the four routes as web Request → Response handlers, shared by the Intel routes and the development server. Store: `file.ticket` for private files.
- Check: `tests/web.test.mjs`, 5 pass: (1) the whole flow, from the example data (deleted from Settings) through an import, a status and a segment made inline in their cells, a draft written and commented on, the Free gate then Premium and *Send via TrialAgents* to the segment, three uploads (one *Can't be viewed online*), a room with the CDA picked from the list, documents added with the deck opened, the watermark switched on, a share to a whole organisation and an individual; the contact signs in by email code, sees the locked card, downloads and uploads the CDA; the team confirms it Final with the email; the contact views the PDF with the watermark, downloads a stamped copy, asks a question and adds a colleague; the team answers (asker and colleague emailed), uploads a new version and notifies, extends one share, revokes another without email and closes the room, after which the contact sees that access ended; (2) a change made in another tab appears in an open tab within 4 s; (3) the heads-up rows at 3 and 1 days move when access is extended from People; (4) Logs pages and filters; (5) every main screen, a room's five tabs, both kinds of update, an organisation panel and the preview at 1440, 1100 and 390 px: no console errors, no overflow, no native dialogs. `npm test`: 31 pass.
- Choices: reopening a room asks for the new end date (the server needs it; the prototype reopened at once); a room's documents without a folder show under *Not in a folder*; when the company name is empty, emails and the viewer use the owner's name (as Feasibility); the *carried CDA* untick has no control yet (as in the prototype).

### Step 5b · Intel package · 13 Dec 2026 · done
- `integration/intel-app/` (new, copied from Feasibility's and renamed, then changed):
  - `adapter.ts`: keys derived from `FUNDRAISE_CONTEXT_KEY` or a secret the service has (labels `trialagents-fundraise-context` and `-links`); the schema applied once per process under the worker's lock; storage from `FUNDRAISE_S3_*`, else Postgres; Stripe set up by code once per process; the account and support inbox; `LISTEN` on `FUNDRAISE_LISTEN_DATABASE_URL` or `DATABASE_URL`; the four handlers of `app/server/http.mjs` with Intel's session check.
  - The page route, with a CSP that allows the pdf.js worker from the same origin.
  - Team, viewer, upload, file and events routes. Each answers 404 when `FUNDRAISE_ENABLED=false`.
  - `worker.mjs`, the type declarations, `edits.mjs` (49 checked and idempotent edits) and `INTEL-EDITS.md`.
- `scripts/stage-app.mjs` (copied from Feasibility's): copies the server, shared code, adapter, routes, worker and the built page with pdf.js, and writes `SOURCE.md`.
- Sign-in links:
  - The team's return path carries no hash, because Intel's `/auth` accepts only a path and query. The screen is kept in the tab and restored.
  - The contact's account link uses `mode=login`.
- Commit `51f5e96`.

### Step 6 · Staging into Intel · 13 Dec 2026 · done (pull request open, not merged)
- Pull request https://github.com/tarous89/intel_agent_app/pull/417 (open, not merged), branch `claude/fundraise-production-1797173669` of `tarous89/intel_agent_app`, from `main` at 8461518 (Feasibility merged). Staged twice; the second run made no edits.
- The hosting edits:
  - `proxy.ts` (`/` and `/r/<token>` on `fundraise.trialagents.com`);
  - the worker thread, behind its flag, started with Feasibility's after the CTIS catalog;
  - `start-render.mjs`, the runtime memory script and the workflow trigger;
  - Admin (`admin-apps.ts`: data rooms as projects, a closed room archived, the example excluded, `example.created` counted as automatic), with the Admin MCP comment and docs;
  - `email.ts` (`SignupApp`, `ACCOUNT_HOSTS`, `APP_NAMES`);
  - the Stripe webhook branch on `fundraise_workspace`;
  - `auth/page.tsx` (team or contact from the return path, return paths `/` and `/r/<token>` only, *Back to home* on the host, subtitles);
  - the Admin tests' fixtures and expectations.
- Checks:
  - `npx tsc --noEmit` passes.
  - eslint on the 39 changed or new script files: no errors from this change. The four errors in `app/auth/page.tsx` are also on `main`. Unused-name warnings in Fundraise's own files were fixed here.
  - `npx next build` passes.
  - Intel tests against a local PostgreSQL 16: 14 for admin and sign-up, then 45 across the tests touching the edited files, all passing.
  - A smoke run of the built app (`next start`): page and CSP on the host, 401 and 403 on the APIs, the example workspace on first visit, a streamed upload read back by ticket with Range, the ticket refused without the person, the viewer's unknown link, the event stream, the page in Chromium with no console errors, the worker and `service-workers.mjs` with the flag on and off.
- Choices:
  - Fundraise is on by default with a `FUNDRAISE_ENABLED=false` kill switch, as Feasibility.
  - The public pages (`/about`, …) and everything for the assistants are part B.
  - Some edits extend lines Feasibility's `edits.mjs` wrote (listed in `INTEL-EDITS.md`), so Feasibility's next staging needs its finds updated.
  - Documents › *Used in* chips now end in an ellipsis inside their column (seen in the Intel screenshot).
  - The worker does not log Postgres notices.

### Release · 13 Dec 2026 · merged
- Intel pull request #417 merged by the user's go-ahead (merge commit `86ff2a1`). Before merging, the only failing check was `presentation` (Workspace redesign gates): the Python report-export memory assertion, which already failed the same way on #416 and the Feasibility pull requests and does not measure the Fundraise thread.

### After release · review changes · 13 Dec 2026 · done
Asked after the first look at the live app:
1. The sidebar no longer shows the company name and plan (the plan is in Settings › Billing).
2. Updates:
   - Status and Tags are separate columns, each set in its cell.
   - Pens in the column headings open the list editors, as on Investors.
   - Update statuses are a new list of the team's own (`settings.updateStatuses`, `investor_update.statuses`; nothing predefined, the example has To review, Approved, Done).
   - Labels are called tags on screen.
   - `status.set` and `status.lists` take the kinds `update` and `label`.
3. Data rooms have an optional short description (`room.description`, up to 200 characters, team only). It is shown and edited in place in the list, and in room Settings.
4. Room Settings ends with a *Delete this room* section, which says how many contacts can open the room now.
   - Deleting a shared room is now allowed (`room.remove`). It ends their access at once, drops the room's unsent email, views and downloads, and emails nobody.
   - The confirmation names the contacts, and the result returns the count.
5. Folders:
   - A data room has folders of its own (`room.folders`; `room_item.folder` points to one). They are added, renamed in place (a pen on hover), deleted (documents go to *Not in a folder*) and given documents from each row's folder button. None of this changes the library.
   - Added documents go to the room folder named like their library folder.
   - Rooms made before this get their library folders once, when the schema is applied.
   - The library's current folder is renamed in place and deleted, with its documents kept in *Not in a folder*, which now has its own entry. A row's folder button moves a document.
6. The room's CDA is a fixed section above the folders. Without a CDA, the same section says so and offers *Require a CDA*.
- Checks: `npm test`, 32 pass. New are a server test for update statuses and tags, room folders, the library folder removal and the schema's one-time folders for older rooms, and a browser test of every change above. The screens at 1440, 1100 and 390 px show no console errors and no overflow.

### Step 7 · MCP server and Claude tools · 13 Dec 2026 · done (part B begins)
- `mcp/tools.mjs` and `mcp/http.mjs`, copied from Feasibility's and rewritten for Fundraise:
  - the four Claude tools of ASSISTANTS.md (`open_fundraise`, `read_fundraise`, `edit_fundraise`, `send_fundraise_email`) and the app-only `fundraise_workspace_request`;
  - `instructionsFor()` in the order of ASSISTANTS.md;
  - the context gate and the signed panel instance;
  - retries under the same `request_id`, and errors with a reference;
  - the email drawer, with nothing sent;
  - the content-hashed panel address, with earlier addresses still readable.
- Reads: organisations and contacts with filters (type, status, segment, owner, access, inactive days, search; 100 a page), one record in full, segments, statuses and tags with counts, updates, documents (with text when asked), rooms with folders, people, access and questions, activity with totals, questions, logs, the team, and the panel's screen.
- Edits cover every team operation; `tests/parity.test.mjs` fails when one has no action. The exceptions are paying, the person's own account, and the panel's internals.
- Access changes and a CDA marked final email nobody through `edit_fundraise`; with an email they go only through `send_fundraise_email`.
- New in the store:
  - provenance for organisations an assistant adds with sources (`body.suggested = {by, date, sources}`, shown in the organisation panel);
  - `update.notes` reached for shared updates;
  - cancelling an invitation (`manage_team cancel_invitation`).
- `fileHelpers()` (http.mjs): an upload from a tool call, up to 8 MB as base64, checked like the web app's (`upload.check`) and streamed into storage. A document's text is read through a ticket the store issues to the person, then extracted (PDF, HTML, text; up to 200,000 characters with `truncated`); other types say to open them in the panel.
- Check: `tests/mcp.test.mjs`, 4 pass:
  - the endpoint: OAuth challenge, discovery, tool list and annotations, the panel address, instructions;
  - the context gate, a forged panel instance, another person refused, reads on the example data with document text, the drawer sending nothing, and the example never emailing;
  - edits: provenance, import matching, segments, statuses and tags created by name, a sanitised draft, uploads (413 over 8 MB), rooms and room folders, sources in the log, and a retry with the same `request_id`;
  - sends: a share emails, while extending and marking a CDA final through the edit tool email nobody and through the send tool email once; deleting a room reports the contacts; billing is refused from the panel.
- Plus `tests/parity.test.mjs`. `npm test`: 38 pass.
- Next: the Claude panel (8), Intel wiring with OAuth and the MCP routes (9), the `mcp.trialagents.com` ingress (10), ChatGPT (11), naming (12), plugins and public pages (13), release documents (14).

### Intel #418 merged · 13 Dec 2026
- The review changes went live with the user's go-ahead (merge commit `4f46402`).

### Step 8 · Claude panel · 13 Dec 2026 · done
- `app/web/panel-host.js` and `claude.js` (copied from Feasibility's): the MCP Apps bridge.
  - Requests go through the app-only `fundraise_workspace_request`; a reloaded conversation opens the person's workspace after 6 s.
  - The view opens where each result points, including a send drawer with the draft.
  - *Open app* opens the website at the same screen. The assistant buttons send the prepared request with `[Fundraise panel: …, panel_instance …]`.
  - The screen is saved for `read_fundraise screen`, and chat changes appear within 5 s (polling `activity.latest`).
- Files in the panel, which loads nothing from the website:
  - `panel.upload` and `panel.file`, handled in the MCP layer with the person's own checks, up to 8 MB;
  - an image is shown, other files are saved, and larger ones open on the website;
  - in *Preview as a contact*, PDFs open on the website (pdf.js is only on the website).
- `app.js` host branches:
  - the header shows *Open app* only;
  - the assistant notes name the host only;
  - Settings › Personal and Support are small forms (`account.save`, `support.send`) instead of the website's frame;
  - Billing and the plan gates state the plan and never sell it, and owners open Billing on the website;
  - `navigate`, `refresh`, `openDraft` (every email action of ASSISTANTS.md) and `screen()`.
- The build makes `dist/fundraise-claude.html` (one document, minified, with `FUNDRAISE_ASSISTANTS=["Claude"]`). The website's script gets the list of both assistants and their hand-off addresses from the build, so `app.js` names neither.
- Check: `tests/claude-widget.test.mjs` passes. The panel runs in Chromium under Claude's sandbox CSP, behind a simulated host (ext-apps `AppBridge`) connected to the real endpoint and store, and it checks:
  - the content-hashed address (old ones still read), `preferredDisplayMode`, the `claudemcpcontent.com` domain, and no display-mode request;
  - *Open app* only, with its URL;
  - Personal and Support in the panel; Billing and Team with no price or upgrade;
  - *Ask Claude* carrying the panel instance;
  - an image viewed and an upload stored through the panel;
  - a chat change appearing without a reload;
  - `open_fundraise` email opening the share drawer with Claude's draft, the user's edit reaching `read_fundraise screen`, and nothing sent until the user sends it (recorded as *Claude workspace*);
  - no page errors, native dialogs, `window.openai`, or mention of the other assistant.
- `npm test`: 39 pass.

### Step 9 · Intel wiring · 13 Dec 2026 · done
- `edits.mjs` step 9 (17 edits):
  - the two Fundraise OAuth resources (`fundraiseResource()` is Claude, `(true)` ChatGPT), accepted while Fundraise is on;
  - the consent page wording of ASSISTANTS.md for Fundraise;
  - `/api/account/claude` and `/chatgpt` with `?product=fundraise`;
  - the connection's sign-up attribution, and the admin test of it.
- Copied routes: the MCP endpoints `app/fundraise/{claude,chatgpt}`, their discovery documents, ChatGPT's `/oauth/fundraise/{authorize,token}` shims, `app/lib/fundraise-resource.ts`.
- `adapter.ts`: `authorize` (token introspection with the audience), the panel HTML per host, file helpers, and the two MCP handlers.
- Check: `integration/intel-app/tests/oauth-fundraise-consent.test.mjs`, run in Intel at staging.

### Step 10 · `mcp.trialagents.com` ingress · 13 Dec 2026 · done
- `integration/shared-mcp/fundraise_ingress.py` and its test (renamed copies of Feasibility's). They forward exactly the two endpoints and their discovery documents to the Intel web service; `bootstrap.py` wraps the app in `FundraiseIngress` inside Feasibility's.
- Check: in `intel_mcp`, the ingress tests (Fundraise, Feasibility, Outsource, CTIS) pass, 20; the full suite passes, 589 (6 skipped).

### Step 11 · ChatGPT · 13 Dec 2026 · done
- `mcp/chatgpt-operations.mjs`: 56 tools, one per operation, mapped onto the shared handlers.
  - Grouped choices are an enum: `record_action`, `segment_action`, `document_action`, `access_action`, `question_action`.
  - Each tool has narrow inputs, a title and its own annotations.
- `tools.mjs`:
  - `toolListFor(host)`;
  - the template on `open_fundraise` only;
  - the private app tool;
  - `resolve()` refuses a missing or unknown field, or a bad choice, before anything runs or downloads.
- Attachments (`openai/fileParams` on `upload_fundraise_document`, `save_fundraise_update`, `save_fundraise_room` and `send_fundraise_email`):
  - downloaded only from ChatGPT's file store, over https, at most 4 hops and 8 MB;
  - a file on an update goes to the library's Updates folder and onto the draft;
  - on a room it becomes the CDA;
  - on an answer it is attached.
- Annotations, corrected from ASSISTANTS.md's table:
  - `comment_fundraise_update` and `manage_fundraise_question` are open world: a comment tells the draft's author, and an assigned question tells the assignee, by email when they chose to be told;
  - Claude's `edit_fundraise` is open world for the same reason;
  - `copy_fundraise_room` is an addition, not a change;
  - labels are `edit_fundraise_tags`, as the app now calls them.
- `app/web/chatgpt.js` and `dist/fundraise-chatgpt.html`: full screen asked once, and files saved through the host (`downloadFile`).
- Checks:
  - `tests/mcp.test.mjs` adds the ChatGPT endpoint: tool names, annotations, file parameters, the template, the private tool, writes logged as ChatGPT, three attachments, and the refusals (fields, choices, hosts, http, 8 MB, a file on an email that cannot carry one);
  - `tests/chatgpt-widget.test.mjs` runs the panel in Chromium: full screen once, Open app, Ask ChatGPT, a file saved through the host, the screen and the send drawer.

### Step 12 · Naming · 13 Dec 2026 · done
- `tests/naming.test.mjs`: Claude's tools, instructions, panel and plugin never name ChatGPT or OpenAI, and ChatGPT's never name Claude or Anthropic. The website names both.
- It found one log-filter description naming both hosts (now "an assistant by name"), and the connection help on Settings › App, which now comes from the website build only.

### Step 13 · Plugins and pages · 13 Dec 2026 · done
- `plugins/claude/` (`trialagents-fundraise` 0.1.0, skill `fundraise`, README, the TrialAgents icon), `.claude-plugin/marketplace.json`, `plugins/chatgpt/` (listing copy, three prompts, 5 + 3 review cases on the example data, `commerce: false`, OAuth by dynamic registration with the Fundraise shims, four icons).
  - The README's people section covers where contacts come from (the team only), the legal basis and how to be removed.
- `scripts/package-plugins.py` (Feasibility's, with Fundraise's checks): `dist/trialagents-fundraise-claude-0.1.0.zip` and `dist/trialagents-fundraise-chatgpt-submission-0.1.0.zip`. `claude plugin validate plugins/claude` and `claude plugin validate .` pass. Nothing was submitted.
- `docs/CLAUDE-SUBMISSION.md`: the listing, privacy answers, prompts, reviewer account and cases.
- Public pages `app/fundraise-info/[section]` (about, connectors, support, privacy, terms), with what ASSISTANTS.md adds:
  - what contacts see and how the email code works;
  - what is tracked (opens, documents viewed and time, downloads; nothing per page; no screenshots);
  - that view only and watermarks deter but cannot prevent copying;
  - how long data is kept, and who to contact to be removed.
- `edits.mjs` step 13: the `proxy.ts` rewrite of the short addresses.
- Settings › App on the website: how to connect each assistant, its connection status (`/api/account/<host>?product=fundraise`) and Disconnect; "Coming soon" is gone. Checked in `tests/web.test.mjs`.

### Step 14 · Release documents · 13 Dec 2026 · done
- `docs/RELEASE.md` covers part B:
  - what is where;
  - staging;
  - the merge order (Intel, then `intel_mcp`);
  - the setup (nothing new);
  - the checks after deploy;
  - the real-host test lists for both hosts;
  - the submission steps;
  - the annotation table, generated from the tool list;
  - the reviewer account and known limits.
- `integration/intel-app/INTEL-EDITS.md` lists every edit, now generated from `edits.mjs`.

### Part B pull requests · 13 Dec 2026 · open, not merged
- Intel [#419](https://github.com/tarous89/intel_agent_app/pull/419), staged from `cd7225d`; `intel_mcp` [#171](https://github.com/tarous89/intel_mcp/pull/171). Merge order: Intel, then `intel_mcp`.
- Checks are listed in `docs/RELEASE.md` › Checks run before the pull requests.

### Part B release · 13 Dec 2026 · merged and deployed
- With the user's go-ahead: Intel #419 merged (`6da05ec`) after its eight checks passed; once Intel served the Fundraise discovery document, `intel_mcp` #171 merged (`da0471e`).
- Live checks from the build environment:
  - `mcp.trialagents.com/fundraise/claude` and `/chatgpt` answer 401 naming their discovery documents, which are served;
  - Feasibility's, Outsource's and Intel's MCP paths still answer 401;
  - ChatGPT's OAuth shims answer (302, 400);
  - the ChatGPT panel is served.
- Still to do by hand: the public pages on `fundraise.trialagents.com` (not reachable from the build environment), the real-account tests in RELEASE.md, then the directory submissions.

### Plugin review cases checked · 13 Dec 2026
- The review cases were checked against the example data. Four did not match, and were changed in `plugins/chatgpt/plugin.json` and `docs/CLAUDE-SUBMISSION.md`:
  - "Prospect" already exists, so case 1 creates "First call";
  - a Q4 board pack draft already exists, so case 2 drafts a new update for Existing shareholders;
  - the example PDFs hold placeholder pages only, so case 5 answers the CDMO question with what the user says;
  - Northpeak's partner is already a contact, so negative case 1 names Harbour Life Sciences.
- Each case's tool calls ran against the real handlers on fresh example data, for both hosts: imports into a new segment and status, a new draft, the CDA marked final without email, the activity read and a share extended without email, and the answer drawer opened (sending refused on the example).

### Plugin checklist against Pipeline and Feasibility · 13 Dec 2026
- `docs/PLUGIN-CHECKLIST.md`: how each product's plugins are built from its web app, how Claude and ChatGPT differ, and the fixes earlier reviews required, checked against Fundraise. Where Fundraise differed, Feasibility's decision was followed:
  - Billing and Team open the website's Settings in a new tab inside both assistants;
  - the plan gate there names no plan and has no button;
  - Support has the Legal links, and Personal has "Password and sign-in";
  - the category is Scientific Research;
  - the public pages' footer reads "Open TrialAgents app";
  - the ChatGPT panel test asserts no `window.openai`.
- A web test that clicked a hover-only pen could miss when the suite was loaded; it now retries until the editor opens.
- `npm test` 45 pass; both ZIPs built and validated.

### Review cases rewritten · 13 Dec 2026
- The subtitle and tagline are now "Biotech CRM and data rooms".
- Positive cases, on the example data:
  - Series A progress;
  - adding Fjord Bio Fund and Tidewater Capital to Series A targets as Prospect;
  - the last update sent to the board (Q3 2026 investor update);
  - a new board update drafted from the user's three points;
  - a new room, Board Q1 2027, from four library PDFs, with its share to the Board prepared but not sent.
- Negative cases: sending without showing the text; deleting the log; recruiting patients (new, replacing the contact lookup). The instructions and both skills now say Fundraise does not recruit patients or hold patient data.
- Found while checking case 5: a room or update of the team's own sent to example people queued email to the example's addresses. `queueMail` now refuses any mail to an example contact (409, the example text), and the whole operation rolls back. Tested in `tests/server.test.mjs`.
- `read_fundraise updates` and `list_fundraise_updates` now give each update's audience by name, as ASSISTANTS.md specifies, so "what did the board get" is answered from the list.
- New `tests/review-cases.test.mjs` runs each case's tool calls on fresh example data for both hosts. `npm test` 47 pass; both ZIPs built and validated.

### Contact lookup allowed · 13 Dec 2026
- At the user's request, the restriction on looking up people's contact details is removed, with no new instruction in its place. It came out of the server instructions, two ChatGPT tool descriptions, the first-contact field, both skills, both READMEs, the ChatGPT listing and the Claude form.
- The disclosures now say an assistant can add professional names and email addresses it finds in public sources at a member's request: the About and Privacy pages, the README people sections, and the Claude form's privacy answers. Also SCOPE and ASSISTANTS.
- `npm test` 47 pass; both ZIPs built and validated.

### Intel #420 merged and deployed · 13 Dec 2026
- With the user's go-ahead, #420 was merged (`39ed68e`) after its checks passed, staged from `1daae6b`. It carries:
  - the panels following Feasibility's decisions;
  - the example-email guard;
  - update audiences;
  - the patient-recruitment instruction;
  - the removal of the contact-lookup restriction.
- Live: the ChatGPT panel served by Intel matches the build byte for byte; both MCP endpoints and their discovery documents answer.
- Plugin ZIPs 0.1.0 rebuilt from `1daae6b`.

### Privacy address, room actions, CDA columns, spacing · 13 Dec 2026
- Privacy page: the postal address is removed. The publisher is named and the contact email is given, which is what GDPR requires; the Terms page keeps the address.
- Data room › Documents: Add documents and New folder sit at the upper right, in the first folder's heading beside All / None (a row of their own in an empty room).
- CDA column on Investors › Organisations and › Contacts:
  - status Sent, Partially signed or Fully signed (or No CDA);
  - the CDA document's name, linked to it. This is the document set on the record, else the signed copy, else the CDA of a room shared with them.
  - Contacts in an organisation show its CDA.
  - Editing is from the cell: a status menu, then "Choose the CDA document…". It never emails anyone; Fully signed opens what waited for it, and a lower status holds it again.
- New store op `cda.set` with a `document` column on `fundraise.cda`. Assistant actions: Claude `set_cda`, ChatGPT `set_fundraise_cda`. Organisation and contact reads give `cda_document`.
- The same CDA wording across the app (room People, drawers, Overview, notices): "Mark fully signed" and "Undo fully signed" replace Confirm and Mark final.
- Spacing review of every screen, settings tab and main drawer. Buttons sat directly under text or fields (Sender, Defaults for new rooms, the Team invite), and list descriptions touched their first row. Shared CSS rules now keep 14 px between them, inside the assistants too.
- Found by a flaky test: file tickets were compared after base64 decoding, so changing the signature's last character between values differing only in unused bits was accepted. Tickets are now compared as text; the test tries every last character.
- `npm test` 49 pass.
- Follow-up (user): the Investors columns keep their original widths, with the CDA column at 190 px; the table scrolls sideways (1290 px for organisations, 1330 px for contacts) and CDA document names wrap instead of being cut. At 1440 px the table scrolls about 200 px and the page itself does not overflow.

### Intel #421 merged and deployed · 13 Dec 2026
- With the user's go-ahead, #421 was merged (`9c70723`) after its checks passed, staged from `d5217a1`. It carries the CDA columns, the room actions at the top, the spacing fixes, the privacy page without the address, and text-compared tickets.
- Live: the web app script served by Intel matches the build byte for byte; both MCP endpoints and their discovery documents answer. The schema change (`fundraise.cda.document`) is applied by the worker at start.

### Settings › App assistant cards · 13 Dec 2026
- At the user's request, the connection instructions (connector URLs, the connector guide link) are removed from the Claude and ChatGPT cards; plugin links come later. The cards keep the description, the connection status with Disconnect, and the Open in button, which now carries the assistant's logo. `FUNDRAISE_CONNECT_HOW` is gone from the build. `npm test` 49 pass.
- Intel #422 merged (`f9b2b42`) with the user's go-ahead after its checks passed; live: the served web app script matches the build, and no connector URL is in it.

### Panels, Team, Updates spacing, plan gate, pages that answer · 13 Dec 2026
- Panels: *Open app* in the header carries Feasibility's external-link icon.
- Website › Team: a workspace without Premium sees the whole Premium card (every benefit, Upgrade for the owner) instead of one line.
- Updates: the share card, team comments and the comment box keep space between text and buttons.
- Plan gate inside the assistants: a "See current subscription" button opens Billing on the website (the user's choice, over Feasibility's button-free gate). On the website the gate keeps "See plans in Billing".
- Assistants show the page that answers:
  - The instructions and both skills now say to answer by opening the most relevant page (an update, a room and its tab, a document, one investor, the investors list, documents, rooms, updates or overview), keep the chat short, and not copy lists or records into the chat. This applies to questions too.
  - `open_fundraise` now opens one record from its own field (`update`, `room` with `tab`, `organisation`, `contact`, `document`), and the contact and document reads point at their own pages. The app has two new addresses, `contact/<id>` and `doc/<id>`.
- The example data's refusal now also looks at whom a share or update goes to, so a team's own room or update sent to example people is refused with the example text on every plan (it was refused by the plan on Free). `tests/review-cases.test.mjs` runs on Free and Premium.
- `npm test` 51 pass.
- Intel #423 merged (`c0bb7e2`) with the user's go-ahead after its checks passed; live: the ChatGPT panel served by Intel matches the build; both MCP endpoints, discovery and the ChatGPT authorize shim answer. Plugin ZIPs 0.1.0 rebuilt (the skills changed).
