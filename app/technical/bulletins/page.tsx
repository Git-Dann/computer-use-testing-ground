'use client';
import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { Breadcrumb, Pager, EmptyState, StatusPill, Field, Spinner } from '@/components/ui';
import { BULLETINS, BULLETIN_CATEGORIES } from '@/lib/data/technical';
import { BRANDS, VEHICLES, YEARS } from '@/lib/data/catalog';
import { useCol, useStore } from '@/lib/store';
import { fmtDate } from '@/lib/rng';
import { simulate } from '@/lib/lab';

const PER = 10;
type SortKey = 'date' | 'id' | 'title';

export default function Bulletins() {
  const { dealer, log, showServerError } = useStore();
  const [read] = useCol<Record<string, boolean>>('bulletinsRead', {});
  const [acks] = useCol<Record<string, string>>('bulletinAcks', {});
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [cat, setCat] = useState('');
  const [mine, setMine] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'date', dir: -1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => { setPage(1); }, [q, brand, from, to, cat, mine, unreadOnly]);

  const myModels = useMemo(() => new Set(VEHICLES.filter(v => v.dealer === dealer?.code && v.status !== 'Sold').map(v => v.modelId)), [dealer]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return BULLETINS.filter(b =>
      (!s || b.id.toLowerCase().includes(s) || b.title.toLowerCase().includes(s) || b.summary.toLowerCase().includes(s)) &&
      (!brand || b.brands.includes(brand)) &&
      (!from || b.yearTo >= Number(from)) && (!to || b.yearFrom <= Number(to)) &&
      (!cat || b.category === cat) &&
      (!mine || b.modelIds.some(m => myModels.has(m))) &&
      (!unreadOnly || !read[b.id]),
    ).sort((a, b) => (a[sort.k] < b[sort.k] ? -1 : a[sort.k] > b[sort.k] ? 1 : 0) * sort.dir);
  }, [q, brand, from, to, cat, mine, unreadOnly, read, sort, myModels]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const shown = rows.slice((page - 1) * PER, page * PER);
  const yearErr = from && to && Number(from) > Number(to) ? '“From” year is after “To” year.' : null;
  const sortBtn = (k: SortKey, label: string) => (
    <button className="sort" onClick={() => setSort(s => ({ k, dir: s.k === k ? (-s.dir as 1 | -1) : 1 }))} aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      {label}{sort.k === k ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
    </button>
  );
  const goPage = async (p: number) => {
    setLoading(true);
    try { await simulate(() => null); setPage(p); log('bulletins-page', { page: p }); } catch (e) { showServerError(e); } finally { setLoading(false); }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Technical', href: '/technical' }, { label: 'Bulletins' }]} />
      <div className="content">
        <h1>Technical bulletins</h1>
        <div className="tech-filters" role="search">
          <Field label="Search" htmlFor="tb-q"><input id="tb-q" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="ID, title or text" /></Field>
          <Field label="Brand" htmlFor="tb-brand"><select id="tb-brand" value={brand} onChange={e => setBrand(e.target.value)}><option value="">All brands</option>{BRANDS.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label="Year from" htmlFor="tb-from" error={yearErr}><select id="tb-from" value={from} onChange={e => setFrom(e.target.value)}><option value="">Any</option>{YEARS.map(y => <option key={y}>{y}</option>)}</select></Field>
          <Field label="Year to" htmlFor="tb-to"><select id="tb-to" value={to} onChange={e => setTo(e.target.value)}><option value="">Any</option>{YEARS.map(y => <option key={y}>{y}</option>)}</select></Field>
          <Field label="Category" htmlFor="tb-cat"><select id="tb-cat" value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{BULLETIN_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
          <label className="row small"><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} /> Affects my stock</label>
          <label className="row small"><input type="checkbox" checked={unreadOnly} onChange={e => setUnreadOnly(e.target.checked)} /> Unread only</label>
          <button className="btn btn-sm" onClick={() => { setQ(''); setBrand(''); setFrom(''); setTo(''); setCat(''); setMine(false); setUnreadOnly(false); }}>Clear filters</button>
        </div>
        <p className="small muted">{rows.length} bulletin(s) · {BULLETINS.filter(b => !read[b.id]).length} unread · {BULLETINS.filter(b => b.requiresAck && !acks[b.id]).length} awaiting acknowledgement</p>
        <div style={{ position: 'relative' }}>
          {loading && <div className="overlay-spin"><Spinner /></div>}
          {shown.length === 0 ? <EmptyState>No bulletins match your filters.</EmptyState> : (
            <table className="grid" data-testid="bulletins-table">
              <thead><tr><th>{sortBtn('id', 'Ref')}</th><th>{sortBtn('title', 'Title')}</th><th>Category</th><th>Years</th><th>{sortBtn('date', 'Issued')}</th><th>Status</th></tr></thead>
              <tbody>
                {shown.map(b => (
                  <tr key={b.id} className={read[b.id] ? '' : 'unread'}>
                    <td className="nowrap">{b.id}</td>
                    <td><Link href={`/technical/bulletins/${b.id}`}>{b.title}</Link><div className="small muted">{b.summary}</div></td>
                    <td><StatusPill status={b.category} /></td>
                    <td className="nowrap">{b.yearFrom === b.yearTo ? b.yearFrom : `${b.yearFrom}–${b.yearTo}`}</td>
                    <td className="nowrap">{fmtDate(b.date)}</td>
                    <td className="nowrap">{b.requiresAck ? (acks[b.id] ? <StatusPill status="Acknowledged" /> : <StatusPill status="Action required" />) : read[b.id] ? 'Read' : 'Unread'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <Pager page={page} pages={pages} onPage={goPage} maxShown={5} />
      </div>
    </>
  );
}
