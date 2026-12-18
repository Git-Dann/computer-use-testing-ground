'use client';
import { useEffect, useMemo, useState } from 'react';
import { Breadcrumb, Field, EmptyState, Notice, Spinner, StatusPill } from '@/components/ui';
import { DOCS, DOC_TYPES, DOC_TYPE_SLUG, TechDoc } from '@/lib/data/technical';
import { YEARS, brandsForYear, modelsFor, modelById, brandName } from '@/lib/data/catalog';
import { useStore } from '@/lib/store';
import { fmtDate } from '@/lib/rng';
import { simulate } from '@/lib/lab';
import { downloadBlob, makePdf, useBreaks } from '../download';

const SLUG_TO_TYPE = Object.fromEntries(Object.entries(DOC_TYPE_SLUG).map(([k, v]) => [v, k]));
const size = (kb: number) => (kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);

export default function Documents() {
  const { log, showServerError } = useStore();
  const { L, stale } = useBreaks();
  const [type, setType] = useState<string>('');
  const [year, setYear] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const read = () => { const t = new URLSearchParams(window.location.search).get('type'); setType(t && SLUG_TO_TYPE[t] ? SLUG_TO_TYPE[t] : ''); };
    read();
    // SubNav links change only the query string; poll the URL so menu clicks re-filter.
    const id = setInterval(read, 400);
    return () => clearInterval(id);
  }, []);

  const brands = brandsForYear(year || undefined);
  const [staleKey, setStaleKey] = useState<{ y: string; b: string } | null>(null);
  useEffect(() => { if (year && brand && (!stale || !staleKey)) setStaleKey({ y: year, b: brand }); }, [year, brand, stale, staleKey]);
  const models = year && brand ? (stale && staleKey ? modelsFor(staleKey.y, staleKey.b) : modelsFor(year, brand)) : [];
  const rows = useMemo(() => {
    if (!year || !brand) return [];
    return DOCS.filter(d => d.year === Number(year) && d.brand === brand && (!type || d.type === type) && (!model || d.modelId === null || d.modelId === model) && (showOld || !d.superseded));
  }, [year, brand, model, type, showOld]);
  const selected = rows.filter(r => sel[r.id]);

  const dl = async (d: TechDoc) => {
    setBusy(d.id);
    try {
      await simulate(() => null, { force404: d.broken });
      downloadBlob(`${d.id}_${d.title.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`, makePdf([d.title, `Version ${d.version}${d.superseded ? ' (SUPERSEDED)' : ''}`, `Updated ${fmtDate(d.updated)}`, '', 'FICTIONAL SANDBOX DOCUMENT']));
      log('document-download', { id: d.id });
    } catch (e) { showServerError(e); } finally { setBusy(null); }
  };
  const dlSelected = async () => {
    if (!selected.length) { setMsg('Select at least one document.'); return; }
    if (selected.length > 10) { setMsg('You can download a maximum of 10 documents at once.'); return; }
    setBusy('bulk'); setMsg(null);
    try {
      await simulate(() => null, { extraMs: 600 });
      const broken = selected.filter(d => d.broken);
      const manifest = ['WAYMARK DOCUMENT BUNDLE (simulated zip manifest)', `Generated ${new Date().toISOString()}`, '', ...selected.map(d => `${d.id}\t${d.title}\tv${d.version}\t${size(d.sizeKb)}${d.broken ? '\tFAILED: file not found' : ''}`)].join('\n');
      downloadBlob(`documents_${year}_${brand}.zip.txt`, manifest);
      log('document-bulk-download', { ids: selected.map(d => d.id) });
      if (broken.length) setMsg(`${broken.length} file(s) could not be included: ${broken.map(b => b.id).join(', ')}.`);
    } catch (e) { showServerError(e); } finally { setBusy(null); }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Technical', href: '/technical' }, { label: 'Documents' }, ...(type ? [{ label: type }] : [])]} />
      <div className="content">
        <h1>Document library{type ? ` — ${type}` : ''}</h1>
        <div className="tech-filters">
          <Field label="Document type" htmlFor="doc-type"><select id="doc-type" value={type} onChange={e => setType(e.target.value)}><option value="">All types</option>{DOC_TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Year" htmlFor="doc-year"><select id="doc-year" value={year} onChange={e => { setYear(e.target.value); if (!stale) { setBrand(''); setModel(''); } setSel({}); }}><option value="">Year</option>{[...YEARS].reverse().map(y => <option key={y}>{y}</option>)}</select></Field>
          <Field label="Brand" htmlFor="doc-brand"><select id="doc-brand" value={brand} disabled={!year} onChange={e => { setBrand(e.target.value); if (!stale) setModel(''); setSel({}); }}><option value="">{year ? 'Select brand' : ''}</option>{brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label="Model (optional)" htmlFor="doc-model"><select id="doc-model" value={model} disabled={!brand} onChange={e => setModel(e.target.value)}><option value="">All models</option>{models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
          <label className="row small"><input type="checkbox" checked={showOld} onChange={e => setShowOld(e.target.checked)} /> Show superseded versions</label>
        </div>
        {msg && <Notice kind="warn">{msg}</Notice>}
        {!year || !brand ? <EmptyState>Choose a year and brand to list documents.</EmptyState> : rows.length === 0 ? <EmptyState>No documents of this type for {brandName(brand)} {year}.</EmptyState> : (
          <>
            <div className="row" style={{ marginBottom: 6 }}>
              <button className="btn btn-sm" onClick={dlSelected} disabled={busy === 'bulk'}>{busy === 'bulk' ? <Spinner inline /> : null} {L('Download selected', 'Get files')} ({selected.length})</button>
              <button className="link small" onClick={() => setSel(Object.fromEntries(rows.map(r => [r.id, true])))}>Select all</button>
              <button className="link small" onClick={() => setSel({})}>Clear selection</button>
            </div>
            <table className="grid" data-testid="documents-table">
              <thead><tr><th><input type="checkbox" aria-label="Select all documents" checked={rows.length > 0 && selected.length === rows.length} onChange={e => setSel(e.target.checked ? Object.fromEntries(rows.map(r => [r.id, true])) : {})} /></th><th>Title</th><th>Type</th><th>Version</th><th>Size</th><th>Updated</th><th></th></tr></thead>
              <tbody>
                {rows.map(d => (
                  <tr key={d.id}>
                    <td><input type="checkbox" aria-label={`Select ${d.title}`} checked={!!sel[d.id]} onChange={e => setSel(s => ({ ...s, [d.id]: e.target.checked }))} /></td>
                    <td>{d.title}{d.modelId && <div className="small muted">{modelById(d.modelId)?.name}</div>}</td>
                    <td>{d.type}</td>
                    <td>{d.version} {d.superseded && <StatusPill status="Superseded" />}</td>
                    <td className="nowrap">{d.format} · {size(d.sizeKb)}</td>
                    <td className="nowrap">{fmtDate(d.updated)}</td>
                    <td><button className="btn btn-sm" onClick={() => dl(d)} disabled={busy === d.id}>{busy === d.id ? 'Preparing…' : L('Download', 'Get file')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </>
  );
}
