import { mulberry32, pick, int, chance, addDays, SANDBOX_TODAY } from '../rng';
import { VEHICLES, modelById, BRANDS, Vehicle } from './catalog';
import { PARTS } from './parts';

// ---------- Fault taxonomy: area -> component -> symptoms ----------
export const FAULT_TREE: Record<string, { code: string; components: Record<string, string[]> }> = {
  'Water ingress': { code: 'WI', components: {
    'Front panel': ['Damp reading above 20%', 'Visible staining', 'Delamination'],
    'Rear panel': ['Damp reading above 20%', 'Visible staining', 'Soft floor near rear'],
    'Rooflight': ['Leak during rain', 'Seal perished'],
    'Window seals': ['Leak at corner', 'Condensation between panes'],
    'Awning rail': ['Leak along rail', 'Corrosion of fixings'],
  } },
  'Body & Exterior': { code: 'BE', components: {
    'Side panel': ['Dent / crease', 'Paint defect', 'Panel joint lifting'],
    'Skirt': ['Cracked', 'Loose fixings'],
    'Graphics': ['Peeling', 'Fading'],
  } },
  'Chassis & Running Gear': { code: 'CR', components: {
    'Axle': ['Noise when towing', 'Uneven tyre wear'],
    'Brakes': ['Pulling to one side', 'Overrun brake not releasing'],
    'Hitch': ['Stabiliser noise', 'Damper failure'],
    'Corner steadies': ['Seized', 'Bent leg'],
  } },
  'Gas': { code: 'GS', components: {
    'Regulator': ['Pressure out of tolerance', 'Leak at inlet'],
    'Hose': ['Perished', 'Clip loose'],
    'Valve bank': ['Valve stiff', 'Leak detected'],
  } },
  'Electrical': { code: 'EL', components: {
    'Control panel': ['Display blank', 'Incorrect readings'],
    'Lighting': ['Intermittent', 'LED failure'],
    'Harness': ['Short circuit', 'Damaged insulation'],
    'Battery charger': ['Not charging', 'Overheating'],
  } },
  'Plumbing': { code: 'PL', components: {
    'Pump': ['No flow', 'Runs continuously'],
    'Taps': ['Dripping', 'Microswitch fault'],
    'Waste': ['Leak under sink', 'Blocked outlet'],
    'Toilet': ['Flush fault', 'Cassette seal leak'],
  } },
  'Appliances': { code: 'AP', components: {
    'Fridge': ['Not cooling on gas', 'Not cooling on 230V', 'Door catch broken'],
    'Hob & oven': ['Ignition fault', 'Burner will not stay lit'],
    'Heater': ['No heat', 'Fan noise'],
    'Water heater': ['No hot water', 'Fault light on'],
  } },
  'Furniture & Interior': { code: 'FI', components: {
    'Locker doors': ['Hinge failure', 'Catch not holding'],
    'Bed': ['Slats broken', 'Mechanism stiff'],
    'Upholstery': ['Seam split', 'Fabric pilling'],
    'Washroom': ['Shower tray cracked', 'Door misaligned'],
  } },
  'Doors & Windows': { code: 'DW', components: {
    'Entrance door': ['Lock fault', 'Door drops / misaligned'],
    'Windows': ['Stay broken', 'Crazing'],
    'Blinds': ['Will not retract', 'Cord snapped'],
  } },
};
export const FAULT_AREAS = Object.keys(FAULT_TREE);
export function faultCode(area: string, component?: string, symptom?: string) {
  const a = FAULT_TREE[area]; if (!a) return '';
  const comps = Object.keys(a.components);
  const ci = component ? comps.indexOf(component) + 1 : 0;
  const si = component && symptom ? a.components[component].indexOf(symptom) + 1 : 0;
  return `${a.code}-${String(ci).padStart(2, '0')}-${String(si).padStart(2, '0')}`;
}

