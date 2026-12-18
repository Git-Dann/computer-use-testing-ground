'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { BRANDS, MODELS, brandName } from '@/lib/data/catalog';
import { OPTIONS } from '@/lib/data/sales';
import { Breadcrumb, Spinner, Notice } from '@/components/ui';
import { IconDownload } from '@/components/Icons';

interface PL { id: string; title: string; brand: string | null; year: number; issued: string; format: 'CSV' | 'TXT'; status: 'Current' | 'Superseded' | 'Draft'; broken?: boolean }
const LISTS: PL[] = [
  ...BRANDS.flatMap(b => [2027, 2026].map(y => ({ id: `PL-${b.id}-${y}`, title: `${b.name} ${y} retail price list`, brand: b.id, year: y, issued: y === 2027 ? '2026-09-01' : '2025-09-01', format: 'CSV' as const, status: (y === 2027 ? 'Current' : 'Superseded') as PL['status'] }))),
  { id: 'PL-options-2027', title: 'Factory & dealer-fit options 2027', brand: null, year: 2027, issued: '2026-09-01', format: 'CSV', status: 'Current' },
  { id: 'PL-draft-2028', title: 'All brands 2028 (draft — embargoed)', brand: null, year: 2028, issued: '2027-03-01', format: 'TXT', status: 'Draft' },
  { id: 'PL-legacy-2019', title: 'Legacy 2019 price list (archived file missing)', brand: null, year: 2019, issued: '2018-09-01', format: 'CSV', status: 'Superseded', broken: true },
];

function makeFile(pl: PL): string {
  if (pl.id === 'PL-options-2027') return 'Option,Price,Dealer fit\n' + OPTIONS.map(o => `"${o.label}",${o.price},${o.dealerFit ? 'Y' : 'N'}`).join('\n');
  const rows = MODELS.filter(m => m.year === pl.year && (!pl.brand || m.brand === pl.brand));
  return 'Brand,Model,Year,Berths,MTPLM kg,Length m,Retail price\n' + rows.map(m => `${brandName(m.brand)},"${m.name}",${m.year},${m.berths},${m.mtplm},${m.length},${m.price}`).join('\n');
}

export default function PriceLists() {
  const { log, showServerError } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showOld, setShowOld] = useState(false);
  async function download(pl: PL) {
    setErr(null);
    if (pl.status === 'Draft') { setErr(`${pl.title} is embargoed until ${pl.issued}. It cannot be downloaded yet.`); log('price-list-blocked', { id: pl.id }); return; }
    setBusy(pl.id);
    try {
      const text = await simulate(() => makeFile(pl), { force404: pl.broken, extraMs: 600 });
      const url = URL.createObjectURL(new Blob([text], { type: pl.format === 'CSV' ? 'text/csv' : 'text/plain' }));
      const a = document.createElement('a'); a.href = url; a.download = `${pl.id}.${pl.format.toLowerCase()}`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      log('price-list-downloaded', { id: pl.id });
    } catch (e) { showServerError(e); } finally { setBusy(null); }
  }
  const rows = LISTS.filter(l => showOld || l.status !== 'Superseded');
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'New Sales', href: '/new-sales' }, { label: 'Price lists' }]} />
      <div className="content" data-testid="price-lists">
        <h1>Price lists</h1>
        <label className="row small"><input type="checkbox" checked={showOld} onChange={e => setShowOld(e.target.checked)} data-testid="show-superseded" /> Show superseded price lists</label>
        {err && <Notice kind="error">{err}</Notice>}
        <table className="grid">
          <thead><tr><th>Price list</th><th>Model year</th><th>Issued</th><th>Status</th><th>Format</th><th></th></tr></thead>
          <tbody>{rows.map(l => (
            <tr key={l.id}><td>{l.title}</td><td>{l.year}</td><td>{l.issued}</td><td><span className={`pill pill-${l.status.toLowerCase()}`}>{l.status}</span></td><td>{l.format}</td>
              <td><button className="btn btn-sm" disabled={busy === l.id} onClick={() => download(l)} data-testid={`download-${l.id}`}>{busy === l.id ? <Spinner inline /> : <IconDownload size={14} />} Download</button></td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
