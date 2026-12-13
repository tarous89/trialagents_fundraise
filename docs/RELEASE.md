# Releasing TrialAgents Fundraise on fundraise.trialagents.com (part A: the web app)

Fundraise runs inside the Intel web service on Render, as Outsource, Pipeline, CTIS and Feasibility do.
- There is no new service, no new database and no new required environment variable.
- The Intel app serves the page, the four APIs and the live-update stream.
- A thread of the shared background process sends email.

Part A is the web app. The assistants (MCP server, panels, OAuth wiring, the `mcp.trialagents.com` ingress, plugins) are part B and come in a later pull request. Until then:
- the *Open in Claude* and *Open in ChatGPT* buttons open the assistant with a prompt;
- Settings › Assistants says the connection is coming soon.

**Pull request:** https://github.com/tarous89/intel_agent_app/pull/417 (branch `claude/fundraise-production-1797173669`), merged on 13 Dec 2026 as `86ff2a1`.

## What is where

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

## Staging a revision

```bash
npm install && npm test
npm run build && node scripts/stage-app.mjs /path/to/intel_agent_app
```

The script:
- checks all 49 edits before writing any (each text must be found once; an edit already made is skipped);
- replaces `app/lib/fundraise/` and `public/fundraise-assets/`;
- writes `SOURCE.md` with this repository's full commit.

Running it twice gives the same tree. If Intel has moved on and an edit no longer applies, the script stops and names the file. Fix the edit's `find` text here, never the staged copy.

Some Fundraise edits extend lines that Feasibility's `edits.mjs` wrote: the app lists in `admin-apps.ts`, `SignupApp`, the `start-render.mjs` condition and the Admin test expectations. Re-staging Feasibility after this pull request needs its finds updated to include `fundraise`.

## Merge order

1. **This repository**: already on `main`; the pull request names the commit (`app/lib/fundraise/SOURCE.md`).
2. **Intel** (`tarous89/intel_agent_app`, the pull request above). Merging deploys the web service:
   - the routes go live;
   - the worker thread starts and applies the schema;
   - on the first Fundraise request the service sets up Stripe.

   Nothing in Render needs to change before the merge.
3. **DNS and the Render domain** (one-time setup, below), after the deploy is live. Until then `fundraise.trialagents.com` does not resolve, and nothing else changes for Intel users.

Part B (assistants) comes later as its own pull requests in `intel_agent_app` and `intel_mcp`.

## One-time setup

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

## Checks run before the pull request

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
