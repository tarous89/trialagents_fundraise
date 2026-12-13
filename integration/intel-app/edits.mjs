// Edits to Intel's own files, applied by scripts/stage-app.mjs: each an exact search-and-replace on one file.
// {file, why, find, replace}: `find` must occur exactly once unless `replace` is already there (the edit was made).
// The checklist with the reasons is INTEL-EDITS.md. Copied from TrialAgents Feasibility's edits.mjs; the finds are the
// text Intel has with Feasibility merged (main at 8461518), so most Fundraise lines go in right after Feasibility's.
// Texts with backslashes (regular expressions) are String.raw, so they reach Intel's files exactly as written here;
// none of those contains a backtick or a ${…}. Texts with backticks or ${…} (SQL in admin-apps.ts) are escaped.
// Each replacement names Fundraise, so an edit already made is recognised and skipped.

// Step 9: the assistants' OAuth (resources, validation, lock, consent wording, connection checks, account routes), the
// sign-up attribution of a connection, and the admin test of it. The MCP and .well-known routes are copied files.
const STEP_9 = [
  {file: 'app/lib/oauth-config.ts', why: 'the two Fundraise OAuth resources, the same polarity as feasibilityResource: () is Claude, (true) is ChatGPT',
    find: `export function feasibilityResource(chatgpt=false){
 return oauthResource().replace(/\\/mcp$/, '')+(chatgpt?'/feasibility/chatgpt':'/feasibility/claude');
}`,
    replace: `export function feasibilityResource(chatgpt=false){
 return oauthResource().replace(/\\/mcp$/, '')+(chatgpt?'/feasibility/chatgpt':'/feasibility/claude');
}

/** TrialAgents Fundraise: served by this web service at /fundraise/claude and /fundraise/chatgpt, forwarded from the MCP hostname. */
export function fundraiseResource(chatgpt=false){
 return oauthResource().replace(/\\/mcp$/, '')+(chatgpt?'/fundraise/chatgpt':'/fundraise/claude');
}`},
  {file: 'app/lib/oauth-validation.ts', why: 'imports the Fundraise resources',
    find: `outsourceResource, feasibilityResource, oauthClaudeResource, oauthResource, oauthResearchResource } from "./oauth-config";`,
    replace: `outsourceResource, feasibilityResource, fundraiseResource, oauthClaudeResource, oauthResource, oauthResearchResource } from "./oauth-config";`},
  {file: 'app/lib/oauth-validation.ts', why: 'authorization requests for the Fundraise resources are accepted only while Fundraise is on',
    find: `      ...(process.env.FEASIBILITY_ENABLED!=='false'?[feasibilityResource(),feasibilityResource(true)]:[]),
`,
    replace: `      ...(process.env.FEASIBILITY_ENABLED!=='false'?[feasibilityResource(),feasibilityResource(true)]:[]),
      ...(process.env.FUNDRAISE_ENABLED!=='false'?[fundraiseResource(),fundraiseResource(true)]:[]),
`},
  {file: 'app/lib/oauth-account-lock.ts', why: 'imports the Fundraise resources',
    find: `import {pipelineResource,ctisResource,outsourceResource,feasibilityResource,oauthClaudeResource,oauthResearchResource} from './oauth-config';`,
    replace: `import {pipelineResource,ctisResource,outsourceResource,feasibilityResource,fundraiseResource,oauthClaudeResource,oauthResearchResource} from './oauth-config';`},
  {file: 'app/lib/oauth-account-lock.ts', why: 'Fundraise token issuance is serialized with disconnection, as the other products\', while Fundraise is on',
    find: `||(process.env.FEASIBILITY_ENABLED!=='false'&&(resource===feasibilityResource()||resource===feasibilityResource(true))))await tx.execute(`,
    replace: `||(process.env.FEASIBILITY_ENABLED!=='false'&&(resource===feasibilityResource()||resource===feasibilityResource(true)))||(process.env.FUNDRAISE_ENABLED!=='false'&&(resource===fundraiseResource()||resource===fundraiseResource(true))))await tx.execute(`},
  {file: 'app/oauth/authorize/route.ts', why: 'imports the Fundraise resources from their own module (tests replace oauth-config)',
    find: `import { feasibilityResource } from "@/app/lib/feasibility-resource";
`,
    replace: `import { feasibilityResource } from "@/app/lib/feasibility-resource";
import { fundraiseResource } from "@/app/lib/fundraise-resource";
`},
  {file: 'app/oauth/authorize/route.ts', why: 'the consent page checks the Claude connection for /fundraise/claude and the ChatGPT connection for /fundraise/chatgpt, for that resource only',
    find: `  const isFeasibility=[feasibilityResource(),feasibilityResource(true)].includes(parameters.resource);
  const connected=(parameters.resource===oauthClaudeResource()||parameters.resource===pipelineResource(true)||parameters.resource===ctisResource()||parameters.resource===outsourceResource()||parameters.resource===feasibilityResource())
    ? await hasClaudeConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource||isFeasibility?parameters.resource:undefined)
    : await hasChatGPTConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource||isFeasibility?parameters.resource:undefined);
  return consentPage(requestId, client.clientName, callbackHost, user.email,connected,isPipeline,isCtis,isOutsource,isFeasibility);`,
    replace: `  const isFeasibility=[feasibilityResource(),feasibilityResource(true)].includes(parameters.resource);
  const isFundraise=[fundraiseResource(),fundraiseResource(true)].includes(parameters.resource);
  const connected=(parameters.resource===oauthClaudeResource()||parameters.resource===pipelineResource(true)||parameters.resource===ctisResource()||parameters.resource===outsourceResource()||parameters.resource===feasibilityResource()||parameters.resource===fundraiseResource())
    ? await hasClaudeConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource||isFeasibility||isFundraise?parameters.resource:undefined)
    : await hasChatGPTConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource||isFeasibility||isFundraise?parameters.resource:undefined);
  return consentPage(requestId, client.clientName, callbackHost, user.email,connected,isPipeline,isCtis,isOutsource,isFeasibility,isFundraise);`},
  {file: 'app/oauth/authorize/route.ts', why: 'the Fundraise wording is swapped in after the template is filled, as Feasibility\'s',
    find: `function consentPage(requestId: string, clientName: string, callbackHost: string, email: string,connected=false,isPipeline=false,isCtis=false,isOutsource=false,isFeasibility=false) {`,
    replace: `function consentPage(requestId: string, clientName: string, callbackHost: string, email: string,connected=false,isPipeline=false,isCtis=false,isOutsource=false,isFeasibility=false,isFundraise=false) {`},
  {file: 'app/oauth/authorize/route.ts', why: 'the Fundraise wording replaces the research wording',
    find: `isFeasibility?feasibilityWording(content):content,status,callbackOrigin)`,
    replace: `isFeasibility?feasibilityWording(content):isFundraise?fundraiseWording(content):content,status,callbackOrigin)`},
  {file: 'app/oauth/authorize/route.ts', why: 'the Fundraise consent wording (docs/ASSISTANTS.md › OAuth and connection); it discloses the emails Fundraise sends on its own, without showing them first',
    find: `function feasibilityWording(content:string){return FEASIBILITY_WORDING.reduce((text,[from,to])=>text.replace(from,to),content)}
`,
    replace: `function feasibilityWording(content:string){return FEASIBILITY_WORDING.reduce((text,[from,to])=>text.replace(from,to),content)}
// TrialAgents Fundraise (investor relations), swapped in the same way. Its email codes, reminders and notifications are
// sent without being shown first, so the consent page says so.
const FUNDRAISE_WORDING:[string,string][]=[
  ['Save your search results, projects and custom views for later use in TrialAgents.','Manage your investor and stakeholder relations in TrialAgents Fundraise within your role: keep your list of organisations and contacts with segments and statuses, draft and send updates, and share data rooms with CDAs, access periods and questions. Emails drafted for your contacts are sent only when you approve them. Fundraise also sends email codes, access reminders, CDA reminders and team notifications on its own, without showing them to you first; they follow your workspace settings.'],
  ['access and save research in this account','read and update your TrialAgents Fundraise workspace within your role'],
];
function fundraiseWording(content:string){return FUNDRAISE_WORDING.reduce((text,[from,to])=>text.replace(from,to),content)}
`},
  {file: 'app/api/account/claude/route.ts', why: 'imports the Fundraise resources',
    find: `import {pipelineResource,outsourceResource,feasibilityResource} from '@/app/lib/oauth-config';`,
    replace: `import {pipelineResource,outsourceResource,feasibilityResource,fundraiseResource} from '@/app/lib/oauth-config';`},
  {file: 'app/api/account/claude/route.ts', why: 'Settings › App on fundraise.trialagents.com shows and removes the Claude connection to Fundraise (?product=fundraise)',
    find: `product==='feasibility'?feasibilityResource():undefined};`,
    replace: `product==='feasibility'?feasibilityResource():product==='fundraise'?fundraiseResource():undefined};`},
  {file: 'app/api/account/chatgpt/route.ts', why: 'imports the Fundraise resources',
    find: `import {pipelineResource,outsourceResource,feasibilityResource} from '@/app/lib/oauth-config';`,
    replace: `import {pipelineResource,outsourceResource,feasibilityResource,fundraiseResource} from '@/app/lib/oauth-config';`},
  {file: 'app/api/account/chatgpt/route.ts', why: 'the same for the ChatGPT connection to Fundraise',
    find: `product==='feasibility'?feasibilityResource(true):undefined};`,
    replace: `product==='feasibility'?feasibilityResource(true):product==='fundraise'?fundraiseResource(true):undefined};`},
  {file: 'app/lib/email.ts', why: 'a sign-up while connecting Claude or ChatGPT to Fundraise is a Fundraise sign-up via that assistant',
    find: String.raw`  [/\/feasibility\/chatgpt\/?$/, "feasibility", "chatgpt"],
];`,
    replace: String.raw`  [/\/feasibility\/chatgpt\/?$/, "feasibility", "chatgpt"],
  [/\/fundraise\/claude\/?$/, "fundraise", "claude"],
  [/\/fundraise\/chatgpt\/?$/, "fundraise", "chatgpt"],
];`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the sign-up email names Fundraise from its two connector resources',
    find: `  assert.equal(accountProduct('https://fundraise.trialagents.com/auth?mode=signup&fundraise=1&return=%2Fr%2Fabc'), 'TrialAgents Fundraise');`,
    replace: `  assert.equal(accountProduct('https://fundraise.trialagents.com/auth?mode=signup&fundraise=1&return=%2Fr%2Fabc'), 'TrialAgents Fundraise');
  assert.equal(accountProduct(connector('https://mcp.trialagents.com/fundraise/claude')), 'TrialAgents Fundraise (via Claude)');
  assert.equal(accountProduct(connector('https://mcp.trialagents.com/fundraise/chatgpt')), 'TrialAgents Fundraise (via ChatGPT)');`},
]

