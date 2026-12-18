'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Blueprint from '@/components/Blueprint';
import { Breadcrumb, Field, EmptyState, Spinner } from '@/components/ui';
import { YEARS, brandsForYear, modelsFor, modelById, brandName, Model } from '@/lib/data/catalog';
import { AREA_COMPONENTS } from '@/lib/data/technical';
import { useStore } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { useBreaks } from '../download';

type View = 'plan' | 'nearside' | 'offside' | 'front' | 'rear';
const VIEWS: View[] = ['plan', 'nearside', 'offside', 'front', 'rear'];

function ModelPicker({ idp, value, onChange, label }: { idp: string; value: Model | null; onChange: (m: Model | null) => void; label: string }) {
  const { stale, L } = useBreaks();
  const [brand, setBrand] = useState(value?.brand ?? '');
  const [year, setYear] = useState(value ? String(value.year) : '');
  const [frozen, setFrozen] = useState<{ y: string; b: string } | null>(null);
  useEffect(() => { if (year && brand && (!stale || !frozen)) setFrozen({ y: year, b: brand }); }, [year, brand, stale, frozen]);
  const listY = stale && frozen ? frozen.y : year, listB = stale && frozen ? frozen.b : brand;
  useEffect(() => { if (value) { setYear(String(value.year)); setBrand(value.brand); } }, [value]);
  return (
    <fieldset className="tech-filters" style={{ margin: 0 }}>
      <legend className="small"><strong>{label}</strong></legend>
      <Field label="Year" htmlFor={`${idp}-year`}><select id={`${idp}-year`} value={year} onChange={e => { setYear(e.target.value); if (!stale) { setBrand(''); onChange(null); } }}><option value="">Year</option>{[...YEARS].reverse().map(y => <option key={y}>{y}</option>)}</select></Field>
      <Field label="Brand" htmlFor={`${idp}-brand`}><select id={`${idp}-brand`} value={brand} disabled={!year} onChange={e => { setBrand(e.target.value); if (!stale) onChange(null); }}><option value=""></option>{brandsForYear(year || undefined).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
      <Field label={L('Model', 'Variant')} htmlFor={`${idp}-model`}><select id={`${idp}-model`} value={value?.id ?? ''} disabled={!brand} onChange={e => onChange(modelById(e.target.value) ?? null)}><option value=""></option>{listY && listB ? modelsFor(listY, listB).map(m => <option key={m.id} value={m.id}>{m.name}</option>) : null}</select></Field>
    </fieldset>
  );
}

export default function Blueprints() {
  const { log, showServerError } = useStore();
  const [model, setModel] = useState<Model | null>(null);
  const [model2, setModel2] = useState<Model | null>(null);
  const [view, setView] = useState<View>('plan');
  const [area, setArea] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [compare, setCompare] = useState(false);
  const [loading, setLoading] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const inited = useRef(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get('model'); const v = q.get('view') as View | null; const a = q.get('area'); const c = q.get('compare');
    if (m) setModel(modelById(m) ?? null);
    if (v && VIEWS.includes(v)) setView(v);
    if (a) setArea(a);
    if (c) { setCompare(true); setModel2(modelById(c) ?? null); }
    inited.current = true;
  }, []);

  // keep URL deep-linkable
  useEffect(() => {
    if (!inited.current) return;
    const q = new URLSearchParams();
    if (model) q.set('model', model.id);
    if (view !== 'plan') q.set('view', view);
    if (area) q.set('area', area);
    if (compare && model2) q.set('compare', model2.id);
    window.history.replaceState(null, '', '/technical/blueprints' + (q.toString() ? '?' + q : ''));
  }, [model, model2, view, area, compare]);

  const changeModel = async (m: Model | null) => {
    if (!m) { setModel(null); return; }
    setLoading(true);
    try { await simulate(() => null, { extraMs: 300 }); setModel(m); setArea(null); setZoom(1); setPan({ x: 0, y: 0 }); log('blueprint-model', { model: m.id }); }
    catch (e) { showServerError(e); } finally { setLoading(false); }
  };
  const selectArea = (a: string) => { setArea(prev => (prev === a ? null : a)); log('blueprint-area', { model: model?.id, area: a }); };
  const reset = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  const partsLink = model && area ? `/parts/ordering?mode=model&year=${model.year}&brand=${model.brand}&model=${encodeURIComponent(model.id)}&area=${encodeURIComponent(area)}` : null;

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Technical', href: '/technical' }, { label: 'Blueprints' }]} />
      <div className="content">
        <h1>Vehicle blueprints</h1>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <ModelPicker idp="bp1" label="Vehicle" value={model} onChange={changeModel} />
          {compare && <ModelPicker idp="bp2" label="Compare with" value={model2} onChange={setModel2} />}
        </div>
        <label className="row small" style={{ margin: '6px 0' }}><input type="checkbox" checked={compare} onChange={e => setCompare(e.target.checked)} /> Compare two models side by side</label>
        {loading && <Spinner label="Loading drawing…" />}
        {!model && !loading && <EmptyState>Select a year, brand and model to view its blueprint.</EmptyState>}
        {model && !loading && (
          <>
            <div className="tabs-inline" role="tablist">
              {VIEWS.map(v => <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
            </div>
            {compare ? (
              <div className="bp-compare" data-testid="blueprint-compare">
                <div><h3>{model.name} ({model.year})</h3><Blueprint model={model} view={view} selectedArea={area} onSelectArea={selectArea} />
                  <p className="small">{brandName(model.brand)} · {model.length.toFixed(2)} m · {model.berths} berth · MTPLM {model.mtplm} kg</p></div>
                <div>{model2 ? <><h3>{model2.name} ({model2.year})</h3><Blueprint model={model2} view={view} selectedArea={area} onSelectArea={selectArea} />
                  <p className="small">{brandName(model2.brand)} · {model2.length.toFixed(2)} m · {model2.berths} berth · MTPLM {model2.mtplm} kg</p></> : <EmptyState>Pick a second model to compare.</EmptyState>}</div>
              </div>
            ) : (
              <div className="bp-layout">
                <div>
                  <div className="bp-tools">
                    <button className="btn btn-sm" onClick={() => setZoom(z => Math.min(4, +(z + 0.25).toFixed(2)))} aria-label="Zoom in">＋ Zoom in</button>
                    <button className="btn btn-sm" onClick={() => setZoom(z => Math.max(0.5, +(z - 0.25).toFixed(2)))} aria-label="Zoom out">－ Zoom out</button>
                    <button className="btn btn-sm" onClick={reset}>Reset view</button>
                    <label className="row small">Zoom <input type="range" min={0.5} max={4} step={0.05} value={zoom} onChange={e => setZoom(Number(e.target.value))} aria-label="Zoom level" /> {Math.round(zoom * 100)}%</label>
                    <span className="small muted">Drag to pan · click an area to select</span>
                  </div>
                  <div className={`bp-wrap ${dragging ? 'dragging' : ''}`}
                    onPointerDown={e => { if ((e.target as Element).closest('[role=button]')) return; drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; setDragging(true); (e.currentTarget as Element).setPointerCapture(e.pointerId); }}
                    onPointerMove={e => { if (!drag.current) return; setPan({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }); }}
                    onPointerUp={() => { drag.current = null; setDragging(false); }}
                    onWheel={e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(z => Math.min(4, Math.max(0.5, z - e.deltaY * 0.001))); }}>
                    <div className="bp-inner" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
                      <Blueprint model={model} view={view} selectedArea={area} onSelectArea={selectArea} />
                    </div>
                  </div>
                </div>
                <aside className="bp-side" data-testid="blueprint-side">
                  <h3>{model.name}</h3>
                  <dl className="kv small" style={{ gridTemplateColumns: '80px 1fr' }}>
                    <dt>Brand</dt><dd>{brandName(model.brand)}</dd><dt>Year</dt><dd>{model.year}</dd><dt>Length</dt><dd>{Math.round(model.length * 1000)} mm</dd><dt>Berths</dt><dd>{model.berths}</dd><dt>Layout</dt><dd>{model.layout}</dd>
                  </dl>
                  <hr />
                  {area ? (
                    <>
                      <h3>{area}</h3>
                      <ul className="small">{(AREA_COMPONENTS[area] ?? []).map(c => <li key={c}>{c}</li>)}</ul>
                      {partsLink && <Link className="btn btn-sm btn-primary" href={partsLink}>Find parts for this area</Link>}
                      <p><button className="link small" onClick={() => setArea(null)}>Clear selection</button></p>
                    </>
                  ) : <p className="small muted">Select an area on the drawing to see its components and find parts.</p>}
                </aside>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