// ---------- Labour times ----------
export interface LabourOp { op: string; desc: string; area: string; std: number }
export const LABOUR_TIMES: LabourOp[] = [
  { op: 'WI100', desc: 'Water ingress investigation incl. damp survey', area: 'Water ingress', std: 1.0 },
  { op: 'WI110', desc: 'Reseal front panel (remove/refit trims)', area: 'Water ingress', std: 3.5 },
  { op: 'WI120', desc: 'Reseal rear panel (remove/refit lamp clusters)', area: 'Water ingress', std: 3.8 },
  { op: 'WI130', desc: 'Replace rooflight seal', area: 'Water ingress', std: 1.2 },
  { op: 'WI140', desc: 'Remove, reseal & refit awning rail (per side)', area: 'Water ingress', std: 2.6 },
  { op: 'WI150', desc: 'Window reseal (per window)', area: 'Water ingress', std: 0.9 },
  { op: 'WI190', desc: 'Delamination repair — injection method (per m²)', area: 'Water ingress', std: 4.0 },
  { op: 'BE200', desc: 'Replace side panel section', area: 'Body & Exterior', std: 6.5 },
  { op: 'BE210', desc: 'Replace skirt section', area: 'Body & Exterior', std: 0.8 },
  { op: 'BE220', desc: 'Replace graphics set (per side)', area: 'Body & Exterior', std: 1.5 },
  { op: 'CR300', desc: 'Brake adjust & check (both wheels)', area: 'Chassis & Running Gear', std: 0.8 },
  { op: 'CR310', desc: 'Replace brake shoes (axle set)', area: 'Chassis & Running Gear', std: 1.6 },
  { op: 'CR320', desc: 'Replace hitch damper', area: 'Chassis & Running Gear', std: 1.4 },
  { op: 'CR330', desc: 'Replace corner steady', area: 'Chassis & Running Gear', std: 0.5 },
  { op: 'CR340', desc: 'Re-torque axle bolts (recall RC-0001)', area: 'Chassis & Running Gear', std: 0.4 },
  { op: 'GS400', desc: 'Gas soundness test', area: 'Gas', std: 0.5 },
  { op: 'GS410', desc: 'Replace regulator', area: 'Gas', std: 0.6 },
  { op: 'GS420', desc: 'Replace gas hose & clips', area: 'Gas', std: 0.4 },
  { op: 'GS430', desc: 'Replace valve bank', area: 'Gas', std: 1.1 },
  { op: 'EL500', desc: 'Electrical fault diagnosis (first hour)', area: 'Electrical', std: 1.0 },
  { op: 'EL510', desc: 'Replace control panel', area: 'Electrical', std: 0.7 },
  { op: 'EL520', desc: 'Replace LED light unit', area: 'Electrical', std: 0.3 },
  { op: 'EL530', desc: 'Repair harness section', area: 'Electrical', std: 1.8 },
  { op: 'EL540', desc: 'Replace battery charger / PSU', area: 'Electrical', std: 1.2 },
  { op: 'PL600', desc: 'Replace water pump', area: 'Plumbing', std: 0.6 },
  { op: 'PL610', desc: 'Replace tap / microswitch', area: 'Plumbing', std: 0.5 },
  { op: 'PL620', desc: 'Repair waste leak', area: 'Plumbing', std: 0.7 },
  { op: 'PL630', desc: 'Toilet flush / seal repair', area: 'Plumbing', std: 0.6 },
  { op: 'AP700', desc: 'Fridge diagnosis & repair', area: 'Appliances', std: 1.5 },
  { op: 'AP710', desc: 'Hob ignition repair', area: 'Appliances', std: 0.8 },
  { op: 'AP720', desc: 'Heater service / repair', area: 'Appliances', std: 1.3 },
  { op: 'AP730', desc: 'Water heater repair', area: 'Appliances', std: 1.4 },
  { op: 'FI800', desc: 'Adjust / replace locker hinge (per door)', area: 'Furniture & Interior', std: 0.3 },
  { op: 'FI810', desc: 'Replace bed slats', area: 'Furniture & Interior', std: 0.5 },
  { op: 'FI820', desc: 'Upholstery repair (remove/refit)', area: 'Furniture & Interior', std: 0.4 },
  { op: 'FI830', desc: 'Replace shower tray', area: 'Furniture & Interior', std: 5.5 },
  { op: 'DW900', desc: 'Entrance door lock replace', area: 'Doors & Windows', std: 0.8 },
  { op: 'DW910', desc: 'Entrance door realign', area: 'Doors & Windows', std: 0.6 },
  { op: 'DW920', desc: 'Replace window', area: 'Doors & Windows', std: 1.6 },
  { op: 'DW930', desc: 'Replace blind cassette', area: 'Doors & Windows', std: 0.7 },
  { op: 'PDI01', desc: 'PDI rectification — general (per item)', area: 'Any', std: 0.5 },
  { op: 'TD001', desc: 'Transit damage assessment & photos', area: 'Any', std: 0.5 },
];
export const opByCode = (op: string) => LABOUR_TIMES.find(o => o.op === op);
export const LABOUR_RATE_OLD = 64;
export const LABOUR_RATE_NEW = 68;
export const RATE_CHANGE_DATE = '2027-01-01';
export const labourRateFor = (repairDate?: string) => (repairDate && repairDate >= RATE_CHANGE_DATE ? LABOUR_RATE_NEW : LABOUR_RATE_OLD);

