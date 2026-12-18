'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useStore, useCol } from '@/lib/store';
import { useBasket } from '@/lib/basket';
import { simulate } from '@/lib/lab';
import { money, SANDBOX_TODAY } from '@/lib/rng';
import { DELIVERY_METHODS, PartsOrder, Address, orderTotal } from '@/lib/data/partsOrders';
import { Breadcrumb, Field, Notice, Spinner } from '@/components/ui';
import PartsNav from '../_components/PartsNav';
import { useOrders, RO_TITLE } from '../_components/hooks';
import { basketErrors, BasketMeta, DEFAULT_META } from '../_components/basketMeta';

const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i;

export default function Checkout() {
  const { user, dealer, log, showServerError } = useStore();
  const b = useBasket();
  const { orders, setUserOrders } = useOrders();
  const [meta, setMeta] = useCol<BasketMeta>('basketMeta', DEFAULT_META);
  const [step, setStep] = useState(1);
  const [addrMode, setAddrMode] = useState<'dealer' | 'alt'>('dealer');
  const [alt, setAlt] = useState<Address>({ name: '', line1: '', line2: '', town: '', postcode: '' });
  const [altErr, setAltErr] = useState<Record<string, string>>({});
  const [terms, setTerms] = useState(false);
  const [termsErr, setTermsErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<PartsOrder | null>(null);
  const submitting = useRef(false);
  const ro = !!user?.readOnly;

  const dealerAddr: Address = { name: dealer?.name ?? 'Dealer', line1: 'Parts Department', town: dealer?.town ?? '', postcode: dealer?.postcode ?? '' };
  const errs = basketErrors(b, meta, orders.map(o => o.dealerRef));
  const dm = DELIVERY_METHODS.find(d => d.id === meta.delivery);
  const carriage = dm?.cost ?? 0;
  const address = addrMode === 'dealer' ? dealerAddr : alt;

  if (placed) {
    return (
      <>
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Order confirmation' }]} />
        <div className="content" data-testid="order-confirmation">
          <Notice kind="success">Thank you. Your order <strong data-testid="order-id">{placed.id}</strong> has been received.</Notice>
          <dl className="kv">
            <dt>Order number</dt><dd>{placed.id}</dd>
            <dt>Your reference</dt><dd>{placed.dealerRef}</dd>
            <dt>Delivery</dt><dd>{DELIVERY_METHODS.find(d => d.id === placed.delivery)?.label}</dd>
            <dt>Deliver to</dt><dd>{[placed.address.name, placed.address.line1, placed.address.line2, placed.address.town, placed.address.postcode].filter(Boolean).join(', ')}</dd>
            <dt>Goods total</dt><dd>{money(orderTotal(placed))} + VAT</dd>
          </dl>
          <div className="row noprint" style={{ marginTop: 14 }}>
            <button className="btn" onClick={() => { log('order-print', { id: placed.id }); window.print(); }} data-testid="print-btn">Print confirmation</button>
            <Link className="btn btn-primary" href={`/parts/tracking/${placed.id}`}>Track this order</Link>
            <Link className="btn" href="/parts/ordering">Order more parts</Link>
          </div>
        </div>
      </>
    );
  }

  if (errs.basket || errs.dealerRef || errs.delivery || Object.keys(errs).some(k => k.startsWith('line-'))) {
    return (
      <>
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Checkout' }]} />
        <PartsNav active="Parts Ordering" />
        <div className="content" data-testid="checkout-blocked">
          <h1>Checkout</h1>
          <Notice kind="error">You can’t check out yet:<ul>{Object.values(errs).map(e => <li key={e}>{e}</li>)}</ul></Notice>
          <Link className="btn" href="/parts/basket">Return to basket</Link>
        </div>
      </>
    );
  }

  function validateAddress() {
    if (addrMode === 'dealer') return true;
    const e: Record<string, string> = {};
    if (!alt.name.trim()) e.name = 'Enter a contact name.';
    if (!alt.line1.trim()) e.line1 = 'Enter the first line of the address.';
    if (!alt.town.trim()) e.town = 'Enter a town.';
    if (!alt.postcode.trim()) e.postcode = 'Enter a postcode.';
    else if (!UK_POSTCODE.test(alt.postcode.trim())) e.postcode = 'Enter a valid UK postcode, e.g. YO99 1AA.';
    else if (/^(BT|JE|GY|IM)/i.test(alt.postcode.trim()) && meta.delivery === 'next-day') e.postcode = 'Next-day delivery is not available to Northern Ireland, the Channel Islands or the Isle of Man.';
    setAltErr(e);
    return Object.keys(e).length === 0;
  }

  async function place() {
    if (ro || submitting.current) { log('order-duplicate-blocked'); return; }
    if (!terms) { setTermsErr(true); return; }
    submitting.current = true; setBusy(true);
    try {
      const order = await simulate((): PartsOrder => ({
        id: `PO-${Math.floor(90000 + Math.random() * 9999)}`,
        dealer: dealer?.code ?? '10HARBR', dealerRef: meta.dealerRef.trim(), createdAt: SANDBOX_TODAY, status: 'Processing',
        chassis: b.basket.chassis, delivery: meta.delivery as PartsOrder['delivery'], address,
        lines: b.lines.map(l => ({ partNo: l.partNo, desc: l.part.desc, qty: l.qty, price: l.part.price, status: 'Allocated' })),
        events: [{ at: new Date().toISOString(), text: 'Order received via Dealer Hub' }], queries: [], source: 'user', placedBy: user?.username,
      }), { extraMs: 600 });
      setUserOrders(os => [order, ...os]);
      log('order-placed', { id: order.id, dealerRef: order.dealerRef, lines: order.lines.length, delivery: order.delivery, total: orderTotal(order) });
      b.clear();
      setMeta(() => DEFAULT_META);
      setPlaced(order);
    } catch (e) {
      showServerError(e);
      submitting.current = false;
    } finally { setBusy(false); }
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Basket', href: '/parts/basket' }, { label: 'Checkout' }]} />
      <PartsNav active="Parts Ordering" />
      <div className="content" data-testid="checkout">
        <h1>Checkout</h1>
        <ol className="steps">
          {['Delivery address', 'Review', 'Confirm'].map((s, i) => <li key={s} className={step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}>{s}</li>)}
        </ol>

        {step === 1 && (
          <div className="stack" data-testid="step-address">
            <label className="row"><input type="radio" name="addr" checked={addrMode === 'dealer'} onChange={() => setAddrMode('dealer')} data-testid="addr-dealer" /> Deliver to dealer address: <strong>{dealerAddr.name}, {dealerAddr.town}, {dealerAddr.postcode}</strong></label>
            <label className="row"><input type="radio" name="addr" checked={addrMode === 'alt'} onChange={() => setAddrMode('alt')} data-testid="addr-alt" /> Deliver to an alternative address</label>
            {addrMode === 'alt' && (
              <div className="grid2" style={{ maxWidth: 640 }}>
                <Field label="Contact name" htmlFor="a-name" required error={altErr.name}><input id="a-name" value={alt.name} onChange={e => setAlt({ ...alt, name: e.target.value })} /></Field>
                <Field label="Address line 1" htmlFor="a-l1" required error={altErr.line1}><input id="a-l1" value={alt.line1} onChange={e => setAlt({ ...alt, line1: e.target.value })} /></Field>
                <Field label="Address line 2" htmlFor="a-l2"><input id="a-l2" value={alt.line2} onChange={e => setAlt({ ...alt, line2: e.target.value })} /></Field>
                <Field label="Town" htmlFor="a-town" required error={altErr.town}><input id="a-town" value={alt.town} onChange={e => setAlt({ ...alt, town: e.target.value })} /></Field>
                <Field label="Postcode" htmlFor="a-pc" required error={altErr.postcode}><input id="a-pc" value={alt.postcode} onChange={e => setAlt({ ...alt, postcode: e.target.value.toUpperCase() })} data-testid="alt-postcode" /></Field>
              </div>
            )}
            <div className="row"><Link className="btn" href="/parts/basket">Back to basket</Link><button className="btn btn-primary" onClick={() => { if (validateAddress()) { setStep(2); log('checkout-step', { step: 2 }); } }} data-testid="to-review">Continue</button></div>
          </div>
        )}

        {step === 2 && (
          <div data-testid="step-review">
            <dl className="kv">
              <dt>Your reference</dt><dd>{meta.dealerRef}</dd>
              <dt>Chassis</dt><dd>{b.basket.chassis ?? 'None'}</dd>
              <dt>Delivery</dt><dd>{dm?.label}</dd>
              <dt>Deliver to</dt><dd>{[address.name, address.line1, address.line2, address.town, address.postcode].filter(Boolean).join(', ')}</dd>
            </dl>
            <table className="grid" style={{ marginTop: 12 }}>
              <thead><tr><th>Part No</th><th>Description</th><th className="right">Qty</th><th className="right">Unit</th><th className="right">Total</th></tr></thead>
              <tbody>{b.lines.map(l => <tr key={l.partNo}><td>{l.partNo}</td><td>{l.part.desc}</td><td className="right">{l.qty}</td><td className="right">{money(l.part.price)}</td><td className="right">{l.part.price == null ? 'POA' : money(l.part.price * l.qty)}</td></tr>)}</tbody>
            </table>
            <div className="totals" style={{ marginTop: 10 }}>
              <div><span>Subtotal</span><span>{money(b.subtotal)}</span></div>
              <div><span>Carriage</span><span>{money(carriage)}</span></div>
              <div className="grand"><span>Total inc VAT</span><span>{money(Math.round((b.subtotal + carriage) * 1.2 * 100) / 100)}</span></div>
            </div>
            <div className="row"><button className="btn" onClick={() => setStep(1)}>Back</button><button className="btn btn-primary" onClick={() => { setStep(3); log('checkout-step', { step: 3 }); }} data-testid="to-confirm">Continue</button></div>
          </div>
        )}

        {step === 3 && (
          <div className="stack" data-testid="step-confirm">
            <p>By placing this order you agree to the Waymark parts terms of supply. Orders for out-of-stock lines are held until stock arrives; restricted lines are checked against your accreditation.</p>
            <label className="row"><input type="checkbox" checked={terms} onChange={e => { setTerms(e.target.checked); setTermsErr(false); }} data-testid="terms" /> I accept the parts terms of supply</label>
            {termsErr && <div className="row-msg err" role="alert">You must accept the terms of supply.</div>}
            <div className="row">
              <button className="btn" onClick={() => setStep(2)} disabled={busy}>Back</button>
              <button className="btn btn-amber" onClick={place} disabled={busy || ro} title={ro ? RO_TITLE : undefined} data-testid="place-order">{busy ? <Spinner inline label="Placing order" /> : null} Place order</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
