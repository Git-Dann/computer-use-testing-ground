'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore, useCol } from '@/lib/store';
import { useBasket } from '@/lib/basket';
import { money } from '@/lib/rng';
import { DELIVERY_METHODS } from '@/lib/data/partsOrders';
import { validateQty } from '@/lib/data/parts';
import { basketErrors, BasketMeta, DEFAULT_META } from '../_components/basketMeta';
import { Breadcrumb, Field, Notice, useConfirm, EmptyState } from '@/components/ui';
import PartsNav from '../_components/PartsNav';
import { useOrders, RO_TITLE } from '../_components/hooks';

export default function BasketPage() {
  const { user, log } = useStore();
  const b = useBasket();
  const router = useRouter();
  const { orders } = useOrders();
  const [meta, setMeta] = useCol<BasketMeta>('basketMeta', DEFAULT_META);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [lineErr, setLineErr] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  const { confirm, dialog } = useConfirm();
  const ro = !!user?.readOnly;

  const errs = basketErrors(b, meta, orders.map(o => o.dealerRef));
  const dm = DELIVERY_METHODS.find(d => d.id === meta.delivery);
  const carriage = dm?.cost ?? 0;
  const hasPoa = b.lines.some(l => l.part.price == null);
  const hasHaz = b.lines.some(l => l.part.status === 'hazardous');

  function commitQty(partNo: string) {
    const raw = edits[partNo];
    if (raw == null) return;
    const line = b.lines.find(l => l.partNo === partNo)!;
    const e = validateQty(line.part, raw);
    if (e) { setLineErr(m => ({ ...m, [partNo]: e })); return; }
    setLineErr(m => { const n = { ...m }; delete n[partNo]; return n; });
    b.setQty(partNo, Number(raw));
    setEdits(m => { const n = { ...m }; delete n[partNo]; return n; });
    log('basket-qty', { partNo, qty: Number(raw) });
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Basket' }]} />
      <PartsNav active="Parts Ordering" />
      <div className="content" data-testid="basket-page">
        <h1>Parts basket</h1>
        {b.count === 0 ? (
          <EmptyState>Your basket is empty. <Link href="/parts/ordering">Find parts to order</Link>.</EmptyState>
        ) : (
          <>
            <table className="grid basket-table">
              <thead><tr><th>Part No</th><th>Description</th><th>UOM</th><th className="right">Unit price</th><th>Qty</th><th className="right">Line total</th><th></th></tr></thead>
              <tbody>
                {b.lines.map(l => (
                  <tr key={l.partNo} data-testid={`basket-line-${l.partNo}`}>
                    <td><strong>{l.partNo}</strong></td>
                    <td>{l.part.desc}{l.part.desc2 && <div className="small muted">{l.part.desc2}</div>}
                      {l.part.price == null && <div className="row-msg warn">POA — price confirmed on acknowledgement</div>}
                      {l.part.status === 'hazardous' && <div className="row-msg warn">Hazardous — courier only</div>}
                      {l.part.stock === 0 && <div className="row-msg warn">Out of stock — lead time {l.part.leadDays ?? 28} days</div>}
                      {(lineErr[l.partNo] || errs['line-' + l.partNo]) && <div className="row-msg err" role="alert">{lineErr[l.partNo] || errs['line-' + l.partNo]}</div>}
                    </td>
                    <td>{l.part.uom}</td>
                    <td className="right">{money(l.part.price)}</td>
                    <td><input className="qty" aria-label={`Quantity for ${l.partNo}`} disabled={ro} value={edits[l.partNo] ?? String(l.qty)}
                      onChange={e => setEdits(m => ({ ...m, [l.partNo]: e.target.value }))} onBlur={() => commitQty(l.partNo)} onKeyDown={e => { if (e.key === 'Enter') commitQty(l.partNo); }} data-testid={`basket-qty-${l.partNo}`} /></td>
                    <td className="right">{l.part.price == null ? 'POA' : money(l.part.price * l.qty)}</td>
                    <td><button className="link" disabled={ro} title={ro ? RO_TITLE : 'Remove line'} onClick={async () => { if (await confirm(`Remove ${l.partNo} from your basket?`)) { b.remove(l.partNo); log('basket-remove', { partNo: l.partNo }); } }} data-testid={`basket-remove-${l.partNo}`}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
              <div className="row">
                <Link className="btn" href="/parts/ordering">Continue shopping</Link>
                <button className="btn btn-danger" disabled={ro} title={ro ? RO_TITLE : undefined} onClick={async () => { if (await confirm('Remove every line from your basket? This cannot be undone.')) { b.clear(); log('basket-cleared'); } }} data-testid="basket-clear">Clear basket</button>
              </div>
              <div className="small muted">Chassis reference: <strong>{b.basket.chassis ?? 'NONE'}</strong> {b.basket.chassis && <button className="link" onClick={() => b.setChassis(null)}>clear</button>}</div>
            </div>

            <hr />
            <div className="grid2">
              <div className="stack">
                <Field label="Your order reference" htmlFor="dref" required error={touched ? errs.dealerRef : null} hint="Max 20 characters. Must be unique.">
                  <input id="dref" maxLength={30} value={meta.dealerRef} disabled={ro} onChange={e => setMeta(m => ({ ...m, dealerRef: e.target.value }))} onBlur={() => setTouched(true)} data-testid="dealer-ref" />
                </Field>
                <Field label="Delivery method" required error={touched ? errs.delivery : null}>
                  <div role="radiogroup" aria-label="Delivery method">
                    {DELIVERY_METHODS.map(d => (
                      <label key={d.id} className="row" style={{ padding: '3px 0' }}>
                        <input type="radio" name="delivery" value={d.id} disabled={ro} checked={meta.delivery === d.id} onChange={() => { setMeta(m => ({ ...m, delivery: d.id })); setTouched(true); }} data-testid={`delivery-${d.id}`} />
                        {d.label} <span className="muted">({d.cost ? money(d.cost) : 'free'})</span>
                        {hasHaz && !d.courier && d.id !== 'collect' && <span className="pbadge hazardous">not allowed</span>}
                      </label>
                    ))}
                  </div>
                </Field>
                <Field label="Notes for the parts desk" htmlFor="bnotes"><textarea id="bnotes" maxLength={500} value={meta.notes} disabled={ro} onChange={e => setMeta(m => ({ ...m, notes: e.target.value }))} /></Field>
              </div>
              <div>
                <div className="totals" data-testid="basket-totals">
                  <div><span>Subtotal</span><span>{money(b.subtotal)}</span></div>
                  <div><span>Carriage</span><span>{money(carriage)}</span></div>
                  <div><span>VAT (20%)</span><span>{money(Math.round((b.subtotal + carriage) * 0.2 * 100) / 100)}</span></div>
                  <div className="grand"><span>Total</span><span>{money(Math.round((b.subtotal + carriage) * 1.2 * 100) / 100)}</span></div>
                  {hasPoa && <p className="small muted">Total excludes POA lines.</p>}
                </div>
              </div>
            </div>
            {touched && Object.keys(errs).length > 0 && <Notice kind="error">Fix the highlighted problems before checking out.</Notice>}
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 10 }}>
              <button className="btn btn-amber" disabled={ro || Object.keys(errs).length > 0} title={ro ? RO_TITLE : Object.keys(errs).length ? 'Complete the basket details first' : undefined}
                onClick={() => { log('checkout-start'); router.push('/parts/checkout'); }} onMouseEnter={() => setTouched(true)} data-testid="checkout-btn">Proceed to checkout</button>
            </div>
          </>
        )}
      </div>
      {dialog}
    </>
  );
}
