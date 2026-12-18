import { mulberry32, pick, int, chance, pickN } from '../rng';
import { MODELS } from './catalog';

export const AREAS = ['Appliances', 'Body & Panels', 'Chassis & Running Gear', 'Doors & Windows', 'Electrical', 'Furniture', 'Gas', 'Graphics & Decals', 'Plumbing', 'Small Fittings', 'Soft Furnishings', 'Workshop Consumables', 'Despatch Kit'] as const;
export const FUNCTIONS: Record<string, string[]> = {
  'Appliances': ['Fridge', 'Hob & Oven', 'Heater', 'Water Heater', 'Microwave', 'Extractor'],
  'Body & Panels': ['Side Panel', 'Front Panel', 'Rear Panel', 'Roof', 'Skirt', 'Sealant'],
  'Chassis & Running Gear': ['Axle', 'Brakes', 'Hitch', 'Jockey Wheel', 'Corner Steady', 'Wheels & Tyres'],
  'Doors & Windows': ['Entrance Door', 'Locker Door', 'Window', 'Rooflight', 'Blinds & Flyscreens', 'Seals'],
  'Electrical': ['Lighting', 'Harness', 'Control Panel', 'Sockets & Switches', 'Battery', 'Fuses'],
  'Furniture': ['Handles & Knobs', 'Hinges', 'Catches', 'Doors (Furniture)', 'Worktops', 'Bed Slats'],
  'Gas': ['Regulator', 'Hose', 'Valves', 'Locker'],
  'Graphics & Decals': ['Side Decal', 'Rear Decal', 'Badge'],
  'Plumbing': ['Pump', 'Taps', 'Waste', 'Pipe & Fittings', 'Toilet', 'Shower'],
  'Small Fittings': ['Screws', 'Nuts & Washers', 'Clips', 'Rivets', 'Brackets'],
  'Soft Furnishings': ['Cushions', 'Curtains', 'Mattress', 'Carpet'],
  'Workshop Consumables': ['Adhesives', 'Cleaning', 'Tape', 'Lubricants'],
  'Despatch Kit': ['Keys', 'Manuals', 'Accessory Pack'],
};
export const LOCATIONS = [
  'Body – Front', 'Body – Rear', 'Body – Nearside', 'Body – Offside', 'Body – Roof', 'Body – Floor',
  'Interior – Kitchen', 'Interior – Washroom', 'Interior – Front Lounge', 'Interior – Rear Bedroom', 'Interior – Wardrobe',
  'Interior – Overhead Lockers', 'Interior – Dinette', 'Interior – Control Panel', 'Interior – TV Unit',
  'Gas Locker', 'Front Locker', 'Underfloor', 'Blown Air System', 'Electrical Harness', 'Miscellaneous', 'Optional Extras',
] as const;
export const UOMS = ['Ea', 'Pr', 'Box', 'Mtr', 'Set', 'Roll', 'Ltr'] as const;

export interface Part {
  partNo: string;
  desc: string;            // short description (upper/title)
  desc2?: string;          // secondary description
  area: string; func: string; locations: string[];
  uom: string; minQty: number; packMultiple?: number;
  price: number | null;    // null = POA
  stock: number;           // 0 = out of stock
  leadDays?: number;
  image: 'none' | 'broken' | string; // icon key
  status: 'active' | 'superseded' | 'discontinued' | 'restricted' | 'hazardous' | 'backorder';
  supersededBy?: string;
  fits: 'all' | string[];  // model ids
  weightKg: number;
}

