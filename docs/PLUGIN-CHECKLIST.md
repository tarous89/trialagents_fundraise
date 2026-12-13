# Plugin checklist: Fundraise against Pipeline and Feasibility

Checked on 13 Dec 2026 against `tarous89/trialagents_pipeline` (Claude plugin 0.3.2, ChatGPT 0.2.7), `trialagents_outsource` (0.1.7 / 0.1.6) and `trialagents_feasibility` (0.1.2, the latest). Where Fundraise differed, Feasibility's decision was followed. ✅ means it was already right; 🔧 means it was changed in this check.

## How the plugins are built from the web app

| | Pipeline (first) | Feasibility (latest), followed by Fundraise |
| --- | --- | --- |
| Panel | The standalone Pipeline workspace rendered inside the assistant | The whole web app bundled into one HTML document per assistant (`dist/fundraise-claude.html`, `fundraise-chatgpt.html`), with an empty CSP. Data travels through the app-only tool `fundraise_workspace_request`; files up to 8 MB go through the panel. ✅ |
| Same code as the website | Shared operations | The same `app.js`, with host branches (`window.fundraiseHost`): *Open app* only in the header, the host's own assistant button only, Personal and Support as in-panel forms, Billing and Team on the website, no plans or prices. ✅ |
| Public pages | `pipeline.trialagents.com/pipeline-info/<section>` | `<product>.trialagents.com/<section>` (about, connectors, support, privacy, terms), rewritten in `proxy.ts` to `app/<product>-info/[section]`; Outsource, CTIS and Feasibility use it. ✅ Fundraise has the same five pages, the same CSS file and the same sections (connectors 5, privacy 5). |

## How Claude and ChatGPT differ (both products)

| | Claude | ChatGPT |
| --- | --- | --- |
| Tools | Four: open, read, edit, send email ✅ | One per operation, named `<verb>_fundraise_<noun>`, onto the same handlers; email stays its own tool ✅ |
| Panel resource | `ui.domain` = `<sha256(server URL)[:32]>.claudemcpcontent.com`, content-hashed URI, `preferredDisplayMode: fullscreen`, no display-mode request ✅ | `openai/outputTemplate` on `open_fundraise` only, `openai/widgetDomain`, widget CSP with no Stripe, full screen asked once after the first render ✅ |
| App-only tool | `ui.visibility: ['app']` ✅ | also `openai/widgetAccessible: true`, `openai/visibility: private` ✅ |
| Files | Base64 up to 8 MB, or the panel ✅ | `openai/fileParams` with an object schema, downloaded only from ChatGPT's file store, 4 hops, 8 MB ✅ |
| OAuth | Automatic registration against the discovery document ✅ | `mcp.json` with authorize and token URLs (shims that fill a missing `resource`) and the registration URL ✅ |
| Package | `.claude-plugin/plugin.json`, `.mcp.json` `{type: http}`, skill, README, `./icon.png` at the root, marketplace; the submission sheet holds prompts and cases ✅ | `plugin.json` (interface, 3 prompts, 4 icons, onboarding skill, 5 + 3 cases, `commerce: false`, publication), `mcp.json`, skill, README with a Files section ✅ |
| Window API | MCP Apps bridge only | MCP Apps bridge only, never `window.openai` ✅ (🔧 now asserted in the ChatGPT panel test too) |

## Fixes that earlier reviews required

| Lesson (where it came from) | Fundraise |
| --- | --- |
| Inside the assistants, Billing and Team open the website's Settings in a new tab; the panel stays where it was (Feasibility 0.1.2) | 🔧 Was an in-panel plan page with an "Open Billing on the website" button. Now the tabs open `fundraise.trialagents.com/?workspace=…#setup/billing` or `#setup/team`; tested in both panels. |
| No plans, prices or plan buttons inside the assistants; the paid-plan prompt says what is not included (Outsource 0.1.3, Pipeline) | 🔧 The plan gate inside the assistants named "Premium" and had a button. It now says "This workspace's plan does not include emailing contacts…" and "The workspace owner manages the plan in the Fundraise web app." Its one button, "See current subscription" (added at the user's request), opens Billing on the website; tested. Server 402 texts were already neutral. ✅ |
| No plan wording in the ChatGPT long description or release notes (Outsource 0.1.5) | ✅ |
| `commerce: false` with a commerce description that names no price (Outsource, Feasibility) | ✅ (the packager refuses a price) |
| Support inside the panels links the Privacy, Terms and Support pages (Feasibility) | 🔧 Added a Legal panel to Support inside both assistants; tested. Personal also gets Feasibility's "Password and sign-in" panel. |
| `homepage` and `websiteURL` are the About page; `documentationUrl` the connector guide (Feasibility 0.1.1) | ✅ |
| `tools_triggered` lists tool names only; directions go in `expected_behavior` (Feasibility 0.1.1) | ✅ |
| Review cases match the example data as seeded, all positive cases on it, one negative case about the activity log (Outsource 0.1.4, Feasibility) | ✅ after the fix to four cases earlier today; each case's tool calls were run on fresh example data for both hosts. |
| No member roster or member IDs in reads; people named by email or name and resolved on the server (Feasibility 0.1.1) | ✅ Reads return names; owner, assignee and team changes take an email or name. |
| Tool descriptions do not route "anything that changes what a contact can open" to the email tool (Feasibility 0.1.1) | ✅ |
| Screen routing in the instructions and skills (Feasibility 0.1.2) | ✅ |
| Truthful annotations; anything that can email is open world (Feasibility) | ✅ (comments and assigned questions notify a team member, so they are open world) |
| Clean icons: no metadata chunks, under 16 KB, no shell-like bytes (Intel plugin flagged twice; Feasibility packager) | ✅ The TrialAgents mark, byte for byte Feasibility's; the packager checks it. |
| Claude icon at the plugin root as `./icon.png` (Pipeline 0.3.2, Outsource 0.1.7) | ✅ |
| README section on people's data: source, legal basis, opt-out (Claude directory refused the Intel plugin without it) | ✅ Adapted: contacts come only from the team; Article 6(1)(f); "Remove my details". |
| Each package names only its own assistant (Feasibility) | ✅ Packager and `tests/naming.test.mjs`. |
| Every automatic email disclosed everywhere (Outsource 0.1.3) | ✅ Instructions, tool text, skills, READMEs, listing, consent page, About and Privacy. |
| Subtitle ≤ 30 characters, ≤ 3 prompts, 5 + 3 cases, no `.app.json` in the submission ZIP | ✅ Packager checks. |
| Category | 🔧 Was "Business". Every earlier app uses "Scientific Research", so Fundraise now does too, with a category justification in the Claude form. |
| Public page footer link reads "Open TrialAgents app" (Feasibility) | 🔧 Was "Open TrialAgents Fundraise". |
| Privacy answers written for the Claude form (Feasibility) | ✅ `docs/CLAUDE-SUBMISSION.md` |

## Left for the real-account test

- The panels in real Claude and ChatGPT, the consent page wording, and Disconnect on the website.
- The public pages on `fundraise.trialagents.com` (this environment cannot reach that host).
