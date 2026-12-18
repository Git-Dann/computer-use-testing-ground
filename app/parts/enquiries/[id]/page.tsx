'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, Notice, StatusPill } from '@/components/ui';
import PartsNav from '../../_components/PartsNav';
import { useEnquiries, RO_TITLE } from '../../_components/hooks';

export default function EnquiryDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, log, showServerError } = useStore();
  const { enquiries, reply, setStatus } = useEnquiries();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [isNew, setIsNew] = useState(false);
  useEffect(() => { setIsNew(new URLSearchParams(window.location.search).has('new')); }, []);
  const e = enquiries.find(x => x.id.toUpperCase() === decodeURIComponent(id).toUpperCase());
  const ro = !!user?.readOnly;
  if (!e) return <div className="content" data-testid="enquiry-not-found"><Notice kind="error">Enquiry {id} could not be found.</Notice><Link href="/parts/enquiries">Back to enquiries</Link></div>;
  const enq = e;
  async function send(ev: React.FormEvent) {
    ev.preventDefault();
    if (!text.trim()) { setErr('Type a message.'); return; }
    if (enq.status === 'Closed') { setErr('This enquiry is closed. Raise a new enquiry instead.'); return; }
    try { await simulate(() => null); } catch (x) { showServerError(x); return; }
    reply(enq.id, { at: new Date().toISOString(), from: 'dealer', author: user?.name ?? 'Dealer', text: text.trim() });
    if (enq.status === 'Answered') setStatus(enq.id, 'Open');
    log('enquiry-reply', { id: enq.id });
    setText(''); setErr('');
  }
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Parts Enquiries', href: '/parts/enquiries' }, { label: enq.id }]} />
      <PartsNav active="Parts Enquiries" />
      <div className="content" data-testid="enquiry-detail">
        {isNew && <Notice kind="success">Enquiry {enq.id} submitted.</Notice>}
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Enquiry {enq.id} <StatusPill status={enq.status} /></h1>
          {enq.status !== 'Closed' && <button className="btn" disabled={ro} title={ro ? RO_TITLE : undefined} onClick={() => { setStatus(enq.id, 'Closed'); log('enquiry-closed', { id: enq.id }); }} data-testid="enquiry-close">Close enquiry</button>}
        </div>
        <dl className="kv">
          <dt>Raised</dt><dd>{fmtDate(enq.createdAt)}</dd><dt>Chassis</dt><dd>{enq.chassis ?? '—'}</dd>
          <dt>Part</dt><dd>{enq.partNo ? <strong>{enq.partNo} </strong> : null}{enq.partDesc}</dd><dt>Area</dt><dd>{enq.area}</dd>
          <dt>Quantity</dt><dd>{enq.qty}</dd><dt>Urgency</dt><dd>{enq.urgency}</dd>
          <dt>Attachments</dt><dd>{enq.files.length ? enq.files.map(f => f.name).join(', ') : 'None'}</dd>
        </dl>
        <h3>Messages</h3>
        <div className="thread" data-testid="enquiry-thread">
          {enq.messages.length === 0 && <p className="muted">No messages.</p>}
          {enq.messages.map((m, i) => <div key={i} className={`m ${m.from}`}><div className="who">{m.author} · {m.at.replace('T', ' ').slice(0, 16)}</div>{m.text}</div>)}
        </div>
        <form onSubmit={send} style={{ marginTop: 12 }}>
          <label htmlFor="reply" className="small"><strong>Reply</strong></label>
          <textarea id="reply" value={text} onChange={x => setText(x.target.value)} disabled={ro || enq.status === 'Closed'} data-testid="enquiry-reply-text" />
          {err && <div className="row-msg err" role="alert">{err}</div>}
          <button className="btn btn-primary" disabled={ro || enq.status === 'Closed'} title={ro ? RO_TITLE : enq.status === 'Closed' ? 'Enquiry closed' : undefined} data-testid="enquiry-reply-send">Send reply</button>
        </form>
      </div>
    </>
  );
}