const NOUNS: Record<string, string[]> = {
  'Fridge': ['Fridge Door Catch', 'Fridge Vent Cover', 'Fridge Shelf', 'Fridge Thermostat Knob'],
  'Hob & Oven': ['Hob Glass Lid', 'Burner Cap', 'Oven Door Seal', 'Ignition Electrode'],
  'Heater': ['Heater Fascia', 'Flue Cap', 'Thermocouple'],
  'Water Heater': ['Water Heater Drain Valve', 'Anode', 'Flue Cowl'],
  'Microwave': ['Microwave Turntable', 'Microwave Trim Frame'],
  'Extractor': ['Extractor Filter', 'Extractor Fan Motor'],
  'Side Panel': ['Side Panel Aluminium', 'Side Panel Lower Section', 'Panel Joint Strip'],
  'Front Panel': ['Front Panel ABS', 'Front Window Surround'],
  'Rear Panel': ['Rear Panel ABS', 'Rear Light Cluster Surround'],
  'Roof': ['Roof Panel Section', 'Roof Edge Trim'],
  'Skirt': ['Skirt Section Nearside', 'Skirt Section Offside', 'Skirt End Cap'],
  'Sealant': ['Mastic Sealant Grey', 'Butyl Tape'],
  'Axle': ['Axle Bump Stop', 'Axle Bolt Kit'],
  'Brakes': ['Brake Shoe Set', 'Brake Cable', 'Brake Drum'],
  'Hitch': ['Stabiliser Friction Pad', 'Hitch Handle Bellows'],
  'Jockey Wheel': ['Jockey Wheel Assembly', 'Jockey Wheel Clamp'],
  'Corner Steady': ['Corner Steady Leg', 'Corner Steady Foot Pad'],
  'Wheels & Tyres': ['Alloy Wheel 15in', 'Locking Wheel Bolt', 'Tyre 185R14C'],
  'Entrance Door': ['Door Lock Barrel', 'Door Retainer', 'Door Flyscreen'],
  'Locker Door': ['Locker Door Lock', 'Locker Door Hinge'],
  'Window': ['Window Stay', 'Window Catch', 'Acrylic Window 900x500'],
  'Rooflight': ['Rooflight Assembly 400x400', 'Rooflight Seal'],
  'Blinds & Flyscreens': ['Sunroof Blind', 'Cassette Blind End Cap', 'Flyscreen Pull Cord'],
  'Seals': ['Door Seal', 'Window Seal Strip'],
  'Lighting': ['LED Spot Light', 'Awning Light', 'Marker Lamp Amber', 'Rear Lamp Cluster'],
  'Harness': ['Road Lighting Harness', 'Interior Harness Section'],
  'Control Panel': ['Control Panel Display', 'Control Panel Bezel'],
  'Sockets & Switches': ['13A Socket', 'USB Socket Dual', 'Rocker Switch'],
  'Battery': ['Leisure Battery Box', 'Battery Isolator'],
  'Fuses': ['Fuse Board', 'Blade Fuse 15A'],
  'Handles & Knobs': ['Handle Chrome 96mm', 'Push Knob Satin'],
  'Hinges': ['Hinge 2in Butt', 'Concealed Hinge 110deg', 'Piano Hinge Strip'],
  'Catches': ['Push Lock Catch', 'Magnetic Catch'],
  'Doors (Furniture)': ['Locker Door Panel Oak', 'Wardrobe Door Grey Gloss'],
  'Worktops': ['Worktop Section', 'Worktop Edge Trim'],
  'Bed Slats': ['Bed Slat 760mm', 'Slat Holder'],
  'Regulator': ['Gas Regulator 30mbar', 'Regulator Pigtail'],
  'Hose': ['Gas Hose 400mm', 'Hose Clip 8mm'],
  'Valves': ['Gas Isolation Valve Bank', 'Gas Test Point'],
  'Locker': ['Gas Locker Strap', 'Gas Locker Vent'],
  'Side Decal': ['Side Decal Set Nearside', 'Side Decal Set Offside'],
  'Rear Decal': ['Rear Model Decal'],
  'Badge': ['Front Badge', 'Model Badge Chrome'],
  'Pump': ['Submersible Pump 12V', 'Pump Inline Filter'],
  'Taps': ['Mixer Tap Kitchen', 'Tap Microswitch'],
  'Waste': ['Waste Outlet', 'Waste Pipe Clip'],
  'Pipe & Fittings': ['Tee 12mm Push-Fit', 'Elbow 12mm', 'Pipe 12mm Semi-Rigid'],
  'Toilet': ['Cassette Seal', 'Toilet Flush Pump'],
  'Shower': ['Shower Head', 'Shower Tray Waste'],
  'Cushions': ['Front Seat Cushion', 'Back Cushion', 'Scatter Cushion'],
  'Curtains': ['Curtain Set Front', 'Curtain Glide Pack'],
  'Mattress': ['Fixed Bed Mattress', 'Mattress Topper'],
  'Carpet': ['Carpet Set', 'Carpet Clip'],
  'Screws': ['Screw 8x3/4 Pan Pozi', 'Screw 6x5/8 Csk Pozi', 'Screw 8x1 Flange Pozi'],
  'Nuts & Washers': ['Nut M12 Nyloc', 'Washer M8 Flat', 'Nut M8 Nyloc'],
  'Clips': ['Trim Clip', 'Cable Clip 6mm'],
  'Rivets': ['Pop Rivet 4.8x10', 'Pop Rivet 4.0x8'],
  'Brackets': ['Shelf Bracket', 'Table Leg Bracket'],
  'Adhesives': ['Contact Adhesive', 'PU Adhesive'],
  'Cleaning': ['Panel Cleaner', 'Upholstery Cleaner'],
  'Tape': ['Double Sided Tape 12mm', 'Foil Tape'],
  'Lubricants': ['Silicone Spray', 'Lock Lubricant'],
  'Keys': ['Key Blank', 'Door Key Set'],
  'Manuals': ['Owner Handbook', 'Service Book'],
  'Accessory Pack': ['Accessory Pack', 'Despatch Pack'],
};
const BULK_FUNCS = new Set(['Screws', 'Nuts & Washers', 'Clips', 'Rivets']);