// ---------- Claims ----------
export const CLAIM_TYPES = ['Warranty', 'Goodwill', 'Recall', 'Transit damage', 'PDI rectification'] as const;
export type ClaimType = typeof CLAIM_TYPES[number];
export const CLAIM_STATUSES = ['Draft', 'Submitted', 'In review', 'Queried', 'Approved', 'Partially approved', 'Rejected', 'Paid', 'Cancelled'] as const;
export type ClaimStatus = typeof CLAIM_STATUSES[number];

export interface ClaimPart { partNo: string; desc: string; qty: number; unitPrice: number; source: 'own' | 'order'; authorisedQty?: number }
export interface ClaimLabour { op: string; desc: string; std: number; hours: number; justification?: string; authorisedHours?: number }
export interface EvidenceFile { name: string; type: string; size: number; kind: 'photo' | 'video' | 'document' }
export interface ClaimMessage { from: 'dealer' | 'waymark'; at: string; text: string; attachments?: EvidenceFile[] }
export interface Claim {
  id: string; chassis: string; vin?: string; modelId: string; dealer: string;
  type: ClaimType; status: ClaimStatus; createdAt: string; submittedAt?: string; updatedAt?: string;
  faultArea: string; component: string; symptom: string; faultCode: string;
  failureDate: string; repairDate?: string; mileage?: number;
  complaint: string; cause: string; correction: string;
  parts: ClaimPart[]; labour: ClaimLabour[]; labourRate: number;
  evidence: EvidenceFile[]; messages: ClaimMessage[];
  timeline: { at: string; status: ClaimStatus | string; note?: string }[];
  rejectionReason?: string; appealed?: boolean; creditNote?: string; duplicateReason?: string;
  declaration?: boolean; step?: number; dealerRef?: string; pdiRef?: string;
}

export const claimTotals = (c: Pick<Claim, 'parts' | 'labour' | 'labourRate'>) => {
  const parts = c.parts.reduce((a, p) => a + p.qty * p.unitPrice, 0);
  const labour = c.labour.reduce((a, l) => a + l.hours * c.labourRate, 0);
  return { parts: round(parts), labour: round(labour), total: round(parts + labour) };
};
export const claimAuthorised = (c: Claim) => {
  const parts = c.parts.reduce((a, p) => a + (p.authorisedQty ?? 0) * p.unitPrice, 0);
  const labour = c.labour.reduce((a, l) => a + (l.authorisedHours ?? 0) * c.labourRate, 0);
  return { parts: round(parts), labour: round(labour), total: round(parts + labour) };
};
const round = (n: number) => Math.round(n * 100) / 100;

const COMPLAINTS: Record<string, string[]> = {
  'Water ingress': ['Customer reports damp smell in front lounge after heavy rain.', 'Staining visible on ceiling near rooflight.', 'Soft spot in floor by entrance door.'],
  'Body & Exterior': ['Panel joint lifting on offside.', 'Paint bubbling on front panel.'],
  'Chassis & Running Gear': ['Caravan pulls to nearside under braking.', 'Knocking noise from hitch when towing.'],
  'Gas': ['Smell of gas near locker.', 'Hob flame low on all burners.'],
  'Electrical': ['Control panel display blank on mains hook-up.', 'Several interior lights flicker.'],
  'Plumbing': ['Pump runs continuously with taps closed.', 'Water leaking from under kitchen sink.'],
  'Appliances': ['Fridge not cooling on gas.', 'Heater will not ignite.'],
  'Furniture & Interior': ['Overhead locker door dropped and will not close.', 'Bed slats broken on first use.'],
  'Doors & Windows': ['Entrance door lock sticks.', 'Blind will not retract.'],
};
const REJECT_REASONS = [
  'Fault caused by lack of maintenance — no annual service recorded in the previous 14 months.',
  'Damage consistent with accidental impact; not a manufacturing defect.',
  'Claim submitted more than 30 days after the repair date.',
  'Insufficient evidence: photos do not show the failed component.',
];

