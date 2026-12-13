// Public listing, setup, support and legal pages for TrialAgents Fundraise, with the same structure as Feasibility's
// feasibility-info pages. Served at fundraise.trialagents.com/<section> (proxy.ts rewrites /about, /connectors, /support,
// /privacy and /terms here) without signing in; linked from both plugin manifests, the OAuth resource metadata and
// Settings › Support inside the assistants. Staged from tarous89/trialagents_fundraise (integration/intel-app/app).
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PLUGIN_PUBLISHER_ADDRESS as address, PLUGIN_PUBLISHER_NAME as publisher } from '@/app/lib/plugin-publisher';
import styles from './information.module.css';

const email = 'contact@trialagents.com';
const base = 'https://fundraise.trialagents.com/';
const pages = {
  about: {
    title: 'TrialAgents Fundraise',
    description: 'Investor and stakeholder relations for biotech and life-sciences companies: keep investors, board members, advisors and grant bodies in one list, draft and send updates, and share data rooms with CDAs, access periods and questions with your team in TrialAgents Fundraise.',
    body: <>
      <p>Keep one list of organisations and contacts (investors, board members, advisors, experts and grant bodies) with the segments and statuses you create, next steps, owners and notes. Import a list you already have; organisations your assistant suggests carry the sources it used, and it adds only those you approve. Neither Fundraise nor your assistant looks up people’s contact details.</p>
      <p>Draft updates and board packs, send them by secure link to segments, organisations or contacts, or record an update you shared in a meeting or call. Build data rooms from one document library, with folders and an optional confidentiality agreement (CDA), and share a room for a set period. Choose what waits until the CDA is final and what can be downloaded, with an optional watermark.</p>
      <p><strong>What contacts see.</strong> A contact opens a room or an update from the link in their email and confirms their address with a six-digit code sent to it (valid 10 minutes), or signs in with a TrialAgents account. They see only what was shared with them: the room’s documents they may open, its CDA, and their own questions and answers, never other contacts, notes, statuses or the team’s activity. They can ask questions privately and, when the room allows it, add a colleague.</p>
      <p><strong>What is tracked.</strong> For each contact Fundraise records when they open a room or an update, which documents they view and for how long, and what they download. Nothing is recorded per page, and no screenshots are taken. View only and watermarks deter copying, but cannot prevent someone from photographing a screen or retyping a document.</p>
      <p>Work as a team. Read-only members can open the workspace. Editors can change organisations, contacts, updates, documents and rooms, and email contacts. Owners also manage workspace settings, the team and billing. Everyone chooses their own notifications, and the activity log shows every change. Connect your TrialAgents account to return to the same workspace in your browser or assistant.</p>
      <p>Emails your assistant drafts for contacts are shown to you, and can be edited, before they are sent. Fundraise also sends automatic emails without showing them first: the sign-in codes contacts ask for, heads-ups 3 days and 1 day before a contact’s access to a room ends, a notice when access has ended (when the room’s setting is on), CDA reminders after the days set in Settings › App (7 by default; 0 turns them off), a receipt to a contact who asks a question, your team’s notifications, and a weekly summary for those who turn it on. The example data never emails anyone. A CDA becomes final only when someone marks it: a person on your team in the app, or your assistant when you ask, never automatically.</p>
    </>,
  },
  connectors: {
    title: 'Fundraise connector guide',
    description: 'Connect ChatGPT or Claude to your Fundraise workspace and check what your account can do.',
    body: <>
      <h2>Before you connect</h2>
      <p>Use the TrialAgents account that owns the workspace or received its invitation. Keeping your list, drafting updates and building rooms are free. Emailing contacts (sending updates and sharing rooms) and inviting team members need the Premium plan; the owner manages the plan on this website. Your assistant workspace may also require an administrator to enable connectors.</p>
      <h2>Connect ChatGPT</h2>
      <p>Open Plugins and select TrialAgents Fundraise if it is available to your workspace. Choose Connect and sign in to TrialAgents. If you are setting up a custom MCP connection, select Add custom MCP server and enter <code>https://mcp.trialagents.com/fundraise/chatgpt</code>. Choose OAuth and complete the sign-in prompt.</p>
      <h2>Connect Claude</h2>
      <p>Open Customize → Connectors and select TrialAgents Fundraise if available. For a custom connection, add a remote connector with <code>https://mcp.trialagents.com/fundraise/claude</code>. If you are asked to choose an OAuth client for manual setup, choose automatic registration. Select Connect and sign in to TrialAgents.</p>
      <h2>Try it in a conversation</h2>
      <p>Ask “Who has been most active in the Series A diligence room this week, and whose access ends soon?” to read the example data for Lumen Bio, a fictional company, that every new workspace starts with. To try a write as an editor or owner, ask “Add Fjord Bio Fund, an investor fund in Oslo, and put it in a new segment called Leads.” The example data never emails anyone.</p>
      <h2>Access and troubleshooting</h2>
      <p>If a workspace is missing, check the email you signed in with and whether you accepted its invitation. If you can read the workspace but cannot save changes, ask the workspace owner to check your role. A contact must confirm the email address the room or update was shared with; a revoked, ended or closed share needs a new one. For an expired sign-in, reconnect the affected assistant using its own URL above. To stop using a connector, disconnect it in that assistant’s connection settings or in Settings › App on this website. Your workspace data stays available to authorized members.</p>
    </>,
  },
  support: {
    title: 'Fundraise support',
    description: 'Get help with account connections, workspace access, contacts, updates, data rooms, CDAs, emails or invitations.',
    body: <>
      <p>For product support, privacy requests or a security concern, email us below. Tell us whether you were using the browser, ChatGPT or Claude, the room or update concerned, what you were trying to do, and the error message or reference if there was one. Keep passwords, access tokens and confidential documents out of your message.</p>
      <p>If you received a room or an update from a company using Fundraise and want your details removed, ask that company, or email us with the subject “Remove my details” and the name and email address concerned.</p>
      <p>For setup steps or help with sign-in and permissions, see the <Link href="/connectors">connector guide</Link>.</p>
    </>,
  },
  privacy: {
    title: 'Fundraise privacy policy',
    description: 'How TrialAgents handles your account, workspace and contact information when you use Fundraise in a browser, ChatGPT or Claude, and when you open a room or update shared with you.',
    body: <>
      <h2>Who handles your information</h2>
      <p>{publisher}, {address}, operates TrialAgents Fundraise. Use the email below for privacy requests. Each workspace belongs to a company, which decides whom it keeps in its list and what it shares with them; for those records the company is responsible and we process them on its behalf. Its owner controls membership and can help with requests concerning the company’s records.</p>
      <h2>What we process and why</h2>
      <p>We use account names, email addresses, sign-in information and membership roles to provide access to workspace members. We store what members save so the team can manage its investor and stakeholder relations together: organisations and contacts with their segments, statuses, next steps, owners and notes; updates (drafts, sent and recorded), their comments and internal notes; documents and their versions; rooms with their settings, CDAs, shares and questions. Activity history records who changed what and when, including changes made through ChatGPT or Claude.</p>
      <p><strong>Contacts.</strong> We store the contacts a team adds (names, email addresses, job titles, organisations and phone numbers if given) and the colleagues a contact adds when a room allows it. Contacts come only from the team: added by hand, imported from a list it approves, or given to an assistant in the conversation. Organisations an assistant suggests from web search carry their sources. We do not buy contact lists, scrape websites or look up people’s contact details. We process contacts’ professional details on the basis of legitimate interests (Article 6(1)(f) GDPR): the company’s management of its investor and stakeholder relations and what it chose to share.</p>
      <p><strong>Viewing activity.</strong> When a contact opens a room or an update shared with them, we record when they opened it, which documents they viewed and for how long, what they downloaded, and the questions they asked, so the team can follow up. We record nothing per page and take no screenshots. To confirm a contact’s address we email a six-digit code, stored only as a digest and valid 10 minutes, and set a cookie that keeps them signed in to that workspace’s pages for 30 days. A watermark, when the room uses one, prints the contact’s email address and the date on the documents they view or download.</p>
      <p><strong>CDAs and files.</strong> We store the CDA a room uses, the signed copy a contact returns or the team uploads, when it was downloaded and returned, and who marked it final (a person in the app, or an assistant at a member’s request, recorded as such in the activity log). In ChatGPT, an attached file is fetched from ChatGPT’s file storage only when you ask to add it.</p>
      <p>If you contact support, we use the information you send to respond. For paid plans, we process customer and subscription identifiers, subscription status and billing events to manage access. Stripe handles payment details during website checkout.</p>
      <h2>Who receives information</h2>
      <p>Authorized members can read information in their workspace. A contact sees only what was shared with them: the room’s documents they may open, its CDA and their own questions and answers, or the update sent to them; never other contacts, notes, statuses or the team’s activity. What waits for the CDA is withheld until the CDA is marked final. When you use ChatGPT, OpenAI receives the tool results returned to that conversation. When you use Claude, Anthropic receives them. Those results can include organisations, contacts, updates, documents and room activity you ask the assistant to read. Fundraise processes the inputs the assistant sends to its tools. The assistant provider’s terms and account settings govern its handling of your conversation.</p>
      <p><strong>Emails.</strong> Hosting and authentication providers help run the service. Resend delivers emails, which include the sender name, the company name, the room or update title and the message text. Emails to contacts go to the people the team chooses: updates, room shares, reminders, notices about room changes, answers and access changes are drafted and shown to the sender before they are sent. Without that review, Fundraise also sends the sign-in codes contacts ask for, heads-ups 3 days and 1 day before a contact’s access to a room ends, a notice when access has ended (when the room’s setting is on), CDA reminders after the days set in Settings › App (7 by default; 0 turns them off) and a receipt to a contact who asks a question. Team notifications and the weekly summary go to workspace members according to their notification preferences. The example data never emails anyone.</p>
      <h2>How long information is kept</h2>
      <p>Records are kept in the workspace until a member removes them. Archiving an organisation or contact hides it and stops queued emails to it. Deleting a room ends every contact’s access to it at once; its documents stay in the library. Removing a record that was shared with keeps what is needed for the history of what was shared. Workspace audit entries have no automatic expiry in the application and cannot be deleted from it. Disconnecting an assistant ends its connection and preserves saved workspace data.</p>
      <p>The workspace database is hosted by Render in Frankfurt. Render’s rolling point-in-time recovery window is up to seven days. That window applies to provider-managed recovery copies. Contact us about separately retained records or a particular deletion request.</p>
      <p>The screen an assistant last saw is kept for a day. Email codes expire after 10 minutes and a contact’s sign-in cookie after 30 days. Team invitation links expire after 7 days. A contact’s link stops working when their access ends, is revoked or the room is closed or deleted. Link expiry ends the ability to use the link and does not itself erase its email or audit history.</p>
      <h2>Your choices and rights</h2>
      <p>You can edit or remove organisations, contacts, updates, documents and rooms, change notification preferences and CDA reminders, remove members, disconnect an assistant, or ask for access, correction, erasure, restriction, objection or a portable copy of your personal data, as applicable. A contact can ask the company that shared with them, or us: email us with the subject “Remove my details” and the name and email address concerned. Email us to request deletion or to ask what remains in history or backups. You may also lodge a complaint with your data protection authority, including the <a href="https://www.datenschutz-berlin.de/buergerinnen-und-buerger/beschwerde/">Berlin data protection authority</a>.</p>
    </>,
  },
  terms: {
    title: 'Fundraise terms of service',
    description: 'These terms cover use of TrialAgents Fundraise in a browser and through its ChatGPT and Claude connectors.',
    body: <>
      <p>TrialAgents Fundraise is operated by {publisher}, {address}. By using Fundraise you agree to these terms. If you act for an organization, you must have authority to do so.</p>
      <p>Use Fundraise for lawful investor and stakeholder relations with material you have the right to process and share, including the contacts you add, the documents you upload and the emails you send. Protect your credentials and respect workspace permissions. You retain rights to your submitted material. TrialAgents retains rights to its software.</p>
      <p>Review drafts, suggestions and summaries before relying on them, and check what you send investors: updates and documents you share are your company’s communications, including any forward-looking statements. Fundraise is not a securities offering platform and gives no legal, financial or investment advice. Choosing whom to contact, what you share, how long access lasts, marking CDAs final (in the app, or through your assistant when you ask; never automatically) remain your decisions, and emails cannot be recalled once sent. View only and watermarks deter copying but cannot prevent it. Keeping your list, drafting updates and building rooms are free. Emailing contacts and inviting team members require the Premium plan. Owners manage subscriptions through the web app’s Billing page. The website checkout and any separate purchase agreement govern purchases made there.</p>
      <p>We aim to provide reliable access. Service availability and generated results vary. Your mandatory legal rights and any separate written agreement continue to apply.</p>
    </>,
  },
} as const;

