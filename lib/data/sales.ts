import { mulberry32, pick, int, chance, addDays, SANDBOX_TODAY } from '../rng';
import { MODELS, Model, BRANDS } from './catalog';

export const ORDER_STATUSES = ['Ordered', 'Confirmed', 'Scheduled', 'In build', 'Built', 'In transit', 'Delivered', 'Cancelled'] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
/** Change requests are only allowed before production is scheduled. */
export const CHANGEABLE: OrderStatus[] = ['Ordered', 'Confirmed'];

export const COLOURS = ['Arctic White', 'Slate Grey', 'Moss Green (premium)', 'Midnight Navy (premium)', 'Two-tone Sand'];
export const UPHOLSTERY = ['Harbour Weave', 'Fen Tweed', 'Granite Leatherette', 'Linen Cord'];
export const PREMIUM_COLOUR_PRICE = 650;

export interface OptionPack { id: string; label: string; price: number; dealerFit: boolean; requires?: string; excludes?: string[]; caravanOnly?: boolean; motorhomeOnly?: boolean }
export const OPTIONS: OptionPack[] = [
  { id: 'elec', label: 'Electrical pack (solar, 2nd battery)', price: 895, dealerFit: false },
  { id: 'awning-lights', label: 'Twin awning lights', price: 145, dealerFit: true, requires: 'elec' },
  { id: 'mover', label: 'Motor mover (twin axle ready)', price: 1295, dealerFit: true, caravanOnly: true },
  { id: 'tracker', label: 'Stolen-vehicle tracker', price: 349, dealerFit: true },
  { id: 'alloys', label: 'Upgraded 16" alloy wheels', price: 520, dealerFit: true },
  { id: 'aircon', label: 'Roof air conditioning', price: 1890, dealerFit: false, excludes: ['rooflight'] },
  { id: 'rooflight', label: 'Panoramic rooflight', price: 760, dealerFit: false, excludes: ['aircon'] },
  { id: 'bike', label: 'Rear bike rack', price: 410, dealerFit: true, motorhomeOnly: true },
  { id: 'tv', label: 'Smart TV + bracket', price: 480, dealerFit: true },
  { id: 'winter', label: 'Winter pack (underfloor heating)', price: 1150, dealerFit: false },
];
export const MAX_DEALER_FIT = 3;
export const DEALER_MARGIN = 0.12;
export const VAT = 0.2;

/** Model-year allocations for the signed-in dealer (units). */
export const ALLOCATIONS: Record<number, number> = { 2025: 40, 2026: 30, 2027: 12 };

/** Build weeks: ISO week labels for the next 16 weeks; some are full / closed. */
export interface BuildWeek { id: string; label: string; start: string; state: 'open' | 'full' | 'closed'; slots: number }
export function buildWeeks(): BuildWeek[] {
  const r = mulberry32(99);
  return Array.from({ length: 16 }, (_, i) => {
    const start = addDays(SANDBOX_TODAY, 21 + i * 7);
    const wk = 3 + i;
    const state: BuildWeek['state'] = i === 1 || i === 2 ? 'closed' : chance(r, 0.3) ? 'full' : 'open';
    return { id: `2027-W${String(wk).padStart(2, '0')}`, label: `Week ${wk} (w/c ${start})`, start, state, slots: state === 'open' ? int(r, 1, 8) : 0 };
  });
}

export interface ProductOrder {
  id: string; dealer: string; modelId: string; colour: string; upholstery: string; options: string[];
  qty: number; buildWeek: string; kind: 'customer' | 'stock'; customer?: string; customerRef?: string;
  status: OrderStatus; created: string; total: number; history: { date: string; text: string }[];
  changeRequest?: string;
}

export function priceOrder(m: Model, colour: string, options: string[], qty: number) {
  const opt = options.reduce((a, id) => a + (OPTIONS.find(o => o.id === id)?.price ?? 0), 0);
  const colourCost = colour.includes('premium') ? PREMIUM_COLOUR_PRICE : 0;
  const unitList = m.price + opt + colourCost;
  const margin = Math.round(unitList * DEALER_MARGIN * 100) / 100;
  const unitNet = unitList - margin;
  const net = unitNet * qty;
  const vat = Math.round(net * VAT * 100) / 100;
  return { list: m.price, opt, colourCost, unitList, margin, unitNet, net, vat, total: Math.round((net + vat) * 100) / 100 };
}

function seedOrders(): ProductOrder[] {
  const r = mulberry32(555);
  const recent = MODELS.filter(m => m.year >= 2025);
  return Array.from({ length: 40 }, (_, i) => {
    const m = pick(r, recent);
    const status = pick(r, ORDER_STATUSES);
    const created = addDays(SANDBOX_TODAY, -int(r, 2, 300));
    const opts = OPTIONS.filter(o => chance(r, 0.2) && !(o.requires) && !(o.motorhomeOnly)).map(o => o.id).slice(0, 2);
    const colour = pick(r, COLOURS);
    const qty = chance(r, 0.8) ? 1 : int(r, 2, 4);
    const kind = chance(r, 0.6) ? 'customer' : 'stock';
    return {
      id: `SO-${String(41200 + i * 7)}`, dealer: '10HARBR', modelId: m.id, colour, upholstery: pick(r, UPHOLSTERY), options: opts,
      qty, buildWeek: `2027-W${String(int(r, 1, 30)).padStart(2, '0')}`, kind, customer: kind === 'customer' ? pick(r, ['A. Ashdown', 'J. Brennan', 'R. Calloway', 'T. Dunmore', "K. O'Neill"]) : undefined,
      status, created, total: priceOrder(m, colour, opts, qty).total,
      history: [{ date: created, text: 'Order placed' }, ...(status !== 'Ordered' ? [{ date: addDays(created, 2), text: `Status changed to ${status}` }] : [])],
    } as ProductOrder;
  });
}
export const SEED_ORDERS = seedOrders();

export interface StockUnit { id: string; modelId: string; colour: string; price: number; location: string; reservedBy?: string; reservedUntil?: string; demo?: boolean; mileage?: number }
function seedStock(): StockUnit[] {
  const r = mulberry32(777);
  const recent = MODELS.filter(m => m.year >= 2025);
  return Array.from({ length: 96 }, (_, i) => {
    const m = pick(r, recent);
    const demo = i >= 80;
    const other = chance(r, 0.15);
    return {
      id: `FS-${String(7000 + i)}`, modelId: m.id, colour: pick(r, COLOURS),
      price: demo ? Math.round(m.price * 0.85) : m.price + int(r, 0, 12) * 100,
      location: pick(r, ['Factory — Hull', 'Factory — Doncaster', 'Transit hub — Leeds']),
      reservedBy: other ? pick(r, ['22MOORL', '31COAST', '47VALE']) : undefined,
      reservedUntil: other ? new Date(Date.UTC(2026, 11, 19, int(r, 0, 23))).toISOString() : undefined,
      demo, mileage: demo ? int(r, 150, 4200) : undefined,
    };
  });
}
export const SEED_STOCK = seedStock();
export const typeOfModel = (m: Model) => BRANDS.find(b => b.id === m.brand)?.type ?? 'Caravan';