function buildParts(): Part[] {
  const r = mulberry32(2026);
  const parts: Part[] = [];
  let num = 1000100;
  for (let i = 0; i < 1500; i++) {
    const area = pick(r, AREAS as unknown as string[]);
    const func = pick(r, FUNCTIONS[area]);
    const noun = pick(r, NOUNS[func] ?? ['Component']);
    num += int(r, 3, 70);
    const bulk = BULK_FUNCS.has(func);
    const alpha = chance(r, 0.06);
    const partNo = alpha ? `C${String(200000 + i * 7).slice(0, 6)}` : String(num);
    let price: number | null = bulk ? Math.round((0.02 + r() * 0.4) * 100) / 100 : Math.round((1.5 + r() * r() * 420) * 100) / 100;
    const stock = chance(r, 0.38) ? 0 : int(r, 1, bulk ? 5000 : 60);
    const minQty = bulk && chance(r, 0.3) ? pick(r, [20, 50, 100, 1000]) : 1;
    let status: Part['status'] = 'active';
    if (chance(r, 0.03)) status = 'discontinued';
    else if (chance(r, 0.04)) status = 'superseded';
    else if (area === 'Gas' && chance(r, 0.5)) status = 'hazardous';
    else if (chance(r, 0.025)) status = 'restricted';
    else if (stock === 0 && chance(r, 0.15)) status = 'backorder';
    if (chance(r, 0.015)) price = null;
    const fitsAll = bulk || area === 'Workshop Consumables' || chance(r, 0.35);
    parts.push({
      partNo,
      desc: noun.replace(/\b\w/g, c => c.toUpperCase()),
      desc2: chance(r, 0.6) ? pick(r, ['', 'Supplied Each', 'Grey', 'Silver', 'Black', 'Oak Effect', 'Light Grey 7038', 'Nearside', 'Offside', 'Pack Of 10']) || undefined : undefined,
      area, func, locations: pickN(r, LOCATIONS as unknown as string[], chance(r, 0.25) ? 2 : 1),
      uom: bulk ? 'Ea' : pick(r, ['Ea', 'Ea', 'Ea', 'Pr', 'Set', 'Mtr']),
      minQty, packMultiple: minQty > 1 && chance(r, 0.4) ? minQty : undefined,
      price, stock, leadDays: stock === 0 ? pick(r, [7, 14, 28, 42, 90]) : undefined,
      image: chance(r, 0.3) ? 'none' : chance(r, 0.03) ? 'broken' : func,
      status,
      fits: fitsAll ? 'all' : pickN(r, MODELS, int(r, 8, 60)).map(m => m.id),
      weightKg: Math.round((0.01 + r() * (bulk ? 0.05 : 12)) * 100) / 100,
    });
  }
  // Superseded pointers
  parts.forEach((p, i) => { if (p.status === 'superseded') p.supersededBy = parts[(i + 3) % parts.length].partNo; });
  return parts;
}

