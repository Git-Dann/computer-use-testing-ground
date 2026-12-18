import { mulberry32, pick, int, chance, pickN, addDays } from '../rng';
import { BRANDS, MODELS, YEARS } from './catalog';
import { AREAS } from './parts';

// ---------------- Bulletins ----------------
export const BULLETIN_CATEGORIES = ['Safety', 'Service', 'Product change', 'Warranty procedure', 'Recall', 'Information'] as const;
export interface Bulletin {
  id: string; title: string; category: (typeof BULLETIN_CATEGORIES)[number]; date: string;
  brands: string[]; yearFrom: number; yearTo: number; modelIds: string[];
  summary: string; body: string[]; requiresAck: boolean; area: string; attachment?: { name: string; kb: number; broken?: boolean };
}
const SUBJECTS = [
  ['Sunroof blind tension adjustment', 'Doors & Windows'], ['Gas regulator hose clip inspection', 'Gas'], ['Axle bolt torque check', 'Chassis & Running Gear'],
  ['Water pump inline filter replacement interval', 'Plumbing'], ['Control panel firmware 4.2 update', 'Electrical'], ['Fridge vent winter cover fitting', 'Appliances'],
  ['Front locker seal re-bedding procedure', 'Body & Panels'], ['Bed slat holder revised part', 'Furniture'], ['Cushion fabric care guidance', 'Soft Furnishings'],
  ['Side decal adhesion in cold weather', 'Graphics & Decals'], ['Hob ignition electrode gap', 'Appliances'], ['Shower tray waste leak', 'Plumbing'],
  ['Road lighting harness chafe point', 'Electrical'], ['Entrance door retainer replacement', 'Doors & Windows'], ['Corner steady over-extension', 'Chassis & Running Gear'],
  ['Heater flue cap orientation', 'Appliances'], ['Wardrobe door hinge re-alignment', 'Furniture'], ['Roof edge trim sealing', 'Body & Panels'],
  ['Battery isolator labelling', 'Electrical'], ['Despatch kit content change', 'Despatch Kit'],
];
function buildBulletins(): Bulletin[] {
  const r = mulberry32(114);
  const out: Bulletin[] = [];
  for (let i = 0; i < 42; i++) {
    const [subject, area] = SUBJECTS[i % SUBJECTS.length];
    const category = i % SUBJECTS.length === 1 || i % SUBJECTS.length === 2 ? (i < 20 ? 'Recall' : 'Safety') : pick(r, BULLETIN_CATEGORIES as unknown as string[]) as Bulletin['category'];
    const brands = pickN(r, BRANDS.map(b => b.id), int(r, 1, 3));
    const yearFrom = int(r, 2014, 2024), yearTo = Math.min(2027, yearFrom + int(r, 0, 4));
    const modelIds = MODELS.filter(m => brands.includes(m.brand) && m.year >= yearFrom && m.year <= yearTo).map(m => m.id);
    const id = `TB-${String(80 + i * 3).padStart(3, '0')}`;
    out.push({
      id, title: `${subject}${i >= SUBJECTS.length ? ' (revision ' + (Math.floor(i / SUBJECTS.length) + 1) + ')' : ''}`,
      category, date: addDays('2023-01-10', i * 31 + int(r, 0, 20)), brands, yearFrom, yearTo, modelIds, area,
      summary: `Applies to ${brands.length} brand(s), model years ${yearFrom}–${yearTo}. ${category === 'Recall' || category === 'Safety' ? 'Action required before customer handover.' : 'For information at next service.'}`,
      body: [
        `Background: a small number of vehicles have been reported with issues related to ${subject.toLowerCase()}.`,
        `Procedure: 1) Inspect the affected component. 2) Record findings on the service record. 3) Where required, replace using the parts listed below and claim under warranty code ${id.replace('TB', 'WC')}.`,
        'Labour allowance: 0.5 hours standard. Claims without photographic evidence will be queried.',
      ],
      requiresAck: category === 'Recall' || category === 'Safety',
      attachment: chance(r, 0.85) ? { name: `${id}.pdf`, kb: int(r, 80, 2400), broken: i === 7 || i === 23 } : undefined,
    });
  }
  // Fixed IDs referenced from other sections of the app.
  const fixed: [number, string][] = [[1, 'TB-097'], [2, 'TB-105'], [3, 'TB-118'], [4, 'TB-121']];
  for (const [idx, nid] of fixed) { const b = out[idx]; const old = b.id; b.id = nid; if (b.attachment) b.attachment.name = `${nid}.pdf`; b.body = b.body.map(x => x.replace(old.replace('TB', 'WC'), nid.replace('TB', 'WC'))); }
  // TB-114 referenced elsewhere in the app
  out.push({ id: 'TB-114', title: 'Sunroof blind spring tension — revised procedure', category: 'Service', date: '2026-11-28', brands: ['waymark', 'wren-specials'], yearFrom: 2020, yearTo: 2026,
    modelIds: MODELS.filter(m => ['waymark', 'wren-specials'].includes(m.brand) && m.year >= 2020 && m.year <= 2026).map(m => m.id), area: 'Doors & Windows',
    summary: 'Check blind spring tension at next service; replace blind (9829762) if it fails to retract.', body: ['Retract the blind fully and count turns of the tension spring.', 'If fewer than 6 turns, re-tension. If the spring is broken, replace the blind assembly 9829762.', 'Labour allowance: 0.3 hours.'], requiresAck: false, attachment: { name: 'TB-114.pdf', kb: 312 } });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
export const BULLETINS = buildBulletins();
export const bulletinById = (id: string) => BULLETINS.find(b => b.id.toLowerCase() === id.toLowerCase());

// ---------------- Documents ----------------
export const DOC_TYPES = ['Owner handbooks', 'Service schedules', 'Wiring diagrams', 'Gas & water schematics'] as const;
export const DOC_TYPE_SLUG: Record<string, string> = { 'Owner handbooks': 'handbooks', 'Service schedules': 'service', 'Wiring diagrams': 'wiring', 'Gas & water schematics': 'schematics' };
export interface TechDoc { id: string; type: (typeof DOC_TYPES)[number]; title: string; modelId: string | null; brand: string; year: number; version: string; superseded: boolean; sizeKb: number; updated: string; broken?: boolean; format: 'PDF' | 'DWG' | 'ZIP' }
function buildDocs(): TechDoc[] {
  const r = mulberry32(55);
  const out: TechDoc[] = [];
  let n = 1;
  for (const y of YEARS) for (const b of BRANDS) {
    const models = MODELS.filter(m => m.brand === b.id && m.year === y);
    if (!models.length) continue;
    for (const type of DOC_TYPES) {
      const perModel = type === 'Wiring diagrams' || type === 'Gas & water schematics';
      const targets = perModel ? models.slice(0, 4) : [null];
      for (const m of targets) {
        const versions = chance(r, 0.3) ? 2 : 1;
        for (let v = 1; v <= versions; v++) {
          out.push({
            id: `DOC-${String(n++).padStart(5, '0')}`, type, brand: b.id, year: y, modelId: m?.id ?? null,
            title: `${b.name} ${y} ${m ? m.name + ' ' : ''}${type.replace(/s$/, '')}`,
            version: `${v}.${int(r, 0, 4)}`, superseded: v < versions, sizeKb: int(r, 150, 18000),
            updated: addDays(`${y - 1}-08-01`, int(r, 0, 500) + v * 60), broken: chance(r, 0.03), format: type === 'Wiring diagrams' && chance(r, 0.3) ? 'DWG' : 'PDF',
          });
        }
      }
    }
  }
  return out;
}
export const DOCS = buildDocs();

// ---------------- Videos ----------------
export interface Video { id: string; title: string; mins: number; area: string; level: 'Intro' | 'Technician' | 'Advanced'; captions: boolean; desc: string }
export const VIDEOS: Video[] = [
  { id: 'V-01', title: 'Pre-delivery inspection walkthrough', mins: 14, area: 'Body & Panels', level: 'Intro', captions: true, desc: 'Every step of the PDI checklist on a twin-axle tourer.' },
  { id: 'V-02', title: 'Replacing a cassette sunroof blind', mins: 9, area: 'Doors & Windows', level: 'Technician', captions: true, desc: 'Removal, spring tensioning and refit of blind 9829762.' },
  { id: 'V-03', title: 'Gas soundness test', mins: 18, area: 'Gas', level: 'Advanced', captions: false, desc: 'Manometer test procedure and recording results.' },
  { id: 'V-04', title: 'Diagnosing water pump faults', mins: 11, area: 'Plumbing', level: 'Technician', captions: true, desc: 'Microswitch taps vs pressure switch systems.' },
  { id: 'V-05', title: 'Control panel firmware update', mins: 6, area: 'Electrical', level: 'Technician', captions: true, desc: 'Using the service USB port to update to 4.2.' },
  { id: 'V-06', title: 'Axle and brake inspection', mins: 22, area: 'Chassis & Running Gear', level: 'Advanced', captions: true, desc: 'Brake shoe wear limits and bolt torque values.' },
  { id: 'V-07', title: 'Damp testing and reporting', mins: 16, area: 'Body & Panels', level: 'Advanced', captions: false, desc: 'Meter calibration and readings for warranty claims.' },
  { id: 'V-08', title: 'Handover: talking customers through their vehicle', mins: 8, area: 'Despatch Kit', level: 'Intro', captions: true, desc: 'Best practice for handover appointments.' },
];

// ---------------- Contacts ----------------
export interface Contact { dept: string; name: string; phone: string; email: string; hours: string; notes?: string }
export const CONTACTS: Contact[] = [
  { dept: 'Dealer Support Desk', name: 'Helpdesk team', phone: '01632 960500', email: 'dealer.support@waymark.example.com', hours: 'Mon–Fri 08:30–17:00' },
  { dept: 'Parts Sales', name: 'Parts desk', phone: '01632 960510', email: 'parts@waymark.example.com', hours: 'Mon–Fri 08:00–17:30, Sat 09:00–12:00' },
  { dept: 'Parts Returns', name: 'Returns team', phone: '01632 960511', email: 'returns@waymark.example.com', hours: 'Mon–Fri 09:00–16:00', notes: 'Returns must be authorised (RMA) before despatch.' },
  { dept: 'Warranty Claims', name: 'Warranty team', phone: '01632 960520', email: 'warranty@waymark.example.com', hours: 'Mon–Fri 08:30–17:00' },
  { dept: 'Warranty Authorisations (>£500)', name: 'Authorisations', phone: '01632 960521', email: 'warranty.auth@waymark.example.com', hours: 'Mon–Fri 09:00–16:30' },
  { dept: 'Technical Helpline', name: 'Technical team', phone: '01632 960530', email: 'technical@waymark.example.com', hours: 'Mon–Fri 08:00–18:00' },
  { dept: 'New Sales & Order Bank', name: 'Sales administration', phone: '01632 960540', email: 'orderbank@waymark.example.com', hours: 'Mon–Fri 09:00–17:00' },
  { dept: 'Vehicle Logistics', name: 'Deliveries', phone: '01632 960550', email: 'logistics@waymark.example.com', hours: 'Mon–Fri 07:00–16:00' },
  { dept: 'Credit Control', name: 'Accounts', phone: '01632 960560', email: 'credit.control@waymark.example.com', hours: 'Mon–Fri 09:00–17:00' },
  { dept: 'Security Desk (stolen vehicles)', name: 'Security', phone: '01632 960999', email: 'security@waymark.example.com', hours: '24/7' },
  { dept: 'Academy & Training', name: 'Academy team', phone: '01632 960570', email: 'academy@waymark.example.com', hours: 'Mon–Thu 09:00–16:00' },
];
export interface RegionalManager { region: string; prefixes: string[]; name: string; phone: string; email: string }
export const REGIONAL_MANAGERS: RegionalManager[] = [
  { region: 'North', prefixes: ['YO', 'DL', 'NE', 'LS', 'HG', 'TS', 'DH'], name: 'Frankie Dunmore', phone: '07700 900201', email: 'f.dunmore@waymark.example.com' },
  { region: 'Midlands', prefixes: ['LE', 'NG', 'DE', 'B', 'CV', 'WS'], name: 'Elliot Gilchrist', phone: '07700 900202', email: 'e.gilchrist@waymark.example.com' },
  { region: 'South West', prefixes: ['TR', 'PL', 'EX', 'TQ', 'BS', 'BA'], name: 'Harper Inglewood', phone: '07700 900203', email: 'h.inglewood@waymark.example.com' },
  { region: 'South East', prefixes: ['SO', 'PO', 'GU', 'RH', 'TN', 'ME', 'CT'], name: 'Rowan Pemberton', phone: '07700 900204', email: 'r.pemberton@waymark.example.com' },
  { region: 'Scotland', prefixes: ['EH', 'G', 'AB', 'DD', 'IV', 'KY', 'PH'], name: 'Quinn Llewellyn-Price', phone: '07700 900205', email: 'q.llewellyn@waymark.example.com' },
];
export function managerForPostcode(pc: string): RegionalManager | null {
  const m = pc.trim().toUpperCase().match(/^([A-Z]{1,2})\d/);
  if (!m) return null;
  const area = m[1];
  return REGIONAL_MANAGERS.find(r => r.prefixes.includes(area)) ?? REGIONAL_MANAGERS.find(r => r.prefixes.includes(area[0])) ?? null;
}

// ---------------- Academy ----------------
export interface Question { q: string; options: string[]; answer: number }
export interface Course { id: string; title: string; mode: 'Online' | 'Classroom' | 'Webinar'; date?: string; hours: number; capacity: number; booked: number; certValidMonths: number; desc: string; questions: Question[]; prerequisite?: string }
export const COURSES: Course[] = [
  { id: 'ACA-101', title: 'Dealer Hub essentials', mode: 'Online', hours: 1, capacity: 9999, booked: 412, certValidMonths: 24, desc: 'Navigate Dealer Hub: parts, warranty, technical and fault reporting.', questions: [
    { q: 'Where do you check if a chassis has an outstanding recall?', options: ['Parts Order Tracking', 'Chassis Status search', 'Help Centre', 'Dashboards'], answer: 1 },
    { q: 'What happens if you order fewer than the minimum quantity?', options: ['Order ships anyway', 'Quantity is rejected with a message', 'The price doubles', 'Nothing'], answer: 1 },
    { q: 'Which section holds the PDI checklist?', options: ['Technical', 'Warranty Admin', 'New Sales', 'Parts'], answer: 1 },
  ] },
  { id: 'ACA-210', title: 'Warranty claims best practice', mode: 'Webinar', date: '2027-01-14', hours: 2, capacity: 40, booked: 38, certValidMonths: 12, desc: 'Evidence, labour times and avoiding queried claims.', questions: [
    { q: 'What is the standard warranty period for a new caravan in this sandbox?', options: ['1 year', '2 years', '3 years', '10 years'], answer: 2 },
    { q: 'Claims above which value need prior authorisation?', options: ['£50', '£500', '£5,000', 'None'], answer: 1 },
    { q: 'What evidence reduces the chance of a claim being queried?', options: ['Photos of the fault', 'A phone call', 'Nothing', 'An invoice from a supplier'], answer: 0 },
  ] },
  { id: 'ACA-305', title: 'Gas safety for leisure vehicles', mode: 'Classroom', date: '2027-02-03', hours: 7, capacity: 12, booked: 12, certValidMonths: 36, prerequisite: 'ACA-101', desc: 'Practical gas soundness testing and regulator replacement. Full — join the waiting list.', questions: [
    { q: 'Regulator output pressure for butane/propane in current vehicles?', options: ['10 mbar', '30 mbar', '100 mbar', '1 bar'], answer: 1 },
    { q: 'Hazardous parts like regulators may be shipped by…', options: ['Any post', 'Courier only', 'Email', 'Not at all'], answer: 1 },
  ] },
  { id: 'ACA-320', title: 'Damp detection & body repair', mode: 'Classroom', date: '2027-03-10', hours: 7, capacity: 10, booked: 4, certValidMonths: 24, desc: 'Meter usage, reading patterns and approved repair methods.', questions: [
    { q: 'Damp readings should be recorded…', options: ['Only when high', 'At every marked test point', 'Never', 'Only on the roof'], answer: 1 },
  ] },
  { id: 'ACA-400', title: 'Motorhome base vehicle familiarisation', mode: 'Online', hours: 3, capacity: 9999, booked: 77, certValidMonths: 24, desc: 'Cab, chassis and habitation interfaces on Corvan motorhomes.', questions: [
    { q: 'Which brand in this sandbox makes motorhomes?', options: ['Drift', 'Wren', 'Corvan', 'Waymark'], answer: 2 },
  ] },
  { id: 'ACA-999', title: 'Legacy product training (retired)', mode: 'Online', hours: 1, capacity: 0, booked: 0, certValidMonths: 12, desc: 'This course is no longer available for enrolment.', questions: [] },
];
export const SEED_CERTS = [
  { course: 'ACA-101', passed: '2025-01-10', expires: '2027-01-10' },
  { course: 'ACA-320', passed: '2024-03-02', expires: '2026-03-02' }, // expired
];

// ---------------- Financial documents ----------------
export interface FinDoc { id: string; type: 'Statement' | 'Invoice' | 'Credit note'; date: string; ref: string; amount: number; status: 'Paid' | 'Outstanding' | 'Overdue' | 'Credited' }
export function finDocsFor(dealer: string): FinDoc[] {
  const r = mulberry32(dealer.split('').reduce((a, c) => a + c.charCodeAt(0), 0));
  const out: FinDoc[] = [];
  for (let i = 0; i < 60; i++) {
    const type = i % 10 === 0 ? 'Statement' : chance(r, 0.25) ? 'Credit note' : 'Invoice';
    const date = addDays('2025-01-05', i * 11 + int(r, 0, 6));
    const amount = type === 'Credit note' ? -Math.round(r() * 900 * 100) / 100 : Math.round((20 + r() * 4000) * 100) / 100;
    out.push({ id: `FD-${dealer}-${i}`, type, date, ref: `${type === 'Invoice' ? 'INV' : type === 'Credit note' ? 'CN' : 'ST'}${String(500000 + i * 37)}`, amount,
      status: type === 'Credit note' ? 'Credited' : type === 'Statement' ? 'Paid' : date < '2026-10-01' ? (chance(r, 0.94) ? 'Paid' : 'Overdue') : chance(r, 0.5) ? 'Outstanding' : 'Paid' });
  }
  return out.reverse();
}

// ---------------- Help / FAQ ----------------
export const FAQS: { q: string; a: string; cat: string }[] = [
  { cat: 'Account', q: 'How do I reset my password?', a: 'Use "Forgotten your password?" on the sign-in page. A reset link is sent to the email address registered to your username.' },
  { cat: 'Account', q: 'Why can I only see some tabs?', a: 'Tabs reflect the roles on your account. Ask your dealer principal to request additional roles from Dealer Support.' },
  { cat: 'Account', q: 'My account is locked', a: 'Accounts lock after 5 failed sign-in attempts. Call Dealer Support on 01632 960500 to unlock.' },
  { cat: 'Parts', q: 'Why can’t I add a part to my basket?', a: 'The part may be discontinued, superseded, restricted, or the quantity may be below the minimum or not a multiple of the pack size.' },
  { cat: 'Parts', q: 'What does POA mean?', a: 'Price on application. Raise a Parts Enquiry and the parts desk will quote.' },
  { cat: 'Parts', q: 'Can hazardous items be posted?', a: 'No. Gas regulators and some adhesives are courier-only.' },
  { cat: 'Warranty', q: 'How long do I have to submit a claim?', a: 'Claims must be submitted within 30 days of the repair date.' },
  { cat: 'Warranty', q: 'What does "Queried" mean?', a: 'The warranty team needs more information. Open the claim, read the query and respond before the deadline.' },
  { cat: 'Technical', q: 'Where are wiring diagrams?', a: 'Technical › Documents › Wiring diagrams. Choose year, brand and model.' },
  { cat: 'Technical', q: 'How do I acknowledge a safety bulletin?', a: 'Open the bulletin and tick "I have read and understood" then press Acknowledge.' },
];

// ---------------- Dashboards ----------------
export function dashboardSeries(months: number) {
  const r = mulberry32(months * 13 + 1);
  const labels: string[] = [];
  const d = new Date('2026-12-01T00:00:00Z');
  for (let i = months - 1; i >= 0; i--) {
    const x = new Date(d); x.setUTCMonth(d.getUTCMonth() - i);
    labels.push(x.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }));
  }
  return {
    labels,
    claims: labels.map(() => int(r, 6, 42)),
    partsSpend: labels.map(() => Math.round(1500 + r() * 9000)),
    turnaround: labels.map(() => Math.round((3 + r() * 9) * 10) / 10),
  };
}

