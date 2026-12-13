// ChatGPT tools (docs/ASSISTANTS.md › ChatGPT: one tool per operation): one tool per operation, each with narrow inputs
// and its own annotations, named <verb>_fundraise_<noun>, built as a fixed map onto the shared handlers in tools.mjs, so
// permissions, plan limits, retries and the audit log stay one code path with Claude's four tools. Emailing contacts stays
// one tool of its own, send_fundraise_email, never folded into an edit. Copied from TrialAgents Feasibility's, with one
// addition: a tool that groups related actions (archive or restore, extend or revoke…) takes the choice as an enum and
// maps it onto the shared action (pick).
export const operations = new Map()
// read: read-only. add: a write that only adds. change: a write that replaces or deletes. world: may email someone.
function define(name, {handler, selector = {}, pick = null, rename = {}, title, description, required = [], optional = [], effect = 'read', world = false, describe = {}}) {
  operations.set(name, {handler, selector, pick, rename, title, description, required, optional, effect, world, describe, files: [...required, ...optional].filter(k => fileParams.has(k))})
}
// Files the user attached in ChatGPT, declared as openai/fileParams: ChatGPT replaces the value with
// {download_url, file_id, mime_type, file_name}, and the server downloads it from ChatGPT's file store (tools.mjs).
export const fileParams = new Map([
  ['file', 'A file the user attached in this conversation: pass the attachment itself, never its name or text. One file per call, up to 8 MB.'],
])

const listFilters = ['type', 'status', 'segment', 'owner', 'access', 'inactive_days', 'search', 'page']
const read = (name, what, title, description, required = [], optional = [], describe = {}) =>
  define(name, {handler: 'read_fundraise', selector: {what}, title, description, required, optional: ['workspace', ...optional], describe})
read('list_fundraise_organisations', 'organisations', 'List organisations', 'Organisations with their type, statuses, segments, contacts, owner, next step and open rooms, 100 a page, with filters.', [], listFilters)
read('read_fundraise_organisation', 'organisation', 'Read an organisation', 'One organisation in full: contacts, segments, statuses, next step, notes, updates, access per room, CDA, questions and recent activity.', ['organisation'])
read('list_fundraise_contacts', 'contacts', 'List contacts', 'Contacts with their organisation, statuses, segments and access to rooms, 100 a page, with filters.', [], listFilters.filter(k => k !== 'type' && k !== 'owner'))
read('read_fundraise_contact', 'contact', 'Read a contact', 'One contact in full: statuses, segments, notes, updates, access per room, CDA, questions and recent activity.', ['contact'])
read('list_fundraise_segments', 'segments', 'List segments', 'The workspace\'s segments with how many organisations and contacts each reaches.')
read('list_fundraise_statuses', 'statuses', 'List statuses', 'Organisation, contact and update statuses, each with how many records have it.')
read('list_fundraise_tags', 'labels', 'List update tags', 'The tags for updates, each with how many updates have it.')
read('list_fundraise_updates', 'updates', 'List updates', 'Every update: drafts, sent and shared elsewhere, with statuses, tags, how it was shared and opens.')
read('read_fundraise_update', 'update', 'Read an update', 'One update: its written content, files, internal notes, open comments and per-recipient tracking.', ['update'])
read('list_fundraise_documents', 'documents', 'List documents', 'The document library by folder.')
read('read_fundraise_document', 'document', 'Read a document', 'One document with its versions, rooms and updates; with text: true, its text (PDF, HTML and text files, up to 200,000 characters). Read the text only when the request needs it.', ['document'], ['text'])
read('list_fundraise_rooms', 'rooms', 'List data rooms', 'Data rooms with their description, documents, people with access, opens and open questions.')
read('read_fundraise_room', 'room', 'Read a data room', 'One room: folders and documents (with After CDA signature and Download), settings, CDA, the people with access (share IDs, access, visits) and questions.', ['room'])
read('read_fundraise_activity', 'activity', 'Read activity', 'Views, downloads and opens, filtered by organisation, contact, room, document and dates, 50 a page, with totals.', [], ['organisation', 'contact', 'room', 'document', 'from', 'to', 'page'])
read('list_fundraise_questions', 'questions', 'List questions', 'Open and answered questions from contacts, by room, with their assignee.', [], ['room'])
read('read_fundraise_team', 'team', 'Read the team', 'Workspace owner: members, roles and pending invitations.')
read('read_fundraise_logs', 'logs', 'Read the activity log', 'Settings › Logs: the activity log, 10 entries a page, with the same filters (organisation, room, member, source, action, dates, words).', [], ['organisation', 'room', 'member', 'source', 'action', 'from', 'to', 'search', 'page'])
read('read_fundraise_screen', 'screen', 'Read what the user sees', 'What the user is looking at in the Fundraise workspace: screen, selection, filters and any draft open in the send drawer.', ['workspace', 'panel_instance'], [],
  {workspace: 'The workspace ID from the latest open_fundraise result.', panel_instance: 'The panel_instance from the latest open_fundraise result.'})

