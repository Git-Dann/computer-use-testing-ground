'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useCol } from '@/lib/store';
import { modelById, brandName } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { PDI_SECTIONS } from '@/lib/data/warranty';
import { Breadcrumb, Notice } from '@/components/ui';
import { PDIRecord } from '../../_components/hooks';

export default function PDIDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [pdis] = useCol<PDIRecord[]>('pdi', []);
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => setSubmitted(new URLSearchParams(window.location.search).has('submitted')), []);
  const p = pdis.find(x => x.id === id);
  const m = p && modelById(p.modelId);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Pre Delivery Inspection', href: '/warranty/pdi' }, { label: id }]} />
      <div className="content">
        {!p ? <Notice kind="error">PDI {id} was not found.</Notice> : (<>
          {submitted && <Notice kind="success">PDI {p.id} submitted. {p.failures ? `${p.failures} failure(s) recorded.` : 'All checks passed.'}</Notice>}
          <h1>PDI {p.id}</h1>
          <dl className="kv" data-testid="pdi-detail"><dt>Chassis</dt><dd>{p.chassis}</dd><dt>Model</dt><dd>{m && `${brandName(m.brand)} ${m.name} ${m.year}`}</dd><dt>Date</dt><dd>{fmtDate(p.date)}</dd><dt>Technician</dt><dd>{p.technician}</dd><dt>Gas pressure</dt><dd>{p.gasPressure || '—'} mbar</dd><dt>RCD trip</dt><dd>{p.rcdMs} ms</dd></dl>
          {PDI_SECTIONS.map(s => (
            <div key={s.name}><h3>{s.name}</h3>
              <table className="grid"><tbody>{s.items.map(i => { const r = p.results[`${s.name}::${i}`]; return <tr key={i}><td>{i}</td><td style={{ width: 80, color: r?.r === 'Fail' ? 'var(--bad)' : undefined, fontWeight: 600 }}>{r?.r}</td><td>{r?.remark}{r?.r === 'Fail' && <> · <Link href={`/warranty/claims/new?chassis=${p.chassis}&type=PDI%20rectification&complaint=${encodeURIComponent('PDI failure: ' + i)}`}>Raise claim</Link></>}</td></tr>; })}</tbody></table>
            </div>
          ))}
        </>)}
      </div>
    </>
  );
}
