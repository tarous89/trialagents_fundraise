// Who an audience reaches now. An audience lists segments, organisations and contacts. A whole organisation
// reaches its current contacts (so contacts added later are included) minus any excluded. Archived contacts and
// contacts without an email are left out and reported, so the review step can say so.
(() => {
function membersOf(D, segment) {
  const ids = new Set();
  for (const m of segment.members) {
    if (m.contact) ids.add(m.contact);
    else D.contacts.filter(c => c.org === m.org && !(m.excluded || []).includes(c.id)).forEach(c => ids.add(c.id));
  }
  return [...ids];
}
function recipientsOf(D, audience) {
  const ids = new Set();
  if (audience.everyone) D.contacts.forEach(c => ids.add(c.id));
  (audience.segments || []).forEach(g => { const s = D.segments.find(x => x.id === g); if (s) membersOf(D, s).forEach(id => ids.add(id)); });
  (audience.orgs || []).forEach(o => D.contacts.filter(c => c.org === o).forEach(c => ids.add(c.id)));
  (audience.contacts || []).forEach(id => ids.add(id));
  (audience.excluded || []).forEach(id => ids.delete(id));
  const all = [...ids].map(id => D.contacts.find(c => c.id === id)).filter(Boolean);
  return {to: all.filter(c => c.email && !c.archived), left: all.filter(c => !c.email || c.archived)};
}
// Segments an organisation or a contact belongs to. A contact is in a segment directly, or through its whole organisation.
const segmentsOfOrg = (D, orgId) => D.segments.filter(s => s.members.some(m => m.org === orgId));
const segmentsOfContact = (D, c) => D.segments.filter(s => s.members.some(m => m.contact === c.id || (m.org && m.org === c.org && !(m.excluded || []).includes(c.id))));
const api = {membersOf, recipientsOf, segmentsOfOrg, segmentsOfContact};
if (typeof window !== 'undefined') window.FUNDRAISE_AUDIENCE = api;
if (typeof globalThis !== 'undefined') globalThis.FUNDRAISE_AUDIENCE = api;
})();
