'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { useBasket } from '@/lib/basket';
import { simulate, ServerError } from '@/lib/lab';
import { money } from '@/lib/rng';
import type { Model } from '@/lib/data/catalog';
import { BRANDS, YEARS, brandsForYear, modelsFor, modelById, findVehicles, normaliseChassis, dealerByCode, Vehicle, brandName } from '@/lib/data/catalog';
import { PARTS, AREAS, FUNCTIONS, LOCATIONS, partByNo, partFitsModel, validateQty, Part } from '@/lib/data/parts';
import { Breadcrumb, Modal, Notice, Pager, Spinner, Tooltip } from '@/components/ui';
import { IconBasket, IconPlus, IconCheck, IconX, IconClock, IconAlert } from '@/components/Icons';
import Blueprint from '@/components/Blueprint';
import PartsNav from '../_components/PartsNav';
import PartImage from '../_components/PartImage';
import { RO_TITLE } from '../_components/hooks';

type Mode = 'chassis' | 'model' | 'part';
type Selection = { kind: 'model'; modelId: string; chassis?: string } | { kind: 'part'; partNo: string } | null;
interface Filters { q: string; area: string; func: string; loc: string }
const NO_FILTERS: Filters = { q: '', area: '', func: '', loc: '' };
const PAGE_SIZE = 20;
const SS_KEY = 'wdh:parts:last';
type Msg = { kind: 'err' | 'ok' | 'warn'; text: string };

