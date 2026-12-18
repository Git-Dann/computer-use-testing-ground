'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { useBasket } from '@/lib/basket';
import { simulate } from '@/lib/lab';
import { money, fmtDate } from '@/lib/rng';
import { partByNo } from '@/lib/data/parts';
import { DELIVERY_METHODS, orderTotal } from '@/lib/data/partsOrders';
import { Breadcrumb, Field, Modal, Notice, StatusPill } from '@/components/ui';
import PartsNav from '../../_components/PartsNav';
import { useOrders, RO_TITLE } from '../../_components/hooks';

const QUERY_TYPES = ['Item missing', 'Item damaged', 'Wrong item received', 'Delivery delay', 'Pricing query', 'Other'];

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, log, showServerError } = useStore();
  const { orders, allOrders, patch } = useOrders();
  const basket = useBasket();
  const router = useRouter();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [queryOpen, setQueryOpen] = useState(false);
  const [qType, setQType] = useState('');
  const [qText, setQText] = useState('');
  const [qErr, setQErr] = useState<Record<string, string>>({});
  const [flash, setFlash] = useState<string | null>(null);
  const ro = !!user?.readOnly;
  const key = decodeURIComponent(id).toUpperCase();
  const o = orders.find(x => x.id.toUpperCase() === key);
  const otherDealer = !o && allOrders.some(x => x.id.toUpperCase() === key);

  if (!o) return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Parts Order Tracking', href: '/parts/tracking' }, { label: id }]} />
      <div className="content" data-testid="order-not-found">
        <Notice kind="error">{otherDealer ? `Order ${id} belongs to a different dealer site and cannot be viewed here.` : `Order ${id} could not be found.`}</Notice>
        <Link href="/parts/tracking">Back to order tracking</Link>
      </div>
    </>
  );
  const order = o;
  const now = () => new Date().toISOString();

  async function doCancel() {
    if (!cancelReason) return;
    try { await simulate(() => null); } catch (e) { showServerError(e); return; }
    patch(order.id, ov => ({ ...ov, status: 'Cancelled', events: [...(ov.events ?? []), { at: now(), text: `Cancelled by ${user?.name}: ${cancelReason}` }] }));
    log('order-cancelled', { id: order.id, reason: cancelReason });
    setCancelOpen(false); setFlash('Order cancelled.');
  }

  async function doQuery() {
    const e: Record<string, string> = {};
    if (!qType) e.type = 'Choose a query type.';
    if (qText.trim().length < 10) e.text = 'Describe the problem (at least 10 characters).';
    setQErr(e); if (Object.keys(e).length) return;
    try { await simulate(() => null); } catch (err) { showServerError(err); return; }
    patch(order.id, ov => ({ ...ov, queries: [...(ov.queries ?? []), { at: now(), text: `${qType}: ${qText.trim()}` }] }));
    log('order-query', { id: order.id, type: qType });
    setQueryOpen(false); setQType(''); setQText(''); setFlash('Query raised. The parts desk will reply within 1 working day.');
  }

  function reorder() {
    const skipped: string[] = [];
    order.lines.forEach(l => {
      const p = partByNo(l.partNo);
      if (!p || p.status === 'discontinued' || p.status === 'superseded') { skipped.push(l.partNo); return; }
      basket.add(l.partNo, l.qty);
    });
    log('order-reorder', { id: order.id, skipped });
    router.push('/parts/basket' + (skipped.length ? `?skipped=${skipped.join(',')}` : ''));
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Parts Order Tracking', href: '/parts/tracking' }, { label: order.id }]} />
      <PartsNav active="Parts Order Tracking" />
      <div className="content" data-testid="order-detail">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Order {order.id} <StatusPill status={order.status} /></h1>
          <div className="row noprint">
            <button className="btn" disabled={ro || order.status !== 'Processing'} title={ro ? RO_TITLE : order.status !== 'Processing' ? 'Only orders still Processing can be cancelled' : 'Cancel order'} onClick={() => setCancelOpen(true)} data-testid="order-cancel">Cancel order</button>
            <button className="btn" disabled={ro} title={ro ? RO_TITLE : undefined} onClick={() => setQueryOpen(true)} data-testid="order-query">Raise a query</button>
            <button className="btn btn-primary" disabled={ro} title={ro ? RO_TITLE : undefined} onClick={reorder} data-testid="order-reorder">Reorder</button>
            <button className="btn" onClick={() => window.print()}>Print</button>
          </div>
        </div>
        {flash && <Notice kind="success">{flash}</Notice>}
        <dl className="kv">
          <dt>Your reference</dt><dd>{order.dealerRef}</dd>
          <dt>Order date</dt><dd>{fmtDate(order.createdAt)}</dd>
          <dt>Chassis</dt><dd>{order.chassis ?? 'None'}</dd>
          <dt>Delivery</dt><dd>{DELIVERY_METHODS.find(d => d.id === order.delivery)?.label}</dd>
          <dt>Deliver to</dt><dd>{[order.address.name, order.address.line1, order.address.town, order.address.postcode].filter(Boolean).join(', ')}</dd>
          <dt>Carrier</dt><dd>{order.carrier ? <>{order.carrier} — <code>{order.tracking}</code></> : 'Not yet despatched'}</dd>
        </dl>
        <h3>Lines</h3>
        <table className="grid">
          <thead><tr><th>Part No</th><th>Description</th><th className="right">Qty</th><th className="right">Unit</th><th className="right">Total</th><th>Line status</th></tr></thead>
          <tbody>{order.lines.map((l, i) => <tr key={i}><td>{l.partNo}</td><td>{l.desc}</td><td className="right">{l.qty}</td><td className="right">{money(l.price)}</td><td className="right">{l.price == null ? 'POA' : money(l.price * l.qty)}</td><td><StatusPill status={order.status === 'Cancelled' ? 'Cancelled' : l.status} /></td></tr>)}</tbody>
          <tfoot><tr><td colSpan={4} className="right"><strong>Goods total</strong></td><td className="right"><strong>{money(orderTotal(order))}</strong></td><td /></tr></tfoot>
        </table>
        <div className="grid2" style={{ marginTop: 14 }}>
          <div><h3>Order history</h3><ul className="timeline" data-testid="order-timeline">{order.events.map((e, i) => <li key={i}><div className="small muted">{e.at.replace('T', ' ').slice(0, 16)}</div>{e.text}</li>)}</ul></div>
          <div><h3>Queries</h3>{order.queries.length ? <ul className="timeline">{order.queries.map((q, i) => <li key={i}><div className="small muted">{q.at.replace('T', ' ').slice(0, 16)}</div>{q.text}</li>)}</ul> : <p className="muted">No queries raised.</p>}</div>
        </div>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title={`Cancel order ${order.id}?`} testId="cancel-modal"
        footer={<><button className="btn" onClick={() => setCancelOpen(false)}>Keep order</button><button className="btn btn-danger" disabled={!cancelReason} onClick={doCancel} data-testid="cancel-confirm">Cancel order</button></>}>
        <p>Cancelling cannot be undone. Lines already allocated will be returned to stock.</p>
        <Field label="Reason" htmlFor="c-reason" required>
          <select id="c-reason" value={cancelReason} onChange={e => setCancelReason(e.target.value)} data-testid="cancel-reason"><option value="">Select…</option><option>Ordered in error</option><option>Duplicate order</option><option>Customer cancelled</option><option>Sourced elsewhere</option></select>
        </Field>
      </Modal>

      <Modal open={queryOpen} onClose={() => setQueryOpen(false)} title={`Raise a query on ${order.id}`} testId="query-modal"
        footer={<><button className="btn" onClick={() => setQueryOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={doQuery} data-testid="query-submit">Submit query</button></>}>
        <div className="stack">
          <Field label="Query type" htmlFor="q-type" required error={qErr.type}><select id="q-type" value={qType} onChange={e => setQType(e.target.value)} data-testid="query-type"><option value="">Select…</option>{QUERY_TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Details" htmlFor="q-text" required error={qErr.text}><textarea id="q-text" maxLength={1000} value={qText} onChange={e => setQText(e.target.value)} data-testid="query-text" /></Field>
        </div>
      </Modal>
    </>
  );
}
