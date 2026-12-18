'use client';
import { useMemo } from 'react';
import { useCol } from '@/lib/store';
import { SEED_ORDERS, ProductOrder } from '@/lib/data/sales';

/** Seeded orders + user-created orders, with persisted status/history patches applied. */
export function useAllOrders() {
  const [mine] = useCol<ProductOrder[]>('productOrders', []);
  const [patches] = useCol<Record<string, Partial<ProductOrder>>>('productOrderPatches', {});
  return useMemo(() => [...mine, ...SEED_ORDERS].map(o => ({ ...o, ...(patches[o.id] ?? {}) })), [mine, patches]);
}
