// The example data seeded into every new workspace (PRODUCTION.md › Example workspace): Lumen Bio, a fictional company,
// as in the reviewed prototype (prototype/src/data.js), on .example addresses. Dates are relative: the prototype's
// today (12 Dec 2026) becomes the day the workspace is created. Every record carries example = true, so it never emails
// anyone (store.mjs refuses every send path on it, and nothing reaches the outbox), and *Delete example data* removes it.
// Its documents are small generated files (PDFs, one Word CDA and one Excel model), kept in Postgres.
import {randomUUID, randomBytes, createHash} from 'node:crypto'
import {docx, xlsx} from './zip.mjs'

const FIXTURE_TODAY = '2026-12-12'
export const EXAMPLE = {
  company: "Lumen Bio",
  settings: {"sender":"Lumen Bio","accessDays":30,"downloads":true,"watermark":false,"cdaRemindDays":7,"updateLinkOpens":false,"orgTypes":["Investor fund","Angel network","Pharma or corporate","Grant body","Advisory firm","Other"]},
  orgStatuses: [
    {"id":"os1","name":"Prospect","colour":"#8b97a3"},
    {"id":"os2","name":"In talks","colour":"#5b7bd0"},
    {"id":"os3","name":"Due diligence","colour":"#8a5a2b"},
    {"id":"os4","name":"Committed","colour":"#1f7a8c"},
    {"id":"os5","name":"Invested","colour":"#2f8a64"},
    {"id":"os6","name":"Passed","colour":"#c8553f"},
  ],
  contactStatuses: [
    {"id":"cs1","name":"Champion","colour":"#2f8a64"},
    {"id":"cs2","name":"Met","colour":"#5b7bd0"},
    {"id":"cs3","name":"Introduced","colour":"#8b97a3"},
    {"id":"cs4","name":"Not responsive","colour":"#c8553f"},
  ],
  labels: [
    {"id":"l1","name":"Quarterly update","colour":"#3354ac"},
    {"id":"l2","name":"Board meeting","colour":"#8538a4"},
    {"id":"l3","name":"Meeting","colour":"#1f7a8c"},
    {"id":"l4","name":"Ad hoc","colour":"#8b97a3"},
  ],
  orgs: [
    {"id":"o1","name":"Northpeak Ventures","type":"Investor fund","website":"northpeak.example","location":"Boston, US","focus":"Specialist biotech VC · respiratory and fibrosis · Series A–B","statuses":["os3"],"owner":"m1","next":{"text":"Partner meeting with full team","date":"2026-12-17"},"notes":[{"text":"Elena wants the CMC plan before partner meeting.","by":"Maya Chen","date":"2026-12-05"}],"files":[{"name":"Northpeak term sheet draft.pdf","size":"220 KB"}],"created":"2026-09-02"},
    {"id":"o2","name":"Halden Bio Partners","type":"Investor fund","website":"haldenbio.example","location":"London, UK","focus":"Early-stage life sciences · Europe · seed to Series A","statuses":["os2"],"owner":"m2","next":{"text":"Send updated financial model","date":"2026-12-10"},"notes":[],"files":[],"created":"2026-10-01"},
    {"id":"o3","name":"Corvid Capital","type":"Investor fund","website":"corvid.example","location":"Copenhagen, DK","focus":"Seed lead · board seat","statuses":["os5","os4"],"owner":"m1","next":null,"notes":[],"files":[],"created":"2025-03-14"},
    {"id":"o4","name":"Aster Pharma Ventures","type":"Pharma or corporate","website":"asterpharma.example","location":"Basel, CH","focus":"Corporate VC of a pharma group · respiratory · strategic","statuses":["os1"],"owner":"m2","next":{"text":"Follow up after deck","date":"2026-12-19"},"notes":[],"files":[],"created":"2026-11-12"},
    {"id":"o5","name":"Bay Angels Network","type":"Angel network","website":"bayangels.example","location":"Oxford, UK","focus":"Seed co-investors","statuses":["os5"],"owner":"m1","next":null,"notes":[],"files":[],"created":"2025-03-20"},
    {"id":"o6","name":"Fondation Respira","type":"Grant body","website":"respira.example","location":"Lyon, FR","focus":"Patient foundation · rare lung disease grants","statuses":["os1"],"owner":"m1","next":null,"notes":[],"files":[],"created":"2026-11-28"},
    {"id":"o7","name":"European Innovation Fund","type":"Grant body","website":"eif-grants.example","location":"Brussels, BE","focus":"Blended finance: grant plus equity","statuses":["os2"],"owner":"m2","next":{"text":"Interview preparation","date":"2027-01-14"},"notes":[],"files":[],"created":"2026-09-30"},
    {"id":"o8","name":"Kestrel Advisory","type":"Advisory firm","website":"kestrel.example","location":"Cambridge, UK","focus":"CMC and regulatory diligence for investors","statuses":[],"owner":"m1","next":null,"notes":[],"files":[],"created":"2026-12-01"},
  ],
  contacts: [
    {"id":"c1","org":"o1","first":"Elena","last":"Marsh","title":"Partner","email":"elena@northpeak.example","phone":"","statuses":["cs1"]},
    {"id":"c2","org":"o1","first":"David","last":"Kim","title":"Principal","email":"david@northpeak.example","phone":"","statuses":["cs2"]},
    {"id":"c3","org":"o1","first":"Sara","last":"Lind","title":"Analyst","email":"sara@northpeak.example","phone":"","statuses":[]},
    {"id":"c4","org":"o2","first":"Ravi","last":"Patel","title":"Partner","email":"ravi@haldenbio.example","phone":"","statuses":["cs2"]},
    {"id":"c5","org":"o2","first":"Julia","last":"Novak","title":"Associate","email":"julia@haldenbio.example","phone":"","statuses":["cs3"]},
    {"id":"c6","org":"o3","first":"Mark","last":"Ellison","title":"General Partner · board member","email":"mark@corvid.example","phone":"","statuses":["cs1"]},
    {"id":"c7","org":"o4","first":"Hannah","last":"Weiss","title":"Investment Director","email":"hannah@asterpharma.example","phone":"","statuses":["cs3"]},
    {"id":"c8","org":"o5","first":"Laura","last":"Pine","title":"Network manager","email":"laura@bayangels.example","phone":"","statuses":["cs2"]},
    {"id":"c9","org":"o6","first":"Claire","last":"Martin","title":"Grants officer","email":"claire@respira.example","phone":"","statuses":["cs3"]},
    {"id":"c10","org":"o7","first":"Jan","last":"de Vries","title":"Programme officer","email":"jan@eif-grants.example","phone":"","statuses":["cs2"]},
    {"id":"c11","org":"o8","first":"Omar","last":"Haddad","title":"CMC expert (for Northpeak)","email":"omar@kestrel.example","phone":"","statuses":[]},
    {"id":"c12","org":"","first":"Sophie","last":"Laurent","title":"Angel investor","email":"sophie.laurent@mail.example","phone":"","statuses":["cs1"]},
    {"id":"c13","org":"","first":"Peter","last":"Aldridge","title":"Independent board chair","email":"peter.aldridge@mail.example","phone":"","statuses":["cs1"]},
    {"id":"c14","org":"","first":"Nina","last":"Rao","title":"KOL · scientific advisory board","email":"nina.rao@uni.example","phone":"","statuses":["cs2"]},
    {"id":"c15","org":"","first":"George","last":"Hale","title":"Angel investor","email":"george.hale@mail.example","phone":"","statuses":["cs4"]},
  ],
  segments: [
    {"id":"g1","name":"Board","members":[{"contact":"c6"},{"contact":"c13"},{"contact":"c1"}]},
    {"id":"g2","name":"Existing shareholders","members":[{"org":"o3","excluded":[]},{"org":"o5","excluded":[]},{"contact":"c12"},{"contact":"c15"}]},
    {"id":"g3","name":"Series A targets","members":[{"org":"o1","excluded":["c3"]},{"org":"o2","excluded":[]},{"org":"o4","excluded":[]}]},
    {"id":"g4","name":"Scientific advisors","members":[{"contact":"c14"},{"contact":"c11"}]},
    {"id":"g5","name":"Grants","members":[{"org":"o6","excluded":[]},{"org":"o7","excluded":[]}]},
  ],
  folders: [
    {"id":"f1","name":"Company"},
    {"id":"f2","name":"Financials"},
    {"id":"f3","name":"IP"},
    {"id":"f4","name":"Science"},
    {"id":"f5","name":"Clinical and regulatory"},
    {"id":"f6","name":"Board"},
    {"id":"fcda","name":"CDAs","system":true},
  ],
  documents: [
    {"id":"d1","folder":"f1","name":"Lumen Bio deck","type":"PDF","versions":[{"n":1,"size":"4.1 MB","by":"Maya Chen","date":"2026-09-01"},{"n":2,"size":"4.4 MB","by":"Maya Chen","date":"2026-11-18"},{"n":3,"size":"4.6 MB","by":"Maya Chen","date":"2026-12-09"}]},
    {"id":"d2","folder":"f1","name":"One-page summary","type":"PDF","versions":[{"n":1,"size":"310 KB","by":"Maya Chen","date":"2026-09-01"}]},
    {"id":"d3","folder":"f2","name":"Financial model 2027–2030","type":"Excel","versions":[{"n":1,"size":"1.2 MB","by":"Tom Berger","date":"2026-10-20"},{"n":2,"size":"1.3 MB","by":"Tom Berger","date":"2026-12-11"}]},
    {"id":"d4","folder":"f2","name":"Cap table","type":"PDF","versions":[{"n":1,"size":"180 KB","by":"Tom Berger","date":"2026-10-20"}]},
    {"id":"d5","folder":"f3","name":"Patent family summary","type":"PDF","versions":[{"n":1,"size":"890 KB","by":"Maya Chen","date":"2026-10-22"}]},
    {"id":"d6","folder":"f3","name":"Freedom-to-operate summary","type":"PDF","versions":[{"n":1,"size":"640 KB","by":"Maya Chen","date":"2026-10-22"}]},
    {"id":"d7","folder":"f4","name":"Preclinical data package LB-201","type":"PDF","versions":[{"n":1,"size":"18.4 MB","by":"Ines Duarte","date":"2026-10-25"}]},
    {"id":"d8","folder":"f4","name":"GLP tox summary","type":"PDF","versions":[{"n":1,"size":"2.2 MB","by":"Ines Duarte","date":"2026-10-25"}]},
    {"id":"d9","folder":"f4","name":"CMC development plan","type":"PDF","versions":[{"n":1,"size":"1.1 MB","by":"Ines Duarte","date":"2026-12-08"}]},
    {"id":"d10","folder":"f5","name":"Phase 1 protocol synopsis","type":"PDF","versions":[{"n":1,"size":"760 KB","by":"Ines Duarte","date":"2026-11-02"}]},
    {"id":"d11","folder":"f5","name":"Pre-IND meeting minutes","type":"PDF","versions":[{"n":1,"size":"410 KB","by":"Ines Duarte","date":"2026-11-30"}]},
    {"id":"d12","folder":"f6","name":"Board pack Q4 2026","type":"PDF","versions":[{"n":1,"size":"3.3 MB","by":"Tom Berger","date":"2026-12-10"}]},
    {"id":"d13","folder":"f6","name":"Minutes · board meeting 24 Sep","type":"PDF","versions":[{"n":1,"size":"200 KB","by":"Tom Berger","date":"2026-09-26"}]},
    {"id":"d14","folder":"fcda","name":"CDA Northpeak Ventures (signed)","type":"PDF","versions":[{"n":1,"size":"240 KB","by":"Elena Marsh","date":"2026-11-24"}]},
    {"id":"dcda","folder":"f1","name":"Lumen Bio mutual CDA","type":"Word","versions":[{"n":1,"size":"95 KB","by":"Maya Chen","date":"2026-11-15"}]},
  ],
  rooms: [
    {"id":"r1","name":"Teaser","welcome":"Our non-confidential materials. Ask us anything here.","created":"2026-11-10","settings":{"downloads":true,"watermark":false,"colleagues":true,"accessDays":30},"cda":null,"items":[{"doc":"d1","wait":false,"download":true},{"doc":"d2","wait":false,"download":true}],"notifiedAt":"2026-11-20"},
    {"id":"r2","name":"Series A diligence","welcome":"Welcome to the Lumen Bio Series A data room. Documents are watermarked. Questions go to the team privately.","created":"2026-11-15","settings":{"downloads":true,"watermark":true,"colleagues":true,"accessDays":30},"cda":"dcda","items":[{"doc":"d1","wait":false,"download":true},{"doc":"d4","wait":true,"download":false},{"doc":"d3","wait":true,"download":true},{"doc":"d5","wait":true,"download":true},{"doc":"d6","wait":true,"download":true},{"doc":"d7","wait":true,"download":false},{"doc":"d8","wait":true,"download":true},{"doc":"d9","wait":true,"download":true},{"doc":"d10","wait":true,"download":true},{"doc":"d11","wait":true,"download":true}],"notifiedAt":"2026-12-01"},
    {"id":"r3","name":"Board room","welcome":"Board papers and minutes.","created":"2026-09-20","settings":{"downloads":true,"watermark":true,"colleagues":false,"accessDays":90},"cda":null,"items":[{"doc":"d12","wait":false,"download":true},{"doc":"d13","wait":false,"download":true},{"doc":"d3","wait":false,"download":true}],"notifiedAt":"2026-12-10"},
  ],
  shares: [
    {"id":"s1","room":"r1","contact":"c7","by":"Tom Berger","from":"2026-11-20","ends":"2026-12-20","opened":"2026-11-21","last":"2026-11-28","visits":3},
    {"id":"s2","room":"r1","contact":"c4","by":"Tom Berger","from":"2026-11-12","ends":"2026-12-12","opened":"2026-11-13","last":"2026-11-13","visits":1},
    {"id":"s3","room":"r1","contact":"c5","by":"Tom Berger","from":"2026-11-12","ends":"2026-12-12","opened":null,"last":null,"visits":0},
    {"id":"s4","room":"r1","contact":"c9","by":"Maya Chen","from":"2026-12-02","ends":"2027-01-01","opened":null,"last":null,"visits":0},
    {"id":"s5","room":"r2","contact":"c1","by":"Maya Chen","from":"2026-11-20","ends":"2026-12-20","opened":"2026-11-20","last":"2026-12-11","visits":9},
    {"id":"s6","room":"r2","contact":"c2","by":"Maya Chen","from":"2026-11-20","ends":"2026-12-20","opened":"2026-11-25","last":"2026-12-10","visits":6},
    {"id":"s7","room":"r2","contact":"c11","by":"Maya Chen","from":"2026-12-03","ends":"2026-12-14","opened":"2026-12-04","last":"2026-12-09","visits":3},
    {"id":"s8","room":"r2","contact":"c4","by":"Tom Berger","from":"2026-12-04","ends":"2027-01-03","opened":"2026-12-05","last":"2026-12-10","visits":2},
    {"id":"s9","room":"r2","contact":"c3","by":"Elena Marsh","colleagueOf":"s5","from":"2026-12-02","ends":"2026-12-20","opened":"2026-12-02","last":"2026-12-08","visits":2},
    {"id":"s10","room":"r3","contact":"c6","by":"Maya Chen","from":"2026-09-20","ends":"2027-03-20","opened":"2026-09-21","last":"2026-12-11","visits":14},
    {"id":"s11","room":"r3","contact":"c13","by":"Maya Chen","from":"2026-09-20","ends":"2027-03-20","opened":"2026-09-22","last":"2026-12-11","visits":11},
    {"id":"s12","room":"r3","contact":"c1","by":"Maya Chen","from":"2026-09-20","ends":"2027-03-20","opened":"2026-09-25","last":"2026-11-02","visits":4},
    {"id":"s13","room":"r2","contact":"c15","by":"Maya Chen","from":"2026-11-20","ends":"2026-12-20","opened":null,"last":null,"visits":0,"revoked":"2026-11-27"},
  ],
  cdas: [
    {"org":"o1","sent":"2026-11-20","downloaded":"2026-11-20","returned":{"date":"2026-11-24","by":"Elena Marsh","doc":"d14"},"final":{"date":"2026-11-24","by":"Maya Chen"}},
    {"org":"o2","sent":"2026-12-04","downloaded":"2026-12-05","returned":{"date":"2026-12-10","by":"Ravi Patel","file":"Halden CDA signed.pdf"},"final":null},
    {"org":"o8","sent":"2026-12-03","downloaded":"2026-12-03","returned":null,"final":{"date":"2026-12-03","by":"Maya Chen","note":"Covered by Kestrel’s framework CDA with us, signed outside the app"}},
    {"contact":"c15","sent":"2026-11-20","downloaded":null,"returned":null,"final":null},
  ],
  views: [
    ["s5","d1","2026-11-20",540],
    ["s5","d6","2026-11-26",760],
    ["s5","d7","2026-12-08",2210],
    ["s5","d9","2026-12-11",980],
    ["s5","d11","2026-12-11",420],
    ["s6","d4","2026-11-25",300],
    ["s6","d8","2026-12-09",1310],
    ["s6","d7","2026-12-10",1720],
    ["s7","d9","2026-12-04",2400],
    ["s7","d7","2026-12-09",900],
    ["s8","d1","2026-12-05",610],
    ["s1","d1","2026-11-21",820],
    ["s1","d2","2026-11-28",140],
    ["s2","d1","2026-11-13",300],
    ["s10","d12","2026-12-11",1900],
    ["s11","d12","2026-12-11",1450],
    ["s12","d13","2026-11-02",200],
  ],
  downloads: [
    ["s5","d6","2026-11-26"],
    ["s5","d11","2026-12-11"],
    ["s6","d8","2026-12-09"],
    ["s7","d9","2026-12-04"],
    ["s1","d1","2026-11-21"],
    ["s10","d12","2026-12-11"],
    ["s5","d3","2026-11-25"],
    ["s6","d3","2026-11-25"],
    ["s9","d3","2026-12-08"],
  ],
  questions: [
    {"id":"q1","room":"r2","share":"s5","doc":"d6","text":"Does the FTO cover the inhaled formulation in Japan, or only US and EU?","date":"2026-11-27","assignee":"m1","answer":{"text":"US, EU and Japan. The Japanese claims were added in the 2025 continuation; see section 3 of the summary.","by":"Maya Chen","date":"2026-11-28"}},
    {"id":"q2","room":"r2","share":"s6","doc":"d8","text":"What was the NOAEL in the 28-day rat study, and was there any lung histopathology at the top dose?","date":"2026-12-10","assignee":"m3","answer":null},
    {"id":"q3","room":"r2","share":"s7","doc":"d9","text":"Which CDMO is lined up for the GMP batch, and is the tech transfer started?","date":"2026-12-09","assignee":"","answer":null},
  ],
  updates: [
    {"id":"u1","title":"Q3 2026 investor update","date":"2026-10-15","labels":["l1"],"audience":{"segments":["g2","g1"],"orgs":[],"contacts":[]},"state":"sent","shared":{"how":"app","date":"2026-10-15","by":"Maya Chen","inEmail":true},"body":"<h3>Highlights</h3><ul><li>LB-201 GLP toxicology completed with a clean profile at the planned doses.</li><li>Pre-IND meeting request submitted; meeting set for 26 Nov.</li><li>Hired Ines Duarte as Chief Scientific Officer.</li></ul><h3>Lowlights</h3><ul><li>CDMO slot for the GMP batch moved from January to March. We are qualifying a second CDMO.</li></ul><h3>Cash</h3><p>€6.8M in the bank, €410k monthly burn, runway to Q1 2028.</p><h3>Asks</h3><ul><li>Introductions to specialist Series A leads in respiratory disease.</li></ul><p><small>This update contains forward-looking statements that involve risks and uncertainties.</small></p>","files":[],"notes":"","recipients":[["c6","2026-10-15"],["c13","2026-10-15"],["c1","2026-10-16"],["c8","2026-10-17"],["c12","2026-10-15"],["c15",null]],"comments":[]},
    {"id":"u2","title":"Deck walk-through with Northpeak partners","date":"2026-12-04","labels":["l3"],"audience":{"segments":[],"orgs":["o1"],"contacts":[]},"state":"recorded","shared":{"how":"Meeting","date":"2026-12-04","by":"Maya Chen","team":["Maya Chen","Ines Duarte"],"attended":["c1","c2"]},"body":"","files":[{"doc":"d1"}],"notes":"Strong interest in the inhaled route. Concerns: CMC timeline and second CDMO. Next: share CMC plan and pre-IND minutes in the diligence room; partner meeting 17 Dec.","recipients":[],"comments":[]},
    {"id":"u3","title":"Q4 2026 board pack","date":"2026-12-12","labels":["l2"],"audience":{"segments":["g1"],"orgs":[],"contacts":[]},"state":"draft","drafted":"Claude","body":"<h3>Summary</h3><p>Pre-IND meeting held on 26 Nov; the FDA agreed with the proposed Phase 1 design. Series A diligence is under way with two funds.</p><h3>Decisions for the board</h3><ul><li>Approve the second CDMO contract (budget €380k).</li><li>Approve the Series A process and timeline.</li></ul><h3>Cash</h3><p>€5.9M in the bank at 30 Nov; runway to Q4 2027 at current burn.</p>","files":[{"doc":"d12"}],"notes":"","recipients":[],"comments":[{"by":"Tom Berger","date":"2026-12-12","text":"Cash figure should be at 30 Nov after the CDMO deposit: €5.7M.","resolved":false}]},
    {"id":"u4","title":"Intro deck for Aster","date":"2026-11-20","labels":["l4"],"audience":{"segments":[],"orgs":["o4"],"contacts":[]},"state":"sent","shared":{"how":"app","date":"2026-11-20","by":"Tom Berger","inEmail":false},"body":"","files":[{"doc":"d1"}],"notes":"","recipients":[["c7","2026-11-21"]],"comments":[]},
  ],
  log: [
    ["2026-12-12","Maya Chen","Claude","Update","Drafted Q4 2026 board pack"],
    ["2026-12-11","Tom Berger","App","Document","Added version 2 of Financial model 2027–2030"],
    ["2026-12-10","Ravi Patel","Contact","CDA","Returned the signed CDA for Halden Bio Partners"],
    ["2026-12-05","Maya Chen","App","Status","Northpeak Ventures: In talks → Due diligence"],
    ["2026-12-04","Maya Chen","App","Update","Recorded Deck walk-through with Northpeak partners"],
    ["2026-12-04","Tom Berger","App","Room","Shared Series A diligence with Ravi Patel"],
    ["2026-12-03","Maya Chen","App","CDA","Marked the CDA of Kestrel Advisory final (signed outside the app)"],
    ["2026-12-03","Maya Chen","App","Room","Shared Series A diligence with Omar Haddad until 14 Dec"],
    ["2026-12-02","Elena Marsh","Contact","Room","Added colleague Sara Lind to Series A diligence"],
    ["2026-11-27","Maya Chen","App","Room","Revoked George Hale from Series A diligence"],
    ["2026-11-24","Maya Chen","App","CDA","Marked the CDA of Northpeak Ventures final"],
    ["2026-11-20","Tom Berger","App","Update","Sent Intro deck for Aster to Hannah Weiss"],
    ["2026-11-20","Maya Chen","Claude","Segment","Created Series A targets with 3 organisations"],
  ],
}

