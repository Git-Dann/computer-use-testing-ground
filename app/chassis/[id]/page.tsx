'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore, useCol } from '@/lib/store';
import { simulate, ServerError } from '@/lib/lab';
import { findVehicles, normaliseChassis, modelById, brandName, dealerByCode, Vehicle } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, Spinner, Notice, StatusPill, EmptyState } from '@/components/ui';

function mask(s: string) { return s.replace(/(?<=.).(?=.*.)/g, '•').replace(/•{3,}/g, '•••'); }

function VehicleCard({ v }: { v: Vehicle }) {
  const { dealer, user, log } = useStore();
  const [acks, setAcks] = useCol<Record<string, string>>('noticeAcks', {});
  const m = modelById(v.modelId)!;
  const own = !!dealer && v.dealer === dealer.code;
  const q = encodeURIComponent(v.chassis);
  if (!own) {
    return (
      <div className="chassis-result" data-testid="chassis-other-dealer">
        <h2>{m.name} {m.year} — chassis {v.chassis}</h2>
        <Notice kind="warn">This vehicle is registered to another dealer ({dealerByCode(v.dealer)?.name ?? v.dealer}). Only limited information can be shown. To carry out warranty work on it, ask that dealer to transfer the record or contact Waymark Dealer Support.</Notice>
        <dl className="kv"><dt>Brand</dt><dd>{brandName(m.brand)}</dd><dt>Model year</dt><dd>{m.year}</dd><dt>Warranty</dt><dd><StatusPill status={v.warranty} /></dd></dl>
      </div>
    );
  }
  return (
    <div className="chassis-result" data-testid={`chassis-result-${v.chassis}`}>
      {v.flags.includes('stolen') && <div className="critical-banner" role="alert" data-testid="stolen-banner">⚠ REPORTED STOLEN — do not carry out work or release this vehicle. Contact the Waymark security desk on 01632 960999.</div>}
      {v.flags.includes('written-off') && <Notice kind="error">This vehicle has been recorded as an insurance write-off. Warranty is void and new claims cannot be raised.</Notice>}
      {v.status === 'In build' && <Notice kind="info">This vehicle is still in build (build date {fmtDate(v.buildDate)}). Warranty, servicing and fault reporting become available after delivery.</Notice>}
      <h2 style={{ color: 'var(--navy)' }}>{m.name} {m.year} — {v.chassis}</h2>
      <div className="grid2" style={{ marginTop: 8 }}>
        <dl className="kv">
          <dt>VIN</dt><dd><code>{v.vin}</code></dd>
          <dt>Brand</dt><dd>{brandName(m.brand)}</dd>
          <dt>Model</dt><dd>{m.name} ({m.berths} berth, {m.layout})</dd>
          <dt>Build date</dt><dd>{fmtDate(v.buildDate)}</dd>
          <dt>Status</dt><dd><StatusPill status={v.status} /></dd>
          <dt>Handover</dt><dd>{fmtDate(v.handoverDate)}</dd>
        </dl>
        <dl className="kv">
          <dt>Warranty</dt><dd><StatusPill status={v.warranty} /></dd>
          <dt>Warranty start</dt><dd>{fmtDate(v.warrantyStart)}</dd>
          <dt>Warranty end</dt><dd>{fmtDate(v.warrantyEnd)}</dd>
          <dt>Owner</dt><dd>{v.owner ? <>{v.owner.name}<br /><span className="small muted">{v.owner.postcode} · {v.owner.email}</span></> : '—'}</dd>
          <dt>Flags</dt><dd>{v.flags.length ? v.flags.map(f => <span key={f} className="pill" style={{ marginRight: 4 }}>{f}</span>) : 'None'}</dd>
        </dl>
      </div>
      <h3>Notices ({v.notices.length})</h3>
      {v.notices.length === 0 && <p className="muted">No notices for this chassis.</p>}
      {v.notices.map(n => {
        const key = `${v.chassis}:${n.id}`;
        return (
          <div key={n.id} className={`notice-card ${n.severity}`} data-testid={`notice-${n.id}`}>
            <strong>{n.title}</strong> <span className="small muted">{n.id} · {fmtDate(n.date)}</span>
            <p style={{ margin: '4px 0' }}>{n.body}</p>
            {n.severity !== 'info' && (acks[key]
              ? <span className="small" style={{ color: 'var(--ok)' }}>✓ Acknowledged {new Date(acks[key]).toLocaleString('en-GB')}</span>
              : <button className="btn btn-sm" disabled={user?.readOnly} data-testid={`ack-${n.id}`} onClick={() => { setAcks(a => ({ ...a, [key]: new Date().toISOString() })); log('notice-acknowledged', { chassis: v.chassis, notice: n.id }); }}>Acknowledge</button>)}
          </div>
        );
      })}
      <h3>Service history</h3>
      {v.services.length ? (
        <table className="grid"><thead><tr><th>Date</th><th>Type</th><th>Dealer</th></tr></thead>
          <tbody>{v.services.map((s, i) => <tr key={i}><td>{fmtDate(s.date)}</td><td>{s.type}</td><td>{s.dealer}</td></tr>)}</tbody></table>
      ) : <p className="muted">No services recorded.{v.flags.includes('service-overdue') && <strong style={{ color: 'var(--warn)' }}> Annual service is overdue.</strong>}</p>}
      <h3>Actions</h3>
      <div className="row" data-testid="chassis-actions">
        <Link className="btn" href={`/parts/ordering?mode=chassis&chassis=${q}`}>Order parts for this chassis</Link>
        {!v.flags.includes('stolen') && v.status !== 'In build' && <>
          <Link className="btn" href={`/warranty/claims/new?chassis=${q}`}>Start a warranty claim</Link>
          <Link className="btn" href={`/faults/report?chassis=${q}`}>Report a fault</Link>
          <Link className="btn" href={`/warranty/servicing?chassis=${q}`}>Record a service</Link>
        </>}
      </div>
    </div>
  );
}

