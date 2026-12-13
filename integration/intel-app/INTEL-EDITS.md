# Fundraise in the Intel app: what staging installs and every edit to Intel's own files

`node scripts/stage-app.mjs /path/to/intel_agent_app` (after `npm run build`) installs Fundraise as Pipeline, CTIS,
Outsource and Feasibility are installed. It is safe to run again: every edit is checked before anything is written, and
an edit already made is recognised and skipped.

## Copied as they are (replaced on every staging)

| In Intel | From here | What it is |
| --- | --- | --- |
| `app/lib/fundraise/server/` | `app/server/` + `integration/intel-app/types/*.d.mts` | the server: schema, rules, store, viewer, files, storage, mail, billing, live updates, HTTP handlers |
| `app/lib/fundraise/shared/` | `app/shared/` | code shared with the page: access, activity, audience, emails, sanitizer |
| `app/lib/fundraise/adapter.ts` | `integration/intel-app/adapter.ts` | Intel's database, Stripe, session, account and support inbox; the keys; the storage backends |
| `app/lib/fundraise/SOURCE.md` | written by the script | the commit of this repository that was staged |
| `app/fundraise-app/route.ts` | `integration/intel-app/app/` | the page (`/` and `/r/<token>` on fundraise.trialagents.com), with its CSP |
| `app/api/fundraise/route.ts` | 〃 | team operations (signed-in TrialAgents user) |
| `app/api/fundraise/view/route.ts` | 〃 | a contact's page (email code, cookie or TrialAgents account) |
| `app/api/fundraise/upload/route.ts` | 〃 | a file as the request body, streamed to storage |
| `app/api/fundraise/file/[ticket]/route.ts` | 〃 | a file by ticket, with Range and the watermark |
| `app/api/fundraise/events/route.ts` | 〃 | live updates (Server-Sent Events) |
| `scripts/fundraise-worker.mjs` | `integration/intel-app/worker.mjs` | schema at start, outbox email every 15 s, weekly summaries |
| `public/fundraise-assets/` | `dist/` | `fundraise.html`, `fundraise.js`, `pdf.min.mjs`, `pdf.worker.min.mjs`, and the assistants' panels `fundraise-claude.html` and `fundraise-chatgpt.html` |
| `app/lib/fundraise/mcp/` | `mcp/*.mjs` + `integration/intel-app/types/mcp-http.d.mts` | the MCP server: tools for Claude and ChatGPT, instructions, the panel resource |
| `app/fundraise/claude/route.ts`, `app/fundraise/chatgpt/route.ts` | `integration/intel-app/app/` | the MCP endpoints, forwarded from mcp.trialagents.com |
| `app/.well-known/oauth-protected-resource/fundraise/{claude,chatgpt}/route.ts` | 〃 | OAuth discovery for each endpoint |
| `app/oauth/fundraise/{authorize,token}/route.ts`, `app/lib/fundraise-resource.ts` | 〃 | ChatGPT's OAuth shims (fill a missing `resource`) |
| `app/fundraise-info/[section]/` | 〃 | the public pages: about, connectors, support, privacy, terms |
| `tests/oauth-fundraise-consent.test.mjs` | `integration/intel-app/tests/` | the consent wording and resources |

Every route answers 404 when `FUNDRAISE_ENABLED=false`, and the worker thread is not started. Fundraise is on by
default, as Feasibility is.

## Variables (all optional)

| Variable | Default | Use |
| --- | --- | --- |
| `FUNDRAISE_ENABLED` | on | `false` turns Fundraise off (routes 404, no worker, no webhook branch) |
| `FUNDRAISE_CONTEXT_KEY` | derived from `MCP_INTERNAL_SERVICE_TOKEN` (else `DATABASE_URL`) | the key behind file tickets; the link and viewer-session key is derived from the same secret |
| `FUNDRAISE_S3_ENDPOINT`, `FUNDRAISE_S3_BUCKET`, `FUNDRAISE_S3_ACCESS_KEY_ID`, `FUNDRAISE_S3_SECRET_ACCESS_KEY`, `FUNDRAISE_S3_REGION` (`auto`) | unset: documents in Postgres, 25 MB each | an S3-compatible bucket (Cloudflare R2): new documents up to 100 MB go there; earlier ones stay readable in Postgres |
| `FUNDRAISE_PREMIUM_PRICE_TEST` / `_LIVE` | found by lookup key | a Stripe price to use instead of the one the service finds or creates |
| `FUNDRAISE_LISTEN_DATABASE_URL` | `DATABASE_URL` | a direct connection for LISTEN, if `DATABASE_URL` goes through a transaction pooler |
| `FUNDRAISE_FROM_EMAIL` | `AUTH_FROM_EMAIL` | the sender of Fundraise email |

Stripe objects are not created by hand: on the first Fundraise request after a deploy, the service finds or creates
the Premium product and price (lookup key `trialagents_fundraise_premium_eur_249_monthly_v1`) and the customer portal
configuration, in the mode it runs in, and logs `fundraise_billing_ready`.

## Edits to Intel's own files (`integration/intel-app/edits.mjs`)

The finds are Intel's text with Feasibility merged (main at 8461518). Most Fundraise lines go in right after
Feasibility's. Some edits extend a line that Feasibility's own `edits.mjs` wrote, so a later re-staging of Feasibility
will need its finds to accept the Fundraise text:
- the app lists in `admin-apps.ts` (`ADMIN_APPS`, `PROJECT_APPS`, `ARCHIVABLE`, the destructured `Promise.all`
  results, the comments);
- `SignupApp` in `email.ts`;
- the condition in `start-render.mjs`;
- the `deepEqual` expectations in `tests/admin-app-visibility.test.mjs` and `tests/admin-people-discounts.test.mjs`;
- the comment lines naming the apps.

