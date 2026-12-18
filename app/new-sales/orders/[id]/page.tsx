'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useStore, useCol } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { CHANGEABLE, OPTIONS, ProductOrder, ORDER_STATUSES } from '@/lib/data/sales';
import { modelById, brandName } from '@/lib/data/catalog';
import { money, fmtDate, SANDBOX_TODAY } from '@/lib/rng';
import { Breadcrumb, StatusPill, Notice, Field, useConfirm, Spinner } from '@/components/ui';
import { useAllOrders } from '../../useOrders';

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, log, showServerError } = useStore();
  const all = useAllOrders();
  const [, setPatches] = useCol<Record<string, Partial<ProductOrder>>>('productOrderPatches', {});
  const { confirm, dialog } = useConfirm();
  const [cr, setCr] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const o = all.find(x => x.id === id);
  if (!o) return <div className="content"><Notice kind="error">Order {id} was not found.</Notice><Link href="/new-sales/orders">Back to orders</Link></div>;
  const m = modelById(o.modelId);
  const changeable = CHANGEABLE.includes(o.status);
  const oid = o.id;
  const patch = (p: Partial<ProductOrder>) => setPatches(x => ({ ...x, [oid]: { ...(x[oid] ?? {}), ...p } }));
  const stepIdx = ORDER_STATUSES.indexOf(o.status);

  async function sendChange() {
    setErr(null);
    if (!changeable) { setErr('Changes can only be requested before the order is scheduled.'); return; }
    if (cr.trim().length < 10) { setErr('Describe the change in at least 10 characters.'); return; }
    setBusy(true);
    try {
      await simulate(() => null);
      patch({ changeRequest: cr.trim(), history: [...o!.history, { date: SANDBOX_TODAY, text: `Change requested: ${cr.trim()}` }] });
      log('product-order-change-request', { id: o!.id, text: cr.trim() });
      setMsg('Change request sent to the sales office.'); setCr('');
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  }
  async function cancel() {
    if (!changeable) return;
    if (!(await confirm(`Cancel order ${o!.id}? This cannot be undone.`))) return;
    patch({ status: 'Cancelled', history: [...o!.history, { date: SANDBOX_TODAY, text: `Cancelled by ${user?.name}` }] });
    log('product-order-cancelled', { id: o!.id });
    setMsg(`Order ${o!.id} cancelled.`);
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'New Sales', href: '/new-sales' }, { label: 'My orders', href: '/new-sales/orders' }, { label: o.id }]} />
      <div className="content" data-testid="order-detail">
        <h1>Order {o.id} <StatusPill status={o.status} /></h1>
        {msg && <Notice kind="success">{msg}</Notice>}
        {o.status !== 'Cancelled' && <ol className="steps">{ORDER_STATUSES.filter(s => s !== 'Cancelled').map((s, i) => <li key={s} className={i === stepIdx ? 'on' : i < stepIdx ? 'done' : ''}>{s}</li>)}</ol>}
        <div className="grid2">
          <dl className="kv">
            <dt>Vehicle</dt><dd>{m ? `${brandName(m.brand)} ${m.name} (${m.year})` : o.modelId}</dd>
            <dt>Colour</dt><dd>{o.colour}</dd><dt>Upholstery</dt><dd>{o.upholstery}</dd>
            <dt>Options</dt><dd>{o.options.length ? o.options.map(x => OPTIONS.find(y => y.id === x)?.label ?? x).join(', ') : 'None'}</dd>
            <dt>Quantity</dt><dd>{o.qty}</dd><dt>Build week</dt><dd>{o.buildWeek}</dd>
          </dl>
          <dl className="kv">
            <dt>Placed</dt><dd>{fmtDate(o.created)}</dd>
            <dt>Order type</dt><dd>{o.kind === 'customer' ? `Customer (${o.customer})` : 'Stock'}</dd>
            <dt>Reference</dt><dd>{o.customerRef ?? '—'}</dd>
            <dt>Total inc. VAT</dt><dd>{money(o.total)}</dd>
            <dt>Change request</dt><dd>{o.changeRequest ?? '—'}</dd>
          </dl>
        </div>
        <h3>History</h3>
        <ul>{o.history.map((h, i) => <li key={i}>{fmtDate(h.date)} — {h.text}</li>)}</ul>
        <h3>Request a change</h3>
        {!changeable && <Notice kind="warn">This order is {o.status.toLowerCase()}. Changes and cancellation are only possible while the order is Ordered or Confirmed.</Notice>}
        {err && <Notice kind="error">{err}</Notice>}
        <Field label="Describe the change" htmlFor="cr"><textarea id="cr" value={cr} onChange={e => setCr(e.target.value)} disabled={!changeable || user?.readOnly} placeholder="Describe the change you need" data-testid="change-request" /></Field>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn btn-primary" disabled={!changeable || busy || user?.readOnly} onClick={sendChange} data-testid="send-change">{busy && <Spinner inline />} Send change request</button>
          <button className="btn btn-danger" disabled={!changeable || user?.readOnly} onClick={cancel} data-testid="cancel-order">Cancel order</button>
        </div>
      </div>
      {dialog}
    </>
  );
}
