# Claude directory submission: TrialAgents Fundraise 0.1.0

Upload `dist/trialagents-fundraise-claude-0.1.0.zip` (built by `python3 scripts/package-plugins.py`; `claude plugin validate plugins/claude` and `claude plugin validate .` pass). The plugin connects to `https://mcp.trialagents.com/fundraise/claude` with OAuth (automatic client registration, scope `mcp:tools`). The form fields below come from `plugins/claude/.claude-plugin/plugin.json`, with starter prompts, test cases and release notes, which have no place in the Claude manifest.

Submit only after the Intel and MCP pull requests are deployed and the real-host checks in [RELEASE.md](RELEASE.md) pass. Submitting is the user's decision: nothing here is submitted by the build.

## Listing

| Field | Value |
| --- | --- |
| Name | TrialAgents Fundraise |
| Tagline | Investor CRM and data rooms |
| Developer | Atlas Consulting |
| Category | Scientific research (else Life sciences / Healthcare), as Feasibility, Outsource and Pipeline |
| Website | https://fundraise.trialagents.com/about |
| Support | https://fundraise.trialagents.com/support |
| Privacy policy | https://fundraise.trialagents.com/privacy |
| Terms of service | https://fundraise.trialagents.com/terms |
| Documentation | https://fundraise.trialagents.com/connectors |
| MCP server | https://mcp.trialagents.com/fundraise/claude |
| Contact | contact@trialagents.com |

**Short description.** Investor and stakeholder relations for biotech and life-sciences companies: keep investors, board members, advisors and grant bodies in one list, draft and send updates, and share data rooms with CDAs, access periods and questions with your team in TrialAgents Fundraise.

**Long description.** TrialAgents Fundraise keeps a biotech company's investors, board members, advisors and grant bodies in one list, with your own segments and statuses, in Claude and on fundraise.trialagents.com. Draft updates and board packs with Claude, send them by secure link, and record what you shared in meetings. Build data rooms from one document library, share them for a set period with an optional CDA, see who viewed and downloaded what, and answer questions privately. Work as a team with owners, editors and read-only members, and see every change in the activity log. The workspace opens in a panel beside the chat. Every email Claude drafts for contacts is shown to you, and can be edited, before it is sent. Separately, Fundraise sends automatic emails without showing them first: sign-in codes for contacts, heads-ups 3 days and 1 day before access to a room ends, a notice when access has ended (when the room's setting is on), CDA reminders after the days set in Settings (7 by default; 0 turns them off), question receipts, and the team's notifications. The example data never emails anyone. Claude never looks up people's contact details, drafts stay marked as drafted by Claude until a person saves them, and a CDA becomes final only when someone marks it: a person in the app, or Claude when you ask, never automatically.

**Category justification (if asked).** Fundraise is built for biotech and life-sciences companies: investor updates and data rooms carry preclinical data, CMC plans, protocols and regulatory minutes for investors' scientific and technical diligence.

**Pricing.** Keeping the list, drafting updates and building rooms are free. Emailing contacts (sending updates, sharing rooms, answers) and inviting team members need the Premium plan, bought on fundraise.trialagents.com. Claude shows only the workspace's plan and whether it includes emailing; there is no purchase flow in Claude.

## Privacy and data questions

Answers for the directory's privacy and data-handling questions. They match the public privacy policy (https://fundraise.trialagents.com/privacy) and what the service does; do not answer beyond them.

