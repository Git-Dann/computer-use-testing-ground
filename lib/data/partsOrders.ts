import { mulberry32, pick, int, chance, addDays, SANDBOX_TODAY } from '../rng';
import { PARTS, EDGE_PARTS } from './parts';
import { VEHICLES } from './catalog';

export type OrderStatus = 'Processing' | 'Picking' | 'Despatched' | 'Part despatched' | 'Backordered' | 'Delivered' | 'Cancelled' | 'On hold';
export const ORDER_STATUSES: OrderStatus[] = ['Processing', 'Picking', 'Despatched', 'Part despatched', 'Backordered', 'Delivered', 'Cancelled', 'On hold'];
export type DeliveryMethod = 'next-day' | 'standard' | 'collect' | 'unit';
export const DELIVERY_METHODS: { id: DeliveryMethod; label: string; cost: number; courier: boolean }[] = [
  { id: 'next-day', label: 'Next working day (courier)', cost: 12.5, courier: true },
  { id: 'standard', label: 'Standard post (3–5 working days)', cost: 4.95, courier: false },
  { id: 'collect', label: 'Collect from Waymark depot', cost: 0, courier: false },
  { id: 'unit', label: 'Add to next unit delivery', cost: 0, courier: true },
];

export interface OrderLine { partNo: string; desc: string; qty: number; price: number | null; status: 'Allocated' | 'Picked' | 'Despatched' | 'Backordered' | 'Delivered' | 'Cancelled' }
export interface OrderEvent { at: string; text: string }
export interface Address { name: string; line1: string; line2?: string; town: string; postcode: string }
export interface PartsOrder {
  id: string; dealer: string; dealerRef: string; createdAt: string; status: OrderStatus;
  chassis: string | null; delivery: DeliveryMethod; address: Address; lines: OrderLine[];
  carrier?: string; tracking?: string; events: OrderEvent[]; queries: OrderEvent[];
  source: 'seed' | 'user'; placedBy?: string;
}

export function orderTotal(o: Pick<PartsOrder, 'lines'>) {
  return o.lines.reduce((a, l) => a + (l.price ?? 0) * l.qty, 0);
}

const CARRIERS = ['ParcelSwift Freight', 'NorthLine Couriers', 'Depot Van Run'];
const REFS = ['WS', 'STOCK', 'CUST', 'PDI', 'WARR', 'SRV'];

