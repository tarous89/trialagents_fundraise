# Fundraise prototype

A clickable, in-memory prototype of the team app and the viewer page. Nothing is saved and nothing is sent: every action that would email shows the email and a notice saying who would get it. Reloading the page starts again from the example data.

## Build and check

```bash
node prototype/build.mjs
```

Joins `src/app/*.js` (in file-name order) with `src/data.js` and `app/shared/*.js` into one self-contained page, `dist/index.html`, and renders every email template to `dist/emails/` (open `dist/emails/index.html`).

```bash
node prototype/capture.cjs
```

Screenshots every screen at 1440, 1100 and 390 px into `prototype/shots/` and reports page errors and horizontal overflow. Needs Playwright with Chromium.

## Files

| File | What it holds |
| --- | --- |
| `src/data.js` | The example workspace: Lumen Bio, today fixed at 12 Dec 2026, Premium |
| `src/app/1-model.js` | State, lookups, events, *Needs attention*, engagement |
| `src/app/2-ui.js` | Shared pieces (lists, chips, tabs), the header, the sidebar, Overview |
| `src/app/3-investors.js` | Investors: table and board, status popover, segments, list editors, organisation and contact panels |
| `src/app/4-updates.js` | Updates: list, draft editor, audience picker, send, record as shared elsewhere |
| `src/app/5-documents-rooms.js` | Documents library and data rooms (five tabs and every share action) |
| `src/app/6-viewer.js` | The page a contact sees, previewed from a share |
| `src/app/7-settings.js` | Settings, plans, preferences, email previews, drawer and confirm dialogs |
| `src/app/8-events.js` | Rendering, routes and every click and form handler |
| `src/fundraise.css` | Styles on top of the vendored Pipeline, Intel and Feasibility styles |
| `../app/shared/` | Code the production app will reuse: email templates, access and CDA rules, audiences |

## Deep links

Open `dist/index.html` with one of these after `#`:

| Screen | Link |
| --- | --- |
| Overview | `overview` |
| Investors (organisations, contacts, board) | `investors`, `contacts`, `board` |
| An organisation's panel | `org-o1` |
| Updates, a draft, a sent update | `updates`, `update-u3`, `update-u1` |
| Documents | `documents` |
| Data rooms, a room's tabs | `rooms`, `room-r2-documents`, `room-r2-people`, `room-r2-activity`, `room-r2-questions`, `room-r2-setup` |
| Settings | `setup-app`, `setup-statuses`, `setup-team`, `setup-notifications`, `setup-emails`, `setup-billing` |
| The viewer, before and after the email code | `viewer-s8`, `viewer-s8-in` |

## What is simulated

- Emails: shown as previews; the notice names the recipients.
- Email codes: any six digits are accepted. *Sign in with TrialAgents* accepts the filled-in password.
- Files: uploads take the file's name, type and size only; the document viewer shows placeholder pages with the watermark.
- Downloads and *Open in Claude / ChatGPT*: a notice says what would happen.
- Plans: switch between Free and Premium in Settings › Billing to see the limits.
- *Delete example data* in Settings › App empties the workspace to show the empty states. The log keeps its entries.
- *Open in Claude / ChatGPT*, and the assistant notes in the add panels, show the request that would be handed to the assistant.
