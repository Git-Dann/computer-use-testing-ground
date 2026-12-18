'use client';
import { useStore, useCol } from '@/lib/store';
import { SEED_ORDERS, SEED_ENQUIRIES, PartsOrder, Enquiry, EnquiryMsg, OrderEvent, OrderStatus } from '@/lib/data/partsOrders';

export interface OrderOverride { status?: OrderStatus; events?: OrderEvent[]; queries?: OrderEvent[] }

/** Seeded + user-placed orders for the current dealer, with overrides (cancel/query) applied. */
export function useOrders() {
  const { dealer } = useStore();
  const [userOrders, setUserOrders] = useCol<PartsOrder[]>('partsOrders', []);
  const [overrides, setOverrides] = useCol<Record<string, OrderOverride>>('partsOrderOverrides', {});
  const all = [...userOrders, ...SEED_ORDERS].map(o => {
    const ov = overrides[o.id];
    if (!ov) return o;
    return { ...o, status: ov.status ?? o.status, events: [...o.events, ...(ov.events ?? [])], queries: [...o.queries, ...(ov.queries ?? [])] };
  });
  const orders = all.filter(o => !dealer || o.dealer === dealer.code);
  return {
    orders, allOrders: all, userOrders, setUserOrders,
    patch(id: string, fn: (o: OrderOverride) => OrderOverride) { setOverrides(m => ({ ...m, [id]: fn(m[id] ?? {}) })); },
  };
}

export function useEnquiries() {
  const { dealer } = useStore();
  const [userEnq, setUserEnq] = useCol<Enquiry[]>('enquiries', []);
  const [replies, setReplies] = useCol<Record<string, EnquiryMsg[]>>('enquiryReplies', {});
  const [statusOv, setStatusOv] = useCol<Record<string, Enquiry['status']>>('enquiryStatus', {});
  const enquiries = [...userEnq, ...SEED_ENQUIRIES]
    .filter(e => !dealer || e.dealer === dealer.code)
    .map(e => ({ ...e, status: statusOv[e.id] ?? e.status, messages: [...e.messages, ...(replies[e.id] ?? [])] }));
  return {
    enquiries, setUserEnq,
    reply(id: string, msg: EnquiryMsg) { setReplies(r => ({ ...r, [id]: [...(r[id] ?? []), msg] })); },
    setStatus(id: string, s: Enquiry['status']) { setStatusOv(m => ({ ...m, [id]: s })); },
  };
}

export const RO_TITLE = 'Your account is read-only';