function buildClaims(): Claim[] {
  const r = mulberry32(99);
  const sold = VEHICLES.filter(v => v.status === 'Sold' && v.dealer === '10HARBR' && !v.flags.includes('stolen'));
  const out: Claim[] = [];
  for (let i = 0; i < 140; i++) {
    const v = sold[int(r, 0, sold.length - 1)];
    const m = modelById(v.modelId)!;
    const area = pick(r, FAULT_AREAS);
    const comps = Object.keys(FAULT_TREE[area].components);
    const comp = pick(r, comps);
    const sym = pick(r, FAULT_TREE[area].components[comp]);
    const created = addDays('2025-01-06', int(r, 0, 700));
    const createdAt = created > SANDBOX_TODAY ? addDays(SANDBOX_TODAY, -int(r, 1, 60)) : created;
    const status = pick(r, ['Submitted', 'In review', 'Queried', 'Approved', 'Partially approved', 'Rejected', 'Paid', 'Paid', 'Paid', 'Cancelled'] as ClaimStatus[]);
    const ops = LABOUR_TIMES.filter(o => o.area === area);
    const opsPicked = ops.length ? [pick(r, ops)] : [LABOUR_TIMES[0]];
    const labour: ClaimLabour[] = opsPicked.map(o => {
      const hours = chance(r, 0.2) ? Math.round((o.std + 0.5 + r()) * 10) / 10 : o.std;
      return { op: o.op, desc: o.desc, std: o.std, hours, justification: hours > o.std ? 'Additional time required to access component behind fixed furniture.' : undefined };
    });
    const partsCandidates = PARTS.filter(p => p.price != null && p.status === 'active').slice(20, 400);
    const parts: ClaimPart[] = Array.from({ length: int(r, 0, 3) }, () => {
      const p = pick(r, partsCandidates);
      return { partNo: p.partNo, desc: p.desc, qty: Math.max(p.minQty, int(r, 1, 3)), unitPrice: p.price!, source: chance(r, 0.6) ? 'order' : 'own' };
    });
    const isMotorhome = BRANDS.find(b => b.id === m.brand)?.type === 'Motorhome';
    const c: Claim = {
      id: `WC-${20000 + i * 3 + 1}`, chassis: v.chassis, vin: v.vin, modelId: v.modelId, dealer: v.dealer,
      type: v.warranty === 'Expired' ? 'Goodwill' : chance(r, 0.08) ? 'Transit damage' : chance(r, 0.06) ? 'PDI rectification' : 'Warranty',
      status, createdAt, submittedAt: createdAt, updatedAt: addDays(createdAt, int(r, 1, 30) > 0 ? int(r, 1, 30) : 1),
      faultArea: area, component: comp, symptom: sym, faultCode: faultCode(area, comp, sym),
      failureDate: addDays(createdAt, -int(r, 3, 40)), repairDate: addDays(createdAt, -int(r, 0, 2)),
      mileage: isMotorhome ? int(r, 1200, 38000) : undefined,
      complaint: pick(r, COMPLAINTS[area]), cause: `${comp} — ${sym.toLowerCase()} confirmed on inspection.`, correction: `Carried out ${labour.map(l => l.desc.toLowerCase()).join('; ')}.`,
      parts, labour, labourRate: LABOUR_RATE_OLD,
      evidence: Array.from({ length: int(r, 1, 4) }, (_, k) => ({ name: `IMG_${4000 + i * 4 + k}.jpg`, type: 'image/jpeg', size: int(r, 300, 4200) * 1024, kind: 'photo' as const })),
      messages: [], timeline: [{ at: createdAt, status: 'Submitted' }],
    };
    if (['In review', 'Queried', 'Approved', 'Partially approved', 'Rejected', 'Paid'].includes(status)) c.timeline.push({ at: addDays(createdAt, 2), status: 'In review' });
    if (status === 'Queried') {
      c.timeline.push({ at: addDays(createdAt, 5), status: 'Queried' });
      c.messages.push({ from: 'waymark', at: addDays(createdAt, 5), text: pick(r, ['Please supply a close-up photo of the damp meter reading at the affected area.', 'Labour claimed exceeds standard time. Please justify or amend.', 'Please confirm the part number fitted — the part claimed does not fit this model.']) });
    }
    if (['Approved', 'Partially approved', 'Paid'].includes(status)) {
      const partial = status === 'Partially approved' || (status === 'Paid' && chance(r, 0.2));
      c.parts.forEach(p => { p.authorisedQty = partial && chance(r, 0.5) ? Math.max(0, p.qty - 1) : p.qty; });
      c.labour.forEach(l => { l.authorisedHours = partial || l.hours > l.std ? l.std : l.hours; });
      c.timeline.push({ at: addDays(createdAt, 9), status: status === 'Paid' ? (partial ? 'Partially approved' : 'Approved') : status });
      c.creditNote = `CN-${70000 + i}`;
      if (status === 'Paid') c.timeline.push({ at: addDays(createdAt, 24), status: 'Paid', note: `Credit note ${c.creditNote} issued` });
    }
    if (status === 'Rejected') { c.rejectionReason = pick(r, REJECT_REASONS); c.timeline.push({ at: addDays(createdAt, 8), status: 'Rejected', note: c.rejectionReason }); }
    if (status === 'Cancelled') c.timeline.push({ at: addDays(createdAt, 3), status: 'Cancelled', note: 'Cancelled by dealer' });
    out.push(c);
  }
  // Named fixtures referenced by notifications & tasks.
  const base = (id: string, chassis: string, patch: Partial<Claim>): Claim => {
    const v = VEHICLES.find(x => x.chassis === chassis)!;
    const tree = FAULT_TREE['Water ingress'];
    return {
      id, chassis, vin: v.vin, modelId: v.modelId, dealer: v.dealer, type: 'Warranty', status: 'Submitted',
      createdAt: '2026-11-20', submittedAt: '2026-11-20', faultArea: 'Water ingress', component: 'Rooflight', symptom: tree.components['Rooflight'][0],
      faultCode: faultCode('Water ingress', 'Rooflight', 'Leak during rain'), failureDate: '2026-11-10', repairDate: '2026-11-18',
      complaint: 'Water dripping from rooflight during heavy rain.', cause: 'Rooflight seal not fully seated at factory.', correction: 'Removed rooflight, replaced seal, resealed and water-tested.',
      parts: [{ partNo: '1000310', desc: 'Screw 8x3/4 Flange Pozi Stainless', qty: 1000, unitPrice: 0.08, source: 'own' }],
      labour: [{ op: 'WI130', desc: 'Replace rooflight seal', std: 1.2, hours: 2.0, justification: 'Seal bonded to frame; extra time to clean adhesive.' }],
      labourRate: 64, evidence: [{ name: 'rooflight_leak.jpg', type: 'image/jpeg', size: 1_820_000, kind: 'photo' }],
      messages: [], timeline: [{ at: '2026-11-20', status: 'Submitted' }], ...patch,
    };
  };
  out.unshift(
    base('WC-20418', '0912345', { status: 'Queried', timeline: [{ at: '2026-11-20', status: 'Submitted' }, { at: '2026-11-22', status: 'In review' }, { at: '2026-12-02', status: 'Queried' }],
      messages: [{ from: 'waymark', at: '2026-12-02', text: 'Labour claimed (2.0h) exceeds the standard time for WI130 (1.2h). Please supply a photo of the bonded seal or amend the hours.' }] }),
    base('WC-20377', '0938253', { status: 'Paid', createdAt: '2026-10-02', submittedAt: '2026-10-02', creditNote: 'CN-70377',
      parts: [{ partNo: '1068799', desc: 'Tee 12mm Hose Threaded Branch', qty: 2, unitPrice: 2.14, source: 'order', authorisedQty: 2 }],
      labour: [{ op: 'PL620', desc: 'Repair waste leak', std: 0.7, hours: 0.7, authorisedHours: 0.7 }], faultArea: 'Plumbing', component: 'Waste', symptom: 'Leak under sink', faultCode: faultCode('Plumbing', 'Waste', 'Leak under sink'),
      timeline: [{ at: '2026-10-02', status: 'Submitted' }, { at: '2026-10-04', status: 'In review' }, { at: '2026-10-09', status: 'Approved' }, { at: '2026-11-15', status: 'Paid', note: 'Credit note CN-70377 issued' }] }),
    base('WC-20401', '0912345', { status: 'In review', createdAt: '2026-12-05', submittedAt: '2026-12-05', failureDate: '2026-12-01', repairDate: '2026-12-04',
      timeline: [{ at: '2026-12-05', status: 'Submitted' }, { at: '2026-12-07', status: 'In review' }] }),
    base('WC-20390', '0944140', { status: 'Rejected', createdAt: '2026-11-01', submittedAt: '2026-11-01', rejectionReason: REJECT_REASONS[1],
      timeline: [{ at: '2026-11-01', status: 'Submitted' }, { at: '2026-11-03', status: 'In review' }, { at: '2026-11-08', status: 'Rejected', note: REJECT_REASONS[1] }] }),
    base('WC-20402', '0900001', { status: 'Partially approved', type: 'Recall', faultArea: 'Chassis & Running Gear', component: 'Axle', symptom: 'Noise when towing', faultCode: faultCode('Chassis & Running Gear', 'Axle', 'Noise when towing'),
      parts: [{ partNo: '1000444', desc: 'Nut M12 Nyloc Zinc', qty: 8, unitPrice: 0.2, source: 'own', authorisedQty: 4 }],
      labour: [{ op: 'CR340', desc: 'Re-torque axle bolts (recall RC-0001)', std: 0.4, hours: 1.0, justification: 'Seized bolts.', authorisedHours: 0.4 }], creditNote: 'CN-70402',
      timeline: [{ at: '2026-11-20', status: 'Submitted' }, { at: '2026-11-21', status: 'In review' }, { at: '2026-11-26', status: 'Partially approved', note: 'Labour reduced to standard time; 4 nuts authorised (per side).' }] }),
    base('WC-D0001', '0900003', { status: 'Draft', createdAt: '2026-12-15', submittedAt: undefined, step: 3, timeline: [{ at: '2026-12-15', status: 'Draft' }], parts: [], labour: [], evidence: [], complaint: '', cause: '', correction: '' }),
  );
  return out;
}
export const SEED_CLAIMS: Claim[] = buildClaims();

