'use client';
import { useEffect, useState } from 'react';
import { useStore, useCol, newId } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SANDBOX_TODAY, addDays, fmtDate } from '@/lib/rng';
import { isMotorhome } from '@/lib/data/warranty';
import { Breadcrumb, Field, Notice, Spinner, StatusPill } from '@/components/ui';
import ChassisLookup, { LookupResult } from '../_components/ChassisLookup';
import { ServiceRecord, OwnerChange, useEffectiveVehicle, useReadOnly, useBreaks } from '../_components/hooks';

const TYPES = ['Annual habitation service', 'Motorhome base vehicle service', 'Recall work', 'Damp check'];
const DAMP_LOCS = ['Front nearside', 'Front offside', 'Rear nearside', 'Rear offside', 'Rooflight surround', 'Floor by door'];
const POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i;

export default function Servicing() {
  const { user, log, showServerError } = useStore();
  const ro = useReadOnly();
  const { L } = useBreaks();
  const effective = useEffectiveVehicle();
  const [, setSvc] = useCol<ServiceRecord[]>('servicing', []);
  const [, setOwners] = useCol<OwnerChange[]>('ownerChanges', []);
  const [lk, setLk] = useState<LookupResult | null>(null);
  const [initial, setInitial] = useState<string | undefined>();
  const [tab, setTab] = useState<'history' | 'add' | 'owner'>('history');
  const [f, setF] = useState({ date: SANDBOX_TODAY, type: '', mileage: '', notes: '' });
  const [damp, setDamp] = useState<Record<string, string>>({});
  const [o, setO] = useState({ name: '', email: '', phone: '', postcode: '', date: SANDBOX_TODAY });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => { const q = new URLSearchParams(window.location.search); if (q.get('chassis')) setInitial(q.get('chassis')!); if (q.get('tab')) setTab(q.get('tab') as 'history'); }, []);

  const v = lk ? effective(lk.vehicle) : null;
  const mh = v ? isMotorhome(v) : false;
  const lastMileage = v ? Math.max(0, ...v.services.map(s => s.mileage ?? 0)) : 0;
  const nextDue = f.date ? addDays(f.date, f.type === 'Damp check' ? 182 : 365) : '';
  const needDamp = f.type === 'Annual habitation service' || f.type === 'Damp check';

  async function addService(e: React.FormEvent) {
    e.preventDefault(); if (!v) return;
    const errs: Record<string, string> = {};
    if (!f.date) errs.date = 'Enter the service date.';
    else if (f.date > SANDBOX_TODAY) errs.date = 'Service date cannot be in the future.';
    else if (v.handoverDate && f.date < v.handoverDate) errs.date = `Service date cannot be before handover (${v.handoverDate}).`;
    if (!f.type) errs.type = 'Select a service type.';
    if (f.type === 'Motorhome base vehicle service' && !mh) errs.type = 'Base vehicle service only applies to motorhomes.';
    if (mh) {
      const m = Number(f.mileage);
      if (f.mileage.trim() === '' || !Number.isInteger(m) || m < 0) errs.mileage = 'Mileage is required for motorhomes (whole number).';
      else if (m < lastMileage) errs.mileage = `Mileage cannot be lower than the previous recorded mileage (${lastMileage.toLocaleString()}).`;
      else if (m > 500000) errs.mileage = 'Mileage looks too high — check the odometer reading.';
    }
    if (needDamp) DAMP_LOCS.forEach(l => {
      const s = damp[l] ?? '';
      const n = Number(s);
      if (s.trim() === '' || isNaN(n) || n < 0 || n > 100) errs['damp-' + l] = '0–100%';
    });
    setErrors(errs);
    if (Object.keys(errs).length) { log('service-validation-failed', { fields: Object.keys(errs) }); return; }
    setBusy(true);
    try {
      const rec: ServiceRecord = await simulate(() => ({ id: newId('SV'), chassis: v.chassis, date: f.date, type: f.type, mileage: mh ? Number(f.mileage) : undefined, damp: needDamp ? DAMP_LOCS.map(l => ({ location: l, pct: Number(damp[l]) })) : [], nextDue, notes: f.notes, by: user?.username ?? '', submittedAt: SANDBOX_TODAY }));
      setSvc(s => [rec, ...s]);
      log('service-added', { id: rec.id, chassis: v.chassis, type: f.type, highDamp: rec.damp.filter(d => d.pct > 20).length });
      setDone(`Service record ${rec.id} saved. Next service due ${fmtDate(nextDue)}.${rec.damp.some(d => d.pct > 20) ? ' Damp readings above 20% — consider a water ingress claim.' : ''}`);
      setF({ date: SANDBOX_TODAY, type: '', mileage: '', notes: '' }); setDamp({}); setTab('history');
    } catch (err) { showServerError(err); } finally { setBusy(false); }
  }

  async function changeOwner(e: React.FormEvent) {
    e.preventDefault(); if (!v) return;
    const errs: Record<string, string> = {};
    if (o.name.trim().length < 2) errs.oname = 'Enter the new owner’s full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email)) errs.oemail = 'Enter a valid email address.';
    if (!POSTCODE_RE.test(o.postcode.trim())) errs.opc = 'Enter a valid UK postcode.';
    if (!o.date || o.date > SANDBOX_TODAY) errs.odate = 'Date of change is required and cannot be in the future.';
    if (v.owner && o.name.trim().toLowerCase() === v.owner.name.toLowerCase()) errs.oname = 'That is already the registered owner.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const rec: OwnerChange = await simulate(() => ({ id: newId('OC'), chassis: v.chassis, ...o, postcode: o.postcode.toUpperCase(), by: user?.username ?? '' }));
      setOwners(x => [rec, ...x]);
      log('owner-changed', { chassis: v.chassis, name: o.name });
      setDone(`Owner updated to ${o.name}. The remaining warranty transfers with the vehicle.`);
      setO({ name: '', email: '', phone: '', postcode: '', date: SANDBOX_TODAY }); setTab('history');
    } catch (err) { showServerError(err); } finally { setBusy(false); }
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Servicing' }]} />
      <div className="content">
        <h1>Service history &amp; owner information</h1>
        <ChassisLookup key={initial ?? 'x'} purpose="servicing" initial={initial} onResolved={r => { setLk(r); setDone(null); }} resolved={lk} />
        {done && <Notice kind="success">{done}</Notice>}
        {v && (
          <div className="w-form" data-testid="servicing">
            <div className="tabs-inline" role="tablist">
              {(['history', 'add', 'owner'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'history' ? 'Service history' : t === 'add' ? 'Add service record' : 'Change owner'}</button>)}
            </div>
            {tab === 'history' && (<>
              <dl className="kv small"><dt>Owner</dt><dd>{v.owner ? `${v.owner.name} · ${v.owner.email} · ${v.owner.postcode}` : '—'}</dd><dt>Warranty</dt><dd><StatusPill status={v.warranty} /> to {fmtDate(v.warrantyEnd)}</dd>{v.flags.includes('service-overdue') && <><dt>Alert</dt><dd><span className="err">Service overdue</span></dd></>}</dl>
              {v.services.length === 0 ? <p className="muted">No services recorded.</p> : (
                <table className="grid" data-testid="service-history"><thead><tr><th>Date</th><th>Type</th><th>Dealer</th>{mh && <th>Mileage</th>}</tr></thead>
                  <tbody>{[...v.services].reverse().map((s, i) => <tr key={i}><td>{fmtDate(s.date)}</td><td>{s.type}</td><td>{s.dealer}</td>{mh && <td>{s.mileage?.toLocaleString() ?? '—'}</td>}</tr>)}</tbody></table>
              )}
            </>)}
            {tab === 'add' && (
              <form onSubmit={addService} noValidate data-testid="service-form">
                <div className="grid3">
                  <Field label="Service date" htmlFor="sv-date" required error={errors.date}><input id="sv-date" type="date" placeholder="Service date" max={SANDBOX_TODAY} value={f.date} onChange={e => setF(x => ({ ...x, date: e.target.value }))} /></Field>
                  <Field label="Service type" htmlFor="sv-type" required error={errors.type}><select id="sv-type" value={f.type} onChange={e => setF(x => ({ ...x, type: e.target.value }))}><option value="">Service type…</option>{TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
                  {mh && <Field label="Mileage" htmlFor="sv-miles" required error={errors.mileage} hint={`Previous: ${lastMileage.toLocaleString()}`}><input id="sv-miles" inputMode="numeric" placeholder="Odometer miles" value={f.mileage} onChange={e => setF(x => ({ ...x, mileage: e.target.value }))} /></Field>}
                </div>
                {needDamp && (<><h2>Damp readings (%)</h2>
                  <table className="grid" style={{ maxWidth: 500 }} data-testid="damp-table"><tbody>{DAMP_LOCS.map(l => { const n = Number(damp[l]); return (
                    <tr key={l}><td>{l}</td><td><input aria-label={`Damp reading ${l}`} placeholder="%" style={{ width: 70 }} value={damp[l] ?? ''} onChange={e => setDamp(d => ({ ...d, [l]: e.target.value }))} /> {errors['damp-' + l] && <span className="err small">{errors['damp-' + l]}</span>}</td>
                      <td>{damp[l] && !isNaN(n) ? (n > 20 ? <span className="err">High</span> : n > 15 ? <span style={{ color: 'var(--warn)' }}>Monitor</span> : <span style={{ color: 'var(--ok)' }}>OK</span>) : ''}</td></tr>); })}</tbody></table></>)}
                <Field label="Notes" htmlFor="sv-notes"><textarea id="sv-notes" placeholder="Workshop notes" value={f.notes} onChange={e => setF(x => ({ ...x, notes: e.target.value }))} /></Field>
                <p className="small">Next service due: <strong data-testid="next-due">{nextDue ? fmtDate(nextDue) : '—'}</strong></p>
                <div className="w-actions"><span /><button className="btn btn-primary" disabled={busy || ro} data-testid="service-submit">{busy && <Spinner inline label="Saving" />}{L('Add service record')}</button></div>
              </form>
            )}
            {tab === 'owner' && (
              <form onSubmit={changeOwner} noValidate data-testid="owner-form">
                <p className="muted">Record a change of keeper. The remaining manufacturer warranty transfers to the new owner.</p>
                <div className="grid3">
                  <Field label="New owner name" htmlFor="oc-name" required error={errors.oname}><input id="oc-name" placeholder="Full name" value={o.name} onChange={e => setO(x => ({ ...x, name: e.target.value }))} /></Field>
                  <Field label="Email" htmlFor="oc-email" required error={errors.oemail}><input id="oc-email" placeholder="Email" value={o.email} onChange={e => setO(x => ({ ...x, email: e.target.value }))} /></Field>
                  <Field label="Phone" htmlFor="oc-phone"><input id="oc-phone" placeholder="Phone (optional)" value={o.phone} onChange={e => setO(x => ({ ...x, phone: e.target.value }))} /></Field>
                  <Field label="Postcode" htmlFor="oc-pc" required error={errors.opc}><input id="oc-pc" placeholder="Postcode" value={o.postcode} onChange={e => setO(x => ({ ...x, postcode: e.target.value }))} /></Field>
                  <Field label="Date of change" htmlFor="oc-date" required error={errors.odate}><input id="oc-date" type="date" placeholder="Date" max={SANDBOX_TODAY} value={o.date} onChange={e => setO(x => ({ ...x, date: e.target.value }))} /></Field>
                </div>
                <div className="w-actions"><span /><button className="btn btn-primary" disabled={busy || ro} data-testid="owner-submit">Save new owner</button></div>
              </form>
            )}
          </div>
        )}
      </div>
    </>
  );
}
