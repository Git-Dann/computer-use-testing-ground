'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SANDBOX_TODAY, fmtDate, money } from '@/lib/rng';
import { modelById, brandName } from '@/lib/data/catalog';
import { claimTotals, claimAuthorised, EvidenceFile } from '@/lib/data/warranty';
import { Breadcrumb, Field, Modal, Notice, Spinner, StatusPill, useConfirm } from '@/components/ui';
import Upload from '../../_components/Upload';
import { useClaims, useReadOnly, useBreaks } from '../../_components/hooks';

export default function ClaimDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { log, showServerError, dealer } = useStore();
  const ro = useReadOnly();
  const { L } = useBreaks();
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const { claims, update, remove } = useClaims();
  const [submitted, setSubmitted] = useState(false);
  const [reply, setReply] = useState('');
  const [files, setFiles] = useState<EvidenceFile[]>([]);
  const [newHours, setNewHours] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appeal, setAppeal] = useState('');
  const [msgNote, setMsgNote] = useState('');
  useEffect(() => setSubmitted(new URLSearchParams(window.location.search).has('submitted')), []);

  const c = claims.find(x => x.id.toUpperCase() === decodeURIComponent(id).toUpperCase());
  if (!c) return (<><Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Warranty Claims', href: '/warranty/claims' }, { label: id }]} />
    <div className="content"><Notice kind="error">Claim {decodeURIComponent(id)} was not found. It may have been deleted, or belong to another dealer.</Notice><Link href="/warranty/claims">Back to claims</Link></div></>);
  if (c.dealer !== (dealer?.code ?? '10HARBR')) return (<div className="content"><Notice kind="error">Access denied: claim {c.id} belongs to another dealer.</Notice></div>);

  const m = modelById(c.modelId);
  const t = claimTotals(c);
  const auth = claimAuthorised(c);
  const showAuth = ['Approved', 'Partially approved', 'Paid'].includes(c.status);

  async function respond() {
    if (reply.trim().length < 5) { setErr('Enter a response to the query (at least 5 characters).'); return; }
    setBusy(true); setErr(null);
    try {
      await simulate(() => null);
      const labour = c!.labour.map(l => (newHours[l.op] && !isNaN(Number(newHours[l.op])) ? { ...l, hours: Number(newHours[l.op]) } : l));
      update(c!.id, {
        status: 'Submitted', labour, evidence: [...c!.evidence, ...files],
        messages: [...c!.messages, { from: 'dealer', at: SANDBOX_TODAY, text: reply.trim(), attachments: files }],
        timeline: [...c!.timeline, { at: SANDBOX_TODAY, status: 'Submitted', note: 'Dealer responded to query and resubmitted' }],
      });
      log('claim-query-responded', { id: c!.id, attachments: files.length, hoursChanged: Object.keys(newHours).length });
      setReply(''); setFiles([]); setNewHours({});
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  }

  async function sendMessage() {
    if (!msgNote.trim()) return;
    update(c!.id, { messages: [...c!.messages, { from: 'dealer', at: SANDBOX_TODAY, text: msgNote.trim() }] });
    log('claim-message-sent', { id: c!.id });
    setMsgNote('');
  }

  async function doAppeal() {
    if (appeal.trim().length < 20) { setErr('Appeal reason must be at least 20 characters.'); return; }
    setBusy(true);
    try {
      await simulate(() => null);
      update(c!.id, { status: 'In review', appealed: true, messages: [...c!.messages, { from: 'dealer', at: SANDBOX_TODAY, text: 'APPEAL: ' + appeal.trim() }], timeline: [...c!.timeline, { at: SANDBOX_TODAY, status: 'In review', note: 'Appeal lodged by dealer' }] });
      log('claim-appealed', { id: c!.id });
      setAppealOpen(false); setAppeal(''); setErr(null);
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  }

  async function cancelClaim() {
    if (!(await confirm(`Cancel claim ${c!.id}? This cannot be undone.`))) return;
    update(c!.id, { status: 'Cancelled', timeline: [...c!.timeline, { at: SANDBOX_TODAY, status: 'Cancelled', note: 'Cancelled by dealer' }] });
    log('claim-cancelled', { id: c!.id });
  }

  async function deleteDraft() {
    if (!(await confirm(`Delete draft ${c!.id}? This cannot be undone.`))) return;
    remove(c!.id); log('claim-draft-deleted', { id: c!.id });
    router.push('/warranty/claims?status=Draft');
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Warranty Claims', href: '/warranty/claims' }, { label: c.id }]} />
      <div className="content" data-testid="claim-detail">
        {submitted && <Notice kind="success">Claim {c.id} submitted. Waymark aims to review claims within 5 working days.</Notice>}
        <div className="claim-head">
          <div><h1>Claim {c.id} <StatusPill status={c.status} /></h1>
            <p className="muted">{c.type} · {m && `${brandName(m.brand)} ${m.name} ${m.year}`} · chassis {c.chassis}{c.dealerRef && ` · your ref ${c.dealerRef}`}</p></div>
          <div className="row no-print">
            {c.status === 'Draft' && <><Link className="btn btn-primary" href={`/warranty/claims/new?draft=${c.id}&step=${c.step ?? 1}`} data-testid="claim-continue">Continue editing</Link><button className="btn btn-danger" disabled={ro} onClick={deleteDraft} data-testid="claim-delete">Delete draft</button></>}
            {['Submitted', 'In review'].includes(c.status) && <button className="btn" disabled={ro} onClick={cancelClaim} data-testid="claim-cancel">Cancel claim</button>}
            {c.creditNote && <Link className="btn" href={`/warranty/credit-notes/${c.creditNote}`} data-testid="claim-credit-note">Credit note {c.creditNote}</Link>}
            <button className="btn" onClick={() => window.print()}>Print</button>
          </div>
        </div>
        {err && <Notice kind="error">{err}</Notice>}
        {c.status === 'Rejected' && (
          <Notice kind="error"><strong>Rejected:</strong> {c.rejectionReason ?? 'No reason given.'}
            <div style={{ marginTop: 6 }}>{c.appealed ? <em>An appeal has already been lodged for this claim — only one appeal is allowed.</em> : <button className="btn btn-sm" disabled={ro} onClick={() => setAppealOpen(true)} data-testid="claim-appeal">Appeal decision</button>}</div>
          </Notice>
        )}
        {c.status === 'Queried' && <Notice kind="warn"><strong>Waymark has queried this claim.</strong> Respond below and resubmit.</Notice>}

        <div className="cols-2">
          <div className="stack">
            <section className="w-form">
              <h2>Fault</h2>
              <dl className="kv">
                <dt>Fault</dt><dd>{c.faultArea} › {c.component} › {c.symptom} <span className="muted">({c.faultCode})</span></dd>
                <dt>Failure date</dt><dd>{fmtDate(c.failureDate)}</dd><dt>Repair date</dt><dd>{fmtDate(c.repairDate)}</dd>
                {c.mileage != null && <><dt>Mileage</dt><dd>{c.mileage.toLocaleString()}</dd></>}
                <dt>Complaint</dt><dd>{c.complaint || '—'}</dd><dt>Cause</dt><dd>{c.cause || '—'}</dd><dt>Correction</dt><dd>{c.correction || '—'}</dd>
                {c.duplicateReason && <><dt>Duplicate reason</dt><dd>{c.duplicateReason}</dd></>}
              </dl>
              <h2>Parts</h2>
              {c.parts.length === 0 ? <p className="muted">No parts.</p> : (
                <table className="grid" data-testid="claim-detail-parts"><thead><tr><th>Part</th><th>Description</th><th>Source</th><th>Qty</th><th>Unit</th><th>Claimed</th>{showAuth && <th>Authorised</th>}</tr></thead>
                  <tbody>{c.parts.map(p => <tr key={p.partNo}><td>{p.partNo}</td><td>{p.desc}</td><td>{p.source === 'own' ? 'Own stock' : 'Waymark'}</td><td>{p.qty}</td><td>{money(p.unitPrice)}</td><td>{money(p.qty * p.unitPrice)}</td>{showAuth && <td style={{ color: (p.authorisedQty ?? 0) < p.qty ? 'var(--bad)' : undefined }}>{p.authorisedQty ?? 0} × = {money((p.authorisedQty ?? 0) * p.unitPrice)}</td>}</tr>)}</tbody></table>
              )}
              <h2>Labour @ {money(c.labourRate)}/h</h2>
              {c.labour.length === 0 ? <p className="muted">No labour.</p> : (
                <table className="grid" data-testid="claim-detail-labour"><thead><tr><th>Op</th><th>Description</th><th>Std</th><th>Claimed</th>{showAuth && <th>Authorised</th>}{c.status === 'Queried' && <th>Amend hours</th>}</tr></thead>
                  <tbody>{c.labour.map(l => <tr key={l.op}><td>{l.op}</td><td>{l.desc}{l.justification && <div className="small muted">Justification: {l.justification}</div>}</td><td>{l.std}h</td><td>{l.hours}h · {money(l.hours * c.labourRate)}</td>{showAuth && <td style={{ color: (l.authorisedHours ?? 0) < l.hours ? 'var(--bad)' : undefined }}>{l.authorisedHours ?? 0}h · {money((l.authorisedHours ?? 0) * c.labourRate)}</td>}
                    {c.status === 'Queried' && <td><input aria-label={`Amend hours ${l.op}`} placeholder={String(l.hours)} style={{ width: 60 }} value={newHours[l.op] ?? ''} onChange={e => setNewHours(h => ({ ...h, [l.op]: e.target.value }))} /></td>}</tr>)}</tbody></table>
              )}
              <table className="totals" style={{ marginTop: 10 }}><tbody>
                <tr><td>Claimed</td><td className="right">{money(t.total)}</td></tr>
                {showAuth && <tr className="grand"><td>Authorised</td><td className="right" data-testid="claim-authorised">{money(auth.total)}</td></tr>}
                {showAuth && auth.total < t.total && <tr><td className="small muted">Reduction</td><td className="right small" style={{ color: 'var(--bad)' }}>−{money(t.total - auth.total)}</td></tr>}
              </tbody></table>
              <h2>Evidence</h2>
              {c.evidence.length === 0 ? <p className="muted">None attached.</p> : <ul className="file-list">{c.evidence.map(e => <li key={e.name}><span className={`fk fk-${e.kind}`}>{e.kind}</span>{e.name}</li>)}</ul>}
            </section>
          </div>
          <div className="stack">
            <section className="w-form">
              <h2>Status history</h2>
              <ul className="timeline" data-testid="claim-timeline">{c.timeline.map((x, i) => <li key={i}><strong>{x.status}</strong> <span className="small muted">{fmtDate(x.at)}</span>{x.note && <div className="small">{x.note}</div>}</li>)}</ul>
            </section>
            <section className="w-form">
              <h2>Messages</h2>
              <div className="thread" data-testid="claim-thread">
                {c.messages.length === 0 && <p className="muted small">No messages.</p>}
                {c.messages.map((x, i) => <div key={i} className={`bubble ${x.from}`}><div className="meta">{x.from === 'waymark' ? 'Waymark Warranty' : 'You'} · {fmtDate(x.at)}</div>{x.text}{x.attachments?.length ? <div className="small muted">📎 {x.attachments.map(a => a.name).join(', ')}</div> : null}</div>)}
              </div>
              {c.status === 'Queried' ? (
                <div className="stack" style={{ marginTop: 10 }} data-testid="query-response">
                  <Field label="Your response" htmlFor="q-reply" required><textarea id="q-reply" placeholder="Answer the query" value={reply} onChange={e => setReply(e.target.value)} /></Field>
                  <Upload files={files} onChange={setFiles} max={5} disabled={ro} testId="query-upload" />
                  <button className="btn btn-primary" disabled={busy || ro} onClick={respond} data-testid="query-resubmit">{busy && <Spinner inline label="Sending" />}{L('Respond & resubmit')}</button>
                </div>
              ) : c.status !== 'Draft' && c.status !== 'Cancelled' && (
                <div className="row" style={{ marginTop: 10 }}><input aria-label="Message to Waymark" placeholder="Message Waymark warranty…" value={msgNote} onChange={e => setMsgNote(e.target.value)} style={{ flex: 1 }} /><button className="btn btn-sm" disabled={ro || !msgNote.trim()} onClick={sendMessage}>Send message</button></div>
              )}
            </section>
          </div>
        </div>

        <Modal open={appealOpen} onClose={() => setAppealOpen(false)} title={`Appeal ${c.id}`} testId="appeal-modal"
          footer={<><button className="btn" onClick={() => setAppealOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={doAppeal} data-testid="appeal-submit">Lodge appeal</button></>}>
          <p>You can appeal a rejected claim <strong>once</strong>. Explain why the decision should be reviewed and attach any new evidence via messages.</p>
          <textarea aria-label="Appeal reason" placeholder="Appeal reason (at least 20 characters)" value={appeal} onChange={e => setAppeal(e.target.value)} />
        </Modal>
        {dialog}
      </div>
    </>
  );
}