function buildOrders(): PartsOrder[] {
  const r = mulberry32(8812);
  const out: PartsOrder[] = [];
  const active = PARTS.filter(p => p.status === 'active' || p.status === 'backorder');
  for (let i = 0; i < 62; i++) {
    const id = `PO-${88100 + i * 3}`;
    const created = addDays(SANDBOX_TODAY, -int(r, 0, 220));
    const age = (new Date(SANDBOX_TODAY).getTime() - new Date(created).getTime()) / 864e5;
    let status: OrderStatus =
      age < 2 ? pick(r, ['Processing', 'Picking', 'On hold'] as OrderStatus[])
      : age < 6 ? pick(r, ['Picking', 'Despatched', 'Part despatched', 'Backordered'] as OrderStatus[])
      : chance(r, 0.1) ? 'Cancelled' : chance(r, 0.12) ? 'Backordered' : 'Delivered';
    const nLines = int(r, 1, chance(r, 0.15) ? 14 : 4);
    const lines: OrderLine[] = Array.from({ length: nLines }, () => {
      const p = pick(r, active);
      const qty = Math.max(p.minQty, p.packMultiple ? p.packMultiple : int(r, 1, 6));
      return { partNo: p.partNo, desc: p.desc, qty, price: p.price, status: 'Allocated' as OrderLine['status'] };
    });
    const lineStatus: OrderLine['status'] =
      status === 'Delivered' ? 'Delivered' : status === 'Despatched' ? 'Despatched' : status === 'Picking' ? 'Picked'
        : status === 'Cancelled' ? 'Cancelled' : status === 'Backordered' ? 'Backordered' : 'Allocated';
    lines.forEach((l, j) => { l.status = status === 'Part despatched' ? (j % 2 ? 'Backordered' : 'Despatched') : lineStatus; });
    const v = chance(r, 0.45) ? pick(r, VEHICLES.slice(0, 120)) : null;
    const events: OrderEvent[] = [{ at: created + 'T09:1' + (i % 10) + ':00', text: 'Order received' }];
    if (status !== 'Processing' && status !== 'On hold' && status !== 'Cancelled') events.push({ at: addDays(created, 1) + 'T08:30:00', text: 'Picking started at Waymark Parts Centre' });
    if (status === 'On hold') events.push({ at: addDays(created, 0) + 'T15:02:00', text: 'On hold: credit limit check required — contact accounts' });
    if (status === 'Cancelled') events.push({ at: addDays(created, 1) + 'T11:00:00', text: 'Cancelled at dealer request' });
    if (status === 'Backordered' || status === 'Part despatched') events.push({ at: addDays(created, 1) + 'T12:00:00', text: 'One or more lines backordered — expected in 14–28 days' });
    const despatched = ['Despatched', 'Part despatched', 'Delivered'].includes(status);
    const carrier = despatched ? pick(r, CARRIERS) : undefined;
    const tracking = despatched ? `${carrier!.slice(0, 2).toUpperCase()}${int(r, 100000000, 999999999)}GB` : undefined;
    if (despatched) {
      events.push({ at: addDays(created, 2) + 'T16:40:00', text: `Despatched via ${carrier} (${tracking})` });
      events.push({ at: addDays(created, 3) + 'T07:12:00', text: 'In transit — arrived at regional hub' });
    }
    if (status === 'Delivered') events.push({ at: addDays(created, 3) + 'T13:25:00', text: `Delivered — signed by ${pick(r, ['M. HOLT', 'STORES', 'J P', 'RECEPTION'])}` });
    out.push({
      id, dealer: chance(r, 0.85) ? '10HARBR' : pick(r, ['22MOORL', '31COAST', '47VALE']),
      dealerRef: `${pick(r, REFS)}-${int(r, 1000, 9999)}`,
      createdAt: created, status, chassis: v?.chassis ?? null, delivery: pick(r, ['next-day', 'standard', 'unit', 'collect'] as DeliveryMethod[]),
      address: { name: 'Stores', line1: '1 Dealer Way', town: 'Whitby Bay', postcode: 'YO99 1AA' },
      lines, carrier, tracking, events, queries: [], source: 'seed',
    });
  }
  // Pinned orders used by tasks & notifications
  const sunroof = EDGE_PARTS.find(p => p.partNo === '9829762')!;
  const pin = (id: string, patch: Partial<PartsOrder>) => {
    const o = out.find(x => x.id === id)!;
    Object.assign(o, { dealer: '10HARBR' }, patch);
  };
  pin('PO-88121', {
    status: 'Despatched', dealerRef: 'WARR-2041', createdAt: addDays(SANDBOX_TODAY, -2), carrier: 'NorthLine Couriers', tracking: 'NO482915003GB',
    lines: [{ partNo: sunroof.partNo, desc: sunroof.desc, qty: 1, price: sunroof.price, status: 'Despatched' }],
    events: [{ at: addDays(SANDBOX_TODAY, -2) + 'T10:04:00', text: 'Order received' }, { at: addDays(SANDBOX_TODAY, -1) + 'T08:30:00', text: 'Picking started at Waymark Parts Centre' }, { at: addDays(SANDBOX_TODAY, -1) + 'T16:40:00', text: 'Despatched via NorthLine Couriers (NO482915003GB)' }],
  });
  pin('PO-88130', {
    status: 'Processing', dealerRef: 'STOCK-7781', createdAt: SANDBOX_TODAY,
    lines: [{ partNo: '1000667', desc: 'Hinge 2in Butt 1850 (Mk II)', qty: 12, price: 1.1, status: 'Allocated' }, { partNo: '1068799', desc: 'Tee 12mm Hose Threaded Branch', qty: 4, price: 2.14, status: 'Allocated' }],
    events: [{ at: SANDBOX_TODAY + 'T08:05:00', text: 'Order received' }], carrier: undefined, tracking: undefined,
  });
  pin('PO-88133', {
    status: 'Delivered', dealerRef: 'PDI-3302', createdAt: addDays(SANDBOX_TODAY, -30),
    lines: [{ partNo: '1000372', desc: 'Screw 8x5/8 Pan Pozi Stainless', qty: 2, price: 0.04, status: 'Delivered' }, { partNo: '1000555', desc: 'Front Seat Cushion — Discontinued Fabric', qty: 1, price: 89, status: 'Delivered' }],
  });
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const SEED_ORDERS: PartsOrder[] = buildOrders();

// ---------- Enquiries ----------
export type EnquiryStatus = 'Open' | 'Answered' | 'Closed';
export interface EnquiryMsg { at: string; from: 'dealer' | 'waymark'; author: string; text: string }
export interface Enquiry {
  id: string; dealer: string; createdAt: string; status: EnquiryStatus; chassis: string | null;
  partDesc: string; partNo?: string; area: string; qty: number; urgency: 'Routine' | 'Urgent' | 'VOR';
  notes: string; files: { name: string; size: number; type: string }[]; messages: EnquiryMsg[]; source: 'seed' | 'user';
}

export const SEED_ENQUIRIES: Enquiry[] = [
  { id: 'PE-40112', dealer: '10HARBR', createdAt: addDays(SANDBOX_TODAY, -1), status: 'Open', chassis: '0938253', partDesc: 'Wardrobe door hinge, grey gloss, left hand', area: 'Furniture', qty: 2, urgency: 'Routine', notes: 'Not shown on area diagram.', files: [], messages: [{ at: addDays(SANDBOX_TODAY, -1) + 'T10:00:00', from: 'dealer', author: 'Alex Morgan', text: 'Customer reports hinge snapped. Need correct part number.' }], source: 'seed' },
  { id: 'PE-40108', dealer: '10HARBR', createdAt: addDays(SANDBOX_TODAY, -6), status: 'Answered', chassis: '0931041', partDesc: 'Front seat cushion in discontinued fabric', partNo: '1000555', area: 'Soft Furnishings', qty: 1, urgency: 'Routine', notes: '', files: [{ name: 'cushion.jpg', size: 482113, type: 'image/jpeg' }], messages: [
    { at: addDays(SANDBOX_TODAY, -6) + 'T09:12:00', from: 'dealer', author: 'Sam Rivers', text: 'Is there a replacement cover available?' },
    { at: addDays(SANDBOX_TODAY, -4) + 'T14:40:00', from: 'waymark', author: 'Waymark Parts Desk', text: 'Fabric is discontinued. The nearest match is "Harlow II" — full set 1000556 at £312.00. Reply to confirm and we will raise an order.' }], source: 'seed' },
  { id: 'PE-40097', dealer: '10HARBR', createdAt: addDays(SANDBOX_TODAY, -21), status: 'Closed', chassis: null, partDesc: 'Rooflight blind cord', area: 'Doors & Windows', qty: 5, urgency: 'Routine', notes: '', files: [], messages: [{ at: addDays(SANDBOX_TODAY, -21) + 'T11:00:00', from: 'dealer', author: 'Sam Rivers', text: 'Need part number for pull cord.' }, { at: addDays(SANDBOX_TODAY, -20) + 'T09:00:00', from: 'waymark', author: 'Waymark Parts Desk', text: 'Use Flyscreen Pull Cord from the Doors & Windows area. Closing.' }], source: 'seed' },
  { id: 'PE-40090', dealer: '10HARBR', createdAt: addDays(SANDBOX_TODAY, -34), status: 'Answered', chassis: '0900005', partDesc: 'Entrance door lock barrel', area: 'Doors & Windows', qty: 1, urgency: 'VOR', notes: 'Vehicle off road.', files: [], messages: [{ at: addDays(SANDBOX_TODAY, -34) + 'T08:00:00', from: 'dealer', author: 'Alex Morgan', text: 'Lock barrel needed urgently.' }, { at: addDays(SANDBOX_TODAY, -34) + 'T12:00:00', from: 'waymark', author: 'Waymark Security Desk', text: 'This chassis is flagged as stolen. We cannot supply keys or locks. Please call 01632 960999.' }], source: 'seed' },
  { id: 'PE-40071', dealer: '22MOORL', createdAt: addDays(SANDBOX_TODAY, -40), status: 'Closed', chassis: null, partDesc: 'Gas locker strap', area: 'Gas', qty: 3, urgency: 'Routine', notes: '', files: [], messages: [], source: 'seed' },
];