const shift = (d, delta) => { if (!d) return d; const t = new Date(d.slice(0, 10) + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + delta); return t.toISOString().slice(0, 10) }
const at = (d, hour = 10) => d + 'T' + String(hour).padStart(2, '0') + ':00:00.000Z'
const hash = v => createHash('sha256').update(v).digest('hex')
const json = JSON.stringify

// The documents' files, made once per process.
let made = null
async function files() {
  if (made) return made
  const {PDFDocument, StandardFonts, rgb} = await import('pdf-lib')
  const pdf = async (name, folder) => {
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold)
    doc.setTitle(name); doc.setAuthor('Lumen Bio (example data)'); doc.setProducer('TrialAgents Fundraise'); doc.setCreator('TrialAgents Fundraise')
    for (let n = 1; n <= 3; n++) {
      const page = doc.addPage([595, 842])
      page.drawText('Lumen Bio · ' + folder, {x: 56, y: 780, size: 10, font, color: rgb(0.2, 0.56, 0.39)})
      page.drawText(n === 1 ? name : name + ' (continued)', {x: 56, y: 750, size: 20, font: bold, color: rgb(0.06, 0.13, 0.09)})
      page.drawText('Example data. Lumen Bio is a fictional company; nothing in this document is real.', {x: 56, y: 722, size: 10, font, color: rgb(0.4, 0.45, 0.43)})
      for (let i = 0; i < 18; i++) page.drawRectangle({x: 56, y: 680 - i * 30, width: 300 + ((i * 37 + n * 13) % 180), height: 8, color: rgb(0.88, 0.91, 0.89)})
      page.drawText(n + ' / 3', {x: 520, y: 40, size: 9, font, color: rgb(0.5, 0.55, 0.52)})
    }
    return await doc.save()
  }
  made = {pdf, cda: docx(['Lumen Bio mutual confidentiality agreement', 'Example data. Lumen Bio is a fictional company.', 'The parties agree to keep confidential the information shared in the Lumen Bio data rooms.']),
    model: xlsx([['Lumen Bio financial model 2027–2030 (example data)'], ['Year', 'Revenue', 'Opex'], [2027, 0, 5200000], [2028, 0, 7900000], [2029, 1200000, 9600000], [2030, 4800000, 11200000]])}
  return made
}

