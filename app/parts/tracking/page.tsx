'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { money, fmtDate } from '@/lib/rng';
import { ORDER_STATUSES, orderTotal, PartsOrder } from '@/lib/data/partsOrders';
import { Breadcrumb, Field, Pager, StatusPill, EmptyState, Spinner, Notice } from '@/components/ui';
import PartsNav from '../_components/PartsNav';
import { useOrders } from '../_components/hooks';

type SortKey = 'id' | 'dealerRef' | 'createdAt' | 'status' | 'lines' | 'total';
const PAGE = 15;
const EMPTY = { status: '', from: '', to: '', text: '' };

export default function Tracking() {
  const { log, showServerError } = useStore();
  const { orders } = useOrders();
  const [f, setF] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'createdAt', dir: -1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [dateErr, setDateErr] = useState('');

  const rows = useMemo(() => {
    const t = applied.text.trim().toLowerCase();
    const list = orders.filter(o => (!applied.status || o.status === applied.status)
      && (!applied.from || o.createdAt >= applied.from) && (!applied.to || o.createdAt <= applied.to)
      && (!t || o.id.toLowerCase().includes(t) || o.dealerRef.toLowerCase().includes(t) || (o.tracking ?? '').toLowerCase().includes(t) || o.lines.some(l => l.partNo.toLowerCase().includes(t) || l.desc.toLowerCase().includes(t))));
    const val = (o: PartsOrder): string | number => sort.k === 'lines' ? o.lines.length : sort.k === 'total' ? orderTotal(o) : o[sort.k];
    return [...list].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir);
  }, [orders, applied, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice((page - 1) * PAGE, page * PAGE);

  async function apply(e?: React.FormEvent) {
    e?.preventDefault();
    if (f.from && f.to && f.from > f.to) { setDateErr('The "from" date must be on or before the "to" date.'); return; }
    setDateErr(''); setLoading(true);
    try { await simulate(() => null); setApplied(f); setPage(1); log('orders-filter', f); }
    catch (err) { showServerError(err); } finally { setLoading(false); }
  }

  function exportCsv() {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const out = [['Order', 'Reference', 'Date', 'Status', 'Lines', 'Goods total', 'Carrier', 'Tracking'].join(',')]
      .concat(rows.map(o => [o.id, o.dealerRef, o.createdAt, o.status, o.lines.length, orderTotal(o).toFixed(2), o.carrier ?? '', o.tracking ?? ''].map(esc).join(',')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([out.join('\n')], { type: 'text/csv' }));
    a.download = `parts-orders-${applied.status || 'all'}.csv`; a.click();
    log('orders-exported', { count: rows.length, status: applied.status || 'all', filters: applied });
  }

  const th = (k: SortKey, label: string) => (
    <th aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="sort" onClick={() => setSort(s => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : 1 }))}>{label}{sort.k === k ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button>
    </th>
  );

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Parts Order Tracking' }]} />
      <PartsNav active="Parts Order Tracking" />
      <div className="content" data-testid="tracking-page" style={{ position: 'relative' }}>
        {loading && <div className="overlay-spin"><Spinner label="Loading orders…" /></div>}
        <h1>Parts order tracking</h1>
        <form className="filters" onSubmit={apply}>
          <Field label="Status" htmlFor="t-status"><select id="t-status" value={f.status} onChange={e => setF({ ...f, status: e.target.value })} data-testid="status-filter"><option value="">All statuses</option>{ORDER_STATUSES.map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="From" htmlFor="t-from"><input id="t-from" type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} data-testid="date-from" /></Field>
          <Field label="To" htmlFor="t-to"><input id="t-to" type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} data-testid="date-to" /></Field>
          <Field label="Order / reference / part no / tracking" htmlFor="t-text"><input id="t-text" type="search" value={f.text} onChange={e => setF({ ...f, text: e.target.value })} data-testid="order-search" /></Field>
          <button className="btn btn-primary" type="submit" data-testid="orders-apply">Search</button>
          <button className="btn" type="button" onClick={() => { setF(EMPTY); setApplied(EMPTY); setPage(1); }}>Clear</button>
          <button className="btn" type="button" onClick={exportCsv} disabled={!rows.length} data-testid="orders-export">Export CSV</button>
        </form>
        {dateErr && <Notice kind="error">{dateErr}</Notice>}
        {rows.length === 0 ? <EmptyState>No orders match these filters.</EmptyState> : (
          <>
            <table className="grid" data-testid="orders-table">
              <thead><tr>{th('id', 'Order')}{th('dealerRef', 'Your ref')}{th('createdAt', 'Date')}{th('status', 'Status')}{th('lines', 'Lines')}{th('total', 'Goods total')}<th>Tracking</th></tr></thead>
              <tbody>{view.map(o => (
                <tr key={o.id} data-testid={`order-row-${o.id}`}>
                  <td><Link href={`/parts/tracking/${o.id}`}>{o.id}</Link>{o.source === 'user' && <span className="pbadge" style={{ background: '#e3f2fd', color: '#0d47a1' }}>new</span>}</td>
                  <td>{o.dealerRef}</td><td className="nowrap">{fmtDate(o.createdAt)}</td><td><StatusPill status={o.status} /></td>
                  <td>{o.lines.length}</td><td className="right">{money(orderTotal(o))}</td><td className="small">{o.tracking ?? '—'}</td>
                </tr>))}
              </tbody>
            </table>
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
              <Pager page={page} pages={pages} onPage={setPage} maxShown={10} />
              <span className="small muted">{rows.length} order(s)</span>
            </div>
          </>
        )}
      </div>
    </>
  );
}
