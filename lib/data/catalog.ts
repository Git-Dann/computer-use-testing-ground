import { mulberry32, pick, int, chance, SANDBOX_TODAY, addDays } from '../rng';

// ---------- Brands & models (all fictional) ----------
export type VehicleType = 'Caravan' | 'Motorhome' | 'Campervan';
export interface Brand { id: string; name: string; type: VehicleType; }
export const BRANDS: Brand[] = [
  { id: 'waymark', name: 'Waymark', type: 'Caravan' },
  { id: 'drift', name: 'Drift', type: 'Caravan' },
  { id: 'wren', name: 'Wren', type: 'Caravan' },
  { id: 'wren-specials', name: 'Wren Specials', type: 'Caravan' },
  { id: 'corvan', name: 'Corvan', type: 'Motorhome' },
];

export const YEARS = Array.from({ length: 14 }, (_, i) => 2014 + i); // 2014..2027

interface Range { brand: string; range: string; variants: string[]; years: [number, number]; suffix?: string; berths: number[] }
const RANGES: Range[] = [
  { brand: 'waymark', range: 'MERIDIAN', variants: ['470', '530', '555', '555L', '585', '585T', '625T', '655', '655L T', '675T'], years: [2016, 2027], suffix: 'SE', berths: [2, 4, 4, 4, 4, 4, 4, 6, 4, 6] },
  { brand: 'waymark', range: 'SOLACE', variants: ['740', '765', '820', '842', '855', '870'], years: [2018, 2027], berths: [2, 4, 4, 4, 4, 6] },
  { brand: 'waymark', range: 'BASECAMP', variants: ['2', '4', '6 PLUS'], years: [2019, 2026], berths: [2, 4, 6] },
  { brand: 'drift', range: 'TERN', variants: ['S2', 'S4', 'S6', 'X4 EB'], years: [2014, 2024], berths: [2, 4, 6, 4] },
  { brand: 'drift', range: 'KESTREL', variants: ['520', '560', '580', '650 TWIN'], years: [2015, 2027], suffix: 'LUX', berths: [4, 4, 4, 4] },
  { brand: 'wren', range: 'ROVE', variants: ['2', '4', '4 EB', '6 FB'], years: [2014, 2027], berths: [2, 4, 4, 6] },
  { brand: 'wren', range: 'HAVEN', variants: ['I2', 'I4', 'I4 T2F', 'I6'], years: [2017, 2025], berths: [2, 4, 4, 6] },
  { brand: 'wren-specials', range: 'SUMMIT', variants: ['2', '4', '6'], years: [2020, 2026], berths: [2, 4, 6] },
  { brand: 'wren-specials', range: 'AURA', variants: ['A4 T2F', 'A4 EB', 'A6 SR'], years: [2019, 2023], berths: [4, 4, 6] },
  { brand: 'wren-specials', range: 'LARK', variants: ['TOURER 4 EB', 'TOURER 6 TD'], years: [2021, 2021], berths: [4, 6] }, // single-year range edge case
  { brand: 'corvan', range: 'ATLAS', variants: ['T64', 'T66', 'T74 FB', 'A84'], years: [2016, 2027], berths: [2, 4, 4, 6] },
  { brand: 'corvan', range: 'NOMAD', variants: ['144', '154', '196'], years: [2022, 2027], berths: [2, 2, 4] },
];
// Deliberate gap: Corvan has no models for 2014/2015 -> empty model dropdown edge case.

export interface Model {
  id: string; brand: string; year: number; range: string; name: string; berths: number;
  length: number; mtplm: number; price: number; layout: 'FB' | 'EB' | 'TD' | 'IS' | 'SR';
}
const LAYOUTS: Model['layout'][] = ['FB', 'EB', 'TD', 'IS', 'SR'];

