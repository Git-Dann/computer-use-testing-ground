'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore, useCol, newId } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SANDBOX_TODAY } from '@/lib/rng';
import { FINANCE_COMPANIES } from '@/lib/data/warranty';
import { Breadcrumb, Field, Notice, Spinner } from '@/components/ui';
import ChassisLookup, { LookupResult } from '../../_components/ChassisLookup';
import { DARecord, HandoverRecord, useReadOnly, useUnsavedGuard, useBreaks } from '../../_components/hooks';

const NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿĀ-ž' .-]{1,60}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i;
const PHONE_RE = /^(\+44\s?7\d{3}|07\d{3})\s?\d{3}\s?\d{3}$|^(\+44\s?|0)(1|2)\d{2,4}\s?\d{3,4}\s?\d{3,4}$/;
const STREETS = ['Harbour View', 'Mill Lane', 'Chapel Row', 'Quarry Close', 'The Paddocks', 'Kingfisher Way'];
function fakeAddresses(pc: string): string[] {
  const p = pc.toUpperCase().replace(/\s+/g, '');
  if (p.startsWith('ZZ99')) return [];
  const seed = p.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return Array.from({ length: 3 + (seed % 3) }, (_, i) => `${(seed % 40) + i * 2 + 1} ${STREETS[(seed + i) % STREETS.length]}, Example Town`);
}

