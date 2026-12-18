'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { findVehicles, normaliseChassis, modelById, brandName, dealerByCode, Vehicle } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { Notice, Spinner, StatusPill } from '@/components/ui';
import { useEffectiveVehicle, DARecord, HandoverRecord, useBreaks } from './hooks';
import { useCol } from '@/lib/store';

export type LookupPurpose = 'claim' | 'da' | 'pdi' | 'handover' | 'servicing';
export interface LookupResult { vehicle: Vehicle; warnings: string[]; goodwillOnly: boolean; recallAcknowledged: boolean }

const PURPOSE_LABEL: Record<LookupPurpose, string> = {
  claim: 'warranty claim', da: 'delivery acceptance', pdi: 'pre delivery inspection', handover: 'handover', servicing: 'service record',
};

/** Step 1 of every warranty form: find a vehicle and apply all eligibility rules. */
export default function ChassisLookup({ purpose, onResolved, initial, resolved }: {
  purpose: LookupPurpose; onResolved: (r: LookupResult | null) => void; initial?: string; resolved?: LookupResult | null;
}) {
  const { showServerError, log, dealer } = useStore();
  const effective = useEffectiveVehicle();
  const { L } = useBreaks();
  const [das] = useCol<DARecord[]>('deliveryAcceptance', []);
  const [hos] = useCol<HandoverRecord[]>('handover', []);
  const [q, setQ] = useState(initial ?? resolved?.vehicle.chassis ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<React.ReactNode>(null);
  const [choices, setChoices] = useState<Vehicle[] | null>(null);
  const [candidate, setCandidate] = useState<Vehicle | null>(resolved?.vehicle ?? null);
  const [ack, setAck] = useState(resolved?.recallAcknowledged ?? false);

  useEffect(() => { if (initial && !resolved) void lookup(initial); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function lookup(raw: string) {
    setError(null); setChoices(null); setCandidate(null); setAck(false); onResolved(null);
    const norm = normaliseChassis(raw);
    if (!norm) { setError('Enter a chassis number or 17-character VIN.'); return; }
    if (norm.length > 7 && norm.length !== 17) { setError(`“${raw.trim()}” is not a valid chassis number (7 characters) or VIN (17 characters).`); return; }
    setBusy(true);
    try {
      const found = findVehicles(norm);
      if (found.some(v => v.flags.includes('error-404'))) { await simulate(() => null, { force404: true }); }
      const res = await simulate(() => found);
      log('warranty-chassis-lookup', { purpose, q: raw, normalised: norm, hits: res.length });
      if (!res.length) { setError(<>No vehicle found for chassis <strong>{norm}</strong>. Check the number on the chassis plate (A-frame, nearside) or try the full VIN.</>); return; }
      if (res.length > 1) { setChoices(res); return; }
      choose(res[0]);
    } catch (e) { showServerError(e); }
    finally { setBusy(false); }
  }

  function choose(raw: Vehicle) {
    setChoices(null);
    const v = effective(raw);
    const myDealer = dealer?.code ?? '10HARBR';
    const m = modelById(v.modelId);
    if (v.dealer !== myDealer || v.flags.includes('other-dealer')) {
      log('warranty-lookup-denied', { chassis: v.chassis, reason: 'other-dealer' });
      setError(<>Access denied: chassis {v.chassis} is registered to another dealer ({dealerByCode(v.dealer)?.code ?? 'unknown'}). Ask the supplying dealer to transfer the vehicle record, or contact Waymark warranty on 01632 960510.</>); return;
    }
    if (v.flags.includes('stolen')) { log('warranty-lookup-blocked', { chassis: v.chassis, reason: 'stolen' }); setError(<><strong>STOP — this vehicle is recorded as stolen.</strong> Do not carry out any work. Contact the Waymark security desk on 01632 960999.</>); return; }
    if (v.status === 'Written off') { setError(<>Chassis {v.chassis} has been recorded as <strong>written off</strong>. No warranty, PDI or handover records can be created.</>); return; }
    if (purpose === 'da') {
      if (!['Awaiting delivery', 'Delivered to dealer'].includes(v.status)) { setError(<>Delivery acceptance is only available for vehicles awaiting delivery or delivered to the dealer. This vehicle is <strong>{v.status}</strong>.</>); return; }
      const prev = das.find(d => d.chassis === v.chassis && d.modelId === v.modelId);
      if (prev) { setError(<>A delivery acceptance checksheet was already submitted for {v.chassis} on {fmtDate(prev.submittedAt)}. <Link href={`/warranty/delivery-acceptance/${prev.id}`}>View {prev.id}</Link></>); return; }
    }
    if (purpose === 'handover') {
      if (v.status === 'In build' || v.status === 'Awaiting delivery') { setError(<>This vehicle is <strong>{v.status}</strong> and cannot be handed over. Complete delivery acceptance and a PDI first.</>); return; }
      if (v.status === 'Sold') { const ho = hos.find(h => h.chassis === v.chassis); setError(<>This vehicle was already handed over on {fmtDate(v.handoverDate)}{ho && <> (<Link href={`/warranty/handover/${ho.id}`}>{ho.id}</Link>)</>}. To record a new keeper use <Link href={`/warranty/servicing?chassis=${v.chassis}`}>Servicing › Change owner</Link>.</>); return; }
    }
    if (purpose === 'pdi' && (v.status === 'In build' || v.status === 'Awaiting delivery')) { setError(<>A PDI can only be recorded once the vehicle has been delivered to you. Status: <strong>{v.status}</strong>. <Link href="/warranty/delivery-acceptance/new">Submit delivery acceptance</Link> first.</>); return; }
    if (purpose === 'servicing' && v.status !== 'Sold') { setError(<>Service records can only be added to vehicles that have been handed over to a customer. Status: <strong>{v.status}</strong>.</>); return; }
    if (purpose === 'claim' && v.status === 'In build') { setError(<>Vehicle {v.chassis} is still in build. Warranty claims are not available.</>); return; }
    setCandidate(v);
    if (!v.flags.includes('recall')) emit(v, false);
    void m;
  }

  function emit(v: Vehicle, recallAck: boolean) {
    const warnings: string[] = [];
    if (v.warranty === 'Void') warnings.push('Warranty void on this vehicle — warranty claims will be rejected automatically. Goodwill may be considered.');
    if (v.warranty === 'Expired') warnings.push(`Manufacturer warranty expired on ${fmtDate(v.warrantyEnd)}. Only Goodwill or Recall claims can be submitted.`);
    if (v.flags.includes('service-overdue')) warnings.push('Annual habitation service overdue — water ingress claims may be declined.');
    onResolved({ vehicle: v, warnings, goodwillOnly: purpose === 'claim' && (v.warranty === 'Expired' || v.warranty === 'Void'), recallAcknowledged: recallAck });
  }

  const v = candidate;
  const m = v ? modelById(v.modelId) : null;
  return (
    <div className="lookup" data-testid="chassis-lookup">
      <form className="row" onSubmit={e => { e.preventDefault(); void lookup(q); }}>
        <label htmlFor="wl-chassis"><strong>Chassis / VIN:</strong></label>
        <input id="wl-chassis" name="chassis" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" placeholder="Chassis no. or VIN" style={{ width: 200 }} data-testid="lookup-input" />
        <button className="btn" type="submit" disabled={busy} data-testid="lookup-submit">{L('Find vehicle')}</button>
        {busy && <Spinner inline label="Searching" />}
        <span className="small muted">Enter the chassis number for this {PURPOSE_LABEL[purpose]}. e.g. 0912345</span>
      </form>
      {error && <Notice kind="error">{error}</Notice>}
      {choices && (
        <div className="notice notice-warn" data-testid="lookup-ambiguous">
          <p><strong>{choices.length} vehicles share chassis {choices[0].chassis}.</strong> Select the correct vehicle:</p>
          {choices.map(c => { const cm = modelById(c.modelId)!; return (
            <label key={c.vin} className="row" style={{ padding: '4px 0' }}>
              <input type="radio" name="ambig" onChange={() => choose(c)} />
              {brandName(cm.brand)} {cm.name} ({cm.year}) — VIN {c.vin}
            </label>); })}
        </div>
      )}
      {v && m && (
        <div className="vehicle-card" data-testid="lookup-vehicle">
          <div>
            <div className="vc-title">{brandName(m.brand)} {m.name} {m.year}</div>
            <div className="small muted">Chassis {v.chassis} · VIN {v.vin}</div>
          </div>
          <dl className="kv small">
            <dt>Status</dt><dd><StatusPill status={v.status} /></dd>
            <dt>Warranty</dt><dd><StatusPill status={v.warranty} /> {v.warrantyEnd && <span className="muted">to {fmtDate(v.warrantyEnd)}</span>}</dd>
            <dt>Owner</dt><dd>{v.owner ? `${v.owner.name}, ${v.owner.postcode}` : '—'}</dd>
            <dt>Handover</dt><dd>{fmtDate(v.handoverDate)}</dd>
          </dl>
          {v.flags.includes('recall') && (
            <div className="notice notice-error" data-testid="recall-banner">
              <strong>Outstanding safety recall.</strong> {v.notices.filter(n => n.severity === 'critical').map(n => <div key={n.id}>{n.id}: {n.title} — {n.body}</div>)}
              <label className="row" style={{ marginTop: 6 }}>
                <input type="checkbox" checked={ack} data-testid="recall-ack" onChange={e => { setAck(e.target.checked); if (e.target.checked) emit(v, true); else onResolved(null); }} />
                I confirm the recall work has been completed or is booked, and the customer has been informed.
              </label>
            </div>
          )}
          {v.warranty === 'Void' && <Notice kind="warn">Warranty void on this vehicle. {v.notices.find(n => n.id.startsWith('WV'))?.body}</Notice>}
          {v.warranty === 'Expired' && purpose === 'claim' && <Notice kind="warn">Warranty expired {fmtDate(v.warrantyEnd)}. Only Goodwill or Recall claims are available.</Notice>}
        </div>
      )}
    </div>
  );
}
