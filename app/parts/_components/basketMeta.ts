'use client';
import type { useBasket } from '@/lib/basket';
import { validateQty } from '@/lib/data/parts';
import { DELIVERY_METHODS, DeliveryMethod } from '@/lib/data/partsOrders';

export interface BasketMeta { dealerRef: string; delivery: DeliveryMethod | ''; notes: string }
export const DEFAULT_META: BasketMeta = { dealerRef: '', delivery: '', notes: '' };

/** Shared validation used by basket + checkout. */
export function basketErrors(b: ReturnType<typeof useBasket>, meta: BasketMeta, existingRefs: string[]) {
  const errs: Record<string, string> = {};
  if (b.count === 0) errs.basket = 'Your basket is empty.';
  b.lines.forEach(l => { const e = validateQty(l.part, l.qty); if (e) errs['line-' + l.partNo] = e; });
  const ref = meta.dealerRef.trim();
  if (!ref) errs.dealerRef = 'Enter your order reference.';
  else if (ref.length > 20) errs.dealerRef = 'Order reference must be 20 characters or fewer.';
  else if (!/^[A-Za-z0-9 \-/]+$/.test(ref)) errs.dealerRef = 'Use letters, numbers, spaces, - and / only.';
  else if (existingRefs.some(r => r.toLowerCase() === ref.toLowerCase())) errs.dealerRef = `Reference "${ref}" has already been used on another order.`;
  if (!meta.delivery) errs.delivery = 'Choose a delivery method.';
  const haz = b.lines.some(l => l.part.status === 'hazardous');
  const dm = DELIVERY_METHODS.find(d => d.id === meta.delivery);
  if (haz && dm && !dm.courier && dm.id !== 'collect') errs.delivery = 'Your basket contains hazardous items, which must be sent by courier. Choose Next working day, Add to next unit delivery, or Collect.';
  return errs;
}