// Hand-crafted edge parts, always first in the catalogue so they appear on page 1 for "All".
export const EDGE_PARTS: Part[] = [
  { partNo: '1000310', desc: 'Screw 8x3/4 Flange Pozi Stainless', desc2: 'Self Tap [MOQ 1000]', area: 'Small Fittings', func: 'Screws', locations: ['Miscellaneous'], uom: 'Ea', minQty: 1000, packMultiple: 1000, price: 0.08, stock: 0, leadDays: 28, image: 'Screws', status: 'active', fits: 'all', weightKg: 0.002 },
  { partNo: '1000372', desc: 'Screw 8x5/8 Pan Pozi Stainless', desc2: 'Box Of 1000', area: 'Small Fittings', func: 'Screws', locations: ['Miscellaneous', 'Body – Offside'], uom: 'Box', minQty: 1, price: 0.04, stock: 38, image: 'Screws', status: 'active', fits: 'all', weightKg: 1.2 },
  { partNo: '1000462', desc: 'Washer M8 Zinc (5/16")', desc2: '(Minimum Order Qty 20)', area: 'Small Fittings', func: 'Nuts & Washers', locations: ['Body – Floor'], uom: 'Ea', minQty: 20, price: 0.04, stock: 0, leadDays: 28, image: 'Nuts & Washers', status: 'active', fits: 'all', weightKg: 0.003 },
  { partNo: '1068799', desc: 'Tee 12mm Hose Threaded Branch', desc2: 'RAL 7038 — 40151-52', area: 'Plumbing', func: 'Pipe & Fittings', locations: ['Blown Air System'], uom: 'Ea', minQty: 1, price: 2.14, stock: 7, image: 'Pipe & Fittings', status: 'active', fits: 'all', weightKg: 0.05 },
  { partNo: '9829762', desc: 'Sunroof Blind 900x500', desc2: 'Cassette Type, Grey', area: 'Doors & Windows', func: 'Blinds & Flyscreens', locations: ['Body – Roof'], uom: 'Ea', minQty: 1, price: 186.4, stock: 3, image: 'Blinds & Flyscreens', status: 'active', fits: 'all', weightKg: 3.1 },
  { partNo: 'C200000', desc: 'Carrier Charge', desc2: 'Next working day (mainland UK)', area: 'Despatch Kit', func: 'Accessory Pack', locations: ['Miscellaneous'], uom: 'Ea', minQty: 1, price: 12.5, stock: 9999, image: 'none', status: 'active', fits: 'all', weightKg: 0 },
  { partNo: '1000999', desc: 'Control Panel Display (POA)', desc2: 'Price on application — contact parts desk', area: 'Electrical', func: 'Control Panel', locations: ['Interior – Control Panel'], uom: 'Ea', minQty: 1, price: null, stock: 2, image: 'Control Panel', status: 'active', fits: 'all', weightKg: 0.4 },
  { partNo: '1000888', desc: 'Gas Regulator 30mbar Vertical', desc2: 'HAZARDOUS — courier only, no Royal Mail', area: 'Gas', func: 'Regulator', locations: ['Gas Locker'], uom: 'Ea', minQty: 1, price: 34.99, stock: 14, image: 'Regulator', status: 'hazardous', fits: 'all', weightKg: 0.6 },
  { partNo: '1000777', desc: 'Chassis Repair Section (Restricted)', desc2: 'Approved repairer accreditation required', area: 'Chassis & Running Gear', func: 'Axle', locations: ['Underfloor'], uom: 'Ea', minQty: 1, price: 4999, stock: 1, image: 'Axle', status: 'restricted', fits: 'all', weightKg: 85 },
  { partNo: '1000666', desc: 'Hinge 2in Butt 1850', desc2: 'Superseded — use 1000667', area: 'Furniture', func: 'Hinges', locations: ['Interior – Rear Bedroom'], uom: 'Ea', minQty: 1, price: 0.95, stock: 0, image: 'none', status: 'superseded', supersededBy: '1000667', fits: 'all', weightKg: 0.03 },
  { partNo: '1000667', desc: 'Hinge 2in Butt 1850 (Mk II)', area: 'Furniture', func: 'Hinges', locations: ['Interior – Rear Bedroom'], uom: 'Ea', minQty: 1, price: 1.1, stock: 120, image: 'Hinges', status: 'active', fits: 'all', weightKg: 0.03 },
  { partNo: '1000555', desc: 'Front Seat Cushion — Discontinued Fabric "Harlow Ø"', desc2: 'No longer available. Raise a Parts Enquiry for alternatives & matching options (incl. ½-width bolster)', area: 'Soft Furnishings', func: 'Cushions', locations: ['Interior – Front Lounge'], uom: 'Ea', minQty: 1, price: 89, stock: 0, image: 'broken', status: 'discontinued', fits: 'all', weightKg: 2.4 },
  { partNo: '1000444', desc: 'Nut M12 Nyloc Zinc', area: 'Small Fittings', func: 'Nuts & Washers', locations: ['Body – Floor'], uom: 'Ea', minQty: 1, price: 0.2, stock: 0, leadDays: 28, image: 'Nuts & Washers', status: 'backorder', fits: 'all', weightKg: 0.01 },
  { partNo: '1000390', desc: 'Screw 6x7/8 Csk Zinc Pozi', area: 'Small Fittings', func: 'Screws', locations: ['Miscellaneous'], uom: 'Ea', minQty: 1, price: 0.02, stock: 0, leadDays: 28, image: 'Screws', status: 'active', fits: 'all', weightKg: 0.002 },
  { partNo: '1000280', desc: 'Hinge 2in Butt Zinc 1850', desc2: 'Hinge (DE: Scharnier)', area: 'Furniture', func: 'Hinges', locations: ['Interior – Rear Bedroom'], uom: 'Ea', minQty: 1, price: 0.95, stock: 0, leadDays: 28, image: 'none', status: 'active', fits: 'all', weightKg: 0.03 },
  { partNo: '1000123', desc: 'Mattress Fixed Bed 1350 x 1900 Pocket Sprung With Removable Washable Quilted Cover And Anti-Slip Base — Island Bed Layouts Only (Not Suitable For Drop-Down Beds Or Transverse Layouts)', area: 'Soft Furnishings', func: 'Mattress', locations: ['Interior – Rear Bedroom'], uom: 'Ea', minQty: 1, price: 412.5, stock: 1, image: 'Mattress', status: 'active', fits: 'all', weightKg: 24 },
];

