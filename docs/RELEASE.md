# Releasing TrialAgents Fundraise

Fundraise runs inside the Intel web service on Render, as Outsource, Pipeline, CTIS and Feasibility do: the Intel app serves the page, the APIs, the live-update stream and the MCP endpoints, and a thread of the shared background process sends email. There is no new service, no new database and no new required environment variable.

| Part | What | Pull requests | State |
| --- | --- | --- | --- |
| A | The web app on `fundraise.trialagents.com` | Intel [#417](https://github.com/tarous89/intel_agent_app/pull/417) (and the review changes, [#418](https://github.com/tarous89/intel_agent_app/pull/418)) | Merged and deployed |
| B | The assistants: MCP server for Claude and ChatGPT, their panels, OAuth wiring, the `mcp.trialagents.com` paths, public pages, plugins | Intel [#419](https://github.com/tarous89/intel_agent_app/pull/419) (branch `claude/fundraise-assistants-1797184280`) · `intel_mcp` [#171](https://github.com/tarous89/intel_mcp/pull/171) (branch `claude/fundraise-ingress-1797184399`) | Merged and deployed on 13 Dec 2026 (`6da05ec`, then `da0471e`) |

After the deploy, from the build environment: both endpoints on `mcp.trialagents.com` answer 401 with their discovery documents; Feasibility's, Outsource's and Intel's paths still answer; ChatGPT's OAuth shims answer on `intel.trialagents.com`. The website and public pages on `fundraise.trialagents.com`, and the real-account tests below, are still to run by hand.

Nothing is submitted to the Claude or ChatGPT directories by the build: submitting is the user's step, after the real-host tests below.

## What is where

### The assistants (part B)

| Part | In `intel_agent_app` | From this repository |
| --- | --- | --- |
| MCP endpoints | `app/fundraise/claude/route.ts` and `app/fundraise/chatgpt/route.ts` (Streamable HTTP, Bearer tokens from the TrialAgents authorization server). Each audience gets its own tools, instructions and panel. | `mcp/`, `integration/intel-app/app/fundraise/` |
| MCP server code | `app/lib/fundraise/mcp/` (`tools.mjs`, `chatgpt-operations.mjs`, `http.mjs`), with the adapter's `fundraiseClaudeMcp` and `fundraiseChatGPTMcp` | `mcp/*.mjs`, `integration/intel-app/adapter.ts` |
| Discovery | `/.well-known/oauth-protected-resource/fundraise/claude` and `/chatgpt`, naming `<issuer>/oauth/intel` and scope `mcp:tools` | `integration/intel-app/app/.well-known/` |
| OAuth | The two Fundraise resources in `oauth-config.ts`, accepted in `oauth-validation.ts` while Fundraise is on; the consent page wording for Fundraise; ChatGPT's `/oauth/fundraise/authorize` and `/token` shims, which fill a missing `resource` | `edits.mjs` (step 9), `integration/intel-app/app/oauth/` |
| Account routes | `/api/account/claude` and `/api/account/chatgpt` take `?product=fundraise`: the website's Settings › App shows each connection and Disconnect | `edits.mjs` |
| Panels | `public/fundraise-assets/fundraise-claude.html` and `fundraise-chatgpt.html`: the whole web app in one document, served as the MCP App resource (`ui://trialagents-fundraise/<host>-workspace-<hash>.html`). Data and files up to 8 MB go through the app-only tool `fundraise_workspace_request`. | `npm run build` (`app/web/panel-host.js`, `claude.js`, `chatgpt.js`) |
| Public pages | `/about`, `/connectors`, `/support`, `/privacy`, `/terms` on `fundraise.trialagents.com` (`proxy.ts` rewrites them to `app/fundraise-info/[section]`), public, no sign-in | `integration/intel-app/app/fundraise-info/`, `edits.mjs` (step 13) |
| `mcp.trialagents.com` | `intel_mcp`: `FundraiseIngress` forwards exactly `/fundraise/claude`, `/fundraise/chatgpt` and their discovery documents to the Intel web service; every other path stays the shared MCP app's | `integration/shared-mcp/` |
| Plugins | Not in Intel. `plugins/claude/` (`trialagents-fundraise`, skill `fundraise`), `.claude-plugin/marketplace.json`, `plugins/chatgpt/` (`plugin.json`, `mcp.json`, skill, icons); ZIPs from `scripts/package-plugins.py` | this repository |

### The web app (part A)

| Part | In `intel_agent_app` | From this repository |
| --- | --- | --- |
| Hostname | `proxy.ts` rewrites `/` and `/r/<token>` on `fundraise.trialagents.com` to `/fundraise-app`. Other paths are the shared site's (that is how `/auth` works there). | `integration/intel-app/edits.mjs` |
| Page | `app/fundraise-app/route.ts` serves `public/fundraise-assets/fundraise.html` with a strict CSP: no inline script, the pdf.js worker from the same origin, `private, no-store`, `noindex`. In production it redirects other hosts to `fundraise.trialagents.com`. | `npm run build` → `dist/` (`fundraise.html`, `fundraise.js`, `pdf.min.mjs`, `pdf.worker.min.mjs`) |
| Team API | `POST /api/fundraise`: the Intel session cookie, same origin, JSON up to 24 MB | `app/server/http.mjs`, `integration/intel-app/app/api/` |
| Contact API | `POST /api/fundraise/view`: the link, an email code and the `fundraise_viewer` cookie (30 days), or a TrialAgents account under the address the link was sent to | same |
| Files | `POST /api/fundraise/upload` streams the request body to storage. `GET /api/fundraise/file/<ticket>` serves a file by its 10-minute ticket, bound to the person, with Range. Watermarked PDFs are stamped on download. | same |
| Live updates | `GET /api/fundraise/events`: Server-Sent Events, through Postgres `LISTEN fundraise_activity` | same |
| Server code | `app/lib/fundraise/server/`, `shared/`, `adapter.ts`, with `SOURCE.md` naming the commit | `app/server/`, `app/shared/`, `integration/intel-app/` |
| Schema | The `fundraise` schema in Intel's database. The worker and, once per process, the routes apply it under `pg_advisory_xact_lock(hashtext('fundraise.schema.v1'))`. The audit log is append-only (a trigger). | `app/server/schema.sql` |
| Documents | Postgres by default: 1 MB parts in `fundraise.blob`, 25 MB a file. With `FUNDRAISE_S3_*` set, new files go to an S3-compatible bucket (Cloudflare R2), 100 MB a file. The backend is recorded per file, so earlier files stay readable. | `app/server/storage.mjs` |
| Worker | `scripts/fundraise-worker.mjs`, a thread of `scripts/service-workers.mjs` that starts with Feasibility's once the CTIS catalog is loaded. It sends due email every 15 s and queues the weekly summaries once an hour. There is no new process. | `integration/intel-app/worker.mjs` |
| Billing | The Stripe webhook hands events with `fundraise_workspace` metadata to Fundraise. The product, price and portal configuration are created by the service (below). | `edits.mjs`, `app/server/billing.mjs` |
| Sign-in | `/auth` on the Fundraise host. Team members log in (`?fundraise=1`). A contact returning to `/r/<token>` sees wording about the address it was shared with. Only `/` (with its query) and `/r/<token>` are accepted as return paths. | `edits.mjs` |
| Admin | Fundraise accounts in Admin › Users. Data rooms count as projects (a closed room as archived; the example data never counts). Rooms also appear in the Admin MCP project list (`?projectsApp=fundraise`). | `edits.mjs` |
| Sign-up email | A sign-up on `fundraise.trialagents.com` is recorded as `users.signup_app = fundraise` and named "TrialAgents Fundraise" in the admin email. | `edits.mjs` |

`FUNDRAISE_ENABLED=false` on the Intel web service turns off:
- the page and the APIs (404);
- the worker thread;
- the Stripe branch.

Every edit to Intel's own files, with its reason, is listed in `integration/intel-app/INTEL-EDITS.md`.

`FUNDRAISE_ENABLED=false` on the Intel web service turns off the page, the APIs, the MCP endpoints and their discovery documents (404), the OAuth resources, the worker thread and the Stripe branch. Every edit to Intel's own files, with its reason, is listed in `integration/intel-app/INTEL-EDITS.md`.

## Staging a revision

```bash
npm install && npm test
npm run build && node scripts/stage-app.mjs /path/to/intel_agent_app
```

The script checks all 66 edits before writing any (each text must be found once; an edit already made is skipped), replaces `app/lib/fundraise/` and `public/fundraise-assets/`, copies the routes and Intel tests, and writes `SOURCE.md` with this repository's full commit. Running it twice gives the same tree. If Intel has moved on and an edit no longer applies, the script stops and names the file: fix the edit's `find` text here, never the staged copy.

Some Fundraise edits extend lines that Feasibility's `edits.mjs` wrote (the app lists in `admin-apps.ts`, `SignupApp`, the `start-render.mjs` condition, the Admin test expectations). Re-staging Feasibility needs its finds updated to include `fundraise`.

For `intel_mcp`, `integration/shared-mcp/fundraise_ingress.py` and its test are copied to `src/intel_mcp/` and `tests/`, and `bootstrap.py` wraps the app in `FundraiseIngress` inside Feasibility's.

## Merge order (part B)

1. **Intel** ([#419](https://github.com/tarous89/intel_agent_app/pull/419)). Merging deploys the web service: the MCP endpoints, discovery documents, OAuth resources, public pages and the panels go live. Nothing in Render needs to change first.
2. **intel_mcp** ([#171](https://github.com/tarous89/intel_mcp/pull/171)), after Intel is live, so the forwarded paths exist. Merging deploys `mcp.trialagents.com`; until then the assistants cannot reach Fundraise, and nothing else changes.

## One-time setup (part B)

Nothing. `mcp.trialagents.com` and `fundraise.trialagents.com` already resolve; no variable is required. Optional: `FUNDRAISE_CONTEXT_KEY` (part A) is also the key behind `workspace_context` and panel instances; changing it later asks open conversations to show the panel again.

### Part A one-time setup (done for the release of #417)

1. **DNS and the Render domain** (new host):
   - In Render, open the Intel web service › Settings › Custom Domains and add `fundraise.trialagents.com`.
   - At the DNS provider for `trialagents.com`, add a `CNAME` record `fundraise` pointing to the same target as `feasibility.trialagents.com` and the other app hosts (the service's `onrender.com` address).
   - Wait for Render to show the domain as verified, with its certificate issued.
2. **Environment**: nothing required. Optional:
   - **A document bucket (Cloudflare R2), for files over 25 MB and to keep documents out of the database.** Create a private bucket (for example `trialagents-fundraise`) and an API token with Object Read & Write on that bucket only. Then set on the Intel web service:
     - `FUNDRAISE_S3_ENDPOINT` = `https://<account id>.r2.cloudflarestorage.com`
     - `FUNDRAISE_S3_BUCKET` = the bucket name
     - `FUNDRAISE_S3_ACCESS_KEY_ID`, `FUNDRAISE_S3_SECRET_ACCESS_KEY` = the token's keys
     - `FUNDRAISE_S3_REGION` = `auto` (the default)

     Files uploaded before the bucket stay in Postgres and keep working. The bucket must not be public: every read goes through the file route.
   - `FUNDRAISE_CONTEXT_KEY`: the key behind file tickets. Without it, the keys are derived from a secret the service already has (`MCP_INTERNAL_SERVICE_TOKEN`, else `DATABASE_URL`). Links, viewer sessions and tickets use separate derived keys. Changing the base secret later invalidates links already emailed and signs contacts out.
   - `FUNDRAISE_PREMIUM_PRICE_TEST`, `FUNDRAISE_PREMIUM_PRICE_LIVE`: Stripe price IDs to use instead of the one found by lookup key.
   - `FUNDRAISE_LISTEN_DATABASE_URL`: a direct connection for live updates, if `DATABASE_URL` goes through a transaction pooler.
   - `FUNDRAISE_FROM_EMAIL`: a sender other than `AUTH_FROM_EMAIL`.
3. **Stripe**: nothing by hand.
   - On the first Fundraise request after a deploy, the service finds or creates, in the mode it runs in:
     - the product "TrialAgents Fundraise Premium";
     - the €249 monthly price (lookup key `trialagents_fundraise_premium_eur_249_monthly_v1`);
     - Fundraise's customer portal configuration.
   - It logs `fundraise_billing_ready <mode>`. A failure logs `fundraise_billing_setup_failed` and is retried on a later request.
   - The existing Intel webhook endpoint already receives `checkout.session.completed` and `customer.subscription.*` for Feasibility; Fundraise uses the same events.
4. **Resend**: nothing new. Email goes from `AUTH_FROM_EMAIL` with the display name `"<company> via TrialAgents"`. Contact emails reply to the person who acted.

## Checks after deploying

From any machine (the build environment cannot reach `*.trialagents.com`, so these are run by hand):

```bash
curl -si -X POST https://mcp.trialagents.com/fundraise/claude | head -5
# 401, WWW-Authenticate: Bearer resource_metadata="https://mcp.trialagents.com/.well-known/oauth-protected-resource/fundraise/claude"
curl -s https://mcp.trialagents.com/.well-known/oauth-protected-resource/fundraise/claude
# resource https://mcp.trialagents.com/fundraise/claude, authorization_servers [<issuer>/oauth/intel], scopes_supported ["mcp:tools"]
curl -si -X POST https://mcp.trialagents.com/fundraise/chatgpt | head -5
curl -s https://mcp.trialagents.com/.well-known/oauth-protected-resource/fundraise/chatgpt
for p in about connectors support privacy terms; do curl -s -o /dev/null -w "$p %{http_code}\n" https://fundraise.trialagents.com/$p; done   # 200 each
```

Then on the website: Settings › App shows Claude and ChatGPT, each with "Not connected" and an Open in button with its logo.

When a tool or panel request fails unexpectedly, the user sees "Fundraise could not complete the request (reference 1a2b3c4d)". Search the Intel service's log for the reference: the line names the assistant, the tool, the operation and the error class, with no arguments, records, IDs or emails.

### The web app, after any deploy

From any machine:

```bash
curl -sI https://fundraise.trialagents.com/ | grep -i -E '^HTTP|content-security-policy'
# 200, CSP with script-src 'self' and worker-src 'self' blob:
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Origin: https://fundraise.trialagents.com' -H 'Content-Type: application/json' -d '{"op":"bootstrap"}' https://fundraise.trialagents.com/api/fundraise
# 401 (signed out)
curl -s -o /dev/null -w '%{http_code}\n' https://fundraise.trialagents.com/fundraise-assets/pdf.worker.min.mjs
# 200
```

In the Render logs: `fundraise_billing_ready test` (or `live`) after the first visit. The worker logs nothing on a normal start.

Then in a browser (Stripe in test mode first):
1. `https://fundraise.trialagents.com/` sends a signed-out visitor to sign in ("Sign in to TrialAgents Fundraise").
   - Sign up with a new account. The workspace opens on the Lumen Bio example data, labelled *Example data*.
   - The console shows no CSP errors.
2. On the example data, sending anything is refused ("The example data never emails anyone…").
   - Delete the example data from Settings.
   - Import a few investors, using your own second address (a `+investor` alias) for one contact.
3. Upload a PDF deck and a spreadsheet (the spreadsheet shows *Can't be viewed online*). Create a data room with a CDA, the watermark on, and the deck behind *After CDA*.
   - Sharing opens the plan gate on Free.
   - Upgrade in Settings › Billing. After Stripe returns, Billing shows Premium.
4. Share the room with the contact. The email arrives.
   - Its link opens `/r/<token>`, which offers both an email code and *Sign in with TrialAgents*.
   - With the code, the room shows the CDA steps and the deck locked.
   - Download and upload the CDA. The team gets "Signed CDA returned" in Overview and by email.
5. As the team, confirm the CDA as final (with the email).
   - As the contact, the deck opens in the page with the watermark; a download is stamped with the contact's address.
   - Ask a question and add a colleague.
6. As the team: answer the question, upload a new version and notify, extend the access, then close the room.
   - The contact's page says access ended.
   - Settings › Logs lists each step and every email.
7. With two tabs open, a change in one appears in the other within a few seconds (live updates).
8. Admin › Users shows the account with Fundraise and one data room. The Admin MCP lists it with `?projectsApp=fundraise`.

If something is wrong, `FUNDRAISE_ENABLED=false` on the Intel web service turns Fundraise off without a deploy of code. The data stays in the `fundraise` schema.

## Claude

Package: `plugins/claude/` (manifest 0.1.0, `.mcp.json` → `https://mcp.trialagents.com/fundraise/claude`, the `fundraise` skill, README, icon), marketplace `.claude-plugin/marketplace.json`. `claude plugin validate plugins/claude` and `claude plugin validate .` pass. Build the directory ZIP with `python3 scripts/package-plugins.py --host claude` (→ `dist/trialagents-fundraise-claude-0.1.0.zip`).

### Private test with real accounts

Use two test accounts you own: A, the team member on a Premium test plan; B, a second address of yours as a contact.

1. Claude (web or desktop) › Settings › Connectors › Add custom connector: `https://mcp.trialagents.com/fundraise/claude`. Sign in as A; the consent page names TrialAgents Fundraise and says email codes, access reminders, CDA reminders and team notifications are sent without being shown first.
2. "Open my Fundraise workspace." The panel opens beside the chat on the example data; the header has Open app only, which opens the website at the same screen.
3. Open Series A diligence and ask "Who is most active in this room?": Claude reads the screen.
4. On Updates, click New update › Ask Claude; the request lands in the chat with where you are.
5. Ask Claude to add an organisation with its sources; it appears in the panel within a few seconds, with "Suggested by Claude · Sources", logged as Claude.
6. Ask Claude to draft a share of Series A diligence for Northpeak; the send drawer opens with the draft. Edit it; sending from the example data is refused.
7. Ask Claude to mark Halden Bio Partners' CDA final: it does so with `edit_fundraise` `mark_cda_final`, without emailing (Logs says Claude); ask it to undo that. In the panel, a person can mark it final too (logged as Claude workspace).
8. Documents: a PDF opens on the website (Open on the website); an image previews in the panel; a download is saved. The Billing and Team tabs open the website's Settings in a new tab, and the panel stays where it was; on Free, sharing shows "Not included in this plan" with no price or plan name, and a "See current subscription" button that opens Billing on the website. Personal and Support work inside the panel, and Support links the Privacy, Terms and Support pages.
9. Delete the example data, then (A's plan, B as the contact) approve one share from Claude; B receives it and Logs shows Claude.
10. Run the five positive and three negative cases of `docs/CLAUDE-SUBMISSION.md`, each in a fresh chat, on a fresh workspace.
11. On the website as A: Settings › App shows Claude as connected; Disconnect removes it and the next call asks to sign in again.

In Claude Code: `/plugin install trialagents-fundraise --marketplace tarous89/trialagents_fundraise`; Claude answers in text with links.

### Submitting

Upload the ZIP and fill the form from `docs/CLAUDE-SUBMISSION.md` (listing, pricing paragraph, privacy answers, starter prompts, reviewer account, the 5 + 3 cases, release notes).

## ChatGPT

Package: `plugins/chatgpt/` (`plugin.json` with the listing copy, three prompts, 5 + 3 review cases, `commerce: false`; `mcp.json` with OAuth by dynamic client registration and the Fundraise `authorizationUrl` and `tokenUrl`, which fill a missing `resource`; the skill; README; four icons).

| Deliverable | Build |
| --- | --- |
| Private browser test ZIP | `python3 scripts/package-plugins.py --host chatgpt --browser-app-id "$FUNDRAISE_TEST_APP_ID"` |
| Public submission ZIP | `python3 scripts/package-plugins.py --host chatgpt` (→ `dist/trialagents-fundraise-chatgpt-submission-0.1.0.zip`, no `.app.json`) |

### Private test with real accounts

Same accounts A and B.

1. ChatGPT on the web › Settings › Apps › Add custom MCP server: name TrialAgents Fundraise, URL `https://mcp.trialagents.com/fundraise/chatgpt`, OAuth with dynamic client registration. Put the app ID it gives in `FUNDRAISE_TEST_APP_ID`, build the browser ZIP and import it.
2. New chat: "Open my Fundraise workspace." Sign in as A; the workspace opens full screen on the example data, with Open app only.
3. Open Series A diligence and ask "Who is most active in this room?": ChatGPT calls `read_fundraise_screen`.
4. Ask ChatGPT to add an organisation: it appears in the open workspace within seconds without the workspace being shown again; Logs says ChatGPT.
5. Ask for a share draft: the send drawer opens with it. Edit it, ask "what does my draft say?", press Share: the example data refuses.
6. Ask ChatGPT to mark Halden Bio Partners' CDA final (`mark_fundraise_cda_final`), then to undo it (`undo_fundraise_cda_final`); nobody is emailed.
7. Documents: a download is saved through ChatGPT. The Billing and Team tabs open the website's Settings in a new tab; Support links the Privacy, Terms and Support pages.
8. In your own workspace: attach a PDF and ask ChatGPT to add it to the library, then to a draft update; attach a CDA and ask for it on a new room; share the room with B after ChatGPT shows the recipients and text; answer B's question from ChatGPT with an attached file.
9. Run the five positive and three negative prompts from `plugin.json`, each in a fresh chat, checking each "Verify" line, on a fresh workspace.
10. Settings › App on the website: ChatGPT connected; Disconnect works.

### Submitting

1. Build the submission ZIP and create the submission for `https://mcp.trialagents.com/fundraise/chatgpt` in the OpenAI developer platform; fill the form from `plugin.json`.
2. Portal only: a recording of the five positive cases, and the reviewer account (below).
3. **Rescan the tools in the submission dashboard after every deploy**, and check their annotations against the table below before submitting.
4. Once published, set the listing links in `URLS` in `scripts/build.mjs` (the page reads them as `FUNDRAISE_ASSISTANT_URLS`), rebuild and stage; the website's Open in buttons then open the apps.

### Tool annotations

| MCP tool | Read only | Destructive | Open world |
| --- | --- | --- | --- |
| `open_fundraise`, `list_fundraise_organisations`, `read_fundraise_organisation`, `list_fundraise_contacts`, `read_fundraise_contact`, `list_fundraise_segments`, `list_fundraise_statuses`, `list_fundraise_tags`, `list_fundraise_updates`, `read_fundraise_update`, `list_fundraise_documents`, `read_fundraise_document`, `list_fundraise_rooms`, `read_fundraise_room`, `read_fundraise_activity`, `list_fundraise_questions`, `read_fundraise_team`, `read_fundraise_logs`, `read_fundraise_screen` | Yes | No | No |
| `add_fundraise_organisation`, `add_fundraise_contact`, `import_fundraise_contacts`, `create_fundraise_segment`, `add_to_fundraise_segment`, `add_fundraise_note`, `record_fundraise_update`, `copy_fundraise_room` | No | No | No |
| `update_fundraise_organisation`, `update_fundraise_contact`, `archive_fundraise_record`, `remove_fundraise_record`, `remove_from_fundraise_segment`, `edit_fundraise_segments`, `edit_fundraise_statuses`, `set_fundraise_status`, `edit_fundraise_tags`, `edit_fundraise_organisation_types`, `set_fundraise_next_step`, `set_fundraise_owner`, `save_fundraise_update` (`file`), `delete_fundraise_update`, `resolve_fundraise_comment`, `revoke_fundraise_update`, `upload_fundraise_document` (`file`), `edit_fundraise_documents`, `remove_fundraise_private_file`, `save_fundraise_room` (`file`), `remove_fundraise_room`, `change_fundraise_access`, `mark_fundraise_cda_final`, `undo_fundraise_cda_final`, `set_fundraise_cda`, `save_fundraise_settings`, `save_fundraise_preferences`, `manage_fundraise_team`, `delete_fundraise_example_data` | No | Yes | No |
| `comment_fundraise_update` | No | No | Yes |
| `manage_fundraise_question`, `send_fundraise_email` (`file`) | No | Yes | Yes |
| `fundraise_workspace_request` | — | — | — (app-only, `openai/visibility: private`, never offered to the model) |

`comment_fundraise_update` and `manage_fundraise_question` are open world because a comment tells the draft's author, and an assigned question tells the assignee, by email when they chose to be told. Claude's `edit_fundraise` is open world for the same reason. `file` marks the tools with `openai/fileParams`. The connection requests the `mcp:tools` scope; Fundraise checks the member's role on every operation.

Attachments are downloaded only from ChatGPT's file store (`*.oaiusercontent.com`, `*.openai.com`, `*.oaistatic.com`, then `*.blob.core.windows.net` after a redirect), over https, at most 4 hops and 8 MB, and only for the four tools marked `file`.

## Reviewer account

One TrialAgents account for both directories (Free is enough: every case works on Free and on Premium, `tests/review-cases.test.mjs`), whose workspace has the Lumen Bio example data as seeded (details in `docs/CLAUDE-SUBMISSION.md` › Reviewer account): Series A targets with Northpeak (Due diligence, CDA final), Halden (In talks, CDA returned) and Aster (Prospect); the Q3 2026 investor update as the last one sent to the Board, with the Q4 2026 board pack still a draft; PDFs of the board pack, September board minutes, pre-IND minutes and cap table; no Fjord Bio Fund, Tidewater Capital or Board Q1 2027. The example data never emails anyone, including a room or update of your own sent to its people. The cases add records, so after rehearsing start from a new account (the example data cannot be re-seeded in a workspace). The activity log keeps the rehearsal's entries; that is expected.

## Known limits of this release

- **Contact sign-in.** A contact confirms their address with an email code, or a TrialAgents account under that address; Intel accounts are not email-verified, so for the account route the link is what protects a room.
- **Files in the assistants** go through the panel or an attachment, up to 8 MB each; larger files are uploaded on the website.
- **Directory links.** Until each app is published and its link is set in `URLS` in `scripts/build.mjs`, the website's "Open in" buttons open a new chat with the prepared request, without selecting the Fundraise app.
- **Documents in a bucket.** If `FUNDRAISE_S3_*` is set, name the bucket's provider and region on the privacy page and in the submission answers before submitting.

## Checks run before the pull requests

### Part B

In this repository, `npm test` passes all 45 tests, adding to part A's:
- MCP, both hosts: 5 (Claude's endpoint, the workspace gate, edits, email only through the send tool, and ChatGPT's tools, attachments and refusals);
- the panels in Chromium: 2 (Claude and ChatGPT);
- naming: 3 (tools and instructions, panels, plugin packages);
- tool parity: 1;
- Settings › App connections: 1.

`python3 scripts/package-plugins.py` builds both ZIPs; `claude plugin validate plugins/claude` and `claude plugin validate .` pass.

On the Intel branch, after staging twice (the second run made no edits):
- `npx tsc --noEmit` passes.
- eslint on every added and edited file: no problems.
- `npx next build` passes, with the MCP routes, discovery documents, OAuth shims and `fundraise-info`.
- Intel tests against a local PostgreSQL 16 pass, 44: `oauth-*` (with the new `oauth-fundraise-consent`), `admin-*`, `combined-billing-setup`, `combined-routing`, `early-access-contact-email`, `mcp-entry`, `research-import-proxy`, `signup-email-page`, `stripe-environments`.
- A smoke run of the built app (`next start`):
  - `POST /fundraise/claude` and `/fundraise/chatgpt` answer 401 with `WWW-Authenticate` naming their discovery documents;
  - both discovery documents name the resource, `<issuer>/oauth/intel` and `mcp:tools`;
  - `/about`, `/connectors`, `/support`, `/privacy` and `/terms` answer 200 on the Fundraise host, and render in Chromium at 1440 and 390 px with no errors or overflow;
  - both panel documents are served.

In `intel_mcp`, the ingress tests (Fundraise, Feasibility, Outsource, CTIS) pass, 20, and the full suite passes, 589 (6 skipped).

### Part A, before #417

In this repository, `npm test` passes all 31 tests:
- server: 14;
- viewer: 4;
- files: 4;
- shared modules: 4;
- browser flows: 5, in Playwright at 1440, 1100 and 390 px, with no console errors and no overflow.

On the Intel branch, after staging twice (the second run made no edits):
- `npx tsc --noEmit` passes.
- eslint on the changed files finds no errors from this change. Four errors in `app/auth/page.tsx` are also on `main`.
- `npx next build` passes.
- The Intel tests touching the edited files pass against a local PostgreSQL 16, including the new Fundraise expectations:
  - `admin-app-visibility`, `admin-people-discounts`, `admin-bd`;
  - `signup-email-page`, `early-access-contact-email`;
  - `oauth-*`, `combined-billing-setup`, `combined-routing`;
  - `mcp-entry`, `research-import-proxy`, `stripe-environments`.
- A smoke run of the built Intel app (`next start`, local PostgreSQL, a session row) worked end to end:
  - the page is served on the Fundraise host with its CSP;
  - the APIs refuse signed-out and cross-origin requests;
  - the first visit creates the example workspace;
  - an upload is streamed in and read back by ticket with Range, and the ticket is refused without the person;
  - an unknown link answers 404, and the event stream opens;
  - the page renders in Chromium with no console errors;
  - the worker applies the schema and waits for the Resend key;
  - `service-workers.mjs` starts the Fundraise thread, and starts nothing with `FUNDRAISE_ENABLED=false`.