export const AREA_COMPONENTS: Record<string, string[]> = Object.fromEntries((AREAS as readonly string[]).map(a => [a, []]));
Object.assign(AREA_COMPONENTS, {
  'Appliances': ['Fridge', 'Hob & oven', 'Space heater', 'Water heater', 'Microwave', 'Extractor'],
  'Body & Panels': ['Side panels', 'Front & rear mouldings', 'Roof panel', 'Skirts', 'Sealants'],
  'Chassis & Running Gear': ['Axle(s)', 'Brakes', 'Hitch & stabiliser', 'Jockey wheel', 'Corner steadies', 'Wheels & tyres'],
  'Doors & Windows': ['Entrance door', 'Locker doors', 'Windows', 'Rooflights', 'Blinds & flyscreens'],
  'Electrical': ['Control panel', 'Road lighting harness', 'Interior lighting', 'Sockets & switches', 'Fuse board', 'Battery box'],
  'Furniture': ['Hinges', 'Catches', 'Handles & knobs', 'Worktops', 'Bed slats', 'Wardrobe'],
  'Gas': ['Regulator', 'Hoses', 'Valve bank', 'Gas locker strap & vent'],
  'Graphics & Decals': ['Side decals', 'Rear model decal', 'Badges'],
  'Plumbing': ['Pump', 'Taps', 'Waste outlets', 'Toilet', 'Shower', 'Pipe & fittings'],
  'Small Fittings': ['Screws', 'Nuts & washers', 'Clips', 'Rivets'],
  'Soft Furnishings': ['Cushions', 'Curtains', 'Mattresses', 'Carpets'],
  'Workshop Consumables': ['Adhesives', 'Cleaners', 'Tapes', 'Lubricants'],
  'Despatch Kit': ['Keys', 'Handbook', 'Accessory pack'],
});
