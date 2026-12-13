# TrialAgents Fundraise

Investor and stakeholder relations for biotech companies, on fundraise.trialagents.com and in Claude and ChatGPT. One list of organisations and contacts (investors, board members, advisors, experts and KOLs, grant bodies) with segments and statuses the user creates; updates drafted by the assistant and sent by secure link or recorded as shared in a meeting; and data rooms built from one document library, shared for a set period with an optional CDA, with view tracking and private questions. Built on TrialAgents Feasibility: the same shell, team, emails, CDA flow and assistant tools.

Status: prototype approved (13 Dec 2026). Part A of production, the web app, is built and staged into the Intel app in one pull request, not merged yet ([Release](docs/RELEASE.md)). Part B, the assistants, comes next.

## Working on it

```bash
npm install
npm test          # server, viewer, files and the browser flows (Playwright)
npm run dev       # http://localhost:4317 with a stand-in sign-in, mail kept in memory (/dev/mail)
npm run build && node scripts/stage-app.mjs /path/to/intel_agent_app   # install into an Intel checkout
```

`app/server/` is the server (schema, store, viewer, files, mail, billing), `app/shared/` the code the page and the server share, `app/web/` the page (team app and the contact's page), `integration/intel-app/` the adapter, routes, worker and edits for the Intel app, `prototype/` the approved prototype.

## Documents

- [Scope and interface decisions](docs/SCOPE.md): what the product does, tab by tab, with the decisions taken
- [Emails and notifications](docs/NOTIFICATIONS.md)
- [Production app](docs/PRODUCTION.md): server, viewer page, documents and storage, email, billing and hosting inside the Intel web service
- [Claude and ChatGPT](docs/ASSISTANTS.md): tools, panels, plugins, listing and review cases
- [Build plan](docs/BUILD_PLAN.md): prototype, review, then production, with the progress log
- [Release](docs/RELEASE.md): what is where, merge order, one-time setup and checks after deploy
- [Market research](docs/RESEARCH.md): the tools compared and what is specific to biotech