const edit = (name, action, title, description, required, optional = [], {effect = 'change', world = false, describe = {}, pick = null, rename = {}} = {}) =>
  define(name, {handler: 'edit_fundraise', selector: action ? {action} : {}, pick, rename, title, description, required: ['request_id', ...required], optional: ['workspace', ...optional], effect, world, describe})
// Organisations and contacts
edit('add_fundraise_organisation', 'save_organisation', 'Add an organisation', 'Add an organisation the user approved, with the sources of what you found (cited pages, or "You"), and optionally its first contact.', ['name'], ['type', 'website', 'location', 'focus', 'sources', 'owner', 'first_contact'], {effect: 'add'})
edit('add_fundraise_contact', 'save_contact', 'Add a contact', 'Add a contact, in an organisation or as an individual.', ['first_name'], ['last_name', 'title', 'email', 'phone', 'organisation'], {effect: 'add'})
edit('import_fundraise_contacts', 'import', 'Import organisations and contacts', 'Import up to 500 rows the user approved: organisations and contacts, matched by email and organisation name; organisations named on contacts are created when missing.', ['rows'], [], {effect: 'add'})
edit('update_fundraise_organisation', 'save_organisation', 'Update an organisation', 'Change an organisation\'s name, type, website, location, focus or owner.', ['organisation'], ['name', 'type', 'website', 'location', 'focus', 'owner'])
edit('update_fundraise_contact', 'save_contact', 'Update a contact', 'Change a contact\'s name, title, email, phone or organisation.', ['contact'], ['first_name', 'last_name', 'title', 'email', 'phone', 'organisation'])
edit('archive_fundraise_record', null, 'Archive or restore a record', 'Archive an organisation or a contact (hidden from lists, its history kept, queued emails to it stopped), or restore it.', ['record_action'], ['organisation', 'contact'],
  {pick: {param: 'record_action', values: {archive: a => a.organisation ? 'archive_organisation' : 'archive_contact', restore: a => a.organisation ? 'restore_organisation' : 'restore_contact'}}, describe: {record_action: 'archive or restore.'}})
edit('remove_fundraise_record', null, 'Remove a record', 'Remove an organisation (with keep_contacts, its contacts stay as individuals) or a contact, when the user asks. Records that were shared with stay in the history.', [], ['organisation', 'contact', 'keep_contacts'],
  {pick: {param: null, values: {'': a => a.organisation ? 'remove_organisation' : 'remove_contact'}}})
// Segments, statuses and tags
edit('create_fundraise_segment', 'create_segment', 'Create a segment', 'Create a segment the user asked for.', ['name'], [], {effect: 'add'})
edit('add_to_fundraise_segment', 'add_to_segment', 'Add to a segment', 'Add whole organisations (their contacts, and those added later) or single contacts to a segment, by ID or by name (created when missing).', [], ['segment', 'name', 'organisations', 'contacts'], {effect: 'add'})
edit('remove_from_fundraise_segment', 'remove_from_segment', 'Remove from a segment', 'Take organisations or contacts out of a segment; a contact reached through its whole organisation is excluded.', ['segment'], ['organisations', 'contacts'])
edit('edit_fundraise_segments', null, 'Rename, merge or delete a segment', 'Rename a segment, merge it into another, or delete it. Nobody is emailed.', ['segment_action', 'segment'], ['name', 'into'],
  {pick: {param: 'segment_action', values: {rename: () => 'rename_segment', merge: () => 'merge_segments', delete: () => 'delete_segment'}}, describe: {segment_action: 'rename, merge or delete.'}})
