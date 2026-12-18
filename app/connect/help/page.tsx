'use client';
import { useState } from 'react';
import { Breadcrumb, Field, Notice, Spinner } from '@/components/ui';
import { FAQS } from '@/lib/data/technical';
import { useCol, useStore, newId } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { useBreaks } from '../../technical/download';

export interface Ticket { id: string; subject: string; category: string; priority: string; message: string; chassis?: string; createdAt: string; attachment?: string }

export default function Help() {
  const { user, log, showServerError } = useStore();
  const { L } = useBreaks();
  const [tickets, setTickets] = useCol<Ticket[]>('tickets', []);
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ subject: '', category: '', priority: 'Normal', message: '', chassis: '', email: user?.email ?? '' });
  const [file, setFile] = useState<File | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const s = q.trim().toLowerCase();
  const faqs = FAQS.filter(f => !s || f.q.toLowerCase().includes(s) || f.a.toLowerCase().includes(s));
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.subject.trim()) er.subject = 'Enter a subject.';
    else if (form.subject.length > 80) er.subject = 'Subject must be 80 characters or fewer.';
    if (!form.category) er.category = 'Choose a category.';
    if (form.message.trim().length < 20) er.message = 'Describe the problem in at least 20 characters.';
    if (form.message.length > 2000) er.message = 'Message must be 2,000 characters or fewer.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) er.email = 'Enter a valid email address.';
    if (form.chassis && !/^([A-Z0-9]{7}|[A-Z0-9]{17})$/i.test(form.chassis.replace(/\s/g, ''))) er.chassis = 'Chassis must be 7 characters, or a 17-character VIN.';
    if (file && file.size > 5 * 1024 * 1024) er.file = 'Attachments must be 5 MB or smaller.';
    if (file && !/\.(png|jpe?g|pdf)$/i.test(file.name)) er.file = 'Only PNG, JPG or PDF files are accepted.';
    if (form.priority === 'Urgent' && form.category !== 'Account access' && form.category !== 'Vehicle safety') er.priority = 'Urgent priority is only for account access or vehicle safety issues.';
    setErrs(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const t = await simulate<Ticket>(() => ({ id: newId('HC'), subject: form.subject.trim(), category: form.category, priority: form.priority, message: form.message.trim(), chassis: form.chassis || undefined, createdAt: new Date().toISOString(), attachment: file?.name }));
      setTickets(ts => [t, ...ts]); setDone(t); log('help-ticket', { id: t.id, category: t.category });
      setForm(f => ({ ...f, subject: '', category: '', priority: 'Normal', message: '', chassis: '' })); setFile(null);
    } catch (err) { showServerError(err); } finally { setBusy(false); }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Connect' }, { label: 'Help Centre' }]} />
      <div className="content">
        <h1>Help Centre</h1>
        <div className="grid2" style={{ gridTemplateColumns: '1.1fr 1fr', alignItems: 'start' }}>
          <div className="faq">
            <h3>Frequently asked questions</h3>
            <Field label="Search help articles" htmlFor="faq-q"><input id="faq-q" type="search" value={q} onChange={e => setQ(e.target.value)} /></Field>
            <div style={{ marginTop: 8 }}>
              {faqs.length === 0 && <p className="muted">No articles match. Use the form to contact us.</p>}
              {faqs.map(f => <details key={f.q}><summary>{f.q} <span className="small muted">· {f.cat}</span></summary><p>{f.a}</p></details>)}
            </div>
            {tickets.length > 0 && <>
              <h3>Your tickets</h3>
              <table className="grid small"><thead><tr><th>Ref</th><th>Subject</th><th>Raised</th></tr></thead>
                <tbody>{tickets.map(t => <tr key={t.id}><td>{t.id}</td><td>{t.subject}</td><td>{new Date(t.createdAt).toLocaleString('en-GB')}</td></tr>)}</tbody></table>
            </>}
          </div>
          <div className="panel"><div className="panel-h"><h2>Contact Dealer Support</h2></div><div className="panel-b">
            {done && <Notice kind="success">Ticket <strong>{done.id}</strong> created. We aim to reply within 1 working day.</Notice>}
            <form onSubmit={submit} noValidate className="stack" data-testid="help-form">
              <Field label="Subject" htmlFor="h-sub" required error={errs.subject}><input id="h-sub" value={form.subject} onChange={e => set('subject', e.target.value)} maxLength={120} /></Field>
              <Field label="Category" htmlFor="h-cat" required error={errs.category}><select id="h-cat" value={form.category} onChange={e => set('category', e.target.value)}><option value="">Select…</option>{['Account access', 'Parts', 'Warranty', 'Technical', 'Vehicle safety', 'Website problem', 'Other'].map(c => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Priority" htmlFor="h-pri" error={errs.priority}><div className="seg" id="h-pri">{['Low', 'Normal', 'High', 'Urgent'].map(p => <label key={p}><input type="radio" name="pri" checked={form.priority === p} onChange={() => set('priority', p)} /><span>{p}</span></label>)}</div></Field>
              <Field label="Chassis / VIN (optional)" htmlFor="h-ch" error={errs.chassis}><input id="h-ch" value={form.chassis} onChange={e => set('chassis', e.target.value)} /></Field>
              <Field label="Reply-to email" htmlFor="h-em" required error={errs.email}><input id="h-em" type="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
              <Field label="Message" htmlFor="h-msg" required error={errs.message} hint={`${form.message.length}/2000`}><textarea id="h-msg" value={form.message} onChange={e => set('message', e.target.value)} /></Field>
              <Field label="Attachment (PNG, JPG or PDF, max 5 MB)" htmlFor="h-file" error={errs.file}><input id="h-file" type="file" onChange={e => setFile(e.target.files?.[0] ?? null)} /></Field>
              <button className="btn btn-primary" disabled={busy}>{busy && <Spinner inline />} {L('Submit ticket', 'Send')}</button>
            </form>
          </div></div>
        </div>
      </div>
    </>
  );
}