export default function NewHandover() {
  const { user, log, showServerError } = useStore();
  const ro = useReadOnly();
  const { L } = useBreaks();
  const router = useRouter();
  const [das] = useCol<DARecord[]>('deliveryAcceptance', []);
  const [, setHos] = useCol<HandoverRecord[]>('handover', []);
  const [lk, setLk] = useState<LookupResult | null>(null);
  const [c, setC] = useState({ title: '', first: '', last: '', email: '', phone: '', postcode: '', address1: '', address2: '', town: '' });
  const [addrs, setAddrs] = useState<string[] | null>(null);
  const [addrBusy, setAddrBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const [date, setDate] = useState(SANDBOX_TODAY);
  const [finance, setFinance] = useState('');
  const [partEx, setPartEx] = useState<'' | 'yes' | 'no'>('');
  const [px, setPx] = useState({ make: '', model: '', year: '', reg: '', value: '' });
  const [marketing, setMarketing] = useState(false);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useUnsavedGuard(!!lk && !!(c.first || c.last || c.email) && !busy);
  const set = (k: keyof typeof c, v: string) => setC(x => ({ ...x, [k]: v }));

  async function lookupAddress() {
    if (!POSTCODE_RE.test(c.postcode.trim())) { setErrors(e => ({ ...e, postcode: 'Enter a valid UK postcode, e.g. YO99 1AB.' })); return; }
    setErrors(e => { const n = { ...e }; delete n.postcode; return n; });
    setAddrBusy(true);
    try { const r = await simulate(() => fakeAddresses(c.postcode)); setAddrs(r); log('postcode-lookup', { postcode: c.postcode, results: r.length }); }
    catch (e) { showServerError(e); } finally { setAddrBusy(false); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!lk) return;
    const v = lk.vehicle;
    const errs: Record<string, string> = {};
    if (!c.title) errs.title = 'Select a title.';
    if (!NAME_RE.test(c.first.trim())) errs.first = c.first.trim() ? 'First name contains characters that are not allowed.' : 'Enter the first name.';
    if (!NAME_RE.test(c.last.trim())) errs.last = c.last.trim() ? 'Last name contains characters that are not allowed.' : 'Enter the last name.';
    if (!EMAIL_RE.test(c.email.trim())) errs.email = 'Enter a valid email address.';
    if (!PHONE_RE.test(c.phone.trim())) errs.phone = 'Enter a valid UK phone number, e.g. 07700 900123.';
    if (!POSTCODE_RE.test(c.postcode.trim())) errs.postcode = 'Enter a valid UK postcode.';
    if (!c.address1.trim()) errs.address1 = 'Select an address or enter it manually.';
    if (!c.town.trim()) errs.town = 'Enter the town.';
    const da = das.find(d => d.chassis === v.chassis);
    const delivered = da?.deliveryDate ?? v.buildDate;
    if (!date) errs.date = 'Enter the handover date.';
    else if (date > SANDBOX_TODAY) errs.date = 'Handover date cannot be in the future.';
    else if (date < delivered) errs.date = `Handover date cannot be before the delivery date (${delivered}).`;
    if (!partEx) errs.partEx = 'Answer whether there is a part-exchange.';
    if (partEx === 'yes') {
      if (!px.make.trim()) errs.pxMake = 'Enter the part-exchange make.';
      if (!/^(19|20)\d{2}$/.test(px.year) || Number(px.year) > 2027) errs.pxYear = 'Enter a 4-digit year.';
      if (px.value && !/^\d+(\.\d{1,2})?$/.test(px.value.replace(/[£,]/g, ''))) errs.pxValue = 'Enter an amount in pounds, e.g. 8500.';
    }
    if (!terms) errs.terms = 'The customer must accept the warranty terms to register the vehicle.';
    setErrors(errs);
    if (Object.keys(errs).length) { log('handover-validation-failed', { fields: Object.keys(errs) }); return; }
    setBusy(true);
    try {
      const rec: HandoverRecord = await simulate(() => ({ id: newId('HO'), chassis: v.chassis, modelId: v.modelId, handoverDate: date, customer: { ...c, first: c.first.trim(), last: c.last.trim(), email: c.email.trim(), postcode: c.postcode.toUpperCase().trim() }, finance: finance || 'None / cash purchase', partEx: partEx === 'yes', partExDetails: partEx === 'yes' ? px : undefined, marketing, terms, submittedAt: SANDBOX_TODAY, by: user?.username ?? '' }));
      setHos(h => [rec, ...h]);
      log('handover-submitted', { id: rec.id, chassis: v.chassis, warrantyStart: date });
      router.push(`/warranty/handover/${rec.id}?submitted=1`);
    } catch (err) { showServerError(err); } finally { setBusy(false); }
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Handover', href: '/warranty/handover' }, { label: 'Submit handover' }]} />
      <div className="content">
        <h1>Submit handover information</h1>
        <p className="muted">Registers the customer as keeper and starts the manufacturer warranty from the handover date.</p>
        <ChassisLookup purpose="handover" onResolved={setLk} resolved={lk} />
        {lk && (
          <form className="w-form" onSubmit={submit} noValidate data-testid="handover-form">
            <h2>Customer</h2>
            <div className="grid3">
              <Field label="Title" htmlFor="ho-title" required error={errors.title}><select id="ho-title" value={c.title} onChange={e => set('title', e.target.value)}><option value="">Title…</option>{['Mr', 'Mrs', 'Ms', 'Miss', 'Mx', 'Dr', 'Prof', 'Rev', 'Company'].map(t => <option key={t}>{t}</option>)}</select></Field>
              <Field label="First name" htmlFor="ho-first" required error={errors.first}><input id="ho-first" placeholder="First name" value={c.first} onChange={e => set('first', e.target.value)} autoComplete="off" /></Field>
              <Field label="Last name" htmlFor="ho-last" required error={errors.last}><input id="ho-last" placeholder="Last name" value={c.last} onChange={e => set('last', e.target.value)} autoComplete="off" /></Field>
              <Field label="Email" htmlFor="ho-email" required error={errors.email}><input id="ho-email" type="email" placeholder="Email address" value={c.email} onChange={e => set('email', e.target.value)} /></Field>
              <Field label="Phone" htmlFor="ho-phone" required error={errors.phone}><input id="ho-phone" type="tel" placeholder="Phone, e.g. 07700 900123" value={c.phone} onChange={e => set('phone', e.target.value)} /></Field>
            </div>
            <h2>Address</h2>
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <Field label="Postcode" htmlFor="ho-pc" required error={errors.postcode}><input id="ho-pc" placeholder="Postcode" value={c.postcode} onChange={e => { set('postcode', e.target.value); setAddrs(null); }} style={{ width: 120 }} /></Field>
              <button type="button" className="btn" onClick={lookupAddress} disabled={addrBusy} data-testid="ho-find-address">{addrBusy && <Spinner inline label="Finding" />}{L('Find address')}</button>
              <button type="button" className="link" onClick={() => setManual(true)} data-testid="ho-manual">Enter address manually</button>
            </div>
            {addrs && addrs.length === 0 && <Notice kind="warn">No addresses found for {c.postcode.toUpperCase()}. Check the postcode or enter the address manually.</Notice>}
            {addrs && addrs.length > 0 && (
              <Field label={`${addrs.length} addresses found`} htmlFor="ho-addr"><select id="ho-addr" defaultValue="" onChange={e => { const [a1, town] = e.target.value.split(', '); setC(x => ({ ...x, address1: a1, town })); setManual(true); }} data-testid="ho-address-select"><option value="" disabled>Select an address…</option>{addrs.map(a => <option key={a}>{a}</option>)}</select></Field>
            )}
            {(manual || c.address1) && (
              <div className="grid3" style={{ marginTop: 8 }}>
                <Field label="Address line 1" htmlFor="ho-a1" required error={errors.address1}><input id="ho-a1" placeholder="Address line 1" value={c.address1} onChange={e => set('address1', e.target.value)} /></Field>
                <Field label="Address line 2" htmlFor="ho-a2"><input id="ho-a2" placeholder="Address line 2 (optional)" value={c.address2} onChange={e => set('address2', e.target.value)} /></Field>
                <Field label="Town" htmlFor="ho-town" required error={errors.town}><input id="ho-town" placeholder="Town" value={c.town} onChange={e => set('town', e.target.value)} /></Field>
              </div>
            )}
            {!manual && !c.address1 && errors.address1 && <div className="err small">{errors.address1}</div>}
            <h2>Sale</h2>
            <div className="grid3">
              <Field label="Handover date" htmlFor="ho-date" required error={errors.date}><input id="ho-date" type="date" placeholder="Handover date" value={date} max={SANDBOX_TODAY} onChange={e => setDate(e.target.value)} /></Field>
              <Field label="Finance company" htmlFor="ho-fin" hint="Optional"><select id="ho-fin" value={finance} onChange={e => setFinance(e.target.value)}><option value="">— Finance company (optional) —</option>{FINANCE_COMPANIES.map(f => <option key={f}>{f}</option>)}</select></Field>
              <Field label="Part-exchange?" required error={errors.partEx}>
                <div className="row" role="radiogroup" aria-label="Part-exchange"><label className="row"><input type="radio" name="px" checked={partEx === 'yes'} onChange={() => setPartEx('yes')} /> Part-exchange: Yes</label><label className="row"><input type="radio" name="px" checked={partEx === 'no'} onChange={() => setPartEx('no')} /> No</label></div>
              </Field>
            </div>
            {partEx === 'yes' && (
              <div className="grid4" style={{ marginTop: 8 }} data-testid="ho-partex">
                <Field label="PX make" htmlFor="px-make" required error={errors.pxMake}><input id="px-make" placeholder="PX make" value={px.make} onChange={e => setPx(p => ({ ...p, make: e.target.value }))} /></Field>
                <Field label="PX model" htmlFor="px-model"><input id="px-model" placeholder="PX model" value={px.model} onChange={e => setPx(p => ({ ...p, model: e.target.value }))} /></Field>
                <Field label="PX year" htmlFor="px-year" required error={errors.pxYear}><input id="px-year" placeholder="PX year (YYYY)" value={px.year} onChange={e => setPx(p => ({ ...p, year: e.target.value }))} /></Field>
                <Field label="PX valuation (£)" htmlFor="px-val" error={errors.pxValue}><input id="px-val" placeholder="PX valuation £" value={px.value} onChange={e => setPx(p => ({ ...p, value: e.target.value }))} /></Field>
              </div>
            )}
            <h2>Warranty registration</h2>
            <label className="row"><input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} data-testid="ho-terms" /> The customer has read and accepts the Waymark manufacturer warranty terms. <span className="req">*</span></label>
            {errors.terms && <div className="err small">{errors.terms}</div>}
            <label className="row"><input type="checkbox" checked={marketing} onChange={e => setMarketing(e.target.checked)} data-testid="ho-marketing" /> The customer would like to receive news and offers from Waymark (optional).</label>
            <div className="w-actions"><span /><button className="btn btn-primary" disabled={busy || ro} data-testid="ho-submit">{busy && <Spinner inline label="Submitting" />}{L('Submit handover')}</button></div>
          </form>
        )}
      </div>
    </>
  );
}
