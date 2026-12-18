'use client';
import Link from 'next/link';
import { useCol } from '@/lib/store';
import { modelById, brandName } from '@/lib/data/catalog';
import { fmtDate } from '@/lib/rng';
import { PDI_ITEM_COUNT } from '@/lib/data/warranty';
import { Breadcrumb, EmptyState, StatusPill } from '@/components/ui';
import { PDIRecord } from '../_components/hooks';

export default function PDIList() {
  const [pdis] = useCol<PDIRecord[]>('pdi', []);
  const [drafts] = useCol<Record<string, { chassis: string; modelId: string; results: Record<string, unknown>; savedAt: string }>>('drafts', {});
  const pdiDrafts = Object.entries(drafts).filter(([k]) => k.startsWith('pdi:'));
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Pre Delivery Inspection' }]} />
      <div className="content">
        <div className="row" style={{ justifyContent: 'space-between' }}><h1>Pre Delivery Inspections</h1><Link className="btn btn-primary" href="/warranty/pdi/new">Submit PDI checklist</Link></div>
        {pdiDrafts.length > 0 && (<><h3>Drafts in progress</h3>
          <table className="grid" data-testid="pdi-drafts"><thead><tr><th>Chassis</th><th>Progress</th><th>Last saved</th><th /></tr></thead>
            <tbody>{pdiDrafts.map(([k, d]) => <tr key={k}><td>{d.chassis}</td><td>{Object.keys(d.results).length}/{PDI_ITEM_COUNT}</td><td>{d.savedAt}</td><td><Link href={`/warranty/pdi/new?chassis=${d.chassis}`}>Continue</Link></td></tr>)}</tbody></table></>)}
        <h3>Submitted</h3>
        {pdis.length === 0 ? <EmptyState>No PDIs submitted yet.</EmptyState> : (
          <table className="grid" data-testid="pdi-list"><thead><tr><th>Ref</th><th>Chassis</th><th>Model</th><th>Date</th><th>Technician</th><th>Result</th></tr></thead>
            <tbody>{pdis.map(p => { const m = modelById(p.modelId); return <tr key={p.id}><td><Link href={`/warranty/pdi/${p.id}`}>{p.id}</Link></td><td>{p.chassis}</td><td>{m && `${brandName(m.brand)} ${m.name} ${m.year}`}</td><td>{fmtDate(p.date)}</td><td>{p.technician}</td><td><StatusPill status={p.failures ? `${p.failures} fail(s)` : 'Complete'} /></td></tr>; })}</tbody></table>
        )}
      </div>
    </>
  );
}
