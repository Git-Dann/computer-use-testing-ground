'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore, useCol } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SEED_STOCK, COLOURS, StockUnit } from '@/lib/data/sales';
import { modelById, brandName, BRANDS } from '@/lib/data/catalog';
import { money } from '@/lib/rng';
import { Breadcrumb, Pager, Notice, EmptyState, Spinner, useConfirm } from '@/components/ui';

const PER = 20;
const HOLD_MS = 48 * 3600 * 1000;
type Res = Record<string, { dealer: string; until: number }>;

function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = Math.max(0, until - now);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return <span className="countdown" data-testid="reservation-countdown">{ms === 0 ? 'Expired' : `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`}</span>;
}

export default function StockTable({ demo }: { demo: boolean }) {
  const { user, dealer, log, showServerError } = useStore();
  const router = useRouter();
  const [res, setRes] = useCol<Res>('stockReservations', {});
  const { confirm, dialog } = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const units = SEED_STOCK.filter(u => !!u.demo === demo);
  const maxPrice = Math.max(...units.map(u => u.price));
  const [f, setF] = useState({ brand: '', model: '', year: '', colour: '', max: maxPrice, page: 1 });
  const me = dealer?.code ?? '10HARBR';

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setF(p => ({ ...p, brand: q.get('brand') ?? '', model: q.get('model') ?? '', year: q.get('year') ?? '', colour: q.get('colour') ?? '', max: Number(q.get('max') ?? maxPrice) }));
  }, [maxPrice]);
  const update = (p: Partial<typeof f>) => {
    const n = { ...f, ...p, page: p.page ?? 1 }; setF(n);
    const q = new URLSearchParams();
    (['brand', 'model', 'year', 'colour'] as const).forEach(k => n[k] && q.set(k, n[k]));
    if (n.max < maxPrice) q.set('max', String(n.max));
    router.replace(`?${q}`, { scroll: false });
  };

  const rows = useMemo(() => units.filter(u => {
    const m = modelById(u.modelId)!;
    return (!f.brand || m.brand === f.brand) && (!f.model || m.range === f.model) && (!f.year || m.year === Number(f.year)) && (!f.colour || u.colour === f.colour) && u.price <= f.max;
  }), [units, f]);
  const ranges = [...new Set(units.map(u => modelById(u.modelId)!).filter(m => !f.brand || m.brand === f.brand).map(m => m.range))].sort();
  const pages = Math.max(1, Math.ceil(rows.length / PER));

  function holder(u: StockUnit): { dealer: string; until: number } | null {
    const r = res[u.id];
    if (r && r.until > Date.now()) return r;
    if (u.reservedBy && u.reservedUntil && new Date(u.reservedUntil).getTime() > new Date('2026-12-18T00:00:00Z').getTime() && !r) return { dealer: u.reservedBy, until: Date.now() + 6 * 3600000 };
    return null;
  }

  async function reserve(u: StockUnit) {
    setMsg(null);
    const mine = Object.entries(res).filter(([, r]) => r.dealer === me && r.until > Date.now()).length;
    if (mine >= 3) { setMsg({ kind: 'error', text: 'You already hold 3 reservations. Release one before reserving another unit.' }); log('stock-reserve-rejected', { id: u.id, reason: 'limit' }); return; }
    setBusy(u.id);
    try {
      // Race condition edge case: ~1 in 8 units are snapped up by another dealer while you were looking.
      const lost = await simulate(() => parseInt(u.id.slice(3)) % 8 === 3);
      if (lost) { setMsg({ kind: 'error', text: `${u.id} was reserved by another dealer moments ago. Refresh the list.` }); log('stock-reserve-rejected', { id: u.id, reason: 'race' }); return; }
      setRes(r => ({ ...r, [u.id]: { dealer: me, until: Date.now() + HOLD_MS } }));
      log('stock-reserved', { id: u.id });
      setMsg({ kind: 'success', text: `${u.id} reserved for 48 hours. Convert it to an order before the reservation expires.` });
    } catch (e) { showServerError(e); } finally { setBusy(null); }
  }
  async function release(u: StockUnit) {
    if (!(await confirm(`Release your reservation on ${u.id}?`))) return;
    setRes(r => { const n = { ...r }; delete n[u.id]; return n; });
    log('stock-released', { id: u.id });
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'New Sales', href: '/new-sales' }, { label: demo ? 'Demonstrators' : 'Factory stock' }]} />
      <div className="content" data-testid={demo ? 'demo-stock' : 'factory-stock'}>
        <h1>{demo ? 'Ex-demonstrator vehicles' : 'Factory stock'}</h1>
        <p className="muted small">Reservations last 48 hours. Each dealer may hold up to 3 reservations at once.</p>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <div className="filters">
          <label>Brand<br /><select value={f.brand} onChange={e => update({ brand: e.target.value, model: '' })} data-testid="stock-brand"><option value="">All</option>{BRANDS.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label>Range<br /><select value={f.model} onChange={e => update({ model: e.target.value })} data-testid="stock-range"><option value="">All</option>{ranges.map(r => <option key={r}>{r}</option>)}</select></label>
          <label>Year<br /><select value={f.year} onChange={e => update({ year: e.target.value })}><option value="">All</option>{[2025, 2026, 2027].map(y => <option key={y}>{y}</option>)}</select></label>
          <label>Colour<br /><select value={f.colour} onChange={e => update({ colour: e.target.value })}><option value="">All</option>{COLOURS.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Max price: <strong>{money(f.max)}</strong><br /><input type="range" min={15000} max={maxPrice} step={500} value={f.max} onChange={e => update({ max: Number(e.target.value) })} aria-label="Maximum price" data-testid="stock-max-price" /></label>
          <button className="btn" onClick={() => update({ brand: '', model: '', year: '', colour: '', max: maxPrice })}>Reset</button>
        </div>
        <p className="small muted">{rows.length} unit(s)</p>
        {rows.length === 0 ? <EmptyState>No stock matches these filters.</EmptyState> : (
          <table className="grid">
            <thead><tr><th>Unit</th><th>Vehicle</th><th>Colour</th><th>Location</th>{demo && <th>Mileage</th>}<th className="right">Price</th><th>Reservation</th></tr></thead>
            <tbody>{rows.slice((f.page - 1) * PER, f.page * PER).map(u => {
              const m = modelById(u.modelId)!; const h = holder(u); const mine = h?.dealer === me;
              return (
                <tr key={u.id} data-testid={`stock-row-${u.id}`}>
                  <td>{u.id}</td><td>{brandName(m.brand)} {m.name} ({m.year})</td><td>{u.colour}</td><td>{u.location}</td>
                  {demo && <td>{u.mileage?.toLocaleString('en-GB')} mi</td>}
                  <td className="right">{money(u.price)}</td>
                  <td>
                    {!h && <button className="btn btn-sm" disabled={!!busy || user?.readOnly} onClick={() => reserve(u)} data-testid={`reserve-${u.id}`}>{busy === u.id ? <Spinner inline /> : null}Reserve</button>}
                    {h && mine && <><Countdown until={h.until} /> <button className="link" onClick={() => release(u)} data-testid={`release-${u.id}`}>Release</button> <a className="small" href={`/new-sales/order?year=${m.year}&brand=${m.brand}&model=${m.id}`}>Convert to order</a></>}
                    {h && !mine && <span className="pill pill-on-hold" title={`Held by ${h.dealer}`}>Reserved by another dealer</span>}
                  </td>
                </tr>);
            })}</tbody>
          </table>
        )}
        <Pager page={f.page} pages={pages} onPage={p => update({ page: p })} />
      </div>
      {dialog}
    </>
  );
}
