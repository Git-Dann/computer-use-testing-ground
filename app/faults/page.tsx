'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { FAULT_STATUSES, SEVERITIES, FAULT_CATEGORIES, Fault } from '@/lib/data/faults';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, Pager, StatusPill, EmptyState } from '@/components/ui';
import { useAllFaults } from './useFaults';

const PER = 15;
type SortKey = 'id' | 'created' | 'updated' | 'severity' | 'status' | 'chassis';
const SEV_ORDER: Record<string, number> = { 'Safety-critical': 0, High: 1, Medium: 2, Low: 3 };

export default function TrackFaults() {
  const all = useAllFaults();
  const { lab } = useStore();
  const drift = lab.breaks.includes('label-drift');
  const router = useRouter();
  const [f, setF] = useState({ q: '', status: '', severity: '', category: '', open: '', sort: 'updated' as SortKey, dir: 'desc', page: 1 });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setF(p => ({ ...p, q: q.get('q') ?? '', status: q.get('status') ?? '', severity: q.get('severity') ?? '', category: q.get('category') ?? '', open: q.get('open') ?? '', sort: (q.get('sort') as SortKey) ?? 'updated', dir: q.get('dir') ?? 'desc', page: Number(q.get('page') ?? 1) }));
  }, []);
  const update = (p: Partial<typeof f>) => {
    const n = { ...f, ...p, page: p.page ?? 1 }; setF(n);
    const q = new URLSearchParams();
    Object.entries(n).forEach(([k, v]) => { if (v && !(k === 'page' && v === 1)) q.set(k, String(v)); });
    router.replace(`/faults?${q}`, { scroll: false });
  };
  const rows = useMemo(() => {
    const r = all.filter(x => (!f.status || x.status === f.status) && (!f.severity || x.severity === f.severity) && (!f.category || x.category === f.category)
      && (!f.open || !['Resolved', 'Closed'].includes(x.status))
      && (!f.q || [x.id, x.chassis, x.description, x.sub].some(s => s.toLowerCase().includes(f.q.toLowerCase()))));
    const val = (x: Fault) => f.sort === 'severity' ? SEV_ORDER[x.severity] : (x as any)[f.sort];
    return [...r].sort((a, b) => { const x = val(a), y = val(b); const c = x < y ? -1 : x > y ? 1 : 0; return f.dir === 'asc' ? c : -c; });
  }, [all, f]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const page = Math.min(f.page, pages);
  const th = (k: SortKey, label: string) => <th><button className="sort" onClick={() => update({ sort: k, dir: f.sort === k && f.dir === 'asc' ? 'desc' : 'asc' })}>{label}{f.sort === k ? (f.dir === 'asc' ? ' ▲' : ' ▼') : ''}</button></th>;
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Fault Reporting', href: '/faults' }, { label: 'Track faults' }]} />
      <div className="content" data-testid="faults-list">
        <h1>{drift ? 'Issue log' : 'Track faults'}</h1>
        <div className="filters">
          <label>Search<br /><input type="search" value={f.q} onChange={e => update({ q: e.target.value })} placeholder="Fault ID, chassis, text…" data-testid="faults-search" /></label>
          <label>Status<br /><select value={f.status} onChange={e => update({ status: e.target.value })} data-testid="faults-status" aria-label="Status"><option value="">All statuses</option>{FAULT_STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Severity<br /><select value={f.severity} onChange={e => update({ severity: e.target.value })} data-testid="faults-severity" aria-label="Severity"><option value="">All severities</option>{SEVERITIES.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Category<br /><select value={f.category} onChange={e => update({ category: e.target.value })} aria-label="Category"><option value="">All categories</option>{Object.keys(FAULT_CATEGORIES).map(s => <option key={s}>{s}</option>)}</select></label>
          <label className="row"><input type="checkbox" checked={!!f.open} onChange={e => update({ open: e.target.checked ? '1' : '' })} data-testid="faults-open-only" /> Open only</label>
          <button className="btn" onClick={() => update({ q: '', status: '', severity: '', category: '', open: '' })}>Clear</button>
          <Link className="btn btn-primary" href="/faults/report">{drift ? 'Log issue' : 'Report a fault'}</Link>
        </div>
        <p className="small muted">{rows.length} fault(s)</p>
        {rows.length === 0 ? <EmptyState>No faults match your filters.</EmptyState> : (
          <table className="grid">
            <thead><tr>{th('id', 'Fault')}{th('chassis', 'Chassis')}<th>Category</th>{th('severity', 'Severity')}{th('status', 'Status')}{th('created', 'Reported')}{th('updated', 'Updated')}</tr></thead>
            <tbody>{rows.slice((page - 1) * PER, page * PER).map(x => (
              <tr key={x.id} data-testid={`fault-row-${x.id}`}>
                <td><Link href={`/faults/${x.id}`}>{x.id}</Link></td><td><Link href={`/chassis/${x.chassis}`}>{x.chassis}</Link></td>
                <td>{x.category} › {x.sub}</td><td className={`sev-${x.severity.toLowerCase()}`}>{x.severity}</td>
                <td><StatusPill status={x.status} /></td><td>{fmtDate(x.created)}</td><td>{fmtDate(x.updated)}</td>
              </tr>))}</tbody>
          </table>)}
        <Pager page={page} pages={pages} onPage={p => update({ page: p })} />
      </div>
    </>
  );
}
