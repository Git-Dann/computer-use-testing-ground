'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useStore, useCol } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { Fault } from '@/lib/data/faults';
import { findVehicles, modelById } from '@/lib/data/catalog';
import { fmtDate, SANDBOX_TODAY } from '@/lib/rng';
import { Breadcrumb, StatusPill, Notice, Field, Spinner, useConfirm } from '@/components/ui';
import { useAllFaults } from '../useFaults';

export default function FaultDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, log, showServerError, lab } = useStore();
  const drift = lab.breaks.includes('label-drift');
  const all = useAllFaults();
  const [, setPatches] = useCol<Record<string, Partial<Fault>>>('faultPatches', {});
  const { confirm, dialog } = useConfirm();
  const [comment, setComment] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const f = all.find(x => x.id === decodeURIComponent(id).toUpperCase());
  if (!f) return <div className="content"><Notice kind="error">Fault {id} was not found.</Notice><Link href="/faults">Back to faults</Link></div>;
  const fid = f.id;
  const fault = f;
  const v = findVehicles(f.chassis)[0];
  const m = v ? modelById(v.modelId) : null;
  const patch = (p: Partial<Fault>) => setPatches(x => ({ ...x, [fid]: { ...(x[fid] ?? {}), ...p } }));
  const closed = f.status === 'Closed' || f.status === 'Resolved';
  const awaiting = f.status === 'Awaiting information';

  async function addComment(provide: boolean) {
    setErr(null);
    if (comment.trim().length < 5) { setErr('Enter at least 5 characters.'); return; }
    setBusy(true);
    try {
      await simulate(() => null);
      patch({ timeline: [...fault.timeline, { date: SANDBOX_TODAY, by: user?.name ?? 'Dealer', text: comment.trim() }], updated: SANDBOX_TODAY, ...(provide ? { status: 'Investigating' as const } : {}) });
      log(provide ? 'fault-information-provided' : 'fault-comment', { id: fid });
      setComment('');
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  }
  async function setStatus(status: Fault['status'], text: string) {
    if (!(await confirm(`${text} fault ${fid}?`))) return;
    patch({ status, updated: SANDBOX_TODAY, timeline: [...fault.timeline, { date: SANDBOX_TODAY, by: user?.name ?? 'Dealer', text: `${text} by dealer.` }] });
    log(status === 'Closed' ? 'fault-closed' : 'fault-reopened', { id: fid });
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Fault Reporting', href: '/faults' }, { label: f.id }]} />
      <div className="content" data-testid="fault-detail">
        <h1>Fault {f.id} <StatusPill status={f.status} /></h1>
        {awaiting && <Notice kind="warn">Waymark is waiting for information from you. Reply below using “Provide information”.</Notice>}
        <div className="grid2">
          <dl className="kv">
            <dt>Chassis</dt><dd><Link href={`/chassis/${f.chassis}`}>{f.chassis}</Link>{m && ` — ${m.name} (${m.year})`}</dd>
            <dt>Category</dt><dd>{f.category} › {f.sub}</dd>
            <dt>Severity</dt><dd className={`sev-${f.severity.toLowerCase()}`}>{f.severity}{f.vor && ' (vehicle off road)'}</dd>
            <dt>Reproducible</dt><dd>{f.reproducible}</dd>
          </dl>
          <dl className="kv">
            <dt>Reported</dt><dd>{fmtDate(f.created)}</dd><dt>First noticed</dt><dd>{fmtDate(f.firstNoticed)}</dd>
            <dt>Last update</dt><dd>{fmtDate(f.updated)}</dd><dt>Contact</dt><dd>{f.contact}{f.phone && ` — ${f.phone}`}</dd>
          </dl>
        </div>
        <h3>Description</h3><p>{f.description}</p>
        {f.attachments.length > 0 && <><h3>Attachments</h3><ul>{f.attachments.map(a => <li key={a}>{a}</li>)}</ul></>}
        <h3>Timeline</h3>
        <ul className="timeline" data-testid="fault-timeline">{f.timeline.map((t, i) => <li key={i}><span className="who">{t.by}</span> <span className="small muted">{fmtDate(t.date)}</span><br />{t.text}</li>)}</ul>
        <h3>{awaiting ? 'Provide information' : 'Add a comment'}</h3>
        {err && <Notice kind="error">{err}</Notice>}
        <Field label={awaiting ? 'Information requested' : 'Comment'} htmlFor="fc"><textarea id="fc" placeholder={awaiting ? 'Information requested by Waymark' : 'Add a comment'} value={comment} onChange={e => setComment(e.target.value)} disabled={f.status === 'Closed' || user?.readOnly} data-testid="fault-comment" /></Field>
        <div className="row" style={{ marginTop: 8 }}>
          {awaiting
            ? <button className="btn btn-amber" disabled={busy || user?.readOnly} onClick={() => addComment(true)} data-testid="provide-info">{busy && <Spinner inline />} {drift ? 'Send reply' : 'Provide information'}</button>
            : <button className="btn btn-primary" disabled={busy || f.status === 'Closed' || user?.readOnly} onClick={() => addComment(false)} data-testid="add-comment">{busy && <Spinner inline />} {drift ? 'Post' : 'Add comment'}</button>}
          {!closed && <button className="btn" disabled={user?.readOnly} onClick={() => setStatus('Closed', 'Close')} data-testid="close-fault">{drift ? 'Mark done' : 'Close fault'}</button>}
          {closed && <button className="btn" disabled={user?.readOnly} onClick={() => setStatus('Open', 'Reopen')} data-testid="reopen-fault">Reopen fault</button>}
        </div>
      </div>
      {dialog}
    </>
  );
}