/** Credit notes are derived from approved/paid claims. */
export interface CreditNote { id: string; claimId: string; date: string; amount: number; vat: number; chassis: string; status: 'Issued' | 'Pending' }
export function creditNotesFrom(claims: Claim[]): CreditNote[] {
  return claims.filter(c => c.creditNote).map(c => {
    const amt = claimAuthorised(c).total;
    const paid = c.timeline.find(t => t.status === 'Paid');
    return { id: c.creditNote!, claimId: c.id, date: paid?.at ?? c.timeline[c.timeline.length - 1].at, amount: amt, vat: round(amt * 0.2), chassis: c.chassis, status: (paid ? 'Issued' : 'Pending') as CreditNote['status'] };
  }).sort((a, b) => b.date.localeCompare(a.date));
}

// ---------- PDI checklist ----------
export const PDI_SECTIONS: { name: string; items: string[] }[] = [
  { name: 'Chassis & Running Gear', items: ['Wheel nut torque checked', 'Tyre pressures set to plate', 'Tyre date codes within 12 months', 'Brake operation & adjustment', 'Handbrake / overrun function', 'Hitch head & stabiliser', 'Corner steadies operate', 'Jockey wheel & clamp'] },
  { name: 'Exterior', items: ['Body panels free from damage', 'Graphics intact', 'Road lights all functioning', 'Number plate lamp', 'Awning rail secure', 'Windows open, close & lock', 'Entrance door & lock', 'Locker doors & locks'] },
  { name: 'Gas', items: ['Gas soundness test', 'Regulator & hose in date', 'Hob ignition all burners', 'Oven / grill operation', 'Heater lights and runs', 'Water heater on gas', 'Gas locker drop vents clear'] },
  { name: 'Electrical', items: ['RCD trip test', 'Mains polarity correct', 'Leisure battery charge', 'Control panel functions', 'Interior lighting', '230V sockets tested', 'USB sockets tested', '12V fuse board labelled'] },
  { name: 'Water', items: ['Pump operation', 'Taps — hot & cold', 'Shower operation', 'Toilet flush & cassette', 'Waste outlets drain', 'No leaks under pressure', 'Water heater drain-down valve'] },
  { name: 'Interior', items: ['Furniture doors & catches', 'Beds make up correctly', 'Upholstery free from marks', 'Blinds & flyscreens', 'Rooflights open/close', 'Smoke & CO alarms tested', 'Owner pack & keys present'] },
];
export const PDI_ITEM_COUNT = PDI_SECTIONS.reduce((a, s) => a + s.items.length, 0);

export const BODY_AREAS = ['Front panel', 'Rear panel', 'Nearside', 'Offside', 'Roof', 'A-frame & hitch', 'Wheels & tyres', 'Windows', 'Interior'];

export const FINANCE_COMPANIES = ['None / cash purchase', 'Harbour Motor Finance', 'Northbank Leisure Credit', 'Pennant Finance plc', 'Other'];

export function isMotorhome(v: Vehicle) {
  const m = modelById(v.modelId);
  return BRANDS.find(b => b.id === m?.brand)?.type === 'Motorhome';
}
