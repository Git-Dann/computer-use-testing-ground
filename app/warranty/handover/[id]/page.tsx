'use client';
import { use, useEffect, useState } from 'react';
import { useCol } from '@/lib/store';
import { modelById, brandName } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, Notice } from '@/components/ui';
import { HandoverRecord } from '../../_components/hooks';

export default function HODetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [hos] = useCol<HandoverRecord[]>('handover', []);
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => setSubmitted(new URLSearchParams(window.location.search).has('submitted')), []);
  const h = hos.find(x => x.id === id);
  const m = h && modelById(h.modelId);
  const end = h ? (() => { const d = new Date(h.handoverDate); d.setFullYear(d.getFullYear() + 3); return d.toISOString().slice(0, 10); })() : '';
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Handover', href: '/warranty/handover' }, { label: id }]} />
      <div className="content">
        {!h ? <Notice kind="error">Handover {id} was not found.</Notice> : (<>
          {submitted && <Notice kind="success">Handover {h.id} submitted. Warranty registered from {fmtDate(h.handoverDate)} to {fmtDate(end)}.</Notice>}
          <h1>Handover {h.id}</h1>
          <dl className="kv" data-testid="handover-detail">
            <dt>Chassis</dt><dd>{h.chassis}</dd><dt>Model</dt><dd>{m && `${brandName(m.brand)} ${m.name} ${m.year}`}</dd>
            <dt>Customer</dt><dd>{h.customer.title} {h.customer.first} {h.customer.last}</dd>
            <dt>Contact</dt><dd>{h.customer.email} · {h.customer.phone}</dd>
            <dt>Address</dt><dd>{[h.customer.address1, h.customer.address2, h.customer.town, h.customer.postcode].filter(Boolean).join(', ')}</dd>
            <dt>Handover date</dt><dd>{fmtDate(h.handoverDate)}</dd><dt>Warranty</dt><dd>{fmtDate(h.handoverDate)} – {fmtDate(end)}</dd>
            <dt>Finance</dt><dd>{h.finance}</dd><dt>Part-exchange</dt><dd>{h.partEx ? `${h.partExDetails?.make} ${h.partExDetails?.model} ${h.partExDetails?.year} ${h.partExDetails?.value ? '£' + h.partExDetails.value : ''}` : 'No'}</dd>
            <dt>Marketing opt-in</dt><dd>{h.marketing ? 'Yes' : 'No'}</dd>
          </dl>
        </>)}
      </div>
    </>
  );
}
