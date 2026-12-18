'use client';
import Link from 'next/link';
import { useCol } from '@/lib/store';
import { modelById, brandName } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, EmptyState, StatusPill } from '@/components/ui';
import { DARecord } from '../_components/hooks';

export default function DAList() {
  const [das] = useCol<DARecord[]>('deliveryAcceptance', []);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Delivery Acceptance' }]} />
      <div className="content">
        <div className="row" style={{ justifyContent: 'space-between' }}><h1>Submitted delivery acceptances</h1><Link className="btn btn-primary" href="/warranty/delivery-acceptance/new">Submit checksheet</Link></div>
        {das.length === 0 ? <EmptyState>No delivery acceptance checksheets have been submitted from this account yet.</EmptyState> : (
          <table className="grid" data-testid="da-list"><thead><tr><th>Ref</th><th>Chassis</th><th>Model</th><th>Delivered</th><th>Outcome</th><th>Damaged areas</th></tr></thead>
            <tbody>{das.map(d => { const m = modelById(d.modelId); return (
              <tr key={d.id}><td><Link href={`/warranty/delivery-acceptance/${d.id}`}>{d.id}</Link></td><td>{d.chassis}</td><td>{m && `${brandName(m.brand)} ${m.name} ${m.year}`}</td><td>{fmtDate(d.deliveryDate)}</td><td><StatusPill status={d.outcome} /></td><td>{Object.keys(d.damage).join(', ') || '—'}</td></tr>); })}</tbody></table>
        )}
      </div>
    </>
  );
}