export default function ChassisPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const raw = id === '_' ? '' : decodeURIComponent(id);
  const { showServerError, log } = useStore();
  const router = useRouter();
  const [state, setState] = useState<{ loading: boolean; results: Vehicle[]; error?: string }>({ loading: true, results: [] });
  const [chosen, setChosen] = useState<number | null>(null);
  const [again, setAgain] = useState(raw);
  const norm = normaliseChassis(raw);

  useEffect(() => {
    let live = true;
    setChosen(null);
    if (!norm) { setState({ loading: false, results: [], error: 'Enter a chassis number or VIN.' }); return; }
    if (!/^[A-Z0-9]{4,17}$/.test(norm)) { setState({ loading: false, results: [], error: 'Chassis numbers contain letters and digits only (4–17 characters).' }); return; }
    setState({ loading: true, results: [] });
    simulate(() => findVehicles(norm)).then(res => {
      if (!live) return;
      if (res.some(v => v.flags.includes('error-404'))) { setState({ loading: false, results: [] }); showServerError(new ServerError(404)); log('chassis-status', { q: norm, result: 'server-error' }); return; }
      setState({ loading: false, results: res });
      log('chassis-status', { q: norm, found: res.length });
    }).catch(e => { if (live) { setState({ loading: false, results: [] }); showServerError(e); } });
    return () => { live = false; };
  }, [norm, showServerError, log]);

  const many = state.results.length > 1;
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Chassis Status' }, { label: raw || '(empty)' }]} />
      <div className="content">
        <h1>Chassis status</h1>
        <form className="row" style={{ marginBottom: 12 }} onSubmit={e => { e.preventDefault(); router.push(`/chassis/${encodeURIComponent(again.trim() || '_')}`); }}>
          <label htmlFor="chassis-again">Chassis / VIN</label>
          <input id="chassis-again" value={again} onChange={e => setAgain(e.target.value)} placeholder="Chassis number or VIN" data-testid="chassis-again" />
          <button className="btn btn-sm">Search</button>
          {norm && norm !== raw.trim() && <span className="small muted">Searched as <code>{norm}</code></span>}
        </form>
        {state.loading && <Spinner label={`Looking up ${norm}…`} />}
        {state.error && <Notice kind="error">{state.error}</Notice>}
        {!state.loading && !state.error && state.results.length === 0 && <EmptyState>No vehicle found for <strong>{norm}</strong>. Check the number on the chassis plate (7 digits, or the 17-character VIN).</EmptyState>}
        {many && chosen === null && (
          <div data-testid="chassis-disambiguation">
            <Notice kind="warn">{state.results.length} vehicles share chassis number {norm}. Choose the correct vehicle:</Notice>
            <table className="grid"><thead><tr><th>Brand</th><th>Model</th><th>Year</th><th>VIN</th><th></th></tr></thead>
              <tbody>{state.results.map((v, i) => { const m = modelById(v.modelId)!; return (
                <tr key={v.vin}><td>{brandName(m.brand)}</td><td>{m.name}</td><td>{m.year}</td><td><code>{v.vin}</code></td><td><button className="btn btn-sm" onClick={() => setChosen(i)}>Select</button></td></tr>); })}</tbody></table>
          </div>
        )}
        {!many && state.results[0] && <VehicleCard v={state.results[0]} />}
        {many && chosen !== null && <><button className="link" onClick={() => setChosen(null)}>← Back to matches</button><VehicleCard v={state.results[chosen]} /></>}
      </div>
    </>
  );
}