Part B (steps 9 and 13) adds the assistants (OAuth resources, consent wording, account connection routes, the MCP routes) and the public pages
(`/about` and the rest), as Feasibility's step 9 and its info pages did.

### proxy.ts

- fundraise.trialagents.com: the team app at / and a contact's page at /r/<token>; other paths are the shared site's (that is how /auth works there)
- fundraise.trialagents.com: the public pages have short addresses, as Feasibility's

### scripts/service-workers.mjs

- the Fundraise schema and email loop as one more thread of the shared service process, behind its flag, started with Feasibility's once the CTIS catalog is published (the start peak scripts/workspace-runtime-memory.mjs measures against 512 MiB)
- names Fundraise among the loops

### scripts/start-render.mjs

- start the service workers when only Fundraise is on

### scripts/workspace-runtime-memory.mjs

- the memory check measures the service loops with the Fundraise thread running, as in production
- names Fundraise among the measured loops
- names Fundraise among the loops sharing the service

### .github/workflows/workspace-redesign.yml

- a change to the Fundraise worker runs the memory and service gates, as the Feasibility worker does

### app/lib/admin-apps.ts

- names Fundraise among the apps with their own schema
- Fundraise is an Admin app (after Feasibility, before the archived Site)
- Fundraise projects (data rooms) are listed by the Admin MCP
- a closed Fundraise room counts as archived (fundraise.room.closed_at)
- Fundraise writes example.created by itself when a workspace is first opened (with its example data); that is not use
- reads Fundraise accounts beside the other apps
- Fundraise use per account: as Feasibility, with the example data excluded and its automatic set-up not counted; projects are data rooms
- an account that only opened Fundraise is listed in opened, not apps
- one account's open Fundraise rooms in the Users detail
- the Fundraise room rows of the Users detail (the brief is the room's welcome text)
- Fundraise totals in the Admin MCP project list (examples excluded, closed rooms counted as archived)
- Fundraise rows in the Admin MCP project list, with the workspace owner (rooms have no owner of their own)

### app/api/internal/admin/mcp/route.ts

- the Admin MCP lists Fundraise rooms too (?projectsApp=fundraise); the query is in admin-apps.ts

### ADMIN_USERS_CONTEXT.md

- Admin documentation: Fundraise accounts
- Admin documentation: Fundraise use counts as Feasibility's
- Admin documentation: the recorded sign-up app

### docs/MCP_OPERATIONS.md

- Admin MCP documentation: the project list filter

### tests/admin-app-visibility.test.mjs

- the Admin test creates the real Fundraise schema, so Fundraise is read rather than reported unavailable
- Fundraise fixtures: Alice has an open, a closed and the example room; Dave only opened Fundraise
- Alice uses Fundraise; its counts exclude the example room
- Dave only opened Fundraise
- Dave still only opened Fundraise after using Pipeline
- the Users detail lists Alice's open Fundraise room with its welcome text
- the Admin MCP totals and rows include Fundraise
- without the Pipeline schema the other apps, Fundraise included, still list
- names Fundraise among the real schemas the test creates
- the sign-up email names Fundraise from its host, for a team member and for a contact with a link
- the sign-up email names Fundraise from its two connector resources

### tests/admin-people-discounts.test.mjs

- that test database has no Fundraise schema either, so Fundraise is reported unavailable beside the others
- the same in the Users detail
- names Fundraise in the comment

### app/lib/email.ts

- names Fundraise among the apps sharing sign-up
- Fundraise is a sign-up app (users.signup_app = fundraise)
- a sign-up on fundraise.trialagents.com/auth is a Fundraise sign-up (a team member, or a contact using an account)
- the product name in the admin email
- a sign-up while connecting Claude or ChatGPT to Fundraise is a Fundraise sign-up via that assistant

### app/api/stripe/webhook/route.ts

- Fundraise Premium checkouts and subscriptions (metadata fundraise_workspace) go to Fundraise, behind the flag

### app/auth/page.tsx

- the Fundraise host: a team member, or a contact opening a shared room or update with their account
- a return to /r/<token> is a contact; anything else on the host is a team member
- after signing in, back to the contact's page (/r/<token>) or to the app with its own parameters, never elsewhere
- the Fundraise return comes before the generic destinations
- "Back to home" stays on the Fundraise host
- subtitles: team members sign in to Fundraise; contacts use the address the room or update was shared with

### app/lib/oauth-config.ts

- the two Fundraise OAuth resources, the same polarity as feasibilityResource: () is Claude, (true) is ChatGPT

### app/lib/oauth-validation.ts

- imports the Fundraise resources
- authorization requests for the Fundraise resources are accepted only while Fundraise is on

### app/lib/oauth-account-lock.ts

- imports the Fundraise resources
- Fundraise token issuance is serialized with disconnection, as the other products', while Fundraise is on

### app/oauth/authorize/route.ts

- imports the Fundraise resources from their own module (tests replace oauth-config)
- the consent page checks the Claude connection for /fundraise/claude and the ChatGPT connection for /fundraise/chatgpt, for that resource only
- the Fundraise wording is swapped in after the template is filled, as Feasibility's
- the Fundraise wording replaces the research wording
- the Fundraise consent wording (docs/ASSISTANTS.md › OAuth and connection); it discloses the emails Fundraise sends on its own, without showing them first

### app/api/account/claude/route.ts

- imports the Fundraise resources
- Settings › App on fundraise.trialagents.com shows and removes the Claude connection to Fundraise (?product=fundraise)

### app/api/account/chatgpt/route.ts

- imports the Fundraise resources
- the same for the ChatGPT connection to Fundraise
