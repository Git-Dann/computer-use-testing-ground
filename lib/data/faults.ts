import { mulberry32, pick, int, addDays, SANDBOX_TODAY } from '../rng';
import { VEHICLES } from './catalog';

export const FAULT_STATUSES = ['Open', 'Acknowledged', 'Investigating', 'Awaiting information', 'Resolved', 'Closed'] as const;
export type FaultStatus = typeof FAULT_STATUSES[number];
export const SEVERITIES = ['Low', 'Medium', 'High', 'Safety-critical'] as const;
export type Severity = typeof SEVERITIES[number];

export const FAULT_CATEGORIES: Record<string, string[]> = {
  'Water ingress / damp': ['Roof', 'Windows & rooflights', 'Doors & lockers', 'Floor', 'Unknown source'],
  'Electrical': ['12V system', '230V system', 'Control panel', 'Lighting', 'Road lights'],
  'Gas & heating': ['Gas leak suspected', 'Heater', 'Water heater', 'Hob / oven'],
  'Chassis & running gear': ['Brakes', 'Axle / suspension', 'Hitch', 'Tyres & wheels'],
  'Body & structure': ['Delamination', 'Panels & trim', 'Sealant'],
  'Interior & furniture': ['Furniture doors & catches', 'Upholstery', 'Beds', 'Flooring'],
  'Plumbing': ['Pump', 'Taps', 'Waste', 'Toilet / shower'],
  'Appliances': ['Fridge', 'Microwave', 'Air conditioning'],
};
export const ALLOWED_ATTACH = ['image/jpeg', 'image/png', 'application/pdf', 'video/mp4'];
export const MAX_ATTACH_MB = 10;
export const MAX_ATTACH_COUNT = 5;

export interface FaultComment { date: string; by: string; text: string }
export interface Fault {
  id: string; chassis: string; category: string; sub: string; severity: Severity; status: FaultStatus;
  description: string; firstNoticed: string; reproducible: 'Yes' | 'No' | 'Intermittent';
  contact: 'Email' | 'Phone' | 'Either'; phone?: string; vor?: boolean; created: string; updated: string;
  attachments: string[]; timeline: FaultComment[]; dealer: string;
}

const DESCS = [
  'Customer reports damp smell and staining on the nearside wall beneath the front window after heavy rain.',
  'Control panel display intermittently goes blank when the hob extractor is switched on.',
  'Heater fails to ignite on gas; works on electric. Error lamp flashes three times.',
  'Locker door catch on the overhead unit releases when towing over uneven roads.',
  'Road lighting harness: offside indicator inoperative, fuse checked and OK.',
  'Delamination bubble approximately 200mm across on the offside rear panel.',
  'Water pump runs continuously with all taps closed; no visible leak found.',
  'Fridge will not hold temperature on 12V while towing.',
];

function seedFaults(): Fault[] {
  const r = mulberry32(31337);
  const own = VEHICLES.filter(v => v.dealer === '10HARBR' && v.status === 'Sold');
  return Array.from({ length: 52 }, (_, i) => {
    const v = pick(r, own);
    const category = pick(r, Object.keys(FAULT_CATEGORIES));
    const status = pick(r, FAULT_STATUSES);
    const created = addDays(SANDBOX_TODAY, -int(r, 1, 240));
    const sev = pick(r, SEVERITIES);
    const timeline: FaultComment[] = [{ date: created, by: 'Dealer', text: 'Fault reported.' }];
    if (status !== 'Open') timeline.push({ date: addDays(created, 1), by: 'Waymark Customer Care', text: 'Fault acknowledged and assigned to the product quality team.' });
    if (['Investigating', 'Awaiting information', 'Resolved', 'Closed'].includes(status)) timeline.push({ date: addDays(created, 4), by: 'Product Quality', text: 'Investigation started; reviewing build records for this chassis.' });
    if (status === 'Awaiting information') timeline.push({ date: addDays(created, 6), by: 'Product Quality', text: 'Please supply photos of the affected area and the moisture meter readings.' });
    if (status === 'Resolved' || status === 'Closed') timeline.push({ date: addDays(created, 12), by: 'Product Quality', text: 'Root cause identified. Repair approved under warranty — see linked claim.' });
    return {
      id: `FR-${String(60100 + i * 13)}`, chassis: v.chassis, category, sub: pick(r, FAULT_CATEGORIES[category]), severity: sev, status,
      description: pick(r, DESCS), firstNoticed: addDays(created, -int(r, 0, 20)), reproducible: pick(r, ['Yes', 'No', 'Intermittent'] as const),
      contact: pick(r, ['Email', 'Phone', 'Either'] as const), created, updated: timeline[timeline.length - 1].date,
      attachments: [], timeline, dealer: '10HARBR', vor: sev === 'Safety-critical',
    };
  });
}
export const SEED_FAULTS = seedFaults();

export interface KnownIssue { id: string; title: string; models: string; symptoms: string; fix: string; bulletin?: string; updated: string }
export const KNOWN_ISSUES: KnownIssue[] = [
  { id: 'KI-101', title: 'Control panel resets when extractor fan runs', models: 'Meridian 2025–2026', symptoms: 'Panel display blanks or reboots when the hob extractor is switched on.', fix: 'Fit ferrite suppressor kit 1004412 to the extractor supply. Claim 0.4 hrs labour.', bulletin: 'TB-118', updated: '2026-10-02' },
  { id: 'KI-102', title: 'Overhead locker catch releases on rough roads', models: 'Rove 2022–2024, Haven 2021–2023', symptoms: 'Locker doors open in transit; contents fall.', fix: 'Replace push catch with positive-lock catch 1002210 (pack of 4).', updated: '2026-07-19' },
  { id: 'KI-103', title: 'Heater fails to ignite on gas after storage', models: 'All 2019–2021 caravans with blown-air heaters', symptoms: 'Three-flash error; electric mode unaffected.', fix: 'Purge the gas line for 60 s, check igniter gap 3–4 mm. Replace igniter if gap is out of tolerance.', bulletin: 'TB-097', updated: '2025-12-11' },
  { id: 'KI-104', title: 'Damp at nearside front window lower corner', models: 'Kestrel 2019–2020', symptoms: 'Moisture readings above 20% at the lower window corner.', fix: 'Reseal the window frame using butyl tape 1006677. Remove and refit the frame; do not surface-seal.', bulletin: 'TB-105', updated: '2026-03-30' },
  { id: 'KI-105', title: 'Water pump runs on with taps closed', models: 'Solace 2024', symptoms: 'Pump cycles every few minutes.', fix: 'Check the tap microswitch on the washroom mixer; replace with 1003391.', updated: '2026-09-14' },
  { id: 'KI-106', title: 'Fridge not cooling on 12V while towing', models: 'All models with 3-way fridges', symptoms: 'Fridge warms during long journeys.', fix: 'Verify pin 10 supply from towing vehicle (13-pin). This is usually a towing vehicle fault, not covered by warranty.', updated: '2026-05-05' },
  { id: 'KI-107', title: 'Delamination on rear panel — Atlas T66 (2023)', models: 'Corvan Atlas 2023', symptoms: 'Bubble or soft spot on the rear panel.', fix: 'Do not repair locally. Raise a Safety/Structural fault and await a field engineer visit.', bulletin: 'TB-121', updated: '2026-11-20' },
];
