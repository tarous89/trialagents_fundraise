// Access status of a share and CDA status of an organisation (or a contact with no organisation).
// Calculated from the records, never stored. Used by the prototype, and later by the server, the tools and the logs.
(() => {
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
const ACCESS = ['Invited', 'CDA pending', 'Opened', 'Ending soon', 'Ended', 'Revoked', 'Closed'];
const ACCESS_COLOR = {Invited: '#8b97a3', 'CDA pending': '#8a5a2b', Opened: '#2f8a64', 'Ending soon': '#cd6835', Ended: '#a3b1bf', Revoked: '#c8553f', Closed: '#a3b1bf'};
// The CDA record that applies to a contact: their organisation's, or their own when they have none.
const cdaKey = contact => contact.org ? {org: contact.org} : {contact: contact.id};
const cdaFor = (D, contact) => D.cdas.find(c => contact.org ? c.org === contact.org : c.contact === contact.id) || null;
const cdaStatus = c => !c ? '' : c.final ? 'Final' : c.returned ? 'Returned' : c.downloaded ? 'Downloaded' : 'Sent';
// A final CDA opens every room shared with its organisation, unless the user unticked it for one share (freshCda): then
// only a CDA marked final on or after that share's start opens it.
const cdaOpens = (c, share) => cdaStatus(c) === 'Final' && !(share && share.freshCda && (c.final.at || c.final.date) < (share.fromAt || share.from));
function accessOf(D, share) {
  const room = D.rooms.find(r => r.id === share.room), contact = D.contacts.find(c => c.id === share.contact);
  if (share.revoked) return 'Revoked';
  if (room.closed) return 'Closed';
  if (share.ends < D.today) return 'Ended';
  const waits = room.cda && room.items.some(i => i.wait) && !cdaOpens(cdaFor(D, contact), share) && !share.skipCda;
  if (waits) return 'CDA pending';
  if (daysBetween(D.today, share.ends) <= 7) return 'Ending soon';
  return share.opened ? 'Opened' : 'Invited';
}
const isOpenAccess = a => !['Ended', 'Revoked', 'Closed'].includes(a);
// An organisation's access to a room: the best among its contacts' shares (most actionable first), with the count.
const BEST = ['Ending soon', 'CDA pending', 'Opened', 'Invited', 'Ended', 'Closed', 'Revoked'];
function bestAccess(D, shares) {
  const list = shares.map(s => accessOf(D, s));
  if (!list.length) return null;
  const best = BEST.find(a => list.includes(a));
  return {access: best, count: list.length, opened: shares.filter(s => s.opened).length};
}
const api = {ACCESS, ACCESS_COLOR, accessOf, isOpenAccess, bestAccess, cdaOpens, cdaFor, cdaKey, cdaStatus, addDays, daysBetween};
if (typeof window !== 'undefined') window.FUNDRAISE_ACCESS = api;
if (typeof globalThis !== 'undefined') globalThis.FUNDRAISE_ACCESS = api;
})();
