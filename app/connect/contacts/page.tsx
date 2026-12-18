'use client';
import { useState } from 'react';
import { Breadcrumb, Field, Notice, EmptyState } from '@/components/ui';
import { CONTACTS, managerForPostcode, RegionalManager } from '@/lib/data/technical';
import { useStore } from '@/lib/store';

export default function Contacts() {
  const { log, dealer } = useStore();
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [pc, setPc] = useState('');
  const [mgr, setMgr] = useState<RegionalManager | null | undefined>(undefined);
  const [pcErr, setPcErr] = useState<string | null>(null);
  const s = q.trim().toLowerCase();
  const rows = CONTACTS.filter(c => !s || [c.dept, c.name, c.phone, c.email].some(x => x.toLowerCase().includes(s)));
  const copy = async (text: string, key: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard may be blocked; still show feedback */ }
    setCopied(key); log('contact-copy', { text }); setTimeout(() => setCopied(c => (c === key ? null : c)), 2000);
  };
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Connect' }, { label: 'Contact information' }]} />
      <div className="content">
        <h1>Contact information</h1>
        <div className="row" style={{ marginBottom: 10 }}>
          <Field label="Search departments" htmlFor="ct-q"><input id="ct-q" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. warranty, 960520" /></Field>
        </div>
        {rows.length === 0 ? <EmptyState>No departments match “{q}”.</EmptyState> : (
          <table className="grid" data-testid="contacts-table">
            <thead><tr><th>Department</th><th>Phone</th><th>Email</th><th>Hours</th></tr></thead>
            <tbody>{rows.map(c => (
              <tr key={c.dept}>
                <td><strong>{c.dept}</strong><div className="small muted">{c.name}{c.notes ? ` — ${c.notes}` : ''}</div></td>
                <td className="nowrap">{c.phone} <button className="btn btn-sm" onClick={() => copy(c.phone, c.dept + 'p')} aria-label={`Copy phone number for ${c.dept}`}>{copied === c.dept + 'p' ? 'Copied ✓' : 'Copy'}</button></td>
                <td className="nowrap"><a href={`mailto:${c.email}`}>{c.email}</a> <button className="btn btn-sm" onClick={() => copy(c.email, c.dept + 'e')} aria-label={`Copy email for ${c.dept}`}>{copied === c.dept + 'e' ? 'Copied ✓' : 'Copy'}</button></td>
                <td className="small">{c.hours}</td>
              </tr>))}</tbody>
          </table>
        )}
        <h3 style={{ marginTop: 20 }}>Find your regional manager</h3>
        <form className="row" onSubmit={e => {
          e.preventDefault(); setPcErr(null);
          const v = pc.trim().toUpperCase();
          if (!v) { setPcErr('Enter a postcode.'); setMgr(undefined); return; }
          if (!/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/.test(v) && !/^[A-Z]{1,2}\d[A-Z\d]?$/.test(v)) { setPcErr('That does not look like a UK postcode (e.g. YO99 1AA or YO99).'); setMgr(undefined); return; }
          const m = managerForPostcode(v); setMgr(m); log('regional-manager-lookup', { postcode: v, found: !!m });
        }}>
          <Field label="Postcode" htmlFor="rm-pc" error={pcErr} hint={dealer ? `Your site: ${dealer.postcode}` : undefined}><input id="rm-pc" value={pc} onChange={e => setPc(e.target.value)} /></Field>
          <button className="btn" style={{ alignSelf: 'flex-end' }}>Look up</button>
        </form>
        {mgr === null && <Notice kind="warn">No regional manager covers that postcode area. Contact the Dealer Support Desk.</Notice>}
        {mgr && <Notice kind="success"><strong>{mgr.region}:</strong> {mgr.name} · {mgr.phone} · <a href={`mailto:${mgr.email}`}>{mgr.email}</a></Notice>}
      </div>
    </>
  );
}