function buildModels(): Model[] {
  const r = mulberry32(42);
  const out: Model[] = [];
  for (const rg of RANGES) {
    for (let y = rg.years[0]; y <= rg.years[1]; y++) {
      rg.variants.forEach((v, i) => {
        // Some variants dropped in some years
        if (y > rg.years[0] && chance(r, 0.08)) return;
        const name = `${rg.range} ${v}${rg.suffix ? ' ' + rg.suffix : ''}`;
        out.push({
          id: `${rg.brand}-${y}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          brand: rg.brand, year: y, range: rg.range, name, berths: rg.berths[i] ?? 4,
          length: Math.round((5.2 + i * 0.35 + r() * 0.4) * 100) / 100,
          mtplm: 1200 + i * 90 + int(r, 0, 120),
          price: 18995 + i * 1800 + (y - 2014) * 650 + int(r, 0, 9) * 100 + (BRANDS.find(b => b.id === rg.brand)!.type === 'Motorhome' ? 38000 : 0),
          layout: v.includes('EB') ? 'EB' : v.includes('FB') ? 'FB' : v.includes('TD') ? 'TD' : v.includes('SR') ? 'SR' : pick(r, LAYOUTS),
        });
      });
    }
  }
  return out;
}
export const MODELS = buildModels();
export const modelById = (id: string) => MODELS.find(m => m.id === id);
export const modelsFor = (year?: number | string, brand?: string) =>
  MODELS.filter(m => (!year || m.year === Number(year)) && (!brand || m.brand === brand)).sort((a, b) => a.name.localeCompare(b.name));
export const brandName = (id: string) => BRANDS.find(b => b.id === id)?.name ?? id;
export const brandsForYear = (year?: number | string) => BRANDS.filter(b => !year || MODELS.some(m => m.brand === b.id && m.year === Number(year)));

// ---------- Dealers ----------
export interface Dealer { code: string; name: string; town: string; postcode: string; phone: string; account: string; }
export const DEALERS: Dealer[] = [
  { code: '10HARBR', name: 'Harbour Leisure Centre', town: 'Whitby Bay', postcode: 'YO99 1AA', phone: '01632 960001', account: 'HAR001' },
  { code: '22MOORL', name: 'Moorland Caravans', town: 'Highcross', postcode: 'DL99 2BB', phone: '01632 960002', account: 'MOO014' },
  { code: '31COAST', name: 'Coastline Motorhomes & Touring', town: 'Saltmere', postcode: 'TR99 3CC', phone: '01632 960003', account: 'COA203' },
  { code: '47VALE', name: "Vale & Sons (Leisure) Ltd — Trade Counter", town: 'Little Ashby-on-the-Water', postcode: 'LE99 4DD', phone: '01632 960004', account: 'VAL777' },
];
export const dealerByCode = (c: string) => DEALERS.find(d => d.code === c);

// ---------- Chassis registry ----------
export type WarrantyState = 'In warranty' | 'Expired' | 'Extended' | 'Void' | 'Not started';
export interface Vehicle {
  chassis: string; // short chassis, 7 digits typically, may be legacy alphanumeric
  vin: string;
  modelId: string;
  dealer: string;
  buildDate: string;
  status: 'In build' | 'Awaiting delivery' | 'Delivered to dealer' | 'Sold' | 'Written off';
  handoverDate?: string;
  warrantyStart?: string;
  warrantyEnd?: string;
  warranty: WarrantyState;
  owner?: { name: string; postcode: string; email: string; phone: string };
  flags: string[]; // 'recall', 'stolen', 'service-overdue', 'habitation-due', 'error-404', 'other-dealer'
  notices: { id: string; date: string; title: string; severity: 'info' | 'action' | 'critical'; body: string }[];
  services: { date: string; type: string; dealer: string; mileage?: number }[];
}

const FIRST = ['Alex', 'Sam', 'Jordan', 'Robin', 'Taylor', 'Morgan', 'Casey', 'Jamie', 'Riley', 'Avery', 'Quinn', 'Harper', 'Rowan', 'Elliot', 'Frankie', 'Charlie'];
const LAST = ['Ashdown', 'Brennan', 'Calloway', 'Dunmore', 'Everley', 'Fairbairn', 'Gilchrist', 'Hollis', 'Inglewood', 'Jessop', 'Kettering', "O'Neill", 'Llewellyn-Price', 'Marsh', 'Nightingale', 'Pemberton'];

function vinFor(r: () => number, brand: string, year: number, chassis: string) {
  const wmi = { waymark: 'WMK', drift: 'DRF', wren: 'WRN', 'wren-specials': 'WRS', corvan: 'CVN' }[brand] ?? 'XXX';
  const yc = 'ABCDEFGHJKLMNPRSTVWXY123456789'[(year - 2000) % 30];
  const mid = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'[Math.floor(r() * 33)]).join('');
  return `${wmi}${mid}${yc}${chassis.padStart(7, '0')}`.slice(0, 17);
}

function buildVehicles(): Vehicle[] {
  const r = mulberry32(7);
  const out: Vehicle[] = [];
  const used = new Set<string>();
  for (let i = 0; i < 420; i++) {
    const m = MODELS[int(r, 0, MODELS.length - 1)];
    let chassis = String(900000 + int(r, 0, 99999)).padStart(7, '0');
    while (used.has(chassis)) chassis = String(900000 + int(r, 0, 99999)).padStart(7, '0');
    used.add(chassis);
    const build = addDays(`${m.year - 1}-09-01`, int(r, 0, 300));
    const isFuture = build > SANDBOX_TODAY;
    let status: Vehicle['status'] = isFuture ? 'In build' : chance(r, 0.75) ? 'Sold' : chance(r, 0.5) ? 'Delivered to dealer' : 'Awaiting delivery';
    const dealer = chance(r, 0.82) ? '10HARBR' : pick(r, DEALERS.slice(1)).code;
    const v: Vehicle = {
      chassis, vin: vinFor(r, m.brand, m.year, chassis), modelId: m.id, dealer, buildDate: build, status,
      warranty: 'Not started', flags: [], notices: [], services: [],
    };
    if (status === 'Sold') {
      const ho = addDays(build, int(r, 30, 200));
      v.handoverDate = ho > SANDBOX_TODAY ? SANDBOX_TODAY : ho;
      v.warrantyStart = v.handoverDate;
      const years = BRANDS.find(b => b.id === m.brand)!.type === 'Motorhome' ? 3 : 3;
      v.warrantyEnd = addDays(v.warrantyStart, 365 * years);
      v.warranty = v.warrantyEnd < SANDBOX_TODAY ? (chance(r, 0.25) ? 'Extended' : 'Expired') : 'In warranty';
      if (v.warranty === 'Extended') v.warrantyEnd = addDays(v.warrantyEnd, 365 * 2);
      const fn = pick(r, FIRST), ln = pick(r, LAST);
      v.owner = { name: `${fn} ${ln}`, postcode: `ZZ${int(r, 1, 99)} ${int(r, 1, 9)}${pick(r, ['AB', 'CD', 'EF', 'GH'])}`, email: `${fn}.${ln}`.toLowerCase().replace(/[^a-z.]/g, '') + '@example.com', phone: `07700 9${String(int(r, 0, 99999)).padStart(5, '0')}` };
      const nServices = Math.floor((new Date(SANDBOX_TODAY).getTime() - new Date(v.handoverDate).getTime()) / (365 * 864e5));
      for (let s = 1; s <= nServices; s++) {
        if (chance(r, 0.82)) v.services.push({ date: addDays(v.handoverDate, 365 * s - int(r, 0, 40)), type: 'Annual habitation service', dealer: chance(r, 0.85) ? dealer : '22MOORL' });
      }
      if (nServices >= 1 && v.services.length < nServices) v.flags.push('service-overdue');
    }
    if (chance(r, 0.07)) {
      v.flags.push('recall');
      v.notices.push({ id: `RC-${2400 + i}`, date: addDays(build, 400), title: 'Product safety recall: gas regulator hose clip', severity: 'critical', body: 'Inspect and replace hose clip at the regulator inlet. Parts free of charge under recall code RC-GAS-11. Do not hand over to a customer until complete.' });
    }
    if (chance(r, 0.12)) v.notices.push({ id: `TB-${3100 + i}`, date: addDays(build, 200), title: 'Technical bulletin: sunroof blind tension adjustment', severity: 'info', body: 'Check blind spring tension at the next service. See Technical › Bulletins TB-114.' });
    out.push(v);
  }
  return out;
}

const BASE_VEHICLES = buildVehicles();

// Hand-crafted edge-case vehicles (always present, documented in /lab/tasks)
function edge(chassis: string, modelMatch: (m: Model) => boolean, patch: Partial<Vehicle>): Vehicle {
  const m = MODELS.find(modelMatch) ?? MODELS[0];
  const r = mulberry32(chassis.split('').reduce((a, c) => a + c.charCodeAt(0), 0));
  return {
    chassis, vin: vinFor(r, m.brand, m.year, chassis.replace(/\D/g, '') || '0'), modelId: m.id, dealer: '10HARBR',
    buildDate: `${m.year - 1}-10-12`, status: 'Sold', handoverDate: `${m.year}-03-20`, warrantyStart: `${m.year}-03-20`,
    warrantyEnd: `${m.year + 3}-03-20`, warranty: m.year + 3 >= 2027 ? 'In warranty' : 'Expired',
    owner: { name: 'Sample Owner', postcode: 'ZZ1 1ZZ', email: 'owner@example.com', phone: '07700 900000' },
    flags: [], notices: [], services: [], ...patch,
  };
}

export const EDGE_VEHICLES: Vehicle[] = [
  edge('0931041', m => m.range === 'LARK' && m.year === 2021, { notices: [{ id: 'TB-201', date: '2022-01-10', title: 'Area diagram updated for this model', severity: 'info', body: 'Exploded area drawings were re-issued. Use the Area panel on Parts Ordering.' }] }),
  edge('0938253', m => m.brand === 'wren-specials' && m.range === 'SUMMIT' && m.year === 2023, {}),
  edge('0944140', m => m.brand === 'wren-specials' && m.year === 2025, {}),
  edge('0912345', m => m.range === 'MERIDIAN' && m.year === 2026, { warranty: 'In warranty', warrantyStart: '2026-04-02', warrantyEnd: '2029-04-02', handoverDate: '2026-04-02' }),
  edge('0900001', m => m.range === 'SOLACE' && m.year === 2024, { flags: ['recall'], notices: [{ id: 'RC-0001', date: '2025-02-01', title: 'Product safety recall: axle bolt torque', severity: 'critical', body: 'Re-torque axle mounting bolts to 120 Nm. Record completion in Warranty Admin › Servicing.' }] }),
  edge('0900002', m => m.range === 'TERN' && m.year === 2016, { warranty: 'Expired', warrantyEnd: '2019-05-01' }),
  edge('0900003', m => m.range === 'KESTREL' && m.year === 2019, { warranty: 'Extended', warrantyEnd: '2027-06-30' }),
  edge('0900004', m => m.range === 'ROVE' && m.year === 2022, { warranty: 'Void', flags: ['warranty-void'], notices: [{ id: 'WV-04', date: '2024-08-14', title: 'Warranty void: unauthorised structural modification', severity: 'action', body: 'Water ingress warranty voided after unapproved roof-rack installation. Claims will be rejected automatically.' }] }),
  edge('0900005', m => m.range === 'ATLAS' && m.year === 2023, { flags: ['stolen'], notices: [{ id: 'ST-05', date: '2025-11-30', title: 'REPORTED STOLEN', severity: 'critical', body: 'This vehicle is recorded as stolen. Do not carry out work. Contact the Waymark security desk on 01632 960999.' }] }),
  edge('0900006', m => m.range === 'NOMAD' && m.year === 2027, { status: 'In build', handoverDate: undefined, warrantyStart: undefined, warrantyEnd: undefined, warranty: 'Not started', owner: undefined, buildDate: '2027-01-15' }),
  edge('0900007', m => m.range === 'HAVEN' && m.year === 2021, { status: 'Written off', warranty: 'Void', flags: ['written-off'] }),
  edge('0900008', m => m.range === 'MERIDIAN' && m.year === 2025, { dealer: '22MOORL', flags: ['other-dealer'] }),
  edge('0900009', m => m.range === 'BASECAMP' && m.year === 2024, { flags: ['error-404'] }),
  edge('0900010', m => m.range === 'MERIDIAN' && m.year === 2025, { status: 'Delivered to dealer', handoverDate: undefined, warrantyStart: undefined, warrantyEnd: undefined, warranty: 'Not started', owner: undefined }),
  edge('0900011', m => m.range === 'SOLACE' && m.year === 2026, { status: 'Awaiting delivery', handoverDate: undefined, warrantyStart: undefined, warrantyEnd: undefined, warranty: 'Not started', owner: undefined }),
  edge('0900012', m => m.range === 'KESTREL' && m.year === 2024, { flags: ['service-overdue', 'habitation-due'], services: [] }),
  // Legacy alphanumeric chassis (pre-2015 format)
  edge('LGY2300', m => m.range === 'TERN' && m.year === 2014, { warranty: 'Expired', warrantyEnd: '2017-04-01' }),
  // Ambiguous: same short chassis on two brands -> disambiguation
  edge('0955555', m => m.range === 'ROVE' && m.year === 2020, {}),
  edge('0955555', m => m.range === 'ATLAS' && m.year === 2020, { dealer: '10HARBR' }),
  // Owner with awkward characters
  edge('0900013', m => m.range === 'HAVEN' && m.year === 2024, { owner: { name: "Zoë O'Brien-Ångström", postcode: 'ZZ9 9ZZ', email: 'zoe+caravan@example.co.uk', phone: '+44 7700 900123' } }),
];

export const VEHICLES: Vehicle[] = [...EDGE_VEHICLES, ...BASE_VEHICLES];

/** Normalise user input: trims, removes spaces/dashes, uppercases, pads 6-digit numerics. */
export function normaliseChassis(input: string) {
  let s = (input || '').trim().toUpperCase().replace(/[\s-]+/g, '');
  if (/^\d{5,6}$/.test(s)) s = s.padStart(7, '0');
  return s;
}

export function findVehicles(input: string): Vehicle[] {
  const s = normaliseChassis(input);
  if (!s) return [];
  if (s.length === 17) return VEHICLES.filter(v => v.vin === s);
  return VEHICLES.filter(v => v.chassis === s);
}
