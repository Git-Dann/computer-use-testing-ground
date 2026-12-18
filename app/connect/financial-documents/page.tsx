'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Field, EmptyState, StatusPill, Pager, Notice } from '@/components/ui';
import { finDocsFor } from '@/lib/data/technical';
import { useStore } from '@/lib/store';
import { fmtDate, money } from '@/lib/rng';
import { simulate } from '@/lib/lab';
import { downloadBlob, makePdf } from '../../technical/download';

export default function FinancialDocs() {
  const { user, dealer, log, showServerError } = useStore();
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const docs = useMemo(() => (dealer ? finDocsFor(dealer.code) : []), [dealer]);
  if (!user?.financial) return (
    <div className="forbidden" data-testid="forbidden"><h1>Access denied</h1><p>Financial documents are only available to accounts with the Finance role.</p><Link className="btn" href="/">Return to Home</Link></div>
  );
  const dateErr = from && to && from > to ? 'The “From” date must be before the “To” date.' : null;
  const rows = dateErr ? [] : docs.filter(d => (!type || d.type === type) && (!status || d.status === status) && (!from || d.date >= from) && (!to || d.date <= to));
  const pages = Math.max(1, Math.ceil(rows.length / 15));
  const p = Math.min(page, pages);
  const outstanding = docs.filter(d => d.status === 'Outstanding' || d.status === 'Overdue').reduce((a, d) => a + d.amount, 0);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Connect' }, { label: 'Financial documents' }]} />
      <div className="content">
        <h1>Financial documents — {dealer?.code}</h1>
        <p>Account {dealer?.account} · Balance outstanding: <strong>{money(outstanding)}</strong></p>
        {docs.some(d => d.status === 'Overdue') && <Notice kind="error">You have overdue invoices. Parts orders may be placed on hold.</Notice>}
        <div className="row" style={{ alignItems: 'flex-end', marginBottom: 10 }}>
          <Field label="Type" htmlFor="fd-type"><select id="fd-type" value={type} onChange={e => { setType(e.target.value); setPage(1); }}><option value="">All</option><option>Invoice</option><option>Credit note</option><option>Statement</option></select></Field>
          <Field label="Status" htmlFor="fd-status"><select id="fd-status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">All</option><option>Paid</option><option>Outstanding</option><option>Overdue</option><option>Credited</option></select></Field>
          <Field label="From" htmlFor="fd-from" error={dateErr}><input id="fd-from" type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }} /></Field>
          <Field label="To" htmlFor="fd-to"><input id="fd-to" type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }} /></Field>
          <button className="btn btn-sm" onClick={() => { setType(''); setStatus(''); setFrom(''); setTo(''); }}>Reset</button>
        </div>
        {rows.length === 0 ? <EmptyState>No documents for the selected filters.</EmptyState> : (
          <table className="grid" data-testid="financial-table">
            <thead><tr><th>Date</th><th>Type</th><th>Reference</th><th className="right">Amount</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.slice((p - 1) * 15, p * 15).map(d => (
              <tr key={d.id}><td>{fmtDate(d.date)}</td><td>{d.type}</td><td>{d.ref}</td><td className="right">{money(d.amount)}</td><td><StatusPill status={d.status} /></td>
                <td><button className="btn btn-sm" onClick={async () => {
                  try { await simulate(() => null); downloadBlob(`${d.ref}.pdf`, makePdf([`Waymark Leisure Group (fictional) - ${d.type}`, `Ref ${d.ref}`, `Dealer ${dealer?.code}`, `Date ${fmtDate(d.date)}`, `Amount ${money(d.amount)}`])); log('financial-download', { ref: d.ref }); }
                  catch (e) { showServerError(e); }
                }}>PDF</button></td></tr>))}</tbody>
          </table>
        )}
        <Pager page={p} pages={pages} onPage={setPage} maxShown={8} />
      </div>
    </>
  );
}
