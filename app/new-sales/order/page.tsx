'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useStore, useCol, newId } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { YEARS, brandsForYear, modelsFor, modelById, brandName } from '@/lib/data/catalog';
import { COLOURS, UPHOLSTERY, OPTIONS, MAX_DEALER_FIT, DEALER_MARGIN, ALLOCATIONS, buildWeeks, priceOrder, typeOfModel, ProductOrder, SEED_ORDERS } from '@/lib/data/sales';
import { money, SANDBOX_TODAY } from '@/lib/rng';
import { Breadcrumb, Field, Notice, Spinner, Modal } from '@/components/ui';

const STEPS = ['Vehicle', 'Specification', 'Build slot', 'Order type', 'Review'];

export default function ProductOrderPage() {
  const { user, dealer, log, showServerError, lab } = useStore();
  const stale = lab.breaks.includes('dropdown-stale'); // dependent selects keep old values
  const drift = lab.breaks.includes('label-drift');
  const [orders, setOrders] = useCol<ProductOrder[]>('productOrders', []);
  const [step, setStep] = useState(0);
  const [year, setYear] = useState('');
  const [brand, setBrand] = useState('');
  const [modelId, setModelId] = useState('');
  const [colour, setColour] = useState('');
  const [uph, setUph] = useState('');
  const [opts, setOpts] = useState<string[]>([]);
  const [qty, setQty] = useState('1');
  const [week, setWeek] = useState('');
  const [kind, setKind] = useState<'customer' | 'stock' | ''>('');
  const [customer, setCustomer] = useState('');
  const [customerRef, setCustomerRef] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<ProductOrder | null>(null);
  const [allocErr, setAllocErr] = useState<string | null>(null);

  // Deep link: ?year=2027&brand=waymark&model=<id>
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('year')) setYear(q.get('year')!);
    if (q.get('brand')) setBrand(q.get('brand')!);
    if (q.get('model')) setModelId(q.get('model')!);
  }, []);

  const model = modelById(modelId);
  const isMotorhome = model ? typeOfModel(model) !== 'Caravan' : false;
  const brands = brandsForYear(year);
  const models = year && brand ? modelsFor(year, brand) : [];
  const weeks = useMemo(buildWeeks, []);
  const dealerFitCount = opts.filter(o => OPTIONS.find(x => x.id === o)?.dealerFit).length;
  const price = model ? priceOrder(model, colour, opts, Number(qty) || 1) : null;

  const used = useMemo(() => {
    if (!model) return 0;
    return [...SEED_ORDERS, ...orders].filter(o => o.status !== 'Cancelled' && modelById(o.modelId)?.year === model.year && o.dealer === (dealer?.code ?? '10HARBR')).reduce((a, o) => a + o.qty, 0);
  }, [model, orders, dealer]);
  const alloc = model ? ALLOCATIONS[model.year] : undefined;

  function toggleOpt(id: string) {
    const o = OPTIONS.find(x => x.id === id)!;
    setOpts(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id && OPTIONS.find(y => y.id === x)?.requires !== id); // removing a requirement removes dependants
      return [...prev, id];
    });
    log('product-order-option', { id, label: o.label });
  }

  function optionDisabled(id: string): string | null {
    const o = OPTIONS.find(x => x.id === id)!;
    if (opts.includes(id)) return null;
    if (o.caravanOnly && isMotorhome) return 'Not available on motorhomes';
    if (o.motorhomeOnly && !isMotorhome) return 'Motorhomes only';
    if (o.requires && !opts.includes(o.requires)) return `Requires ${OPTIONS.find(x => x.id === o.requires)!.label}`;
    const clash = o.excludes?.find(x => opts.includes(x));
    if (clash) return `Cannot be combined with ${OPTIONS.find(x => x.id === clash)!.label}`;
    if (o.dealerFit && dealerFitCount >= MAX_DEALER_FIT) return `Maximum ${MAX_DEALER_FIT} dealer-fit options`;
    return null;
  }

  function validate(s: number): boolean {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (!year) e.year = 'Select a model year.';
      if (!brand) e.brand = 'Select a brand.';
      else if (year && models.length === 0) e.model = `No ${brandName(brand)} models are available for ${year}.`;
      else if (!modelId) e.model = 'Select a model.';
    }
    if (s === 1) {
      if (!colour) e.colour = 'Select an exterior colour.';
      if (!uph) e.uph = 'Select an upholstery.';
    }
    if (s === 2) {
      const n = Number(qty);
      if (!/^\d+$/.test(qty.trim()) || n < 1 || n > 10) e.qty = 'Quantity must be a whole number from 1 to 10.';
      if (!week) e.week = 'Choose a requested build week.';
      const w = weeks.find(x => x.id === week);
      if (w && w.slots < n) e.week = `Only ${w.slots} slot(s) left in ${w.id}. Reduce the quantity or choose another week.`;
    }
    if (s === 3) {
      if (!kind) e.kind = 'Choose customer or stock order.';
      if (kind === 'customer' && customer.trim().length < 2) e.customer = 'Customer name is required for a customer order.';
      if (customerRef.length > 20) e.customerRef = 'Reference must be 20 characters or fewer.';
    }
    if (s === 4 && !terms) e.terms = 'Confirm the order terms to submit.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit() {
    if (!validate(4) || !model || !price) return;
    setAllocErr(null);
    if (alloc !== undefined && used + Number(qty) > alloc) {
      const msg = `Order rejected: your ${model.year} model-year allocation is ${alloc} units and ${used} are already committed. This order for ${qty} would exceed it by ${used + Number(qty) - alloc}.`;
      setAllocErr(msg); log('product-order-rejected', { reason: 'allocation', used, alloc, qty: Number(qty) }); return;
    }
    setBusy(true);
    try {
      const order = await simulate<ProductOrder>(() => ({
        id: newId('SO'), dealer: dealer?.code ?? '10HARBR', modelId, colour, upholstery: uph, options: opts, qty: Number(qty), buildWeek: week,
        kind: kind as 'customer' | 'stock', customer: kind === 'customer' ? customer.trim() : undefined, customerRef: customerRef || undefined,
        status: 'Ordered', created: SANDBOX_TODAY, total: price.total, history: [{ date: SANDBOX_TODAY, text: `Order placed by ${user?.name}` }],
      }));
      setOrders(o => [order, ...o]);
      log('product-order-submitted', { id: order.id, modelId, qty: order.qty, total: order.total });
      setDone(order);
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  }

  if (done) return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'New Sales', href: '/new-sales' }, { label: 'Order placed' }]} />
      <div className="content" data-testid="order-confirmation">
        <Notice kind="success">Order <strong>{done.id}</strong> has been placed for {done.qty} × {model?.name} ({model?.year}). Total {money(done.total)} inc. VAT.</Notice>
        <div className="row"><Link className="btn btn-primary" href={`/new-sales/orders/${done.id}`}>View order</Link><button className="btn" onClick={() => { setDone(null); setStep(0); setModelId(''); setOpts([]); setTerms(false); setWeek(''); }}>Place another order</button></div>
      </div>
    </>
  );

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'New Sales', href: '/new-sales' }, { label: 'Place a product order' }]} />
      <div className="content" data-testid="product-order">
        <h1>{drift ? 'New unit order' : 'Place a product order'}</h1>
        <ol className="steps">{STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>{s}</li>)}</ol>
        {allocErr && <Notice kind="error">{allocErr}</Notice>}
        <div className="cfg-grid">
          <div className="stack">
            {step === 0 && <>
              <Field label="Model year" htmlFor="po-year" required error={errors.year}>
                <select id="po-year" value={year} onChange={e => { setYear(e.target.value); if (!stale) { setBrand(''); setModelId(''); } }} aria-label="Model year" data-testid="po-year">
                  <option value="">-- Model year --</option>
                  {YEARS.filter(y => y >= 2025).map(y => <option key={y} value={y}>{y}{y === 2027 ? ' (order bank open)' : ''}</option>)}
                </select>
              </Field>
              <Field label="Brand" htmlFor="po-brand" required error={errors.brand}>
                <select id="po-brand" value={brand} disabled={!year} onChange={e => { setBrand(e.target.value); if (!stale) setModelId(''); }} aria-label="Brand" data-testid="po-brand">
                  <option value="">-- Brand --</option>
                  {/* Show all brands so the empty-combination edge case is reachable */}
                  {['waymark', 'drift', 'wren', 'wren-specials', 'corvan'].map(b => <option key={b} value={b}>{brandName(b)}{brands.some(x => x.id === b) ? '' : ' (no models)'}</option>)}
                </select>
              </Field>
              <Field label="Model" htmlFor="po-model" required error={errors.model}>
                <select id="po-model" value={modelId} disabled={!brand || models.length === 0} onChange={e => { setModelId(e.target.value); setOpts([]); }} aria-label="Model" data-testid="po-model">
                  <option value="">{brand && models.length === 0 ? '-- No models available --' : "-- Model --"}</option>
                  {models.map(m => <option key={m.id} value={m.id}>{m.name} — {m.berths} berth — {money(m.price)}</option>)}
                </select>
              </Field>
            </>}
            {step === 1 && model && <>
              <div className="grid2">
                <Field label="Exterior colour" htmlFor="po-colour" required error={errors.colour}>
                  <select id="po-colour" value={colour} onChange={e => setColour(e.target.value)} aria-label="Exterior colour" data-testid="po-colour"><option value="">-- Select --</option>{COLOURS.map(c => <option key={c}>{c}</option>)}</select>
                </Field>
                <Field label="Upholstery" htmlFor="po-uph" required error={errors.uph}>
                  <select id="po-uph" value={uph} onChange={e => setUph(e.target.value)} aria-label="Upholstery" data-testid="po-uph"><option value="">-- Select --</option>{UPHOLSTERY.map(c => <option key={c}>{c}</option>)}</select>
                </Field>
              </div>
              <fieldset style={{ border: '1px solid var(--line)', borderRadius: 6 }} data-testid="po-options">
                <legend><strong>Option packs</strong> <span className="small muted">({dealerFitCount}/{MAX_DEALER_FIT} dealer-fit options used)</span></legend>
                {OPTIONS.map(o => { const why = optionDisabled(o.id); return (
                  <label key={o.id} className="row" style={{ padding: '3px 0', opacity: why ? 0.55 : 1 }} title={why ?? ''}>
                    <input type="checkbox" checked={opts.includes(o.id)} disabled={!!why} onChange={() => toggleOpt(o.id)} data-testid={`opt-${o.id}`} />
                    <span>{o.label} — {money(o.price)} {o.dealerFit && <span className="pill">dealer-fit</span>} {why && <span className="small muted">({why})</span>}</span>
                  </label>); })}
              </fieldset>
            </>}
            {step === 2 && <>
              <Field label="Quantity" htmlFor="po-qty" required error={errors.qty} hint="1–10 identical units per order line">
                <input id="po-qty" type="number" min={1} max={10} value={qty} onChange={e => setQty(e.target.value)} placeholder="Qty" style={{ width: 90 }} data-testid="po-qty" />
              </Field>
              <Field label="Requested build week" required error={errors.week}>
                <div className="week-grid" role="radiogroup" aria-label="Build week" data-testid="po-weeks">
                  {weeks.map(w => (
                    <button type="button" key={w.id} role="radio" aria-checked={week === w.id} disabled={w.state !== 'open'} className={`week ${w.state} ${week === w.id ? 'sel' : ''}`} onClick={() => setWeek(w.id)} data-testid={`week-${w.id}`}>
                      <strong>{w.id}</strong><br />{w.start}<br />{w.state === 'open' ? `${w.slots} slot(s)` : w.state === 'full' ? 'FULL' : 'Factory closed'}
                    </button>))}
                </div>
              </Field>
            </>}
            {step === 3 && <>
              <Field label="Order type" required error={errors.kind}>
                <div className="row">
                  <label className="row"><input type="radio" name="kind" checked={kind === 'customer'} onChange={() => setKind('customer')} data-testid="po-kind-customer" /> Customer order</label>
                  <label className="row"><input type="radio" name="kind" checked={kind === 'stock'} onChange={() => setKind('stock')} data-testid="po-kind-stock" /> Stock order</label>
                </div>
              </Field>
              {kind === 'customer' && <Field label="Customer name" htmlFor="po-cust" required error={errors.customer}><input id="po-cust" value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Customer name" data-testid="po-customer" /></Field>}
              <Field label="Your reference (optional)" htmlFor="po-ref" error={errors.customerRef} hint="Max 20 characters"><input id="po-ref" value={customerRef} onChange={e => setCustomerRef(e.target.value)} placeholder="Your reference (optional)" data-testid="po-ref" /></Field>
            </>}
            {step === 4 && model && <div data-testid="po-review">
              <dl className="kv">
                <dt>Vehicle</dt><dd>{brandName(model.brand)} {model.name} ({model.year})</dd>
                <dt>Colour / upholstery</dt><dd>{colour} / {uph}</dd>
                <dt>Options</dt><dd>{opts.length ? opts.map(o => OPTIONS.find(x => x.id === o)!.label).join(', ') : 'None'}</dd>
                <dt>Quantity</dt><dd>{qty}</dd><dt>Build week</dt><dd>{week}</dd>
                <dt>Order type</dt><dd>{kind === 'customer' ? `Customer — ${customer}` : 'Stock'}{customerRef && ` (ref ${customerRef})`}</dd>
                <dt>Allocation</dt><dd>{alloc !== undefined ? `${used} of ${alloc} ${model.year} units committed` : 'No allocation limit'}</dd>
              </dl>
              <label className="row" style={{ marginTop: 12 }}><input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} data-testid="po-terms" /> I confirm this order is subject to the Waymark dealer agreement and cannot be cancelled once scheduled.</label>
              {errors.terms && <div className="err" style={{ color: 'var(--bad)' }}>{errors.terms}</div>}
            </div>}
            {step > 0 && !model && <Notice kind="warn">Select a vehicle first.</Notice>}
            <div className="row">
              {step > 0 && <button className="btn" onClick={() => setStep(s => s - 1)} data-testid="po-back">Back</button>}
              {step < 4 && <button className="btn btn-primary" onClick={() => { if (validate(step)) { setStep(s => s + 1); log('product-order-step', { step: step + 1 }); } }} data-testid="po-next">{drift ? 'Continue' : 'Next'}</button>}
              {step === 4 && <button className="btn btn-amber" disabled={busy || user?.readOnly} onClick={submit} data-testid="po-submit">{busy && <Spinner inline />} {drift ? 'Confirm' : 'Place order'}</button>}
              {user?.readOnly && <span className="small muted">Read-only account: ordering disabled.</span>}
            </div>
          </div>
          <aside className="panel" data-testid="po-price">
            <div className="panel-h"><h2>Price summary</h2></div>
            <div className="panel-b">
              {price && model ? (
                <table className="price-table"><tbody>
                  <tr><td>List price</td><td className="right">{money(price.list)}</td></tr>
                  <tr><td>Options</td><td className="right">{money(price.opt)}</td></tr>
                  <tr><td>Premium paint</td><td className="right">{money(price.colourCost)}</td></tr>
                  <tr><td>Dealer margin ({DEALER_MARGIN * 100}%)</td><td className="right">−{money(price.margin)}</td></tr>
                  <tr><td>Net per unit</td><td className="right">{money(price.unitNet)}</td></tr>
                  <tr><td>× {qty || 0} units</td><td className="right">{money(price.net)}</td></tr>
                  <tr><td>VAT 20%</td><td className="right">{money(price.vat)}</td></tr>
                  <tr className="total"><td>Total</td><td className="right" data-testid="po-total">{money(price.total)}</td></tr>
                </tbody></table>
              ) : <p className="muted">Choose a model to see pricing.</p>}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