export default function PartsOrdering() {
  const { ready, user, dealer, log, showServerError, lab } = useStore();
  const brk = (f: string) => (lab.breaks ?? []).includes(f);
  const drift = brk('label-drift');
  const L = (normal: string, drifted: string) => (drift ? drifted : normal);
  const basket = useBasket();
  const router = useRouter();
  const ro = !!user?.readOnly;

  const [mode, setMode] = useState<Mode>('chassis');
  const [chassisInput, setChassisInput] = useState('');
  const [partInput, setPartInput] = useState('');
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [year, setYear] = useState('');
  const [brand, setBrand] = useState('');
  const [modelId, setModelId] = useState('');
  const [selection, setSelection] = useState<Selection>(null);
  const [draft, setDraft] = useState<Filters>(NO_FILTERS);
  const [applied, setApplied] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'warn' | 'error' | 'success'; text: React.ReactNode } | null>(null);
  const [blocked, setBlocked] = useState<{ title: string; body: string } | null>(null);
  const [picker, setPicker] = useState<Vehicle[] | null>(null);
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [rowMsg, setRowMsg] = useState<Record<string, Msg[]>>({});
  const [restricted, setRestricted] = useState<{ part: Part; qty: number } | null>(null);
  const [accred, setAccred] = useState('');
  const [accredErr, setAccredErr] = useState('');
  const [areaOpen, setAreaOpen] = useState(false);
  const [areaLoading, setAreaLoading] = useState(false);
  const [dealerInfo, setDealerInfo] = useState(true);
  const initDone = useRef(false);
  const staleModelsRef = useRef<Model[] | null>(null);
  const lastBasketRef = useRef({ s: basket.subtotal, c: basket.count, lines: basket.lines });
  const [staleBasket, setStaleBasket] = useState<typeof lastBasketRef.current | null>(null);
  useEffect(() => {
    const l = lastBasketRef.current;
    if (l.s !== basket.subtotal || l.c !== basket.count) { setStaleBasket(l); lastBasketRef.current = { s: basket.subtotal, c: basket.count, lines: basket.lines }; }
  }, [basket.subtotal, basket.count, basket.lines]);
  const shownBasket = brk('subtotal-stale') && staleBasket ? staleBasket : { s: basket.subtotal, c: basket.count, lines: basket.lines };
  const resultsRef = useRef<HTMLDivElement>(null);

  const model = selection?.kind === 'model' ? modelById(selection.modelId) ?? null : null;

  // ---------- results ----------
  const results: Part[] = useMemo(() => {
    if (!selection) return [];
    if (selection.kind === 'part') {
      const p = partByNo(selection.partNo);
      if (!p) return [];
      const rep = p.supersededBy ? partByNo(p.supersededBy) : undefined;
      return rep ? [p, rep] : [p];
    }
    const q = applied.q.trim().toLowerCase();
    return PARTS.filter(p => partFitsModel(p, selection.modelId)
      && (!applied.area || p.area === applied.area)
      && (!applied.func || p.func === applied.func)
      && (!applied.loc || p.locations.includes(applied.loc))
      && (!q || `${p.partNo} ${p.desc} ${p.desc2 ?? ''}`.toLowerCase().includes(q)));
  }, [selection, applied]);
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const pageRows = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ---------- helpers ----------
  async function withLoad(fn: () => void, extraMs = 0) {
    setLoading(true);
    try { await simulate(() => null, { extraMs }); fn(); return true; }
    catch (e) { showServerError(e); return false; }
    finally { setLoading(false); }
  }

  function resetSelection() {
    setSelection(null); setVehicle(null); setBlocked(null); setNotice(null);
  }

  function applyVehicle(v: Vehicle, restore?: { page?: number; filters?: Filters }) {
    const m = modelById(v.modelId);
    if (v.flags.includes('error-404')) { log('chassis-error', { chassis: v.chassis }); showServerError(new ServerError(404)); return; }
    if (v.flags.includes('other-dealer') || (dealer && v.dealer !== dealer.code && v.flags.includes('other-dealer'))) {
      const d = dealerByCode(v.dealer);
      log('chassis-blocked', { chassis: v.chassis, reason: 'other-dealer' });
      setSelection(null);
      setNotice({ kind: 'error', text: <>Access denied: chassis <strong>{v.chassis}</strong> is registered to another dealer ({d?.code ?? v.dealer}). Ask that dealer to raise the order, or contact the Waymark parts desk.</> });
      return;
    }
    if (v.flags.includes('stolen')) {
      const n = v.notices.find(x => x.severity === 'critical');
      log('chassis-blocked', { chassis: v.chassis, reason: 'stolen' });
      setSelection(null);
      setBlocked({ title: n?.title ?? 'Vehicle blocked', body: n?.body ?? 'Parts cannot be supplied for this vehicle.' });
      return;
    }
    if (!m) { setNotice({ kind: 'error', text: 'Model data missing for this chassis.' }); return; }
    setVehicle(v); setChassisInput(v.chassis);
    setYear(String(m.year)); setBrand(m.brand); setModelId(m.id);
    basket.setChassis(v.chassis);
    setSelection({ kind: 'model', modelId: m.id, chassis: v.chassis });
    setPage(restore?.page ?? 1);
    setDraft(restore?.filters ?? NO_FILTERS); setApplied(restore?.filters ?? NO_FILTERS);
    setBlocked(null);
    const recall = v.notices.find(n => n.severity === 'critical');
    if (v.flags.includes('written-off')) setNotice({ kind: 'warn', text: `Chassis ${v.chassis} is recorded as WRITTEN OFF. Parts may be ordered for salvage repair only.` });
    else if (recall) setNotice({ kind: 'warn', text: <>Outstanding notice on this chassis: <strong>{recall.title}</strong>. {recall.body}</> });
    else if (dealer && v.dealer !== dealer.code) setNotice({ kind: 'info', text: `Note: this chassis was supplied through dealer ${v.dealer}.` });
    else setNotice(null);
    log('parts-search', { mode: 'chassis', chassis: v.chassis, modelId: m.id });
  }

  async function submitChassis(raw: string, restore?: { page?: number; filters?: Filters }) {
    const s = normaliseChassis(raw);
    setBlocked(null);
    if (!s) { setNotice({ kind: 'error', text: 'Enter a chassis number.' }); return; }
    const ok = await withLoad(() => null);
    if (!ok) return;
    const found = findVehicles(s);
    log('chassis-lookup', { input: raw, normalised: s, matches: found.length });
    if (!found.length) {
      setSelection(null); setVehicle(null);
      setNotice({ kind: 'error', text: <>Chassis <strong>{s}</strong> was not recognised. Check the number on the chassis plate (7 digits, or the 17-character VIN) or search by model instead.</> });
      return;
    }
    if (found.length > 1) { setPicker(found); return; }
    applyVehicle(found[0], restore);
  }

  async function submitPart(raw: string) {
    const s = raw.trim().toUpperCase();
    if (!s) { setNotice({ kind: 'error', text: 'Enter a part number.' }); return; }
    const ok = await withLoad(() => null);
    if (!ok) return;
    const p = partByNo(s);
    log('parts-search', { mode: 'part', partNo: s, found: !!p });
    if (!p) { setSelection(null); setNotice({ kind: 'error', text: <>No part found with number <strong>{s}</strong>. Use free text search with a model selected, or raise a <Link href="/parts/enquiries/new">parts enquiry</Link>.</> }); return; }
    setSelection({ kind: 'part', partNo: p.partNo }); setPage(1);
    if (p.status === 'superseded') setNotice({ kind: 'warn', text: <>Part {p.partNo} has been superseded by <strong>{p.supersededBy}</strong>. The replacement is shown below.</> });
    else setNotice(null);
  }

  async function chooseModel(id: string, restore?: { page?: number; filters?: Filters }) {
    setModelId(id);
    if (!id) { setSelection(null); return; }
    const ok = await withLoad(() => null);
    if (!ok) return;
    setVehicle(null); setNotice(null);
    setSelection({ kind: 'model', modelId: id });
    setPage(restore?.page ?? 1);
    setDraft(restore?.filters ?? NO_FILTERS); setApplied(restore?.filters ?? NO_FILTERS);
    log('parts-search', { mode: 'model', modelId: id });
  }

  // ---------- init from URL / sessionStorage ----------
  useEffect(() => {
    if (!ready || initDone.current) return;
    initDone.current = true;
    let q = new URLSearchParams(window.location.search);
    const meaningful = ['chassis', 'model', 'part'].some(k => q.has(k));
    if (!meaningful) {
      const saved = sessionStorage.getItem(SS_KEY);
      if (saved && !q.has('mode')) q = new URLSearchParams(saved);
    }
    const m = (q.get('mode') as Mode) || 'chassis';
    setMode(['chassis', 'model', 'part'].includes(m) ? m : 'chassis');
    const filters: Filters = { q: q.get('q') ?? '', area: q.get('area') ?? '', func: q.get('func') ?? '', loc: q.get('loc') ?? '' };
    const pg = Math.max(1, Number(q.get('page')) || 1);
    if (q.get('chassis')) { setChassisInput(q.get('chassis')!); submitChassis(q.get('chassis')!, { page: pg, filters }); }
    else if (q.get('model')) {
      const md = modelById(q.get('model')!);
      if (md) { setYear(String(md.year)); setBrand(md.brand); chooseModel(md.id, { page: pg, filters }); }
      else setNotice({ kind: 'error', text: 'The model in this link no longer exists.' });
    } else {
      if (q.get('year')) setYear(q.get('year')!);
      if (q.get('brand')) setBrand(q.get('brand')!);
      if (q.get('part')) { setPartInput(q.get('part')!); submitPart(q.get('part')!); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // ---------- reflect state in URL ----------
  useEffect(() => {
    if (!initDone.current) return;
    const q = new URLSearchParams();
    q.set('mode', mode);
    if (selection?.kind === 'model' && selection.chassis) q.set('chassis', selection.chassis);
    else if (selection?.kind === 'model') q.set('model', selection.modelId);
    else if (selection?.kind === 'part') q.set('part', selection.partNo);
    else { if (year) q.set('year', year); if (brand) q.set('brand', brand); }
    if (selection?.kind === 'model') {
      if (page > 1) q.set('page', String(page));
      (['q', 'area', 'func', 'loc'] as const).forEach(k => { if (applied[k]) q.set(k, applied[k]); });
    }
    const qs = q.toString();
    if (window.location.search.slice(1) !== qs) router.replace(`/parts/ordering?${qs}`, { scroll: false });
    sessionStorage.setItem(SS_KEY, qs);
  }, [mode, selection, page, applied, year, brand, router]);

  // ---------- add to basket ----------
  function addMsg(partNo: string, msgs: Msg[]) { setRowMsg(m => ({ ...m, [partNo]: msgs })); }

  async function doAdd(p: Part, qty: number, accreditation?: string) {
    try { await simulate(() => null, { extraMs: -250 }); }
    catch (e) { showServerError(e); return; }
    basket.add(p.partNo, qty);
    log('basket-add', { partNo: p.partNo, qty, chassis: vehicle?.chassis ?? null, accreditation });
    const msgs: Msg[] = [{ kind: 'ok', text: `Added ${qty} to basket.` }];
    if (p.status === 'hazardous') msgs.push({ kind: 'warn', text: 'Hazardous item: courier delivery only. Standard post will not be available at checkout.' });
    if (p.price == null) msgs.push({ kind: 'warn', text: 'Price on application — confirmed when the order is acknowledged.' });
    if (p.stock === 0) msgs.push({ kind: 'warn', text: `Out of stock — expected lead time ${p.leadDays ?? 28} days.` });
    addMsg(p.partNo, msgs);
  }

  function onAdd(p: Part) {
    if (ro) return;
    const raw = qtys[p.partNo] ?? String(p.minQty);
    const err = validateQty(p, raw);
    if (err) { addMsg(p.partNo, [{ kind: 'err', text: err }]); log('basket-add-rejected', { partNo: p.partNo, qty: raw, reason: err }); return; }
    const qty = Number(raw);
    if (p.status === 'restricted') { setRestricted({ part: p, qty }); setAccred(''); setAccredErr(''); return; }
    doAdd(p, qty);
  }

  function openArea() {
    if (!model) return;
    setAreaOpen(true); setAreaLoading(true);
    log('area-diagram-open', { modelId: model.id });
    setTimeout(() => {
      setAreaLoading(false);
      if (brk('blueprint-404')) { setAreaOpen(false); log('area-diagram-error', { modelId: model.id }); showServerError(new ServerError(404)); }
    }, brk('blueprint-slow') ? 8000 : 1200);
  }

  // ---------- render ----------
  const brandOpts = year ? brandsForYear(year) : BRANDS;
  const freshModels = year && brand ? modelsFor(year, brand) : [];
  if (brk('dropdown-stale') && !staleModelsRef.current && freshModels.length) staleModelsRef.current = freshModels;
  const modelOpts = brk('dropdown-stale') && staleModelsRef.current ? staleModelsRef.current : freshModels;
  const funcOpts = draft.area ? FUNCTIONS[draft.area] ?? [] : [];
  const rrp = (p: Part) => (p.price == null ? null : Math.round(p.price * 1.2 * 1.45 * 100) / 100);

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Parts Ordering' }]} />
      <PartsNav active="Parts Ordering" />
      <p className="po-disclaimer">Prices shown reflect today&rsquo;s parts price list and are indicative only. The final price is confirmed by Waymark Parts when your order is acknowledged.</p>
      <div className="po-head">
        <h2>Select Chassis Number, Model Or Part Number:</h2>
        <div className="right-bits">
          <Link href="/parts/basket" className="po-subtotal" data-testid="checkout-subtotal"><IconBasket size={16} /> {L('Checkout Subtotal', 'Basket value')}: {money(shownBasket.s)}</Link>
          <label className="row" style={{ gap: 4, color: 'var(--navy)' }}><input type="checkbox" checked={dealerInfo} onChange={e => { setDealerInfo(e.target.checked); log('dealer-info-toggle', { on: e.target.checked }); }} data-testid="dealer-info" /> Dealer Info</label>
        </div>
      </div>

      <div className="po-selector" data-testid="po-selector">
        <div className="po-radios" role="radiogroup" aria-label="Search by">
          {(['chassis', 'model', 'part'] as Mode[]).map(m => (
            <label key={m}>{m === 'chassis' ? 'Chassis' : m === 'model' ? 'Model' : 'Part No'}
              <input type="radio" name="po-mode" value={m} checked={mode === m} onChange={() => { setMode(m); setNotice(null); setBlocked(null); log('parts-mode', { mode: m }); }} data-testid={`mode-${m}`} />
            </label>
          ))}
        </div>
        <form onSubmit={e => { e.preventDefault(); if (mode === 'part') submitPart(partInput); else submitChassis(chassisInput); }}>
          <label className="lbl" htmlFor="po-key">{mode === 'part' ? 'Part No:' : 'Chassis:'}</label>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 4 }}>
            {mode === 'part'
              ? <input id="po-key" style={{ width: 90 }} value={partInput} onChange={e => setPartInput(e.target.value)} data-testid="part-input" autoComplete="off" />
              : <input id="po-key" style={{ width: 90 }} value={chassisInput} onChange={e => setChassisInput(e.target.value)} disabled={mode === 'model'} data-testid="chassis-input" autoComplete="off" />}
            <button className="btn btn-sm" type="submit" disabled={mode === 'model' || loading} data-testid="chassis-submit">{L('Submit', 'Go')}</button>
          </div>
        </form>
        <div />
        <div className="po-cascade">
          <div><label className="lbl" htmlFor="po-year">Year:</label>
            <select id="po-year" value={year} disabled={mode !== 'model'} onChange={e => { setYear(e.target.value); if (brk('dropdown-stale')) return; setBrand(''); setModelId(''); if (selection?.kind === 'model') resetSelection(); }} data-testid="year-select">
              <option value="">Year</option>{YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select></div>
          <div><label className="lbl" htmlFor="po-brand">Brand:</label>
            <select id="po-brand" value={brand} disabled={mode !== 'model' || !year} onChange={e => {
              setBrand(e.target.value); if (brk('dropdown-stale')) return; setModelId(''); if (selection?.kind === 'model') resetSelection();
              if (e.target.value && modelsFor(year, e.target.value).length === 0) log('model-empty', { year, brand: e.target.value });
            }} data-testid="brand-select">
              <option value=""></option>{brandOpts.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              {mode === 'model' && year && !brandOpts.length && <option disabled>No brands for {year}</option>}
            </select></div>
          <div><label className="lbl" htmlFor="po-model">Model:</label>
            <select id="po-model" value={modelId} disabled={mode !== 'model' || !brand} onChange={e => chooseModel(e.target.value)} data-testid="model-select">
              <option value=""></option>
              {modelOpts.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              {mode === 'model' && brand && modelOpts.length === 0 && <option value="" disabled>No models available</option>}
            </select></div>
        </div>
      </div>

      {notice && <div style={{ margin: '8px 16px' }}><Notice kind={notice.kind}>{notice.text}</Notice></div>}
      {blocked && (
        <div style={{ margin: '8px 16px' }} data-testid="chassis-blocked">
          <Notice kind="error"><strong>{blocked.title}</strong><br />{blocked.body}</Notice>
        </div>
      )}

      <div className={`po-body ${selection ? '' : 'no-results'}`} ref={resultsRef}>
        {loading && <div className="overlay-spin"><Spinner label="Searching…" /></div>}
        <aside>
          <div className="po-card dark" data-testid="basket-summary">
            <Link href="/parts/basket" style={{ color: '#fff', textDecoration: 'none' }}><strong className="row" style={{ gap: 5 }}><IconBasket size={15} /> Basket Items: {shownBasket.c}</strong></Link>
            <div style={{ fontWeight: 700, fontSize: 12, marginTop: 3 }}>Chassis: {basket.basket.chassis ?? 'NONE'}</div>
            <ul>{shownBasket.lines.map(l => <li key={l.partNo}>{l.qty} x {l.partNo} {l.part.desc.slice(0, 22)}</li>)}</ul>
          </div>
          {selection && (
            <>
              <div className="po-card">
                <Link className="full" style={{ color: '#fff', textDecoration: 'none', fontWeight: 700, display: 'flex', gap: 6, alignItems: 'center' }}
                  href={`/parts/enquiries/new?${new URLSearchParams({ ...(vehicle ? { chassis: vehicle.chassis } : {}), ...(model ? { model: model.id } : {}) }).toString()}`} data-testid="new-enquiry">
                  <IconPlus size={15} /> New Parts Enquiry
                </Link>
              </div>
              <form onSubmit={e => { e.preventDefault(); withLoad(() => { setApplied(draft); setPage(1); log('parts-filter', draft); }); }}>
                {selection.kind === 'model' && <>
                  <div className="po-card"><label htmlFor="f-q">{L('Free Text Search', 'Keyword')}:</label><input id="f-q" value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} data-testid="free-text" /></div>
                  <div className="po-card"><label htmlFor="f-area">Area:</label>
                    <select id="f-area" value={draft.area} onChange={e => setDraft({ ...draft, area: e.target.value, func: '' })} data-testid="area-filter"><option value=""></option>{AREAS.map(a => <option key={a}>{a}</option>)}</select></div>
                  <div className="po-card"><label htmlFor="f-func">Function:</label>
                    <select id="f-func" value={draft.func} disabled={!draft.area} onChange={e => setDraft({ ...draft, func: e.target.value })} data-testid="function-filter"><option value=""></option>{funcOpts.map(f => <option key={f}>{f}</option>)}</select></div>
                  <div className="po-card"><label htmlFor="f-loc">Location:</label>
                    <select id="f-loc" value={draft.loc} onChange={e => setDraft({ ...draft, loc: e.target.value })} data-testid="location-filter"><option value=""></option>{LOCATIONS.map(l => <option key={l}>{l}</option>)}</select></div>
                  <div className="po-card btnrow"><button className="btn btn-sm" type="submit" data-testid="filter-submit">{L('Submit', 'Go')}</button><button className="btn btn-sm" type="button" onClick={() => withLoad(() => { setDraft(NO_FILTERS); setApplied(NO_FILTERS); setPage(1); log('parts-filter-reset'); })} data-testid="filter-reset">Reset</button></div>
                </>}
              </form>
            </>
          )}
        </aside>

        {selection && (
          <div className="po-results" data-testid="parts-results">
            <div className="po-pagerbox"><Pager page={page} pages={pages} onPage={p => withLoad(() => { setPage(p); log('parts-page', { page: p }); })} /></div>
            {results.length === 0 ? (
              <div className="empty" style={{ marginTop: 10 }} data-testid="no-results">No parts match your search for this model. Try clearing filters, or raise a <Link href="/parts/enquiries/new">parts enquiry</Link>.</div>
            ) : (
              <table className="po-table">
                <thead><tr><th style={{ width: 130, textAlign: 'center' }}>Image</th><th>Description</th><th>Min Qty</th><th>{dealerInfo ? 'Price' : 'RRP'}</th><th>Qty</th></tr></thead>
                <tbody>
                  {pageRows.map(p => {
                    const blockedPart = p.status === 'discontinued' || p.status === 'superseded';
                    return (
                      <tr key={p.partNo} className="prow" data-testid={`part-row-${p.partNo}`}>
                        <td style={{ textAlign: 'center' }}><PartImage part={p} /></td>
                        <td className="pdesc">
                          <div className="pno">{p.partNo}
                            {p.status !== 'active' && <span className={`pbadge ${p.status}`}>{p.status === 'backorder' ? 'Backorder' : p.status}</span>}
                          </div>
                          <div className="pname">{p.desc}</div>
                          {p.desc2 && <div className="pname">{p.desc2}</div>}
                          <div className="meta">
                            Area: {p.area}<br />Function: {p.func}<br />Location: {p.locations.join(', ')}<br />UOM: {p.uom}
                            {p.packMultiple && <><br />Sold in multiples of {p.packMultiple}</>}
                          </div>
                          {p.status === 'superseded' && <div className="row-msg warn">Superseded by <button className="link" onClick={() => { setMode('part'); setPartInput(p.supersededBy!); submitPart(p.supersededBy!); }}>{p.supersededBy}</button></div>}
                          {p.status === 'hazardous' && <div className="row-msg warn"><IconAlert size={12} /> Courier only — cannot be sent by standard post.</div>}
                          {p.status === 'restricted' && <div className="row-msg warn">Restricted: approved repairer accreditation number required.</div>}
                          {dealerInfo ? (
                            p.stock > 0
                              ? <div className="stock-in"><IconCheck size={14} /> In Stock: {p.stock}</div>
                              : <><div className="stock-out"><IconX size={14} /> Out of Stock</div><div className="lead"><IconClock size={14} /> Lead time: {p.leadDays ?? 28} days</div></>
                          ) : <div className="muted small" style={{ marginTop: 8 }}>Tick Dealer Info to see stock.</div>}
                          {(rowMsg[p.partNo] ?? []).map((m, i) => <div key={i} className={`row-msg ${m.kind}`} role={m.kind === 'err' ? 'alert' : 'status'}>{m.text}</div>)}
                        </td>
                        <td>{p.minQty}</td>
                        <td className="nowrap">{dealerInfo ? (p.price == null ? <strong>POA</strong> : money(p.price)) : (rrp(p) == null ? 'POA' : <>{money(rrp(p))}<div className="small muted">inc VAT</div></>)}</td>
                        <td>
                          <div className="qty-cell">
                            <input aria-label={`Quantity for ${p.partNo}`} value={qtys[p.partNo] ?? String(p.minQty)} onChange={e => setQtys(q => ({ ...q, [p.partNo]: e.target.value }))} disabled={blockedPart || ro} data-testid={`qty-${p.partNo}`} />
                            <Tooltip text={ro ? RO_TITLE : blockedPart ? 'Not available to order' : L('Add to basket', 'Add')}>
                              <button className="add-btn" aria-label={`Add ${p.partNo} to basket`} onClick={() => onAdd(p)} disabled={ro || blockedPart} data-testid={`add-${p.partNo}`}><IconBasket size={20} /></button>
                            </Tooltip>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {results.length > 0 && <div className="po-pagerbox" style={{ marginTop: 8 }}><Pager page={page} pages={pages} onPage={p => withLoad(() => { setPage(p); resultsRef.current?.scrollIntoView(); log('parts-page', { page: p }); })} /></div>}
            <p className="small muted">{results.length} part(s) · page {page} of {pages}</p>
          </div>
        )}

        {selection?.kind === 'model' && model && (
          <aside data-testid="model-side">
            <div className="po-side-card">{model.year}{'\n'}{model.name}</div>
            <button className="po-area-btn" onClick={openArea} data-testid="area-diagram">
              Area
              <div className="thumb"><Blueprint model={model} compact /></div>
            </button>
            {applied.area && <p className="small" style={{ marginTop: 6 }}>Area filter: <strong>{applied.area}</strong></p>}
          </aside>
        )}
      </div>

      {model && (
        <Modal open={areaOpen} onClose={() => setAreaOpen(false)} wide testId="area-modal"
          title={<>{model.name} {model.year} – ({vehicle?.vin ?? 'NO CHASSIS SELECTED'})<div className="small" style={{ fontWeight: 700, color: 'var(--muted)', fontSize: 12 }}>{brandName(model.brand).toUpperCase()} {model.name} {model.year}</div></>}>
          {areaLoading ? <div style={{ minHeight: 320 }}><Spinner label="Loading area diagram…" /></div> : (
            <>
              <p className="muted">Click an area of the vehicle to filter the parts list.</p>
              {brk('blueprint-blank') ? <div style={{ height: 380, background: '#fff', border: '1px solid #eee' }} data-testid="blueprint-blank" /> : <Blueprint model={model} selectedArea={applied.area || null} onSelectArea={a => {
                setAreaOpen(false);
                log('area-diagram-select', { area: a, modelId: model.id });
                withLoad(() => { const f = { ...applied, area: a, func: '' }; setDraft(f); setApplied(f); setPage(1); });
              }} />}
            </>
          )}
        </Modal>
      )}

      <Modal open={!!picker} onClose={() => setPicker(null)} title="More than one vehicle matches this chassis" testId="chassis-picker">
        <p>Chassis <strong>{picker?.[0]?.chassis}</strong> is registered to more than one vehicle. Choose the correct one:</p>
        <table className="grid"><thead><tr><th>Brand</th><th>Model</th><th>Year</th><th>VIN</th><th></th></tr></thead>
          <tbody>{picker?.map(v => { const m = modelById(v.modelId)!; return (
            <tr key={v.vin}><td>{brandName(m.brand)}</td><td>{m.name}</td><td>{m.year}</td><td><code>{v.vin}</code></td>
              <td><button className="btn btn-sm btn-primary" onClick={() => { setPicker(null); log('chassis-disambiguated', { chassis: v.chassis, modelId: m.id, vin: v.vin }); applyVehicle(v); }}>Select</button></td></tr>); })}</tbody>
        </table>
      </Modal>

      <Modal open={!!restricted} onClose={() => setRestricted(null)} title="Restricted part" testId="restricted-modal"
        footer={<><button className="btn" onClick={() => setRestricted(null)}>Cancel</button>
          <button className="btn btn-primary" data-testid="restricted-confirm" onClick={() => {
            if (!/^AR-\d{5}$/i.test(accred.trim())) { setAccredErr('Enter a valid accreditation number in the format AR-12345.'); log('restricted-rejected', { accred }); return; }
            const r = restricted!; setRestricted(null); doAdd(r.part, r.qty, accred.trim().toUpperCase());
          }}>Confirm &amp; add</button></>}>
        <p><strong>{restricted?.part.partNo}</strong> {restricted?.part.desc} can only be supplied to Waymark-approved repairers. Fitting by a non-approved repairer voids the structural warranty.</p>
        <div className={`field ${accredErr ? 'has-error' : ''}`}>
          <label htmlFor="accred">Approved repairer accreditation number</label>
          <input id="accred" value={accred} onChange={e => setAccred(e.target.value)} placeholder="AR-00000" data-testid="accred-input" />
          {accredErr ? <div className="err" role="alert">{accredErr}</div> : <div className="hint">Shown on your accreditation certificate (format AR-12345).</div>}
        </div>
      </Modal>
    </>
  );
}