edit('edit_fundraise_statuses', 'edit_statuses', 'Edit a status list', 'Edit the organisation, contact or update status list: the whole list in its new order; options left out are merged or dropped as given.', ['kind', 'list'], ['merge', 'drop'])
edit('set_fundraise_status', 'set_status', 'Set statuses', 'Add, remove or replace statuses (or an update\'s tags, kind tag) on any number of records. A new name creates the option.', ['kind', 'ids'], ['add', 'remove', 'replace'])
edit('edit_fundraise_tags', 'edit_labels', 'Edit the update tags', 'The tags for updates: the whole list in its new order; tags left out are merged or dropped as given.', ['list'], ['merge', 'drop'])
edit('edit_fundraise_organisation_types', 'edit_organisation_types', 'Edit organisation types', 'The list of organisation types.', ['list'])
// Notes, next steps, owners
edit('add_fundraise_note', 'add_note', 'Add a note', 'Add a team note to an organisation or a contact. Notes are never shared.', ['text'], ['organisation', 'contact'], {effect: 'add'})
edit('set_fundraise_next_step', 'set_next_step', 'Set a next step', 'Set or clear (empty text) an organisation\'s next step with its date; its owner is reminded on the day if they choose.', ['organisation'], ['text', 'date'])
edit('set_fundraise_owner', 'set_owner', 'Set the owner', 'Set the owner of organisations: a team member by email or name.', ['organisations', 'owner'])
// Updates
edit('save_fundraise_update', 'save_update', 'Save a draft update', 'Save a draft update (title, tags, audience, written content, internal notes, documents), never sent. A file the user attached is added to the draft and the library. A shared update keeps what was shared: only its internal notes change.', [], ['update', 'title', 'labels', 'audience', 'body', 'notes', 'files', 'date', 'file'])
edit('delete_fundraise_update', 'delete_update', 'Delete an update', 'Delete a draft update.', ['update'])
edit('comment_fundraise_update', 'comment_update', 'Comment on an update', 'Add a team comment to a draft update; its author is told by email, if they chose to be.', ['update', 'text'], [], {effect: 'add', world: true})
edit('resolve_fundraise_comment', 'resolve_comment', 'Resolve a comment', 'Resolve a comment on an update.', ['update', 'comment'])
edit('record_fundraise_update', 'record_update', 'Record an update shared elsewhere', 'Record an update shared in a meeting, call or own email, with who was there. Nothing is sent.', ['how', 'date'], ['update', 'title', 'audience', 'team', 'notes', 'labels'], {effect: 'add'})
edit('revoke_fundraise_update', 'revoke_update', 'Revoke an update', 'Revoke the links of a sent update, for one contact or everyone. Nobody is emailed.', ['update'], ['contact'])
// Documents
edit('upload_fundraise_document', 'upload_file', 'Upload a document', 'Add a file the user attached: a new document in a folder (upload_to library), a new version (new_version, document), a signed CDA copy (signed_cda, organisation or contact) or an organisation\'s private file (organisation_file).', ['upload_to', 'file'], ['folder', 'document', 'organisation', 'contact'])
edit('edit_fundraise_documents', null, 'Edit documents and folders', 'Create or rename a folder (save_folder), delete one (remove_folder: its documents stay, in no folder), move a document (move_document), rename one (rename_document) or delete one (remove_document, not while it is in a room).', ['document_action'], ['folder', 'name', 'parent', 'document'],
  {pick: {param: 'document_action', values: Object.fromEntries(['save_folder', 'remove_folder', 'move_document', 'rename_document', 'remove_document'].map(x => [x, () => x]))}, describe: {document_action: 'save_folder, remove_folder, move_document, rename_document or remove_document.'}})