// Step 6: hosting, worker, Admin, sign-up email, billing, sign-in page, memory check and CI paths.
const STEP_6 = [
  // proxy.ts
  {file: 'proxy.ts', why: 'fundraise.trialagents.com: the team app at / and a contact\'s page at /r/<token>; other paths are the shared site\'s (that is how /auth works there)',
    find: `    const url=request.nextUrl.clone();url.pathname="/feasibility-info/"+feasibilityInfo[1];return NextResponse.rewrite(url);
  }
`,
    replace: String.raw`    const url=request.nextUrl.clone();url.pathname="/feasibility-info/"+feasibilityInfo[1];return NextResponse.rewrite(url);
  }

  // TrialAgents Fundraise: "/" is the team app (its screens are hash routes) and /r/<token> a contact's page (a shared
  // room or investor update); other paths are the shared site's (that is how /auth works there).
  if(hostname==="fundraise.trialagents.com" && (pathname==="/"||/^\/r\/[\w-]{20,64}\/?$/.test(pathname))){
    const url=request.nextUrl.clone();url.pathname="/fundraise-app";return NextResponse.rewrite(url);
  }
`},

  // Worker thread
  {file: 'scripts/service-workers.mjs', why: 'the Fundraise schema and email loop as one more thread of the shared service process, behind its flag, started with Feasibility\'s once the CTIS catalog is published (the start peak scripts/workspace-runtime-memory.mjs measures against 512 MiB)',
    find: `const deferred=[process.env.FEASIBILITY_ENABLED!=='false'&&'feasibility-worker.mjs'].filter(Boolean)
`,
    replace: `const deferred=[process.env.FEASIBILITY_ENABLED!=='false'&&'feasibility-worker.mjs'].filter(Boolean)
// Fundraise's loop waits for the catalog the same way.
if(process.env.FUNDRAISE_ENABLED!=='false')deferred.push('fundraise-worker.mjs')
`},
  {file: 'scripts/service-workers.mjs', why: 'names Fundraise among the loops',
    find: '// Background loops of the shared 512 MiB service (Pipeline, Outsource, CTIS and Feasibility schema + email), run as',
    replace: '// Background loops of the shared 512 MiB service (Pipeline, Outsource, CTIS, Feasibility and Fundraise schema + email), run as'},
  {file: 'scripts/start-render.mjs', why: 'start the service workers when only Fundraise is on',
    find: `// Pipeline, Outsource, CTIS and Feasibility share this service: their schema and email loops run as threads of one process
// (scripts/service-workers.mjs), which restarts independently of the web app.
if(process.env.PIPELINE_ENABLED==='true'||process.env.OUTSOURCE_ENABLED!=='false'||process.env.CTIS_ENABLED!=='false'||process.env.FEASIBILITY_ENABLED!=='false'){`,
    replace: `// Pipeline, Outsource, CTIS, Feasibility and Fundraise share this service: their schema and email loops run as threads of one process
// (scripts/service-workers.mjs), which restarts independently of the web app.
if(process.env.PIPELINE_ENABLED==='true'||process.env.OUTSOURCE_ENABLED!=='false'||process.env.CTIS_ENABLED!=='false'||process.env.FEASIBILITY_ENABLED!=='false'||process.env.FUNDRAISE_ENABLED!=='false'){`},
  {file: 'scripts/workspace-runtime-memory.mjs', why: 'the memory check measures the service loops with the Fundraise thread running, as in production',
    find: `CTIS_ENABLED:'true',FEASIBILITY_ENABLED:'true',RESEND_API_KEY:''};`,
    replace: `CTIS_ENABLED:'true',FEASIBILITY_ENABLED:'true',FUNDRAISE_ENABLED:'true',RESEND_API_KEY:''};`},
  {file: 'scripts/workspace-runtime-memory.mjs', why: 'names Fundraise among the measured loops',
    find: '// Actual production Next build, imported worker runtime and the service loops (Pipeline, Outsource, CTIS, Feasibility); no provider sessions.',
    replace: '// Actual production Next build, imported worker runtime and the service loops (Pipeline, Outsource, CTIS, Feasibility, Fundraise); no provider sessions.'},
  {file: 'scripts/workspace-runtime-memory.mjs', why: 'names Fundraise among the loops sharing the service',
    find: '// The Pipeline, Outsource, CTIS and Feasibility loops share the service (scripts/service-workers.mjs, one process of threads). They',
    replace: '// The Pipeline, Outsource, CTIS, Feasibility and Fundraise loops share the service (scripts/service-workers.mjs, one process of threads). They'},
  {file: '.github/workflows/workspace-redesign.yml', why: 'a change to the Fundraise worker runs the memory and service gates, as the Feasibility worker does',
    find: `      - 'scripts/feasibility-worker.mjs'
`,
    replace: `      - 'scripts/feasibility-worker.mjs'
      - 'scripts/fundraise-worker.mjs'
`},

  // Admin: accounts and projects (read-only, one query per app, a missing schema hides only Fundraise)
  {file: 'app/lib/admin-apps.ts', why: 'names Fundraise among the apps with their own schema',
    find: `// Intel, CTIS, Pipeline, Outsource and Feasibility share public.users; CTIS, Pipeline, Outsource and Feasibility keep their own schemas,`,
    replace: `// Intel, CTIS, Pipeline, Outsource, Feasibility and Fundraise share public.users; CTIS, Pipeline, Outsource, Feasibility and Fundraise keep their own schemas,`},
  {file: 'app/lib/admin-apps.ts', why: 'Fundraise is an Admin app (after Feasibility, before the archived Site)',
    find: `export const ADMIN_APPS = ["intel", "ctis", "pipeline", "outsource", "feasibility", "site"] as const;`,
    replace: `export const ADMIN_APPS = ["intel", "ctis", "pipeline", "outsource", "feasibility", "fundraise", "site"] as const;`},
  {file: 'app/lib/admin-apps.ts', why: 'Fundraise projects (data rooms) are listed by the Admin MCP',
    find: `export const PROJECT_APPS = ["intel", "ctis", "pipeline", "outsource", "feasibility"] as const;`,
    replace: `export const PROJECT_APPS = ["intel", "ctis", "pipeline", "outsource", "feasibility", "fundraise"] as const;`},
  {file: 'app/lib/admin-apps.ts', why: 'a closed Fundraise room counts as archived (fundraise.room.closed_at)',
    find: `// Only CTIS, Outsource and Feasibility projects can be archived. Intel and Pipeline delete instead, so their archived count is null.
const ARCHIVABLE: readonly AdminApp[] = ["ctis", "outsource", "feasibility"];`,
    replace: `// Only CTIS, Outsource and Feasibility projects can be archived, and Fundraise rooms closed. Intel and Pipeline delete instead, so their archived count is null.
const ARCHIVABLE: readonly AdminApp[] = ["ctis", "outsource", "feasibility", "fundraise"];`},
  {file: 'app/lib/admin-apps.ts', why: 'Fundraise writes example.created by itself when a workspace is first opened (with its example data); that is not use',
    find: `const AUTOMATIC_ACTIONS = ["workspace.created", "project.example"];`,
    replace: `const AUTOMATIC_ACTIONS = ["workspace.created", "project.example", "example.created"]; // example.created: Fundraise`},
  {file: 'app/lib/admin-apps.ts', why: 'reads Fundraise accounts beside the other apps',
    find: `  const [intel, site, ctis, pipeline, outsource, feasibility] = await Promise.all([`,
    replace: `  const [intel, site, ctis, pipeline, outsource, feasibility, fundraise] = await Promise.all([`},
  {file: 'app/lib/admin-apps.ts', why: 'Fundraise use per account: as Feasibility, with the example data excluded and its automatic set-up not counted; projects are data rooms',
    find: `      FROM (SELECT DISTINCT user_id FROM feasibility.member WHERE user_id = ANY(\${list}::text[])) x\`),
  ]);`,
    replace: `      FROM (SELECT DISTINCT user_id FROM feasibility.member WHERE user_id = ANY(\${list}::text[])) x\`),
    // Fundraise makes a workspace with example data the first time a signed-in person opens it. It is used when the
    // person was invited, has an organisation or a room of their own, or changed something. Projects are data rooms
    // (a closed room is archived); the example is excluded. Investors open shared rooms by link and are not members.
    read("fundraise", unavailable, () => sql\`SELECT x.user_id,
        (SELECT count(*) FILTER (WHERE r.closed_at IS NULL)::int FROM fundraise.member m JOIN fundraise.room r ON r.workspace_id=m.workspace_id
          WHERE m.user_id=x.user_id AND NOT r.example) AS active,
        (SELECT count(*) FILTER (WHERE r.closed_at IS NOT NULL)::int FROM fundraise.member m JOIN fundraise.room r ON r.workspace_id=m.workspace_id
          WHERE m.user_id=x.user_id AND NOT r.example) AS archived,
        EXISTS (SELECT 1 FROM fundraise.member m WHERE m.user_id=x.user_id AND (m.role<>'owner'
          OR EXISTS (SELECT 1 FROM fundraise.room r WHERE r.workspace_id=m.workspace_id AND NOT r.example)
          OR EXISTS (SELECT 1 FROM fundraise.organisation o WHERE o.workspace_id=m.workspace_id AND NOT o.example)
          OR EXISTS (SELECT 1 FROM fundraise.audit a WHERE a.workspace_id=m.workspace_id AND a.actor=x.user_id AND a.action <> ALL(\${automatic}::text[])))) AS used,
        \${sql.unsafe(iso("(SELECT max(a.happened_at) FROM fundraise.member m JOIN fundraise.audit a ON a.workspace_id=m.workspace_id WHERE m.user_id=x.user_id AND a.actor=x.user_id AND "+NOT_AUTOMATIC+")"))} AS activity
      FROM (SELECT DISTINCT user_id FROM fundraise.member WHERE user_id = ANY(\${list}::text[])) x\`),
  ]);`},
  {file: 'app/lib/admin-apps.ts', why: 'an account that only opened Fundraise is listed in opened, not apps',
    find: `  apply("feasibility", feasibility, row => row.used === true, () => true);
`,
    replace: `  apply("feasibility", feasibility, row => row.used === true, () => true);
  apply("fundraise", fundraise, row => row.used === true, () => true);
`},
  {file: 'app/lib/admin-apps.ts', why: 'one account\'s open Fundraise rooms in the Users detail',
    find: `/** One account's active CTIS, Pipeline, Outsource and Feasibility projects, in the shape of the Users detail project list. */
export async function accountAppProjects(id: string, sql: Sql = getSql()) {
  const unavailable: AdminApp[] = [];
  const [ctis, pipeline, outsource, feasibility] = await Promise.all([`,
    replace: `/** One account's active CTIS, Pipeline, Outsource, Feasibility and Fundraise projects, in the shape of the Users detail project list. */
export async function accountAppProjects(id: string, sql: Sql = getSql()) {
  const unavailable: AdminApp[] = [];
  const [ctis, pipeline, outsource, feasibility, fundraise] = await Promise.all([`},
  {file: 'app/lib/admin-apps.ts', why: 'the Fundraise room rows of the Users detail (the brief is the room\'s welcome text)',
    find: `      WHERE m.user_id=\${id} AND NOT p.example AND p.archived_at IS NULL ORDER BY p.created_at DESC LIMIT 50\`),
  ]);
  return { projects: [...ctis, ...pipeline, ...outsource, ...feasibility], unavailable };`,
    replace: `      WHERE m.user_id=\${id} AND NOT p.example AND p.archived_at IS NULL ORDER BY p.created_at DESC LIMIT 50\`),
    read("fundraise", unavailable, () => sql\`SELECT r.id::text AS id, r.name AS title, 'fundraise' AS product, 'fundraise' AS app,
        \${sql.unsafe(iso("r.created_at"))} AS created_at,
        \${sql.unsafe(iso("GREATEST(r.created_at,(SELECT max(a.happened_at) FROM fundraise.audit a WHERE a.workspace_id=r.workspace_id AND a.room_id=r.id))"))} AS last_activity,
        'open' AS status, NULL AS tier, left(coalesce(r.welcome,''),300) AS brief, false AS premium
      FROM fundraise.member m JOIN fundraise.room r ON r.workspace_id=m.workspace_id
      WHERE m.user_id=\${id} AND NOT r.example AND r.closed_at IS NULL ORDER BY r.created_at DESC LIMIT 50\`),
  ]);
  return { projects: [...ctis, ...pipeline, ...outsource, ...feasibility, ...fundraise], unavailable };`},
  {file: 'app/lib/admin-apps.ts', why: 'Fundraise totals in the Admin MCP project list (examples excluded, closed rooms counted as archived)',
    find: `      count(*) FILTER (WHERE archived_at IS NOT NULL)::int AS archived FROM feasibility.project WHERE NOT example\`),
  ]);`,
    replace: `      count(*) FILTER (WHERE archived_at IS NOT NULL)::int AS archived FROM feasibility.project WHERE NOT example\`),
    read("fundraise", unavailable, () => sql\`SELECT 'fundraise' AS app, count(*) FILTER (WHERE closed_at IS NULL)::int AS active,
      count(*) FILTER (WHERE closed_at IS NOT NULL)::int AS archived FROM fundraise.room WHERE NOT example\`),
  ]);`},
  {file: 'app/lib/admin-apps.ts', why: 'Fundraise rows in the Admin MCP project list, with the workspace owner (rooms have no owner of their own)',
    find: `      JOIN feasibility.workspace w ON w.id=p.workspace_id LEFT JOIN public.users u ON u.id=coalesce(nullif(p.owner_id,''),w.owner_id)
      ORDER BY p.created DESC, p.id LIMIT \${limit}\`),
  };`,
    replace: `      JOIN feasibility.workspace w ON w.id=p.workspace_id LEFT JOIN public.users u ON u.id=coalesce(nullif(p.owner_id,''),w.owner_id)
      ORDER BY p.created DESC, p.id LIMIT \${limit}\`),
    fundraise: () => read("fundraise", unavailable, () => sql\`SELECT 'fundraise' AS app, r.id::text AS identifier, \${created} AS created, \${sql.unsafe(iso("created"))} AS created_at,
        r.name AS title, u.email, 'Account' AS storage, 'open' AS state, NULL::jsonb AS counts
      FROM (SELECT *, created_at AS created FROM fundraise.room WHERE NOT example AND closed_at IS NULL) r
      JOIN fundraise.workspace w ON w.id=r.workspace_id LEFT JOIN public.users u ON u.id=w.owner_id
      ORDER BY r.created DESC, r.id LIMIT \${limit}\`),
  };`},
  {file: 'app/api/internal/admin/mcp/route.ts', why: 'the Admin MCP lists Fundraise rooms too (?projectsApp=fundraise); the query is in admin-apps.ts',
    find: `  // Projects of Intel, CTIS, Pipeline (one per Program), Outsource and Feasibility, newest first, 25 per page; ?projectsApp= narrows to one app.`,
    replace: `  // Projects of Intel, CTIS, Pipeline (one per Program), Outsource, Feasibility and Fundraise (one per data room), newest first, 25 per page; ?projectsApp= narrows to one app.`},
  {file: 'ADMIN_USERS_CONTEXT.md', why: 'Admin documentation: Fundraise accounts',
    find: 'Users are the shared accounts of Intel, CTIS, Pipeline, Outsource and Feasibility (and archived Site).',
    replace: 'Users are the shared accounts of Intel, CTIS, Pipeline, Outsource, Feasibility and Fundraise (and archived Site).'},
  {file: 'ADMIN_USERS_CONTEXT.md', why: 'Admin documentation: Fundraise use counts as Feasibility\'s',
    find: '- **pipeline** / **outsource** / **feasibility**: invited to a workspace',
    replace: '- **pipeline** / **outsource** / **feasibility** / **fundraise**: invited to a workspace'},
  {file: 'ADMIN_USERS_CONTEXT.md', why: 'Admin documentation: the recorded sign-up app',
    find: '`users.signup_app` (intel, site, ctis, pipeline, outsource, feasibility)',
    replace: '`users.signup_app` (intel, site, ctis, pipeline, outsource, feasibility, fundraise)'},
  {file: 'docs/MCP_OPERATIONS.md', why: 'Admin MCP documentation: the project list filter',
    find: '`?projectsApp=intel|ctis|pipeline|outsource|feasibility` narrows to one app',
    replace: '`?projectsApp=intel|ctis|pipeline|outsource|feasibility|fundraise` narrows to one app'},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the Admin test creates the real Fundraise schema, so Fundraise is read rather than reported unavailable',
    find: `'app/lib/outsource/server/schema.sql', 'app/lib/feasibility/server/schema.sql']) await sql.unsafe(await readFile(schema, 'utf8'));`,
    replace: `'app/lib/outsource/server/schema.sql', 'app/lib/feasibility/server/schema.sql', 'app/lib/fundraise/server/schema.sql']) await sql.unsafe(await readFile(schema, 'utf8'));`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Fundraise fixtures: Alice has an open, a closed and the example room; Dave only opened Fundraise',
    find: `    const usage = await apps.accountApps([alice, bob, carol, dave]);`,
    replace: `    // Fundraise: Alice's workspace with an open, a closed and the example room; Dave only opened it (workspace and example).
    const zw = randomUUID(), dzw = randomUUID();
    await sql\`INSERT INTO fundraise.workspace(id,owner_id,title) VALUES (\${zw},\${alice},'Alice fundraise'),(\${dzw},\${dave},'Dave')\`;
    await sql\`INSERT INTO fundraise.member(workspace_id,user_id,email,display_name,role) VALUES (\${zw},\${alice},'alice@example.invalid','Alice','owner'),(\${dzw},\${dave},'dave@example.invalid','Dave','owner')\`;
    await sql\`INSERT INTO fundraise.room(workspace_id,id,name,welcome,settings,example,closed_at) VALUES
      (\${zw},\${randomUUID()},'Series A room','Welcome to the Series A room','{}',false,NULL),(\${zw},\${randomUUID()},'Seed room','','{}',false,now()),
      (\${zw},\${randomUUID()},'Example room','','{}',true,NULL),(\${dzw},\${randomUUID()},'Example','','{}',true,NULL)\`;
    await sql\`INSERT INTO fundraise.audit(workspace_id,actor,actor_name,source,action,target,details) VALUES
      (\${dzw},\${dave},'Dave','web','workspace.created',\${dzw},'{}'),(\${dzw},\${dave},'Dave','system','example.created',\${dzw},'{}')\`;

    const usage = await apps.accountApps([alice, bob, carol, dave]);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Alice uses Fundraise; its counts exclude the example room',
    find: `    assert.deepEqual(a.apps, ['intel', 'ctis', 'pipeline', 'outsource', 'feasibility']);`,
    replace: `    assert.deepEqual(a.apps, ['intel', 'ctis', 'pipeline', 'outsource', 'feasibility', 'fundraise']);
    assert.deepEqual(a.projectCounts.fundraise, { active: 1, archived: 1 }, 'The Fundraise example room is not counted');`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Dave only opened Fundraise',
    find: `    assert.deepEqual(d.opened, ['ctis', 'pipeline', 'outsource', 'feasibility']);`,
    replace: `    assert.deepEqual(d.opened, ['ctis', 'pipeline', 'outsource', 'feasibility', 'fundraise']);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Dave still only opened Fundraise after using Pipeline',
    find: `    assert.deepEqual(changed.opened, ['ctis', 'outsource', 'feasibility']);`,
    replace: `    assert.deepEqual(changed.opened, ['ctis', 'outsource', 'feasibility', 'fundraise']);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the Users detail lists Alice\'s open Fundraise room with its welcome text',
    find: `    assert.deepEqual(details.projects.map(p => p.title).sort(), ['CTIS live', 'Program one', 'Program two', 'Sites live', 'Vendor live']);
    assert.ok(details.projects.every(p => ['ctis', 'pipeline', 'outsource', 'feasibility'].includes(p.app)));`,
    replace: `    assert.deepEqual(details.projects.map(p => p.title).sort(), ['CTIS live', 'Program one', 'Program two', 'Series A room', 'Sites live', 'Vendor live']);
    assert.ok(details.projects.every(p => ['ctis', 'pipeline', 'outsource', 'feasibility', 'fundraise'].includes(p.app)));
    assert.equal(details.projects.find(p => p.app === 'fundraise').brief, 'Welcome to the Series A room');`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the Admin MCP totals and rows include Fundraise',
    find: `    assert.deepEqual(all.list.totals, { intel: { active: 1, archived: null }, ctis: { active: 1, archived: 1 }, pipeline: { active: 2, archived: null }, outsource: { active: 1, archived: 1 }, feasibility: { active: 1, archived: 1 } });
    assert.equal(all.list.total, 6);
    assert.deepEqual(all.rows.map(r => r.title).sort(), ['CTIS live', 'Live intel', 'Program one', 'Program two', 'Sites live', 'Vendor live']);`,
    replace: `    assert.deepEqual(all.list.totals, { intel: { active: 1, archived: null }, ctis: { active: 1, archived: 1 }, pipeline: { active: 2, archived: null }, outsource: { active: 1, archived: 1 }, feasibility: { active: 1, archived: 1 }, fundraise: { active: 1, archived: 1 } });
    assert.equal(all.list.total, 7);
    assert.deepEqual(all.rows.map(r => r.title).sort(), ['CTIS live', 'Live intel', 'Program one', 'Program two', 'Series A room', 'Sites live', 'Vendor live']);
    assert.deepEqual((await apps.adminProjects({ app: 'fundraise' })).rows.map(r => [r.title, r.email]), [['Series A room', 'alice@example.invalid']]);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'without the Pipeline schema the other apps, Fundraise included, still list',
    find: `    assert.equal(without.rows.length, 4);
    const usageWithout = (await apps.accountApps([alice])).get(alice);
    assert.deepEqual(usageWithout.apps, ['intel', 'ctis', 'outsource', 'feasibility']);`,
    replace: `    assert.equal(without.rows.length, 5);
    const usageWithout = (await apps.accountApps([alice])).get(alice);
    assert.deepEqual(usageWithout.apps, ['intel', 'ctis', 'outsource', 'feasibility', 'fundraise']);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'names Fundraise among the real schemas the test creates',
    find: `// sign-up admin email (app/lib/email.ts). Isolated local PostgreSQL with the real CTIS, Pipeline, Outsource and Feasibility schemas.`,
    replace: `// sign-up admin email (app/lib/email.ts). Isolated local PostgreSQL with the real CTIS, Pipeline, Outsource, Feasibility and Fundraise schemas.`},
  {file: 'tests/admin-people-discounts.test.mjs', why: 'that test database has no Fundraise schema either, so Fundraise is reported unavailable beside the others',
    find: `assert.deepEqual(owner.app_unavailable.sort(),['ctis','feasibility','outsource','pipeline'])`,
    replace: `assert.deepEqual(owner.app_unavailable.sort(),['ctis','feasibility','fundraise','outsource','pipeline'])`},
  {file: 'tests/admin-people-discounts.test.mjs', why: 'the same in the Users detail',
    find: `assert.deepEqual(details.appUnavailable.sort(),['ctis','feasibility','outsource','pipeline'])`,
    replace: `assert.deepEqual(details.appUnavailable.sort(),['ctis','feasibility','fundraise','outsource','pipeline'])`},
  {file: 'tests/admin-people-discounts.test.mjs', why: 'names Fundraise in the comment',
    find: `// Apps per account: Intel and Site are read here; CTIS, Pipeline, Outsource and Feasibility schemas are absent in this database,`,
    replace: `// Apps per account: Intel and Site are read here; CTIS, Pipeline, Outsource, Feasibility and Fundraise schemas are absent in this database,`},

  // Sign-up: the app named in the admin email and recorded on the account
  {file: 'app/lib/email.ts', why: 'names Fundraise among the apps sharing sign-up',
    find: `// Intel, CTIS, Pipeline, Outsource and Feasibility share one sign-up.`,
    replace: `// Intel, CTIS, Pipeline, Outsource, Feasibility and Fundraise share one sign-up.`},
  {file: 'app/lib/email.ts', why: 'Fundraise is a sign-up app (users.signup_app = fundraise)',
    find: `export type SignupApp = "intel" | "site" | "ctis" | "pipeline" | "outsource" | "feasibility";`,
    replace: `export type SignupApp = "intel" | "site" | "ctis" | "pipeline" | "outsource" | "feasibility" | "fundraise";`},
  {file: 'app/lib/email.ts', why: 'a sign-up on fundraise.trialagents.com/auth is a Fundraise sign-up (a team member, or a contact using an account)',
    find: `  "feasibility.trialagents.com": "feasibility",
};`,
    replace: `  "feasibility.trialagents.com": "feasibility",
  "fundraise.trialagents.com": "fundraise",
};`},
  {file: 'app/lib/email.ts', why: 'the product name in the admin email',
    find: `  feasibility: "TrialAgents Feasibility",
};`,
    replace: `  feasibility: "TrialAgents Feasibility",
  fundraise: "TrialAgents Fundraise",
};`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the sign-up email names Fundraise from its host, for a team member and for a contact with a link',
    find: `  assert.equal(accountProduct('https://site.trialagents.com/feasibilities'), 'Site Agent');`,
    replace: `  assert.equal(accountProduct('https://site.trialagents.com/feasibilities'), 'Site Agent');
  assert.equal(accountProduct('https://fundraise.trialagents.com/auth?mode=login&fundraise=1'), 'TrialAgents Fundraise');
  assert.equal(accountProduct('https://fundraise.trialagents.com/auth?mode=signup&fundraise=1&return=%2Fr%2Fabc'), 'TrialAgents Fundraise');`},

  // Billing
  {file: 'app/api/stripe/webhook/route.ts', why: 'Fundraise Premium checkouts and subscriptions (metadata fundraise_workspace) go to Fundraise, behind the flag',
    find: `      if(await feasibilityWebhook(event))return NextResponse.json({received:true});
    }
`,
    replace: `      if(await feasibilityWebhook(event))return NextResponse.json({received:true});
    }
    if(process.env.FUNDRAISE_ENABLED!=="false" && event.data?.object?.metadata?.fundraise_workspace){
      const {fundraiseWebhook}=await import("@/app/lib/fundraise/adapter");
      if(await fundraiseWebhook(event))return NextResponse.json({received:true});
    }
`},

  // Sign-in page on fundraise.trialagents.com (/auth?mode=login|signup&fundraise=1&return=<path>, app/web/client.js and viewer.js)
  {file: 'app/auth/page.tsx', why: 'the Fundraise host: a team member, or a contact opening a shared room or update with their account',
    find: `  const [feasibilityLogin,setFeasibilityLogin]=useState<null|'sponsor'|'site'>(null);`,
    replace: `  const [feasibilityLogin,setFeasibilityLogin]=useState<null|'sponsor'|'site'>(null);
  const [fundraiseLogin,setFundraiseLogin]=useState<null|'team'|'contact'>(null);`},
  {file: 'app/auth/page.tsx', why: 'a return to /r/<token> is a contact; anything else on the host is a team member',
    find: String.raw`      if(window.location.hostname==="feasibility.trialagents.com")setFeasibilityLogin(/^\/r\//.test(params.get("return")??"")?'site':'sponsor');`,
    replace: String.raw`      if(window.location.hostname==="feasibility.trialagents.com")setFeasibilityLogin(/^\/r\//.test(params.get("return")??"")?'site':'sponsor');
      if(window.location.hostname==="fundraise.trialagents.com")setFundraiseLogin(/^\/r\//.test(params.get("return")??"")?'contact':'team');`},
  {file: 'app/auth/page.tsx', why: 'after signing in, back to the contact\'s page (/r/<token>) or to the app with its own parameters, never elsewhere',
    find: String.raw`    const feasibilityReturn = window.location.hostname==="feasibility.trialagents.com" ? (/^\/(?:r\/[\w-]{20,64})?(?:\?[\w=&%.-]*)?$/.test(feasibilityBack) ? feasibilityBack : "/") : null;
`,
    replace: String.raw`    const feasibilityReturn = window.location.hostname==="feasibility.trialagents.com" ? (/^\/(?:r\/[\w-]{20,64})?(?:\?[\w=&%.-]*)?$/.test(feasibilityBack) ? feasibilityBack : "/") : null;
    // TrialAgents Fundraise, the same way: a contact's page (/r/<token>) or the app with its own parameters.
    const fundraiseBack = new URLSearchParams(window.location.search).get("return") ?? "/";
    const fundraiseReturn = window.location.hostname==="fundraise.trialagents.com" ? (/^\/(?:r\/[\w-]{20,64})?(?:\?[\w=&%.-]*)?$/.test(fundraiseBack) ? fundraiseBack : "/") : null;
`},
  {file: 'app/auth/page.tsx', why: 'the Fundraise return comes before the generic destinations',
    find: `?? outsourceReturn ?? feasibilityReturn ?? `,
    replace: `?? outsourceReturn ?? feasibilityReturn ?? fundraiseReturn ?? `},
  {file: 'app/auth/page.tsx', why: '"Back to home" stays on the Fundraise host',
    find: `pipelineLogin||ctisLogin||outsourceLogin||feasibilityLogin?"/"`,
    replace: `pipelineLogin||ctisLogin||outsourceLogin||feasibilityLogin||fundraiseLogin?"/"`},
  {file: 'app/auth/page.tsx', why: 'subtitles: team members sign in to Fundraise; contacts use the address the room or update was shared with',
    find: `{feasibilityLogin==='site' ? (`,
    replace: `{fundraiseLogin==='contact' ? (mode==="signup"?"Create a TrialAgents account with the email address it was shared with.":"Sign in with the email address it was shared with.") : fundraiseLogin ? (mode==="signup"?"Create your TrialAgents account to start with TrialAgents Fundraise.":"Sign in to TrialAgents Fundraise.") : feasibilityLogin==='site' ? (`},
];

// Step 13: the public pages at fundraise.trialagents.com/about, /connectors, /support, /privacy and /terms (the page is a
// copied file, app/fundraise-info/[section]/page.tsx), as Feasibility's.
const STEP_13 = [
  {file: 'proxy.ts', why: 'fundraise.trialagents.com: the public pages have short addresses, as Feasibility\'s',
    find: `    const url=request.nextUrl.clone();url.pathname="/fundraise-app";return NextResponse.rewrite(url);
  }
`,
    replace: String.raw`    const url=request.nextUrl.clone();url.pathname="/fundraise-app";return NextResponse.rewrite(url);
  }
  // Its public pages have short addresses, as Feasibility's: /about, /connectors, /support, /privacy and /terms.
  const fundraiseInfo=hostname==="fundraise.trialagents.com"&&/^\/(about|connectors|support|privacy|terms)\/?$/.exec(pathname);
  if(fundraiseInfo){
    const url=request.nextUrl.clone();url.pathname="/fundraise-info/"+fundraiseInfo[1];return NextResponse.rewrite(url);
  }
`},
];

export const EDITS = [...STEP_6, ...STEP_9, ...STEP_13]
