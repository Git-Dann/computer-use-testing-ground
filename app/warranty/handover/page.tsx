'use client';
import Link from 'next/link';
import { useCol } from '@/lib/store';
import { modelById, brandName } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, EmptyState } from '@/components/ui';
import { HandoverRecord } from '../_components/hooks';

export default function HOList() {
  const [hos] = useCol<HandoverRecord[]>('handover', []);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Handover' }]} />
      <div className="content">
        <div className="row" style={{ justifyContent: 'space-between' }}><h1>Handovers</h1><Link className="btn btn-primary" href="/warranty/handover/new">Submit handover</Link></div>
        {hos.length === 0 ? <EmptyState>No handovers have been submitted from this account yet.</EmptyState> : (
          <table className="grid" data-testid="handover-list"><thead><tr><th>Ref</th><th>Chassis</th><th>Model</th><th>Customer</th><th>Handover</th><th>Finance</th></tr></thead>
            <tbody>{hos.map(h => { const m = modelById(h.modelId); return <tr key={h.id}><td><Link href={`/warranty/handover/${h.id}`}>{h.id}</Link></td><td>{h.chassis}</td><td>{m && `${brandName(m.brand)} ${m.name} ${m.year}`}</td><td>{h.customer.title} {h.customer.first} {h.customer.last}</td><td>{fmtDate(h.handoverDate)}</td><td>{h.finance}</td></tr>; })}</tbody></table>
        )}
      </div>
    </>
  );
}
