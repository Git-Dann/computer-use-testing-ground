'use client';
import { useCol } from './store';
import { partByNo, Part } from './data/parts';

export interface BasketLine { partNo: string; qty: number; addedAt: number }
export interface Basket { chassis: string | null; lines: BasketLine[]; dealerRef?: string }
// The sandbox starts with two lines already in the basket (as observed in the reference flow).
export const DEFAULT_BASKET: Basket = { chassis: null, lines: [{ partNo: '9829762', qty: 1, addedAt: 0 }, { partNo: 'C200000', qty: 1, addedAt: 0 }] };

export function useBasket() {
  const [basket, setBasket] = useCol<Basket>('basket', DEFAULT_BASKET);
  const lines = basket.lines.map(l => ({ ...l, part: partByNo(l.partNo) as Part })).filter(l => l.part);
  const subtotal = lines.reduce((a, l) => a + (l.part.price ?? 0) * l.qty, 0);
  const vat = Math.round(subtotal * 0.2 * 100) / 100;
  return {
    basket, lines, subtotal, vat, total: subtotal + vat, count: lines.length,
    add(partNo: string, qty: number) {
      setBasket(b => {
        const existing = b.lines.find(l => l.partNo === partNo);
        const nextLines = existing ? b.lines.map(l => (l.partNo === partNo ? { ...l, qty: l.qty + qty } : l)) : [...b.lines, { partNo, qty, addedAt: Date.now() }];
        return { ...b, lines: nextLines };
      });
    },
    setQty(partNo: string, qty: number) { setBasket(b => ({ ...b, lines: b.lines.map(l => (l.partNo === partNo ? { ...l, qty } : l)) })); },
    remove(partNo: string) { setBasket(b => ({ ...b, lines: b.lines.filter(l => l.partNo !== partNo) })); },
    setChassis(chassis: string | null) { setBasket(b => ({ ...b, chassis })); },
    setDealerRef(dealerRef: string) { setBasket(b => ({ ...b, dealerRef })); },
    clear() { setBasket(() => ({ chassis: null, lines: [] })); },
  };
}