edit('remove_fundraise_private_file', 'remove_private_file', 'Remove a private file', 'Remove an organisation\'s private file.', ['organisation', 'file_id'], [], {rename: {file_id: 'file'}, describe: {file_id: 'The file ID from read_fundraise_organisation.'}})
// Rooms, access, CDAs, questions
edit('save_fundraise_room', 'save_room', 'Save a data room', 'Create or change a room: name, description, welcome, settings, the CDA (a library document, or a file the user attached), documents added or removed, After CDA signature and Download per document or folder, and its folders. A file that cannot be viewed online needs allow_offline, set only after telling the user people can only download it.', [],
  ['room', 'name', 'description', 'welcome', 'room_settings', 'cda', 'add_documents', 'remove_documents', 'wait', 'allow_offline', 'item', 'wait_folder', 'add_folder', 'rename_folder', 'remove_folder_id', 'move_documents', 'folder', 'file'])
edit('copy_fundraise_room', 'copy_room', 'Copy a data room', 'Copy a room\'s documents, folders, settings and CDA, without its people.', ['room'], ['name'], {effect: 'add'})
edit('remove_fundraise_room', 'remove_room', 'Delete a data room', 'Delete a room when the user asks. Everyone with access loses it at once; nobody is emailed. Its documents stay in the library.', ['room'])
edit('change_fundraise_access', null, 'Change access without email', 'Extend access to a new end date, revoke it, close a room or reopen it, without emailing anyone. To email the people affected, use send_fundraise_email after showing the user the message.', ['access_action'], ['share', 'room', 'organisation', 'ends_on'],
  {pick: {param: 'access_action', values: {extend: () => 'extend_access', revoke: () => 'revoke_access', close: () => 'close_room', reopen: () => 'reopen_room'}}, describe: {access_action: 'extend, revoke, close or reopen.'}})
edit('mark_fundraise_cda_final', 'mark_cda_final', 'Mark a CDA final', 'Mark an organisation\'s (or an individual\'s) CDA final when the user asks; a CDA never becomes final by itself. What waited for it opens. Nobody is emailed: to email them, use send_fundraise_email with action mark_cda_final after showing the user the message.', [], ['organisation', 'contact', 'note'])
edit('undo_fundraise_cda_final', 'undo_cda_final', 'Undo a final CDA', 'Undo a final CDA when the user asks: what waits for it is held again. Nobody is emailed.', [], ['organisation', 'contact'])
edit('set_fundraise_cda', 'set_cda', 'Set a CDA', 'Set an organisation\'s (or an individual\'s) CDA status as the user states it (none, sent, partially signed, fully signed) and the library document that is the CDA. Fully signed opens what waited for it. Nobody is emailed.', [], ['organisation', 'contact', 'cda_status', 'cda_document'])
edit('manage_fundraise_question', null, 'Assign or close a question', 'Assign a contact\'s question to a team member (or nobody; the assignee is told by email, if they chose to be), or close it without an answer. Answers go through send_fundraise_email.', ['question_action', 'question'], ['assignee'],
  {pick: {param: 'question_action', values: {assign: () => 'assign_question', close: () => 'close_question'}}, describe: {question_action: 'assign or close.'}, world: true})
// Settings and the team
edit('save_fundraise_settings', 'save_settings', 'Save workspace settings', 'Workspace owner: the company name contacts see and the defaults for new rooms.', [], ['company_name', 'settings'])
edit('save_fundraise_preferences', 'save_preferences', 'Save your notification emails', 'Your own notification emails (questions, CDAs, colleagues, first opens, access ended, next steps, comments, weekly summary).', ['preferences'])
edit('manage_fundraise_team', 'manage_team', 'Manage the team', 'Workspace owner: change a member\'s role, remove a member, or cancel a pending invitation. Invitations are sent with send_fundraise_email.', ['member', 'role'])
edit('delete_fundraise_example_data', 'delete_example_data', 'Delete the example data', 'Workspace owner: delete the example data, only after the user confirmed.', ['confirmed'])

export const chatgptOperations = operations
