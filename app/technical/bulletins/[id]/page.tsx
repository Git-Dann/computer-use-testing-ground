'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Notice, StatusPill } from '@/components/ui';
import { bulletinById } from '@/lib/data/technical';
import { MODELS, brandName } from '@/lib/data/catalog';
import { useCol, useStore } from '@/lib/store';
import { fmtDate } from '@/lib/rng';
import { simulate } from '@/lib/lab';
import { downloadBlob, makePdf, useBreaks } from '../../download';

export default function BulletinDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const b = bulletinById(id);
  const { log, showServerError, user, ready } = useStore();
  const [, setRead] = useCol<Record<string, boolean>>('bulletinsRead', {});
  const [acks, setAcks] = useCol<Record<string, string>>('bulletinAcks', {});
  const { L } = useBreaks();
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (b && ready) { setRead(r => (r[b.id] ? r : { ...r, [b.id]: true })); log('bulletin-open', { id: b.id }); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b?.id, ready]);

  if (!b) return <div className="content"><Notice kind="error">Bulletin “{id}” was not found. It may have been withdrawn.</Notice><Link href="/technical/bulletins">Back to bulletins</Link></div>;
  const models = MODELS.filter(m => b.modelIds.includes(m.id));

  const download = async () => {
    setBusy(true);
    try {
      await simulate(() => null, { force404: b.attachment?.broken });
      downloadBlob(b.attachment!.name, makePdf([`Waymark Leisure Group - Technical Bulletin ${b.id}`, b.title, `Issued ${fmtDate(b.date)}`, '', ...b.body, '', 'FICTIONAL SANDBOX DOCUMENT']));
      log('bulletin-download', { id: b.id });
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Technical', href: '/technical' }, { label: 'Bulletins', href: '/technical/bulletins' }, { label: b.id }]} />
      <div className="content" data-testid="bulletin-detail">
        <h1>{b.id}: {b.title}</h1>
        <div className="row"><StatusPill status={b.category} /><span className="muted">Issued {fmtDate(b.date)} · Area: {b.area}</span></div>
        {b.requiresAck && !acks[b.id] && <Notice kind="warn">This is a {b.category.toLowerCase()} bulletin. You must acknowledge it before handing over affected vehicles.</Notice>}
        <h3>Summary</h3><p>{b.summary}</p>
        <h3>Details</h3>{b.body.map((p, i) => <p key={i}>{p}</p>)}
        <h3>Affected models ({models.length})</h3>
        <div style={{ maxHeight: 260, overflow: 'auto' }}>
          <table className="grid"><thead><tr><th>Year</th><th>Brand</th><th>Model</th><th></th></tr></thead>
            <tbody>{models.map(m => <tr key={m.id}><td>{m.year}</td><td>{brandName(m.brand)}</td><td>{m.name}</td><td><Link href={`/technical/blueprints?model=${m.id}&area=${encodeURIComponent(b.area)}`}>Blueprint</Link></td></tr>)}</tbody>
          </table>
        </div>
        <h3>Attachments</h3>
        {b.attachment ? <p><button className="btn btn-sm" onClick={download} disabled={busy}>{busy ? 'Preparing…' : `Download ${b.attachment.name}`}</button> <span className="small muted">PDF, {b.attachment.kb} KB</span></p> : <p className="muted">No attachments.</p>}
        <div className="row no-print" style={{ marginTop: 16 }}>
          <button className="btn" onClick={() => { log('bulletin-print', { id: b.id }); window.print(); }}>Print</button>
          <Link className="btn" href="/technical/bulletins">Back to list</Link>
        </div>
        {b.requiresAck && (
          <div className="panel" style={{ marginTop: 16 }}><div className="panel-b">
            {acks[b.id] ? <Notice kind="success">Acknowledged on {new Date(acks[b.id]).toLocaleString('en-GB')}.</Notice> : (
              <form onSubmit={e => { e.preventDefault(); if (!agree) { setErr('Tick the box to confirm you have read this bulletin.'); return; } setAcks(a => ({ ...a, [b.id]: new Date().toISOString() })); log('bulletin-ack', { id: b.id }); }}>
                {err && <Notice kind="error">{err}</Notice>}
                <label className="row"><input type="checkbox" checked={agree} onChange={e => { setAgree(e.target.checked); setErr(''); }} /> I have read and understood this bulletin</label>
                <button className="btn btn-primary" style={{ marginTop: 8 }} disabled={user?.readOnly}>{L('Acknowledge', 'Confirm read')}</button>
                {user?.readOnly && <span className="small muted"> Read-only accounts cannot acknowledge bulletins.</span>}
              </form>
            )}
          </div></div>
        )}
      </div>
    </>
  );
}