// Seeds the example data into workspace w for its owner u. today: the seed day. assistant: the host the workspace is first
// opened from, which the example's assistant-made draft names.
// The example's own update statuses (a workspace starts with none).
const UPDATE_STATUSES = [{id: 'us1', name: 'To review', colour: '#e0a72e'}, {id: 'us2', name: 'Approved', colour: '#2f8a64'}, {id: 'us3', name: 'Done', colour: '#536478'}]
export async function seedExample(q, w, u, {today, assistant = 'Claude'}) {
  const D = EXAMPLE, delta = Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(FIXTURE_TODAY + 'T00:00:00Z')) / 864e5)
  const S = d => shift(d, delta), owner = [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email
  const id = new Map(), I = k => { if (!k) return null; if (!id.has(k)) id.set(k, randomUUID()); return id.get(k) }
  const person = n => n === 'Maya Chen' ? owner : n
  const F = await files()
  await q("UPDATE fundraise.workspace SET example=true,org_name='Lumen Bio',settings=settings||$2::jsonb WHERE id=$1", [w, json({
    accessDays: D.settings.accessDays, downloads: D.settings.downloads, watermark: D.settings.watermark, cdaRemindDays: D.settings.cdaRemindDays, updateLinkOpens: D.settings.updateLinkOpens,
    orgTypes: D.settings.orgTypes, orgStatuses: D.orgStatuses, contactStatuses: D.contactStatuses, labels: D.labels, updateStatuses: UPDATE_STATUSES})])
  for (const o of D.orgs)
    await q('INSERT INTO fundraise.organisation(workspace_id,id,body,statuses,owner,next_step,notes,example,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,true,$8)', [w, I(o.id),
      json({name: o.name, type: o.type, website: o.website, location: o.location, focus: o.focus}), o.statuses, u.id, o.next ? json({text: o.next.text, date: S(o.next.date), by: owner}) : null,
      json(o.notes.map(n => ({id: randomUUID(), text: n.text, by: person(n.by), at: at(S(n.date))}))), at(S(o.created))])
  for (const c of D.contacts)
    await q('INSERT INTO fundraise.contact(workspace_id,id,organisation_id,body,statuses,example) VALUES($1,$2,$3,$4,$5,true)', [w, I(c.id), I(c.org),
      json({firstName: c.first, lastName: c.last, title: c.title, email: c.email, phone: c.phone}), c.statuses])
  for (const g of D.segments) {
    await q('INSERT INTO fundraise.segment(workspace_id,id,name,example) VALUES($1,$2,$3,true)', [w, I(g.id), g.name])
    for (const m of g.members) await q('INSERT INTO fundraise.segment_member(workspace_id,segment_id,organisation_id,contact_id,excluded) VALUES($1,$2,$3,$4,$5)', [w, I(g.id), I(m.org), I(m.contact), json((m.excluded || []).map(I))])
  }
  let pos = 0
  for (const f of D.folders) await q('INSERT INTO fundraise.folder(workspace_id,id,name,system,position,example) VALUES($1,$2,$3,$4,$5,true)', [w, I(f.id), f.name, f.system ? 'cdas' : null, f.system ? 1000 : ++pos])
  // Each version is its own small file, stored in Postgres.
  const store = async (name, bytes, type, mime, when) => {
    const fid = randomUUID(), b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
    await q('INSERT INTO fundraise.file(workspace_id,id,name,type,mime,size,sha256,backend,key,uploaded_by,uploaded_at,example) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true)', [w, fid, name, type, mime, b.length, hash(b), 'pg', 'pg:' + fid, u.id, when])
    await q('INSERT INTO fundraise.blob(workspace_id,file_id,part,bytes) VALUES($1,$2,0,$3)', [w, fid, b])
    return fid
  }
  for (const d of D.documents) {
    const folder = D.folders.find(f => f.id === d.folder)?.name || ''
    await q('INSERT INTO fundraise.document(workspace_id,id,folder_id,name,current_version,example,created_at) VALUES($1,$2,$3,$4,$5,true,$6)', [w, I(d.id), I(d.folder), d.name, d.versions.length, at(S(d.versions[0].date))])
    for (const v of d.versions) {
      const when = at(S(v.date), 9 + v.n)
      const fid = d.type === 'Word' ? await store(d.name + '.docx', F.cda, 'Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', when)
        : d.type === 'Excel' ? await store(d.name + '.xlsx', F.model, 'Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', when)
        : await store(d.name + '.pdf', await F.pdf(d.name + (v.n > 1 ? ' · version ' + v.n : ''), folder), 'PDF', 'application/pdf', when)
      await q('INSERT INTO fundraise.document_version(workspace_id,document_id,n,file_id,by_user,by_name,at) VALUES($1,$2,$3,$4,$5,$6,$7)', [w, I(d.id), v.n, fid, u.id, person(v.by), when])
    }
  }
  const DESCRIPTIONS = {r1: 'Non-confidential first look for new investors', r2: 'Full diligence for Series A leads, after CDA', r3: 'Board pack and minutes for directors'}
  for (const r of D.rooms) {
    // The room's folders: its documents' library folders, in the library's order.
    const libOf = i => D.documents.find(d => d.id === i.doc)?.folder, used = D.folders.filter(f => r.items.some(i => libOf(i) === f.id))
    const rf = new Map(used.map(f => [f.id, 'rf' + I('rf' + r.id + f.id).slice(0, 10)]))
    await q('INSERT INTO fundraise.room(workspace_id,id,name,welcome,settings,cda_document,notified_at,example,created_at,description,folders) VALUES($1,$2,$3,$4,$5,$6,$7,true,$8,$9,$10)', [w, I(r.id), r.name, r.welcome, json(r.settings), I(r.cda), at(S(r.notifiedAt), 18), at(S(r.created)), DESCRIPTIONS[r.id] || '', json(used.map(f => ({id: rf.get(f.id), name: f.name})))])
    let n = 0
    for (const i of r.items) await q('INSERT INTO fundraise.room_item(workspace_id,room_id,document_id,position,wait_for_cda,download,added_at,folder) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [w, I(r.id), I(i.doc), ++n, i.wait, i.download, at(S(r.created)), rf.get(libOf(i)) ?? null])
  }
  for (const s of D.shares) {
    const token = randomBytes(24).toString('base64url')
    await q(`INSERT INTO fundraise.share(workspace_id,id,room_id,contact_id,colleague_of,token,nonce,by_user,by_name,starts_at,ends_on,revoked_at,opened_at,last_at,visits,example)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,true)`, [w, I(s.id), I(s.room), I(s.contact), I(s.colleagueOf), hash(token), 'example', u.id, person(s.by), at(S(s.from), 9), S(s.ends),
      s.revoked ? at(S(s.revoked), 15) : null, s.opened ? at(S(s.opened), 11) : null, s.last ? at(S(s.last), 16) : null, s.visits])
  }
  for (const c of D.cdas) {
    await q('INSERT INTO fundraise.cda(workspace_id,holder,sent_at,downloaded,returned,final) VALUES($1,$2,$3,$4,$5,$6)', [w, c.org ? 'o:' + I(c.org) : 'c:' + I(c.contact), at(S(c.sent), 9),
      c.downloaded ? json({at: at(S(c.downloaded), 12), by: 'contact'}) : null,
      c.returned ? json({at: at(S(c.returned.date), 14), by: person(c.returned.by), side: 'contact', document: c.returned.doc ? I(c.returned.doc) : null}) : null,
      c.final ? json({at: at(S(c.final.date), 15), by: person(c.final.by), byId: u.id, source: 'web', note: c.final.note || '', document: c.returned?.doc ? I(c.returned.doc) : null}) : null])
  }
  for (const [s, d, day, seconds] of D.views) {
    const share = D.shares.find(x => x.id === s)
    await q('INSERT INTO fundraise.view(id,workspace_id,share_id,contact_id,document_id,version,started_at,last_at,seconds) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8)', [randomUUID(), w, I(s), I(share.contact), I(d), D.documents.find(x => x.id === d).versions.length, at(S(day), 13), seconds])
  }
  for (const [s, d, day] of D.downloads) {
    const share = D.shares.find(x => x.id === s)
    await q('INSERT INTO fundraise.download(id,workspace_id,share_id,contact_id,document_id,version,at) VALUES($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), w, I(s), I(share.contact), I(d), D.documents.find(x => x.id === d).versions.length, at(S(day), 14)])
  }
  for (const x of D.questions) {
    const share = D.shares.find(s => s.id === x.share), c = D.contacts.find(c => c.id === share.contact)
    await q('INSERT INTO fundraise.question(workspace_id,id,room_id,share_id,document_id,text,asked_by,asked_email,at,assignee,answer) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [w, I(x.id), I(x.room), I(x.share), I(x.doc),
      x.text, c.first + ' ' + c.last, c.email, at(S(x.date), 11), x.assignee === 'm1' ? u.id : null, x.answer ? json({text: x.answer.text, files: [], by: person(x.answer.by), byId: u.id, at: at(S(x.answer.date), 16)}) : null])
  }
  for (const x of D.updates) {
    const shared = x.shared ? {...x.shared, how: x.shared.how, at: at(S(x.shared.date), 12), by: person(x.shared.by), byId: u.id, team: (x.shared.team || []).map(person), attended: (x.shared.attended || []).map(I)} : null
    if (shared) delete shared.date
    await q('INSERT INTO fundraise.investor_update(workspace_id,id,title,date,labels,audience,body,files,notes,state,shared,comments,drafted_by,author,example,created_at,statuses) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,true,$15,$16)', [w, I(x.id), x.title, S(x.date), x.labels,
      json({segments: (x.audience.segments || []).map(I), orgs: (x.audience.orgs || []).map(I), contacts: (x.audience.contacts || []).map(I), excluded: []}), x.body, json(x.files.map(f => ({doc: I(f.doc)}))), x.notes, x.state, shared && json(shared),
      json(x.comments.map(c => ({id: randomUUID(), by: person(c.by), byId: null, at: at(S(c.date), 17), text: c.text, resolved: c.resolved}))), x.drafted ? assistant : null, u.id, at(S(x.date), 8), [x.state === 'draft' ? (x.drafted ? 'us1' : 'us2') : 'us3']])
    for (const [cid, opened] of x.recipients) {
      const c = D.contacts.find(c => c.id === cid)
      await q('INSERT INTO fundraise.update_recipient(workspace_id,update_id,contact_id,email,token,nonce,sent_at,sent_by,sent_by_name,opened_at,last_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)', [w, I(x.id), I(cid), c.email,
        hash(randomBytes(24).toString('base64url')), 'example', at(S(x.shared.date), 12), u.id, person(x.shared.by), opened ? at(S(opened), 15) : null])
    }
  }
  // The example's history, as the prototype's log shows it. Kept when the example data is deleted (hidden in Logs).
  const SOURCE = {App: 'web', Contact: 'viewer', Claude: assistant, ChatGPT: assistant}
  for (const [date, who, source, action, text] of [...D.log].reverse())
    await q('INSERT INTO fundraise.audit(workspace_id,actor,actor_name,source,action,target,details,example,happened_at) VALUES($1,$2,$3,$4,$5,$6,$7,true,$8)', [w, source === 'Contact' ? 'contact' : u.id, person(who), SOURCE[source] || 'web',
      action.toLowerCase().replace(/ /g, '-'), null, json({text: text.replace('Maya Chen', owner)}), at(S(date), 12)])
  return id
}
