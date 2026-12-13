-- TrialAgents Fundraise. Applied by the worker, and lazily by the web routes, under
-- pg_advisory_xact_lock(hashtext('fundraise.schema.v1')); every statement is idempotent and changes are additive only.
-- Copied from TrialAgents Feasibility's schema (workspace, member, invitation, audit, receipt, stripe_event, mail, screen);
-- the list, segments, updates, documents, rooms, shares, CDAs, views and questions are Fundraise's own.
-- Nothing here touches Intel's drizzle schema.
CREATE SCHEMA IF NOT EXISTS fundraise;

-- One workspace per owner (one company). plan is what Stripe last confirmed; access also needs paid_until in the future
-- and not suspended (paidPlan in store.mjs). Free is the absence of a paid plan. org_name is the sender name in emails.
-- settings: accessDays, downloads, watermark, cdaRemindDays, updateLinkOpens, orgTypes[], orgStatuses[], contactStatuses[],
-- labels[] (each status and label {id, name, colour}, in order). example: the example data (Lumen Bio) is still there.
CREATE TABLE IF NOT EXISTS fundraise.workspace (
 id uuid PRIMARY KEY, owner_id text UNIQUE NOT NULL, title text NOT NULL, org_name text NOT NULL DEFAULT '',
 settings jsonb NOT NULL DEFAULT '{}', example boolean NOT NULL DEFAULT false,
 plan text CHECK(plan IN ('premium')), stripe_mode text, customer text, subscription text, checkout text,
 paid_until timestamptz, suspended boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(stripe_mode,customer), UNIQUE(stripe_mode,subscription)
);
CREATE TABLE IF NOT EXISTS fundraise.member (
 workspace_id uuid REFERENCES fundraise.workspace ON DELETE CASCADE,
 user_id text NOT NULL, email text NOT NULL, display_name text NOT NULL,
 role text NOT NULL CHECK(role IN ('owner','editor','reader')), preferences jsonb NOT NULL DEFAULT '{}',
 PRIMARY KEY(workspace_id,user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS fundraise_single_owner ON fundraise.member(workspace_id) WHERE role='owner';
CREATE INDEX IF NOT EXISTS fundraise_user_memberships ON fundraise.member(user_id,workspace_id);

-- Organisations. body = {name, type, website, location, focus}; notes and private files are the team's own, never
-- shared. statuses: option ids from settings.orgStatuses, any number. next_step = {text, date, by}. owner: a member.
CREATE TABLE IF NOT EXISTS fundraise.organisation (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL,
 body jsonb NOT NULL, statuses text[] NOT NULL DEFAULT '{}', owner text, next_step jsonb,
 notes jsonb NOT NULL DEFAULT '[]', files jsonb NOT NULL DEFAULT '[]',
 archived_at timestamptz, example boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id)
);
CREATE INDEX IF NOT EXISTS fundraise_organisation_name ON fundraise.organisation(workspace_id,lower(body->>'name'));
-- Contacts: in an organisation, or individuals (organisation_id null). body = {firstName, lastName, title, email, phone}.
-- An email is unique in a workspace among contacts that are not archived.
CREATE TABLE IF NOT EXISTS fundraise.contact (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL, organisation_id uuid,
 body jsonb NOT NULL, statuses text[] NOT NULL DEFAULT '{}', notes jsonb NOT NULL DEFAULT '[]',
 archived_at timestamptz, example boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS fundraise_contact_email ON fundraise.contact(workspace_id,lower(body->>'email')) WHERE archived_at IS NULL AND coalesce(body->>'email','')<>'';
CREATE INDEX IF NOT EXISTS fundraise_contact_org ON fundraise.contact(workspace_id,organisation_id);
-- Segments and their members: a whole organisation (its contacts now and later, minus excluded contact ids) or a contact.
CREATE TABLE IF NOT EXISTS fundraise.segment (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL,
 name text NOT NULL, colour text NOT NULL DEFAULT '', example boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id)
);
CREATE TABLE IF NOT EXISTS fundraise.segment_member (
 workspace_id uuid NOT NULL, segment_id uuid NOT NULL, organisation_id uuid, contact_id uuid, excluded jsonb NOT NULL DEFAULT '[]',
 FOREIGN KEY(workspace_id,segment_id) REFERENCES fundraise.segment ON DELETE CASCADE,
 CHECK((organisation_id IS NULL) <> (contact_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS fundraise_segment_org ON fundraise.segment_member(workspace_id,segment_id,organisation_id) WHERE organisation_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS fundraise_segment_contact ON fundraise.segment_member(workspace_id,segment_id,contact_id) WHERE contact_id IS NOT NULL;

-- Files: the bytes of every document version, signed CDA, question attachment and private file. backend 's3' (a bucket,
-- object key w/<workspace>/<id>) or 'pg' (fundraise.blob, 1 MB parts), chosen per file at upload and kept, so a bucket
-- added later leaves earlier files readable. type is sniffed from the bytes (files.mjs), never taken from the name.
CREATE TABLE IF NOT EXISTS fundraise.file (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL,
 name text NOT NULL, type text NOT NULL, mime text NOT NULL, size bigint NOT NULL, sha256 text NOT NULL,
 backend text NOT NULL CHECK(backend IN ('s3','pg')), key text NOT NULL, uploaded_by text NOT NULL, uploaded_at timestamptz NOT NULL DEFAULT now(),
 example boolean NOT NULL DEFAULT false,
 PRIMARY KEY(workspace_id,id)
);
CREATE TABLE IF NOT EXISTS fundraise.blob (
 workspace_id uuid NOT NULL, file_id uuid NOT NULL, part integer NOT NULL, bytes bytea NOT NULL,
 PRIMARY KEY(workspace_id,file_id,part)
);
-- The library: folders (nested at most three levels; system 'cdas' is the one the app makes) and documents with versions.
CREATE TABLE IF NOT EXISTS fundraise.folder (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL, parent_id uuid,
 name text NOT NULL, system text, position integer NOT NULL DEFAULT 0, example boolean NOT NULL DEFAULT false,
 PRIMARY KEY(workspace_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS fundraise_folder_system ON fundraise.folder(workspace_id,system) WHERE system IS NOT NULL;
CREATE TABLE IF NOT EXISTS fundraise.document (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL, folder_id uuid,
 name text NOT NULL, current_version integer NOT NULL DEFAULT 1, removed_at timestamptz,
 example boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id)
);
CREATE TABLE IF NOT EXISTS fundraise.document_version (
 workspace_id uuid NOT NULL, document_id uuid NOT NULL, n integer NOT NULL, file_id uuid NOT NULL,
 by_user text NOT NULL, by_name text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,document_id,n),
 FOREIGN KEY(workspace_id,document_id) REFERENCES fundraise.document ON DELETE CASCADE
);

-- Updates (investor_update: "update" is an SQL keyword). A draft until sent or recorded; a sent update is not edited.
-- audience as chosen {segments[], orgs[], contacts[], excluded[], everyone}; body is sanitised HTML; files [{document}];
-- shared = {how: 'app'|'Meeting'|'Call'|…, at, by, byId, team[], attended[], inEmail}. drafted_by: the assistant that saved
-- the draft, until a person edits it.
CREATE TABLE IF NOT EXISTS fundraise.investor_update (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL,
 title text NOT NULL DEFAULT '', date date NOT NULL, labels text[] NOT NULL DEFAULT '{}', audience jsonb NOT NULL DEFAULT '{}',
 body text NOT NULL DEFAULT '', files jsonb NOT NULL DEFAULT '[]', notes text NOT NULL DEFAULT '',
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','sent','recorded')), shared jsonb, comments jsonb NOT NULL DEFAULT '[]',
 drafted_by text, author text, revision integer NOT NULL DEFAULT 0, example boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id)
);
-- One row per contact an update was sent to. token is the digest of the link's token (/r/<token>); the token is
-- derived from a server secret and the nonce (store.mjs linkToken), so the database alone holds no working link.
CREATE TABLE IF NOT EXISTS fundraise.update_recipient (
 workspace_id uuid NOT NULL, update_id uuid NOT NULL, contact_id uuid NOT NULL, email text NOT NULL,
 token text NOT NULL UNIQUE, nonce text NOT NULL, sent_at timestamptz NOT NULL DEFAULT now(), sent_by text NOT NULL, sent_by_name text NOT NULL,
 opened_at timestamptz, last_at timestamptz, revoked_at timestamptz,
 PRIMARY KEY(workspace_id,update_id,contact_id),
 FOREIGN KEY(workspace_id,update_id) REFERENCES fundraise.investor_update ON DELETE CASCADE
);

-- Data rooms. settings = {accessDays, downloads, watermark, colleagues}; cda_document: a library document (not in the
-- CDAs folder) or null. notified_at: when people with access were last told what changed.
CREATE TABLE IF NOT EXISTS fundraise.room (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, id uuid NOT NULL,
 name text NOT NULL, welcome text NOT NULL DEFAULT '', settings jsonb NOT NULL, cda_document uuid,
 closed_at timestamptz, closed_by text, revision integer NOT NULL DEFAULT 0, notified_at timestamptz NOT NULL DEFAULT now(),
 example boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id)
);
-- A document in a room. Invariant (store.mjs): an item whose file cannot be viewed online has download = true.
CREATE TABLE IF NOT EXISTS fundraise.room_item (
 workspace_id uuid NOT NULL, room_id uuid NOT NULL, document_id uuid NOT NULL, folder text, position integer NOT NULL DEFAULT 0,
 wait_for_cda boolean NOT NULL DEFAULT false, download boolean NOT NULL DEFAULT true, added_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,room_id,document_id),
 FOREIGN KEY(workspace_id,room_id) REFERENCES fundraise.room ON DELETE CASCADE
);
-- One contact's access to one room. ends_on is a calendar date: access ends when that day ends in UTC. colleague_of: the
-- share of the contact who added this colleague. skip_cda: nothing waits for the CDA for this share. fresh_cda: the user
-- unticked the carried final CDA when sharing, so a CDA marked final before this share started does not open it.
-- A re-share draws a new nonce, so earlier links stop working and mail carrying them is dropped.
CREATE TABLE IF NOT EXISTS fundraise.share (
 workspace_id uuid NOT NULL, id uuid NOT NULL, room_id uuid NOT NULL, contact_id uuid NOT NULL, colleague_of uuid,
 token text NOT NULL UNIQUE, nonce text NOT NULL, by_user text NOT NULL, by_name text NOT NULL, by_email text NOT NULL DEFAULT '',
 starts_at timestamptz NOT NULL DEFAULT now(), ends_on date NOT NULL, extended_at timestamptz, revoked_at timestamptz, closed_at timestamptz,
 skip_cda boolean NOT NULL DEFAULT false, fresh_cda boolean NOT NULL DEFAULT false, opened_at timestamptz, last_at timestamptz, visits integer NOT NULL DEFAULT 0,
 example boolean NOT NULL DEFAULT false,
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,room_id) REFERENCES fundraise.room ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS fundraise_share_contact ON fundraise.share(workspace_id,contact_id);
CREATE INDEX IF NOT EXISTS fundraise_share_room ON fundraise.share(workspace_id,room_id);
-- One CDA per organisation, or per contact with no organisation (holder 'o:<id>' or 'c:<id>'). Sent, Downloaded and
-- Returned follow the records; final is set only by an explicit action. returned = {at, by, side, document}; final =
-- {at, by, byId, source, note, document}.
CREATE TABLE IF NOT EXISTS fundraise.cda (
 workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, holder text NOT NULL,
 sent_at timestamptz, downloaded jsonb, returned jsonb, final jsonb, reminded jsonb,
 PRIMARY KEY(workspace_id,holder)
);
-- Tracking: a view (a document opened in a room, or an update opened), its seconds growing with heartbeats; downloads.
CREATE TABLE IF NOT EXISTS fundraise.view (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE,
 share_id uuid, update_id uuid, contact_id uuid NOT NULL, document_id uuid, version integer,
 started_at timestamptz NOT NULL DEFAULT now(), last_at timestamptz NOT NULL DEFAULT now(), seconds integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS fundraise_view_share ON fundraise.view(workspace_id,share_id);
CREATE INDEX IF NOT EXISTS fundraise_view_recent ON fundraise.view(workspace_id,started_at DESC);
CREATE TABLE IF NOT EXISTS fundraise.download (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE,
 share_id uuid, update_id uuid, contact_id uuid NOT NULL, document_id uuid, version integer,
 at timestamptz NOT NULL DEFAULT now(), stamped boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS fundraise_download_recent ON fundraise.download(workspace_id,at DESC);
-- Questions in a room: private to the contact who asked and the colleagues they added. answer = {text, files, by, byId, at}.
CREATE TABLE IF NOT EXISTS fundraise.question (
 workspace_id uuid NOT NULL, id uuid NOT NULL, room_id uuid NOT NULL, share_id uuid NOT NULL, document_id uuid,
 text text NOT NULL, files jsonb NOT NULL DEFAULT '[]', asked_by text NOT NULL, asked_email text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
 assignee text, answer jsonb, closed_at timestamptz,
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,room_id) REFERENCES fundraise.room ON DELETE CASCADE
);
-- Viewer identity (view.mjs): email codes (digests only, 10 minutes, 5 attempts) and signed viewer sessions (30 days).
CREATE TABLE IF NOT EXISTS fundraise.email_code (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, email text NOT NULL,
 digest text NOT NULL, ip text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, attempts integer NOT NULL DEFAULT 0, used_at timestamptz
);
CREATE INDEX IF NOT EXISTS fundraise_code_email ON fundraise.email_code(lower(email),created_at);
CREATE INDEX IF NOT EXISTS fundraise_code_ip ON fundraise.email_code(ip,created_at);
CREATE TABLE IF NOT EXISTS fundraise.viewer_session (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, email text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, ended_at timestamptz
);

CREATE TABLE IF NOT EXISTS fundraise.invitation (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, email text NOT NULL,
 role text NOT NULL CHECK(role IN ('editor','reader')), digest text NOT NULL UNIQUE, expires timestamptz NOT NULL,
 UNIQUE(workspace_id,email)
);
CREATE TABLE IF NOT EXISTS fundraise.accepted_invitation (
 digest text PRIMARY KEY, workspace_id uuid REFERENCES fundraise.workspace ON DELETE CASCADE,
 user_id text NOT NULL, expires timestamptz NOT NULL
);
-- The team audit log. Written only by the server, as a side effect of each action, in the same transaction; append-only:
-- the trigger below refuses every UPDATE, DELETE and TRUNCATE unless the session sets fundraise.retention = 'on', which
-- only the retention job does. example: an entry about the example data (the Logs page hides them once it is deleted).
CREATE TABLE IF NOT EXISTS fundraise.audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, workspace_id uuid NOT NULL,
 actor text NOT NULL, actor_name text NOT NULL, source text NOT NULL, action text NOT NULL, target text,
 organisation_id uuid, contact_id uuid, room_id uuid, details jsonb NOT NULL, example boolean NOT NULL DEFAULT false,
 happened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fundraise_audit_page ON fundraise.audit(workspace_id,id DESC);
CREATE OR REPLACE FUNCTION fundraise.audit_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF coalesce(current_setting('fundraise.retention', true), '') <> 'on' THEN RAISE EXCEPTION 'The Fundraise log is append-only'; END IF;
 RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
DROP TRIGGER IF EXISTS fundraise_audit_protect ON fundraise.audit;
CREATE TRIGGER fundraise_audit_protect BEFORE UPDATE OR DELETE ON fundraise.audit FOR EACH ROW EXECUTE FUNCTION fundraise.audit_append_only();
DROP TRIGGER IF EXISTS fundraise_audit_protect_truncate ON fundraise.audit;
CREATE TRIGGER fundraise_audit_protect_truncate BEFORE TRUNCATE ON fundraise.audit FOR EACH STATEMENT EXECUTE FUNCTION fundraise.audit_append_only();
CREATE TABLE IF NOT EXISTS fundraise.receipt (
 workspace_id uuid NOT NULL, actor text NOT NULL, key uuid NOT NULL,
 digest text NOT NULL, result jsonb NOT NULL, PRIMARY KEY(workspace_id,actor,key)
);
CREATE TABLE IF NOT EXISTS fundraise.stripe_event (mode text NOT NULL, id text NOT NULL, PRIMARY KEY(mode,id));
-- Outbox. Rows are written in the transaction that causes them and rendered at delivery from template + context
-- (app/shared/emails.js). Team rows name the member (user_id) so preferences and access are checked at send time; contact
-- rows name the share or update recipient they belong to, and token (the link's digest), so a row whose link is no longer
-- current is dropped. Scheduled rows have automatic = true and a due_at, and are dropped when they no longer apply (mail.mjs).
CREATE TABLE IF NOT EXISTS fundraise.mail (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE,
 template text NOT NULL, recipient text NOT NULL, context jsonb NOT NULL, dedupe text UNIQUE NOT NULL,
 category text, user_id text, share_id uuid, update_id uuid, contact_id uuid, room_id uuid, organisation_id uuid, token text,
 invitation_id uuid REFERENCES fundraise.invitation ON DELETE CASCADE, automatic boolean NOT NULL DEFAULT false,
 due_at timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0, sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS fundraise_due_mail ON fundraise.mail(due_at) WHERE sent_at IS NULL;
CREATE TABLE IF NOT EXISTS fundraise.screen (user_id text NOT NULL, instance text NOT NULL, workspace_id uuid NOT NULL REFERENCES fundraise.workspace ON DELETE CASCADE, state jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,instance));
-- Live updates: every audited change (web app, assistants, contacts, email, billing) notifies the web app when its
-- transaction commits (app/server/live.mjs). Payload: <workspace id>:<audit id>.
CREATE OR REPLACE FUNCTION fundraise.notify_activity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN PERFORM pg_notify('fundraise_activity', NEW.workspace_id::text || ':' || NEW.id::text); RETURN NULL; END $$;
DROP TRIGGER IF EXISTS fundraise_audit_notify ON fundraise.audit;
CREATE TRIGGER fundraise_audit_notify AFTER INSERT ON fundraise.audit FOR EACH ROW EXECUTE FUNCTION fundraise.notify_activity();

-- Later additions (applied on every start; each is idempotent).
-- Updates have statuses of the team's own (settings.updateStatuses), beside their labels.
ALTER TABLE fundraise.investor_update ADD COLUMN IF NOT EXISTS statuses text[] NOT NULL DEFAULT '{}';
-- A room's optional short description (the Data rooms list), and its own folders: [{id, name}] in order, which
-- room_item.folder points to (NULL: not in a folder). Rooms made before room folders get their library folders once.
ALTER TABLE fundraise.room ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE fundraise.room ADD COLUMN IF NOT EXISTS folders jsonb;
UPDATE fundraise.room_item i SET folder=d.folder_id::text FROM fundraise.document d, fundraise.room r
 WHERE d.workspace_id=i.workspace_id AND d.id=i.document_id AND r.workspace_id=i.workspace_id AND r.id=i.room_id AND r.folders IS NULL AND i.folder IS NULL AND d.folder_id IS NOT NULL;
UPDATE fundraise.room r SET folders=coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id::text,'name',f.name) ORDER BY f.position,f.name) FROM fundraise.folder f
 WHERE f.workspace_id=r.workspace_id AND EXISTS (SELECT 1 FROM fundraise.room_item i WHERE i.workspace_id=r.workspace_id AND i.room_id=r.id AND i.folder=f.id::text)),'[]'::jsonb) WHERE r.folders IS NULL;
ALTER TABLE fundraise.cda ADD COLUMN IF NOT EXISTS document uuid;