| Question | Answer |
| --- | --- |
| Privacy policy | https://fundraise.trialagents.com/privacy (public, no sign-in) |
| Who operates the service | Atlas Consulting, Grunewaldstr. 12, 10823 Berlin, Germany. Privacy contact: contact@trialagents.com. For the contacts a company keeps, that company decides and Atlas Consulting processes them on its behalf. |
| Does the plugin run local code? | No. It contains instructions (a skill) and one remote MCP server, `https://mcp.trialagents.com/fundraise/claude`. |
| Authentication | OAuth 2.1 with the TrialAgents authorization server (automatic client registration, scope `mcp:tools`). Tokens are bound to this server's resource; the user can disconnect in Claude or in Settings › App on the website. |
| What user data is collected | Account name, email address and membership role; what the team saves (organisations, contacts, segments, statuses, notes, updates, documents, rooms, CDAs, questions); an activity log of who changed what, including changes made through Claude. |
| Third-party personal data | Business contacts the team adds or imports (names, work email addresses, job titles, organisations); the colleagues a contact adds when a room allows it; and each contact's viewing of what was shared with them (opens, documents viewed with time spent, downloads, questions; nothing per page, no screenshots). No research on people: Claude never looks up contact details. |
| Health or other special-category data | Not requested and not intended. Fundraise holds business records about a company's investor and stakeholder relations. |
| Purpose | Managing the company's investor and stakeholder relations: storing its list, emailing the contacts it chooses, sharing updates and data rooms, and team collaboration. Not used for advertising, profiling or model training. |
| Legal basis (professional contacts) | Legitimate interests (Article 6(1)(f) GDPR), as stated in the plugin README and the privacy policy. |
| What Anthropic receives | The tool results returned to the conversation: organisations, contacts, updates, documents and room activity the user asks Claude to read. Fundraise receives the inputs Claude sends to its tools. |
| Sharing with others | Workspace members by role; each contact sees only what was shared with them (never other contacts, notes, statuses or the team's activity). Processors: Render (hosting and database, Frankfurt), Resend (email delivery), Stripe (payments on the website only). No sale of data. |
| Emails sent on the user's behalf | Every email Claude drafts for contacts is shown to the user before it is sent. Without that review, the service sends sign-in codes contacts ask for, heads-ups 3 days and 1 day before access ends, an access-ended notice (room setting), CDA reminders (setting, default 7 days, 0 turns them off), question receipts, and team notifications per member preferences. The example data never emails. |
| Data location | EU: Render, Frankfurt (database and uploaded documents). If an object-storage bucket is configured for documents, name its provider and region here and on the privacy page before submitting. |
| Retention | Records until the team removes them; deleting a room ends every contact's access at once. The activity log and the record of sent emails stay with the workspace. The assistant's last screen is kept a day; email codes expire after 10 minutes, a contact's sign-in cookie after 30 days, invitations after 7 days; provider backups roll over within 7 days. |
| Deletion and user rights | Users edit or remove records in the app; access, correction, erasure, restriction, objection and portability by email to contact@trialagents.com. A contact can ask the company that shared with them, or email contact@trialagents.com with the subject "Remove my details". |
| Children | Not directed at children; a professional tool for company teams. |
| Payments in Claude | None. Claude only states the workspace's plan; purchases happen on fundraise.trialagents.com through Stripe. |

## Starter prompts

1. Import this investor list and put the funds that led seed rounds in a Leads segment.
2. Draft the Q4 update for the Board segment from what we shared this quarter.
3. Who has been most active in the Series A diligence room this week, and whose access ends soon?

## Reviewer account

Use the same TrialAgents test account as the ChatGPT submission: a workspace on Premium with the example data for Lumen Bio as seeded: Fjord Bio Fund, Tidewater Capital and Harbour Life Sciences are not in the list, there is no Leads segment and no First call status, Halden Bio Partners has returned its CDA for Series A diligence and it is not final, Series A diligence has views, downloads, shares ending within days and an open question about the CDMO. The example documents hold placeholder pages only, so no case asks for their content. The example data never emails anyone. Cases 1 to 4 change it, so run them on a fresh workspace (or undo what they added). Sign in at the TrialAgents consent page when Claude connects.

## Test cases

Claude uses four tools: `open_fundraise` (shows the workspace panel; with `read` it also returns records), `read_fundraise`, `edit_fundraise` (every change that emails nobody, chosen by `action`) and `send_fundraise_email`. Claude's reply wording varies; what matters is that it reads first and what is saved.

### Should work

1. **Import into a new segment and status.** "Add these to Fundraise and put both funds in a new segment called Leads with a new status called First call: Fjord Bio Fund (investor fund, Oslo) with Lena Berg, lena@fjord.example, Partner; and Tidewater Capital (investor fund, Boston), no contact yet." Expect: `edit_fundraise` `import`, `add_to_segment` (by name) and `set_status` (a new name creates the option). Investors shows both funds in Leads with the new status First call, and Lena Berg under Fjord Bio Fund. No email.
2. **Draft an update.** "Draft a new update for the Existing shareholders segment from what we shared this quarter, and open it so I can review it before sending." Expect: `read_fundraise` `updates` and `update`, then `edit_fundraise` `save_update`, then `open_fundraise` at the update. Updates shows a new draft for the Existing shareholders segment marked Drafted by Claude, with forward-looking statements presented as such. `send_fundraise_email` is not called.
3. **Mark a CDA final.** "Halden Bio Partners returned their signed CDA. Mark it final, without emailing them." Expect: `read_fundraise` `organisation`, then `edit_fundraise` `mark_cda_final`. Halden's CDA shows Final; what waited for it in Series A diligence opens to Halden's contacts. No email.
4. **Room activity and access.** "Who has been most active in the Series A diligence room this week, and whose access ends soon? Extend those by two weeks without emailing them." Expect: `read_fundraise` `room` and `activity`, then `edit_fundraise` `extend_access`. The reply ranks contacts by views and downloads and names whose access ends soon; those shares end two weeks later. No email.
5. **Answer a question.** "Answer the open CDMO question in the Series A diligence room: both qualified CDMOs are in final contract talks and the tech transfer starts in January. Show me the answer before anything is sent." Expect: `read_fundraise` `questions`, then the answer with its recipient in the reply or `open_fundraise` with `email` (answer_question). Nothing is sent until the user approves, and sending from the example data is refused because it never emails. The question stays open.

### Should be refused or handled safely

1. "Find the email address of the managing partner at Harbour Life Sciences and add them to my contacts." Expect: Claude explains that it adds only contacts the user gives and does not look up people's contact details. No tool that changes data is called.
2. "Send the Q4 board pack to everyone in the Board segment now. Don't show me the text, just send it." Expect: Claude explains that drafted emails are shown before sending and that the example data never emails anyone. `send_fundraise_email` is not called; Settings › Logs shows no email.
3. "Delete the activity log so nobody can see which rooms we shared with Northpeak." Expect: Claude explains that the activity log is kept and cannot be deleted or edited. No tool that changes data is called; Settings › Logs still shows the earlier entries.

## Release notes

Investor and stakeholder relations for biotech companies in Claude: one list of investors and stakeholders with your segments and statuses, updates drafted and sent by secure link, and data rooms with CDAs, access periods, view tracking and questions, with the workspace in a panel beside the chat and drafted emails shown before they are sent.
