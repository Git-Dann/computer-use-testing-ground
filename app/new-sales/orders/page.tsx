'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ORDER_STATUSES, ProductOrder } from '@/lib/data/sales';
import { useAllOrders } from '../useOrders';
import { modelById, brandName, BRANDS } from '@/lib/data/catalog';
import { money, fmtDate } from '@/lib/rng';
import { Breadcrumb, Pager, StatusPill, EmptyState } from '@/components/ui';

const PER = 15;
type SortKey = 'id' | 'created' | 'model' | 'status' | 'total';

export default function Orders() {
  const all = useAllOrders();
  const router = useRouter();
  const [f, setF] = useState({ q: '', status: '', brand: '', kind: '', sort: 'created' as SortKey, dir: 'desc', page: 1 });

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setF(p => ({ ...p, q: q.get('q') ?? '', status: q.get('status') ?? '', brand: q.get('brand') ?? '', kind: q.get('kind') ?? '', sort: (q.get('sort') as SortKey) ?? 'created', dir: q.get('dir') ?? 'desc', page: Number(q.get('page') ?? 1) }));
  }, []);
  function update(p: Partial<typeof f>) {
    const n = { ...f, ...p, page: p.page ?? 1 };
    setF(n);
    const q = new URLSearchParams();
    Object.entries(n).forEach(([k, v]) => { if (v && !(k === 'page' && v === 1)) q.set(k, String(v)); });
    router.replace(`/new-sales/orders?${q}`, { scroll: false });
  }

  const rows = useMemo(() => {
    let r = all.filter(o => {
      const m = modelById(o.modelId);
      if (f.status && o.status !== f.status) return false;
      if (f.brand && m?.brand !== f.brand) return false;
      if (f.kind && o.kind !== f.kind) return false;
      if (f.q) { const s = f.q.toLowerCase(); if (![o.id, m?.name, o.customer, o.customerRef].some(x => x?.toLowerCase().includes(s))) return false; }
      return true;
    });
    const val = (o: ProductOrder) => f.sort === 'model' ? modelById(o.modelId)?.name ?? '' : f.sort === 'total' ? o.total : (o as any)[f.sort];
    r = [...r].sort((a, b) => { const x = val(a), y = val(b); const c = x < y ? -1 : x > y ? 1 : 0; return f.dir === 'asc' ? c : -c; });
    return r;
  }, [all, f]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const page = Math.min(f.page, pages);
  const th = (k: SortKey, label: string) => <th><button className="sort" onClick={() => update({ sort: k, dir: f.sort === k && f.dir === 'asc' ? 'desc' : 'asc' })} aria-sort={f.sort === k ? (f.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>{label}{f.sort === k ? (f.dir === 'asc' ? ' ▲' : ' ▼') : ''}</button></th>;

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'New Sales', href: '/new-sales' }, { label: 'My orders' }]} />
      <div className="content" data-testid="orders-list">
        <h1>My product orders</h1>
        <div className="filters">
          <label>Search<br /><input type="search" value={f.q} onChange={e => update({ q: e.target.value })} placeholder="Order, model, customer…" data-testid="orders-search" /></label>
          <label>Status<br /><select value={f.status} onChange={e => update({ status: e.target.value })} data-testid="orders-status"><option value="">All</option>{ORDER_STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Brand<br /><select value={f.brand} onChange={e => update({ brand: e.target.value })}><option value="">All</option>{BRANDS.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label>Type<br /><select value={f.kind} onChange={e => update({ kind: e.target.value })}><option value="">All</option><option value="customer">Customer</option><option value="stock">Stock</option></select></label>
          <button className="btn" onClick={() => update({ q: '', status: '', brand: '', kind: '' })}>Clear filters</button>
          <Link className="btn btn-primary" href="/new-sales/order">New order</Link>
        </div>
        <p className="small muted">{rows.length} order(s)</p>
        {rows.length === 0 ? <EmptyState>No orders match your filters.</EmptyState> : (
          <table className="grid">
            <thead><tr>{th('id', 'Order')}{th('created', 'Placed')}{th('model', 'Model')}<th>Qty</th><th>Type</th>{th('status', 'Status')}{th('total', 'Total')}</tr></thead>
            <tbody>{rows.slice((page - 1) * PER, page * PER).map(o => { const m = modelById(o.modelId); return (
              <tr key={o.id} data-testid={`order-row-${o.id}`}>
                <td><Link href={`/new-sales/orders/${o.id}`}>{o.id}</Link></td><td>{fmtDate(o.created)}</td>
                <td>{m ? `${brandName(m.brand)} ${m.name} (${m.year})` : o.modelId}</td><td>{o.qty}</td>
                <td>{o.kind === 'customer' ? `Customer: ${o.customer ?? ''}` : 'Stock'}</td><td><StatusPill status={o.status} /></td><td className="right">{money(o.total)}</td>
              </tr>); })}</tbody>
          </table>
        )}
        <Pager page={page} pages={pages} onPage={p => update({ page: p })} />
      </div>
    </>
  );
}