const GENERATED = buildParts().filter(p => !EDGE_PARTS.some(e => e.partNo === p.partNo));
export const PARTS: Part[] = [...EDGE_PARTS, ...GENERATED];
export const partByNo = (no: string) => PARTS.find(p => p.partNo.toUpperCase() === no.trim().toUpperCase());

export function partFitsModel(p: Part, modelId?: string) {
  return !modelId || p.fits === 'all' || p.fits.includes(modelId);
}

export function lineUnitPrice(p: Part) { return p.price ?? 0; }

/** Validates a quantity for a part. Returns an error message or null. */
export function validateQty(p: Part, raw: string | number): string | null {
  const s = String(raw).trim();
  if (s === '') return 'Enter a quantity.';
  if (!/^-?\d+(\.\d+)?$/.test(s)) return 'Quantity must be a whole number.';
  const n = Number(s);
  if (!Number.isInteger(n)) return 'Quantity must be a whole number.';
  if (n <= 0) return 'Quantity must be at least 1.';
  if (n > 99999) return 'Quantity exceeds the maximum of 99,999 per line.';
  if (n < p.minQty) return `Minimum order quantity for ${p.partNo} is ${p.minQty}.`;
  if (p.packMultiple && n % p.packMultiple !== 0) return `${p.partNo} is sold in multiples of ${p.packMultiple}.`;
  if (p.status === 'discontinued') return `${p.partNo} is discontinued and cannot be ordered.`;
  if (p.status === 'superseded') return `${p.partNo} has been superseded by ${p.supersededBy}. Order the replacement part instead.`;
  return null;
}
