'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useCol } from '@/lib/store';
import { modelById, brandName } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, Notice, StatusPill } from '@/components/ui';
import { DARecord } from '../../_components/hooks';

export default function DADetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [das] = useCol<DARecord[]>('deliveryAcceptance', []);
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => setSubmitted(new URLSearchParams(window.location.search).has('submitted')), []);
  const d = das.find(x => x.id === id) as (DARecord & { rejectReason?: string }) | undefined;
  const m = d && modelById(d.modelId);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Delivery Acceptance', href: '/warranty/delivery-acceptance' }, { label: id }]} />
      <div className="content">
        {!d ? <Notice kind="error">Checksheet {id} was not found.</Notice> : (<>
          {submitted && <Notice kind="success">Checksheet {d.id} submitted successfully.</Notice>}
          <h1>Delivery acceptance {d.id} <StatusPill status={d.outcome} /></h1>
          <dl className="kv" data-testid="da-detail">
            <dt>Chassis</dt><dd>{d.chassis}</dd><dt>Model</dt><dd>{m && `${brandName(m.brand)} ${m.name} ${m.year}`}</dd>
            <dt>Delivery date</dt><dd>{fmtDate(d.deliveryDate)}</dd><dt>Driver</dt><dd>{d.driver}</dd>
            <dt>Keys</dt><dd>{d.keys}</dd><dt>Documents</dt><dd>{d.docs.join(', ') || 'None'}</dd>
            <dt>Signed by</dt><dd>{d.signature}</dd>{d.rejectReason && <><dt>Rejection reason</dt><dd>{d.rejectReason}</dd></>}
          </dl>
          <h3>Damage</h3>
          {Object.keys(d.damage).length === 0 ? <p>No damage recorded.</p> : (
            <table className="grid"><thead><tr><th>Area</th><th>Level</th><th>Notes</th><th>Photos</th></tr></thead>
              <tbody>{Object.entries(d.damage).map(([a, x]) => <tr key={a}><td>{a}</td><td>{x.level}</td><td>{x.notes}</td><td>{x.photos.map(p => p.name).join(', ')}</td></tr>)}</tbody></table>
          )}
          {d.outcome === 'Accepted with damage' && <p><Link className="btn btn-primary" href={`/warranty/claims/new?chassis=${d.chassis}&type=Transit%20damage`} data-testid="da-raise-claim">Raise transit damage claim</Link></p>}
        </>)}
      </div>
    </>
  );
}
