'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { creditNotesFrom } from '@/lib/data/warranty';
import { fmtDate, money } from '@/lib/rng';
import { Breadcrumb, EmptyState, Pager, StatusPill } from '@/components/ui';
import { useClaims } from '../_components/hooks';

export default function CreditNotes() {
  const { claims } = useClaims();
  const { dealer } = useStore();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const notes = creditNotesFrom(claims.filter(c => c.dealer === (dealer?.code ?? '10HARBR'))).filter(n => !q || n.id.includes(q.toUpperCase()) || n.claimId.includes(q.toUpperCase()) || n.chassis.includes(q));
  const pages = Math.max(1, Math.ceil(notes.length / 20));
  const total = notes.reduce((a, n) => a + n.amount, 0);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Credit notes' }]} />
      <div className="content">
        <h1>Warranty credit notes</h1>
        <div className="row" style={{ marginBottom: 8 }}><input aria-label="Search credit notes" placeholder="Credit note, claim or chassis" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} /><span className="small muted">{notes.length} credit notes · total {money(total)} ex VAT</span></div>
        {notes.length === 0 ? <EmptyState>No credit notes found.</EmptyState> : (<>
          <table className="grid" data-testid="credit-notes"><thead><tr><th>Credit note</th><th>Date</th><th>Claim</th><th>Chassis</th><th className="right">Net</th><th className="right">VAT</th><th>Status</th></tr></thead>
            <tbody>{notes.slice((page - 1) * 20, page * 20).map(n => <tr key={n.id}><td><Link href={`/warranty/credit-notes/${n.id}`}>{n.id}</Link></td><td>{fmtDate(n.date)}</td><td><Link href={`/warranty/claims/${n.claimId}`}>{n.claimId}</Link></td><td>{n.chassis}</td><td className="right">{money(n.amount)}</td><td className="right">{money(n.vat)}</td><td><StatusPill status={n.status} /></td></tr>)}</tbody></table>
          <Pager page={page} pages={pages} onPage={setPage} />
        </>)}
      </div>
    </>
  );
}
