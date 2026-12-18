'use client';
import { use } from 'react';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { creditNotesFrom } from '@/lib/data/warranty';
import { dealerByCode, modelById, brandName } from '@/lib/data/catalog';
import { fmtDate, money } from '@/lib/rng';
import { Breadcrumb, Notice } from '@/components/ui';
import { BrandMark } from '@/components/Icons';
import { useClaims } from '../../_components/hooks';

export default function CreditNote({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { claims } = useClaims();
  const { dealer, log } = useStore();
  const n = creditNotesFrom(claims).find(x => x.id === decodeURIComponent(id).toUpperCase());
  const c = n && claims.find(x => x.id === n.claimId);
  const d = dealerByCode(c?.dealer ?? dealer?.code ?? '10HARBR');
  const m = c && modelById(c.modelId);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Credit notes', href: '/warranty/credit-notes' }, { label: id }]} />
      <div className="content">
        {!n || !c ? <Notice kind="error">Credit note {id} was not found.</Notice> : (
          <div className="w-form" style={{ maxWidth: 760 }} data-testid="credit-note">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row"><BrandMark size={44} /><div><strong>Waymark Leisure Group</strong><div className="small muted">Warranty Department · fictional sandbox document</div></div></div>
              <div className="right"><h1 style={{ margin: 0 }}>CREDIT NOTE</h1><div>{n.id}</div><div className="small">{fmtDate(n.date)} · {n.status}</div></div>
            </div>
            <hr />
            <p><strong>To:</strong> {d?.code} – {d?.name}, {d?.town} {d?.postcode} · Account {d?.account}</p>
            <p><strong>Re:</strong> Claim <Link href={`/warranty/claims/${c.id}`}>{c.id}</Link> · {m && `${brandName(m.brand)} ${m.name} ${m.year}`} · chassis {c.chassis}</p>
            <table className="grid"><thead><tr><th>Description</th><th className="right">Qty / h</th><th className="right">Amount</th></tr></thead>
              <tbody>
                {c.parts.filter(p => p.authorisedQty).map(p => <tr key={p.partNo}><td>Part {p.partNo} {p.desc}</td><td className="right">{p.authorisedQty}</td><td className="right">{money((p.authorisedQty ?? 0) * p.unitPrice)}</td></tr>)}
                {c.labour.filter(l => l.authorisedHours).map(l => <tr key={l.op}><td>Labour {l.op} {l.desc}</td><td className="right">{l.authorisedHours}</td><td className="right">{money((l.authorisedHours ?? 0) * c.labourRate)}</td></tr>)}
              </tbody></table>
            <table className="totals" style={{ marginTop: 10 }}><tbody>
              <tr><td>Net</td><td className="right">{money(n.amount)}</td></tr><tr><td>VAT @ 20%</td><td className="right">{money(n.vat)}</td></tr>
              <tr className="grand"><td>Total credit</td><td className="right" data-testid="credit-total">{money(n.amount + n.vat)}</td></tr></tbody></table>
            <div className="row no-print" style={{ marginTop: 12 }}><button className="btn" onClick={() => { log('credit-note-printed', { id: n.id }); window.print(); }} data-testid="credit-print">Print / save as PDF</button></div>
          </div>
        )}
      </div>
    </>
  );
}
