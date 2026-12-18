'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore, useCol, newId } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SANDBOX_TODAY } from '@/lib/rng';
import { PDI_SECTIONS, PDI_ITEM_COUNT } from '@/lib/data/warranty';
import { Breadcrumb, Field, Notice, Spinner, useConfirm } from '@/components/ui';
import ChassisLookup, { LookupResult } from '../../_components/ChassisLookup';
import { PDIRecord, useReadOnly, nowTime, useBreaks } from '../../_components/hooks';

type R = 'Pass' | 'Fail' | 'N/A';
interface Draft { chassis: string; modelId: string; results: Record<string, { r: R; remark?: string }>; gasPressure: string; rcdMs: string; technician: string; date: string; savedAt: string }
const key = (s: string, i: string) => `${s}::${i}`;

export default function NewPDI() {
  const { user, log, showServerError } = useStore();
  const ro = useReadOnly();
  const { L } = useBreaks();
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [drafts, setDrafts] = useCol<Record<string, Draft>>('drafts', {});
  const [, setPdis] = useCol<PDIRecord[]>('pdi', []);
  const [lk, setLk] = useState<LookupResult | null>(null);
  const [initial, setInitial] = useState<string | undefined>();
  const [results, setResults] = useState<Record<string, { r: R; remark?: string }>>({});
  const [gas, setGas] = useState('');
  const [rcd, setRcd] = useState('');
  const [tech, setTech] = useState('');
  const [date, setDate] = useState(SANDBOX_TODAY);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ [PDI_SECTIONS[0].name]: true });
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => { const c = new URLSearchParams(window.location.search).get('chassis'); if (c) setInitial(c); }, []);

  const dkey = lk ? `pdi:${lk.vehicle.chassis}:${lk.vehicle.modelId}` : null;
  // Load an existing draft when a vehicle is resolved.
  useEffect(() => {
    if (!dkey || loadedFor === dkey) return;
    const d = drafts[dkey];
    if (d) { setResults(d.results); setGas(d.gasPressure); setRcd(d.rcdMs); setTech(d.technician); setDate(d.date); setSavedAt(d.savedAt); log('pdi-draft-restored', { key: dkey }); }
    setLoadedFor(dkey);
  }, [dkey, drafts, loadedFor, log]);

  // Autosave on every change.
  const persist = (patch: Partial<Draft>) => {
    if (!lk || ro) return;
    const t = nowTime();
    setDrafts(ds => ({ ...ds, [dkey!]: { ...(ds[dkey!] ?? {}), chassis: lk.vehicle.chassis, modelId: lk.vehicle.modelId, results, gasPressure: gas, rcdMs: rcd, technician: tech, date, ...patch, savedAt: t } }));
    setSavedAt(t);
  };
  const setResult = (k: string, r: R) => { const n = { ...results, [k]: { ...results[k], r } }; setResults(n); persist({ results: n }); };
  const setRemark = (k: string, remark: string) => { const n = { ...results, [k]: { ...results[k], remark } }; setResults(n); persist({ results: n }); };

  const done = Object.keys(results).length;
  const failures = Object.entries(results).filter(([, v]) => v.r === 'Fail');
  const pct = Math.round((done / PDI_ITEM_COUNT) * 100);
  const sectionDone = useMemo(() => Object.fromEntries(PDI_SECTIONS.map(s => [s.name, s.items.filter(i => results[key(s.name, i)]).length])), [results]);

  async function markRemaining() {
    if (!(await confirm(`Mark all ${PDI_ITEM_COUNT - done} remaining checks as Pass? Only do this if every remaining item has physically been checked.`))) return;
    const n = { ...results };
    PDI_SECTIONS.forEach(s => s.items.forEach(i => { if (!n[key(s.name, i)]) n[key(s.name, i)] = { r: 'Pass' }; }));
    setResults(n); persist({ results: n }); log('pdi-mark-all-pass', { count: PDI_ITEM_COUNT - done });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!lk) return;
    const errs: Record<string, string> = {};
    if (done < PDI_ITEM_COUNT) errs.items = `${PDI_ITEM_COUNT - done} check(s) still to complete.`;
    failures.forEach(([k, v]) => { if (!v.remark?.trim()) errs['rem-' + k] = 'A remark is required for every failed check.'; });
    const g = Number(gas);
    if (results[key('Gas', 'Gas soundness test')]?.r !== 'N/A') {
      if (gas.trim() === '' || isNaN(g)) errs.gas = 'Enter the gas test pressure in mbar.';
      else if (g < 28 || g > 37) errs.gas = `Gas test pressure ${g} mbar is outside the permitted range (28–37 mbar). Record the check as Fail.`;
    }
    const rc = Number(rcd);
    if (rcd.trim() === '' || isNaN(rc) || rc <= 0) errs.rcd = 'Enter the RCD trip time in milliseconds.';
    else if (rc > 40) errs.rcd = `RCD trip time ${rc} ms exceeds 40 ms — record RCD trip test as Fail.`;
    if (!tech.trim()) errs.tech = 'Enter the technician name.';
    if (!date || date > SANDBOX_TODAY) errs.date = 'Inspection date is required and cannot be in the future.';
    setErrors(errs);
    if (Object.keys(errs).length) { log('pdi-validation-failed', { fields: Object.keys(errs) }); return; }
    setBusy(true);
    try {
      const rec: PDIRecord = await simulate(() => ({ id: newId('PDI'), chassis: lk.vehicle.chassis, modelId: lk.vehicle.modelId, results, gasPressure: gas, rcdMs: rcd, technician: tech, date, submittedAt: SANDBOX_TODAY, by: user?.username ?? '', failures: failures.length }));
      setPdis(p => [rec, ...p]);
      setDrafts(ds => { const n = { ...ds }; delete n[dkey!]; return n; });
      log('pdi-submitted', { id: rec.id, chassis: rec.chassis, failures: rec.failures });
      router.push(`/warranty/pdi/${rec.id}?submitted=1`);
    } catch (err) { showServerError(err); } finally { setBusy(false); }
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Pre Delivery Inspection', href: '/warranty/pdi' }, { label: 'Submit PDI checklist' }]} />
      <div className="content">
        <h1>Pre Delivery Inspection checklist</h1>
        {<ChassisLookup key={initial ?? 'none'} purpose="pdi" onResolved={r => { setLk(r); setLoadedFor(null); if (!r) { setResults({}); setSavedAt(null); } }} initial={initial} resolved={lk} />}
        {lk && (
          <form className="w-form" onSubmit={submit} noValidate data-testid="pdi-form">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div style={{ flex: 1, maxWidth: 420 }}>
                <div className="small"><strong>{done}</strong> of {PDI_ITEM_COUNT} checks complete ({pct}%) · {failures.length} fail(s)</div>
                <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} data-testid="pdi-progress"><span style={{ width: pct + '%' }} /></div>
              </div>
              <span className="draft-ind" data-testid="draft-indicator">{savedAt ? `Draft saved ${savedAt}` : 'Not saved yet'}</span>
              <div className="row">
                <button type="button" className="btn btn-sm" onClick={() => setOpen(Object.fromEntries(PDI_SECTIONS.map(s => [s.name, true])))}>Expand all</button>
                <button type="button" className="btn btn-sm" onClick={() => setOpen({})}>Collapse all</button>
                <button type="button" className="btn btn-sm" disabled={ro || done === PDI_ITEM_COUNT} onClick={markRemaining} data-testid="pdi-mark-all">Mark all remaining as Pass</button>
              </div>
            </div>
            {errors.items && <Notice kind="error">{errors.items}</Notice>}
            {PDI_SECTIONS.map(s => (
              <details key={s.name} className="pdi-sec" open={!!open[s.name]} onToggle={e => { const o = (e.target as HTMLDetailsElement).open; setOpen(x => (x[s.name] === o ? x : { ...x, [s.name]: o })); }} data-testid={`pdi-sec-${s.name.replace(/\W+/g, '-').toLowerCase()}`}>
                <summary><span>{s.name}</span><span className="small">{sectionDone[s.name]}/{s.items.length}</span></summary>
                <ul className="checklist">
                  {s.items.map(i => { const k = key(s.name, i); const v = results[k]; return (
                    <li key={k}>
                      <span>{i}</span>
                      <div className="seg" role="radiogroup" aria-label={i}>
                        {(['Pass', 'Fail', 'N/A'] as R[]).map(r => <label key={r}><input type="radio" name={k} checked={v?.r === r} disabled={ro} onChange={() => setResult(k, r)} /><span>{r}</span></label>)}
                      </div>
                      {v?.r === 'Fail' && (
                        <div className="pdi-fail">
                          <input aria-label={`Remark for ${i}`} placeholder="Describe the failure (required)" value={v.remark ?? ''} onChange={e => setRemark(k, e.target.value)} />
                          <Link className="btn btn-sm" href={`/warranty/claims/new?chassis=${lk.vehicle.chassis}&type=PDI%20rectification&complaint=${encodeURIComponent('PDI failure: ' + i + (v.remark ? ' — ' + v.remark : ''))}`} target="_blank" data-testid="pdi-create-claim">Create warranty claim from this failure</Link>
                          {errors['rem-' + k] && <span className="err small">{errors['rem-' + k]}</span>}
                        </div>
                      )}
                      {s.name === 'Gas' && i === 'Gas soundness test' && (
                        <div className="pdi-fail"><Field label="Gas test pressure (mbar)" htmlFor="pdi-gas" error={errors.gas} hint="Permitted range 28–37 mbar"><input id="pdi-gas" inputMode="decimal" value={gas} placeholder="mbar" onChange={e => { setGas(e.target.value); persist({ gasPressure: e.target.value }); }} style={{ width: 100 }} /></Field></div>
                      )}
                      {s.name === 'Electrical' && i === 'RCD trip test' && (
                        <div className="pdi-fail"><Field label="RCD trip time (ms)" htmlFor="pdi-rcd" error={errors.rcd} hint="Must trip within 40 ms"><input id="pdi-rcd" inputMode="numeric" value={rcd} placeholder="ms" onChange={e => { setRcd(e.target.value); persist({ rcdMs: e.target.value }); }} style={{ width: 100 }} /></Field></div>
                      )}
                    </li>); })}
                </ul>
              </details>
            ))}
            <div className="grid2" style={{ marginTop: 12 }}>
              <Field label="Technician name" htmlFor="pdi-tech" required error={errors.tech}><input id="pdi-tech" value={tech} placeholder="Technician name" onChange={e => { setTech(e.target.value); persist({ technician: e.target.value }); }} /></Field>
              <Field label="Inspection date" htmlFor="pdi-date" required error={errors.date}><input id="pdi-date" type="date" value={date} max={SANDBOX_TODAY} placeholder="Inspection date" onChange={e => { setDate(e.target.value); persist({ date: e.target.value }); }} /></Field>
            </div>
            <div className="w-actions">
              <button type="button" className="btn" disabled={ro} onClick={async () => { if (await confirm('Discard this draft and clear all results?')) { setResults({}); setGas(''); setRcd(''); setTech(''); setDrafts(ds => { const n = { ...ds }; delete n[dkey!]; return n; }); setSavedAt(null); log('pdi-draft-discarded'); } }}>Discard draft</button>
              <button className="btn btn-primary" disabled={busy || ro} data-testid="pdi-submit">{busy && <Spinner inline label="Submitting" />}{L('Submit PDI')}</button>
            </div>
          </form>
        )}
        {dialog}
      </div>
    </>
  );
}
