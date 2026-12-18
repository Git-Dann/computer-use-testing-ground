'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { modelById } from '@/lib/data/catalog';
import { CLAIM_STATUSES, claimTotals, Claim } from '@/lib/data/warranty';
import { fmtDate, money } from '@/lib/rng';
import { Breadcrumb, EmptyState, Field, Pager, StatusPill } from '@/components/ui';
import { useClaims, setQuery, useBreaks } from '../_components/hooks';

type SortKey = 'id' | 'createdAt' | 'chassis' | 'status' | 'total' | 'type';
const PER = 20;

export default function ClaimsList() {
  const { claims } = useClaims();
  const { log, dealer } = useStore();
  const { L } = useBreaks();
  const [f, setF] = useState({ status: '', from: '', to: '', chassis: '', no: '', type: '' });
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'createdAt', dir: -1 });
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const read = () => {
      const q = new URLSearchParams(window.location.search);
      setF({ status: q.get('status') ?? '', from: q.get('from') ?? '', to: q.get('to') ?? '', chassis: q.get('chassis') ?? '', no: q.get('no') ?? '', type: q.get('type') ?? '' });
      setPage(Number(q.get('page') ?? 1) || 1);
      if (q.get('sort')) setSort({ k: q.get('sort') as SortKey, dir: q.get('dir') === 'asc' ? 1 : -1 });
    };
    read();
    // SubNav links change the query string without remounting.
    const id = setInterval(() => { if (window.location.search !== lastSearch) { lastSearch = window.location.search; read(); } }, 300);
    let lastSearch = window.location.search;
    return () => clearInterval(id);
  }, []);

  const myDealer = dealer?.code ?? '10HARBR';
  const rows = useMemo(() => {
    let r = claims.filter(c => c.dealer === myDealer);
    if (f.status) r = r.filter(c => c.status === f.status);
    if (f.type) r = r.filter(c => c.type === f.type);
    if (f.from) r = r.filter(c => c.createdAt >= f.from);
    if (f.to) r = r.filter(c => c.createdAt <= f.to);
    if (f.chassis.trim()) { const q = f.chassis.trim().toUpperCase(); r = r.filter(c => c.chassis.includes(q.replace(/^0+/, '')) || c.vin?.includes(q)); }
    if (f.no.trim()) { const q = f.no.trim().toUpperCase().replace(/^WC-?/, ''); r = r.filter(c => c.id.replace('WC-', '').includes(q)); }
    const val = (c: Claim) => (sort.k === 'total' ? claimTotals(c).total : (c[sort.k] ?? '') as string);
    return [...r].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir);
  }, [claims, f, sort, myDealer]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const pg = Math.min(page, pages);
  const shown = rows.slice((pg - 1) * PER, pg * PER);

  const apply = (patch: Partial<typeof f>) => { const n = { ...f, ...patch }; setF(n); setPage(1); setSel([]); setQuery({ ...n, page: null }); };
  const sortBy = (k: SortKey) => { const dir = sort.k === k ? (sort.dir === 1 ? -1 : 1) : 1; setSort({ k, dir }); setQuery({ sort: k, dir: dir === 1 ? 'asc' : 'desc' }); };
  const th = (k: SortKey, label: string) => <th aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}><button className="sort" onClick={() => sortBy(k)}>{label}{sort.k === k ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button></th>;

  function exportCsv() {
    const chosen = rows.filter(r => sel.includes(r.id));
    if (!chosen.length) { setMsg('Select at least one claim to export.'); return; }
    const lines = [['Claim', 'Created', 'Chassis', 'Model', 'Type', 'Status', 'Fault code', 'Total'].join(','), ...chosen.map(c => [c.id, c.createdAt, c.chassis, `"${modelById(c.modelId)?.name ?? ''}"`, c.type, c.status, c.faultCode, claimTotals(c).total.toFixed(2)].join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `warranty-claims-${chosen.length}.csv`; a.click();
    log('claims-exported', { count: chosen.length, ids: chosen.map(c => c.id) });
    setMsg(`Exported ${chosen.length} claim(s) to CSV.`);
  }

  const allOnPage = shown.length > 0 && shown.every(c => sel.includes(c.id));
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Warranty Claims' }]} />
      <div className="content">
        <div className="row" style={{ justifyContent: 'space-between' }}><h1>Warranty claims</h1><Link className="btn btn-primary" href="/warranty/claims/new" data-testid="new-claim">New claim</Link></div>
        <form className="filters" onSubmit={e => e.preventDefault()} data-testid="claim-filters">
          <Field label="Status" htmlFor="cf-status"><select id="cf-status" value={f.status} onChange={e => apply({ status: e.target.value })}><option value="">All statuses</option>{CLAIM_STATUSES.map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Type" htmlFor="cf-type"><select id="cf-type" value={f.type} onChange={e => apply({ type: e.target.value })}><option value="">All types</option>{['Warranty', 'Goodwill', 'Recall', 'Transit damage', 'PDI rectification'].map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="From" htmlFor="cf-from"><input id="cf-from" type="date" placeholder="From" value={f.from} onChange={e => apply({ from: e.target.value })} /></Field>
          <Field label="To" htmlFor="cf-to" error={f.from && f.to && f.to < f.from ? '“To” is before “From”' : null}><input id="cf-to" type="date" placeholder="To" value={f.to} onChange={e => apply({ to: e.target.value })} /></Field>
          <Field label="Chassis / VIN" htmlFor="cf-chassis"><input id="cf-chassis" placeholder="Chassis or VIN" value={f.chassis} onChange={e => apply({ chassis: e.target.value })} /></Field>
          <Field label="Claim no." htmlFor="cf-no"><input id="cf-no" placeholder="e.g. WC-20418" value={f.no} onChange={e => apply({ no: e.target.value })} /></Field>
          <button type="button" className="btn" onClick={() => apply({ status: '', from: '', to: '', chassis: '', no: '', type: '' })}>Clear filters</button>
        </form>
        <div className="bulkbar">
          <span className="small">{rows.length} claim(s) · {sel.length} selected</span>
          <button className="btn btn-sm" onClick={exportCsv} data-testid="export-csv">{L('Export CSV')}</button>
          {sel.length > 0 && <button className="link small" onClick={() => setSel([])}>Clear selection</button>}
          {msg && <span className="small">{msg}</span>}
        </div>
        {rows.length === 0 ? <EmptyState>No claims match these filters.</EmptyState> : (<>
          <table className="grid" data-testid="claims-table">
            <thead><tr><th><input type="checkbox" aria-label="Select all on page" checked={allOnPage} onChange={e => setSel(s => (e.target.checked ? [...new Set([...s, ...shown.map(c => c.id)])] : s.filter(x => !shown.some(c => c.id === x))))} /></th>
              {th('id', 'Claim')}{th('createdAt', 'Created')}{th('chassis', 'Chassis')}<th>Model</th>{th('type', 'Type')}<th>Fault</th>{th('status', 'Status')}{th('total', 'Claimed')}</tr></thead>
            <tbody>{shown.map(c => { const m = modelById(c.modelId); return (
              <tr key={c.id}>
                <td><input type="checkbox" aria-label={`Select ${c.id}`} checked={sel.includes(c.id)} onChange={e => setSel(s => (e.target.checked ? [...s, c.id] : s.filter(x => x !== c.id)))} /></td>
                <td><Link href={`/warranty/claims/${c.id}`}>{c.id}</Link></td><td className="nowrap">{fmtDate(c.createdAt)}</td><td>{c.chassis}</td><td className="small">{m?.name} {m?.year}</td><td className="small">{c.type}</td><td className="small">{c.faultArea}{c.faultCode && <><br /><span className="muted">{c.faultCode}</span></>}</td><td><StatusPill status={c.status} /></td><td className="right">{money(claimTotals(c).total)}</td>
              </tr>); })}</tbody>
          </table>
          <Pager page={pg} pages={pages} onPage={p => { setPage(p); setQuery({ page: p }); }} />
        </>)}
      </div>
    </>
  );
}