type PageProps = { params: Promise<{ section: string }> };

function getPage(section: string) {
  if (!Object.hasOwn(pages, section)) notFound();
  return pages[section as keyof typeof pages];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { section } = await params;
  const { title, description } = getPage(section);
  const url = base + section;
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url, siteName: 'TrialAgents Fundraise', type: 'website' },
    twitter: { card: 'summary', title, description },
  };
}

export default async function FundraiseInformation({ params }: PageProps) {
  const { section } = await params;
  const page = getPage(section);
  return (
    <main className={styles.page}>
      <article className={styles.article} aria-labelledby="information-title">
        <header>
          <p className={styles.publisher}>TrialAgents Fundraise · {publisher}</p>
          <h1 id="information-title">{page.title}</h1>
        </header>
        <div className={styles.copy}>
          <p>{page.description}</p>
          {(section === 'privacy' || section === 'terms') && <p><small>Updated <time dateTime="2026-12-13">13 December 2026</time></small></p>}
          {page.body}
          <p><a href={'mailto:' + email}>{email}</a></p>
        </div>
        <nav className={styles.links} aria-label="Fundraise information">
          {Object.entries(pages).filter(([id]) => id !== section).map(([id, info]) => (
            <Link key={id} href={'/' + id}>{info.title}</Link>
          ))}
          {/* The app is a route handler, not a Next page: load it in full. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Open TrialAgents app</a>
        </nav>
      </article>
    </main>
  );
}
