'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore, newId } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SANDBOX_TODAY, addDays, fmtDate, money } from '@/lib/rng';
import { modelById, brandName } from '@/lib/data/catalog';
import { PARTS, partByNo, partFitsModel, validateQty } from '@/lib/data/parts';
import {
  CLAIM_TYPES, ClaimType, Claim, ClaimPart, ClaimLabour, EvidenceFile, FAULT_TREE, FAULT_AREAS, faultCode,
  LABOUR_TIMES, labourRateFor, claimTotals, isMotorhome, RATE_CHANGE_DATE,
} from '@/lib/data/warranty';
import { Breadcrumb, Field, Modal, Notice, Spinner } from '@/components/ui';
import ChassisLookup, { LookupResult } from '../../_components/ChassisLookup';
import Upload from '../../_components/Upload';
import { useClaims, setQuery, useReadOnly, useUnsavedGuard, useBreaks, nowTime } from '../../_components/hooks';

const STEPS = ['Vehicle', 'Claim type', 'Fault', 'Parts', 'Labour', 'Evidence', 'Review & submit'];
const MAX_REPAIR_DATE = '2027-01-31';

interface Form {
  type: ClaimType | ''; faultArea: string; component: string; symptom: string; failureDate: string; repairDate: string;
  mileage: string; complaint: string; cause: string; correction: string;
  parts: ClaimPart[]; labour: ClaimLabour[]; evidence: EvidenceFile[]; dealerRef: string; declaration: boolean;
}
const EMPTY: Form = { type: '', faultArea: '', component: '', symptom: '', failureDate: '', repairDate: SANDBOX_TODAY, mileage: '', complaint: '', cause: '', correction: '', parts: [], labour: [], evidence: [], dealerRef: '', declaration: false };

export default function NewClaim() {
  const { user, dealer, log, showServerError } = useStore();
  const ro = useReadOnly();
  const { L, staleDropdowns } = useBreaks();
  const router = useRouter();
  const { claims, upsert, remove } = useClaims();
  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [lk, setLk] = useState<LookupResult | null>(null);
  const [initialChassis, setInitialChassis] = useState<string | undefined>();
  const [f, setF] = useState<Form>(EMPTY);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState<Claim | null>(null);
  const [dupReason, setDupReason] = useState('');
  const [partQ, setPartQ] = useState('');
  const [partQty, setPartQty] = useState<Record<string, string>>({});
  const [opSel, setOpSel] = useState('');
  const [loaded, setLoaded] = useState(false);
  useUnsavedGuard(dirty && !busy);

  // Initial load: ?draft=ID, ?step=N, prefill ?chassis=&type=&complaint=
  useEffect(() => {
    if (loaded || !claims.length) return;
    const q = new URLSearchParams(window.location.search);
    const d = q.get('draft');
    const existing = d ? claims.find(c => c.id === d && c.status === 'Draft') : undefined;
    if (existing) {
      setDraftId(existing.id);
      setF({ ...EMPTY, type: existing.type, faultArea: existing.faultArea, component: existing.component, symptom: existing.symptom, failureDate: existing.failureDate, repairDate: existing.repairDate ?? SANDBOX_TODAY, mileage: existing.mileage ? String(existing.mileage) : '', complaint: existing.complaint, cause: existing.cause, correction: existing.correction, parts: existing.parts, labour: existing.labour, evidence: existing.evidence, dealerRef: existing.dealerRef ?? '' });
      setInitialChassis(existing.chassis);
      const s = Math.min(7, Number(q.get('step') ?? existing.step ?? 1) || 1);
      setStep(s); setMaxStep(Math.max(s, existing.step ?? 1));
      log('claim-draft-opened', { id: existing.id });
    } else {
      if (d) setErrors({ load: `Draft ${d} was not found or has already been submitted.` });
      const t = q.get('type'); const comp = q.get('complaint');
      setF(x => ({ ...x, type: (CLAIM_TYPES as readonly string[]).includes(t ?? '') ? (t as ClaimType) : '', complaint: comp ?? '' }));
      if (q.get('chassis')) setInitialChassis(q.get('chassis')!);
    }
    setLoaded(true);
  }, [claims, loaded, log]);

  const v = lk?.vehicle;
  const model = v ? modelById(v.modelId) : undefined;
  const mh = v ? isMotorhome(v) : false;
  const set = <K extends keyof Form>(k: K, val: Form[K]) => { setF(x => ({ ...x, [k]: val })); setDirty(true); };
  const rate = labourRateFor(f.repairDate);
  const totals = claimTotals({ parts: f.parts, labour: f.labour, labourRate: rate });

  // ---------- eligibility ----------
  const daysSinceHandover = v?.handoverDate ? (new Date(SANDBOX_TODAY).getTime() - new Date(v.handoverDate).getTime()) / 864e5 : null;
  const typeRule = (t: ClaimType): string | null => {
    if (!v) return 'Select a vehicle first.';
    if (t === 'Recall') return v.flags.includes('recall') ? null : 'No open recall on this vehicle.';
    if (t === 'Goodwill') return v.status === 'Sold' ? null : 'Goodwill only applies to vehicles with a customer.';
    if (t === 'Transit damage') return v.status !== 'Sold' || (daysSinceHandover !== null && daysSinceHandover <= 7) ? null : 'Transit damage must be claimed before or within 7 days of handover.';
    if (t === 'PDI rectification') return v.status !== 'Sold' || (daysSinceHandover !== null && daysSinceHandover <= 30) ? null : 'PDI rectification only within 30 days of handover.';
    if (lk?.goodwillOnly) return v.warranty === 'Void' ? 'Warranty void on this vehicle.' : `Warranty expired ${fmtDate(v.warrantyEnd)}.`;
    if (v.status !== 'Sold') return 'Vehicle has not been handed over — use Transit damage or PDI rectification.';
    return null;
  };

  // ---------- validation per step ----------
  function validate(s: number): Record<string, string> {
    const e: Record<string, string> = {};
    if (s === 1) { if (!lk) e.vehicle = 'Find the vehicle and complete any confirmations before continuing.'; }
    if (s === 2) { if (!f.type) e.type = 'Choose a claim type.'; else if (typeRule(f.type)) e.type = `${f.type} is not available: ${typeRule(f.type)}`; }
    if (s === 3) {
      if (!f.faultArea) e.faultArea = 'Select the fault area.';
      const comps = f.faultArea ? Object.keys(FAULT_TREE[f.faultArea]?.components ?? {}) : [];
      if (!f.component) e.component = 'Select the component.';
      else if (!comps.includes(f.component)) e.component = `“${f.component}” is not a component of ${f.faultArea}. Re-select it.`;
      const syms = f.faultArea && comps.includes(f.component) ? FAULT_TREE[f.faultArea].components[f.component] : [];
      if (!f.symptom) e.symptom = 'Select the symptom.';
      else if (!syms.includes(f.symptom)) e.symptom = `“${f.symptom}” is not a symptom of ${f.component || 'this component'}. Re-select it.`;
      if (!f.failureDate) e.failureDate = 'Enter the date of failure.';
      else if (f.failureDate > SANDBOX_TODAY) e.failureDate = 'Date of failure cannot be in the future.';
      else if (v?.handoverDate && f.failureDate < v.handoverDate && f.type !== 'Transit damage' && f.type !== 'PDI rectification') e.failureDate = `Date of failure is before the handover date (${v.handoverDate}).`;
      else if (v && f.failureDate < v.buildDate) e.failureDate = `Date of failure is before the build date (${v.buildDate}).`;
      if (mh) { const m = Number(f.mileage); if (f.mileage.trim() === '' || !Number.isInteger(m) || m < 0) e.mileage = 'Mileage is required for motorhomes (whole number).'; else if (m > 500000) e.mileage = 'Mileage looks too high.'; }
      if (f.complaint.trim().length < 10) e.complaint = 'Describe the customer complaint (at least 10 characters).';
      if (f.cause.trim().length < 10) e.cause = 'Describe the cause (at least 10 characters).';
      if (f.correction.trim().length < 10) e.correction = 'Describe the correction (at least 10 characters).';
    }
    if (s === 4) {
      f.parts.forEach(p => {
        const part = partByNo(p.partNo);
        if (!part) return;
        const err = validateQty(part, p.qty);
        if (err && !(p.source === 'own' && (part.status === 'discontinued' || part.status === 'superseded') && !/quantity|Minimum|multiples/i.test(err))) e['part-' + p.partNo] = err;
        if (part.status === 'discontinued' && p.source === 'order') e['part-' + p.partNo] = `${p.partNo} is discontinued — it can only be claimed from your own stock.`;
      });
    }
    if (s === 5) {
      if (!f.labour.length && !f.parts.length) e.labour = 'A claim needs at least one labour operation or part.';
      f.labour.forEach(l => {
        if (!(l.hours > 0) || l.hours > 40) e['lab-' + l.op] = 'Hours must be between 0.1 and 40.';
        else if (Math.round(l.hours * 10) !== l.hours * 10) e['lab-' + l.op] = 'Hours must be in tenths (e.g. 1.5).';
        else if (l.hours > l.std && (l.justification ?? '').trim().length < 15) e['just-' + l.op] = `Claimed ${l.hours}h exceeds standard ${l.std}h — justify (at least 15 characters).`;
      });
      if (!f.repairDate) e.repairDate = 'Enter the repair date.';
      else if (f.repairDate > MAX_REPAIR_DATE) e.repairDate = `Repair date cannot be later than ${fmtDate(MAX_REPAIR_DATE)}.`;
      else if (f.failureDate && f.repairDate < f.failureDate) e.repairDate = 'Repair date cannot be before the date of failure.';
    }
    if (s === 6) {
      const photos = f.evidence.filter(x => x.kind === 'photo').length;
      if (f.faultArea === 'Water ingress' && photos < 1) e.evidence = 'Water ingress claims need at least one photo (e.g. damp meter reading).';
      if (f.type === 'Transit damage' && photos < 2) e.evidence = 'Transit damage claims need at least two photos.';
      if (totals.total > 500 && !f.evidence.some(x => x.kind === 'document')) e.evidence = `Claims over £500.00 (this claim: ${money(totals.total)}) need a job card or invoice (PDF).`;
    }
    if (s === 7) { if (!f.declaration) e.declaration = 'Tick the declaration to submit.'; }
    return e;
  }

  function goto(n: number) {
    if (n > step) {
      for (let s = step; s < n; s++) { const e = validate(s); if (Object.keys(e).length) { setErrors(e); setStep(s); setQuery({ step: s }); log('claim-step-invalid', { step: s, fields: Object.keys(e) }); return; } }
    }
    setErrors({}); setStep(n); setMaxStep(m => Math.max(m, n)); setQuery({ step: n }); log('claim-step', { step: n });
    window.scrollTo({ top: 0 });
  }

  function buildClaim(status: Claim['status'], id: string): Claim {
    return {
      id, chassis: v!.chassis, vin: v!.vin, modelId: v!.modelId, dealer: dealer?.code ?? v!.dealer, type: (f.type || 'Warranty') as ClaimType, status,
      createdAt: SANDBOX_TODAY, submittedAt: status === 'Draft' ? undefined : SANDBOX_TODAY,
      faultArea: f.faultArea, component: f.component, symptom: f.symptom, faultCode: faultCode(f.faultArea, f.component, f.symptom),
      failureDate: f.failureDate, repairDate: f.repairDate, mileage: mh && f.mileage ? Number(f.mileage) : undefined,
      complaint: f.complaint, cause: f.cause, correction: f.correction, parts: f.parts, labour: f.labour, labourRate: rate,
      evidence: f.evidence, messages: [], timeline: [{ at: SANDBOX_TODAY, status }], dealerRef: f.dealerRef || undefined, step,
      declaration: f.declaration, duplicateReason: dupReason || undefined,
    };
  }

  async function saveDraft() {
    if (!v) { setErrors({ vehicle: 'Find the vehicle before saving a draft.' }); return; }
    setBusy(true);
    try {
      const id = draftId ?? `WC-D${String(Date.now()).slice(-5)}`;
      const c = await simulate(() => buildClaim('Draft', id));
      upsert(c); setDraftId(id); setDirty(false); setSavedAt(nowTime()); setQuery({ draft: id, step });
      log('claim-draft-saved', { id, step });
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  }

  async function submit(force = false) {
    const e = validate(7);
    for (let s = 1; s <= 6 && !Object.keys(e).length; s++) Object.assign(e, validate(s));
    if (Object.keys(e).length) { setErrors(e); log('claim-submit-invalid', { fields: Object.keys(e) }); return; }
    if (!force) {
      const from = addDays(SANDBOX_TODAY, -30);
      const d = claims.find(c => c.id !== draftId && c.chassis === v!.chassis && c.faultArea === f.faultArea && !['Draft', 'Cancelled'].includes(c.status) && c.createdAt >= from);
      if (d) { setDup(d); log('claim-duplicate-warning', { existing: d.id }); return; }
    }
    setBusy(true);
    try {
      const id = `WC-${21000 + Math.floor(Math.random() * 8999)}`;
      const c = await simulate(() => buildClaim('Submitted', id), { extraMs: 400 });
      upsert(c);
      if (draftId) remove(draftId);
      setDirty(false);
      log('claim-submitted', { id, chassis: c.chassis, type: c.type, faultArea: c.faultArea, total: claimTotals(c).total, duplicateReason: c.duplicateReason });
      router.push(`/warranty/claims/${id}?submitted=1`);
    } catch (err) { showServerError(err); } finally { setBusy(false); }
  }

  // ---------- parts search ----------
  const partResults = useMemo(() => {
    const q = partQ.trim().toLowerCase();
    if (q.length < 2) return [];
    return PARTS.filter(p => (p.partNo.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)) && partFitsModel(p, v?.modelId)).slice(0, 12);
  }, [partQ, v]);
  function addPart(partNo: string) {
    const p = partByNo(partNo)!;
    const qty = Number(partQty[partNo] ?? p.minQty);
    if (f.parts.some(x => x.partNo === p.partNo)) { setErrors({ partsSearch: `${p.partNo} is already on this claim — change the quantity on the line instead.` }); return; }
    if (p.status === 'restricted') { setErrors({ partsSearch: `${p.partNo} is a restricted part. Contact Waymark warranty for authorisation before claiming.` }); return; }
    set('parts', [...f.parts, { partNo: p.partNo, desc: p.desc, qty: isNaN(qty) ? p.minQty : qty, unitPrice: p.price ?? 0, source: p.status === 'discontinued' ? 'own' : 'order' }]);
    setErrors({}); log('claim-part-added', { partNo: p.partNo });
  }
  const opsForArea = LABOUR_TIMES.filter(o => o.area === f.faultArea || o.area === 'Any');

  const comps = f.faultArea ? Object.keys(FAULT_TREE[f.faultArea]?.components ?? {}) : [];
  const syms = f.faultArea && f.component && FAULT_TREE[f.faultArea]?.components[f.component] ? FAULT_TREE[f.faultArea].components[f.component] : [];

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Warranty Claims', href: '/warranty/claims' }, { label: draftId ? `Draft ${draftId}` : 'New claim' }]} />
      <div className="content" data-testid="claim-wizard">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>{draftId ? `Continue draft ${draftId}` : 'New warranty claim'}</h1>
          <span className="draft-ind" data-testid="claim-draft-indicator">{savedAt ? `Draft saved ${savedAt}` : dirty ? 'Unsaved changes' : ''}</span>
        </div>
        {errors.load && <Notice kind="warn">{errors.load}</Notice>}
        <ol className="steps" data-testid="claim-steps">
          {STEPS.map((s, i) => { const n = i + 1; return (
            <li key={s} className={n === step ? 'on' : n < maxStep || n < step ? 'done' : ''}>
              {n <= maxStep && n !== step ? <button className="link" style={{ color: 'inherit', textDecoration: 'none', fontWeight: 600 }} onClick={() => goto(n)}>{s}</button> : s}
            </li>); })}
        </ol>
        {lk && step > 1 && model && <p className="small muted" data-testid="claim-vehicle-summary">Vehicle: <strong>{brandName(model.brand)} {model.name} {model.year}</strong> · chassis {v!.chassis} · warranty {v!.warranty}{v!.warrantyEnd ? ` to ${fmtDate(v!.warrantyEnd)}` : ''}</p>}
        {lk?.warnings.map(w => step <= 2 && <Notice key={w} kind="warn">{w}</Notice>)}

        <div className="w-form">
          {/* Step 1 stays mounted (hidden) so the lookup state survives Back/Next. */}
          <div style={{ display: step === 1 ? 'block' : 'none' }}>
            <h2>1. Vehicle</h2>
            {loaded && <ChassisLookup key={initialChassis ?? 'none'} purpose="claim" initial={initialChassis} onResolved={r => { setLk(r); if (r) setErrors({}); }} resolved={lk} />}
            {errors.vehicle && <div className="err">{errors.vehicle}</div>}
          </div>

          {step === 2 && (<>
            <h2>2. Claim type</h2>
            <div role="radiogroup" aria-label="Claim type" data-testid="claim-types">
              {CLAIM_TYPES.map(t => { const why = typeRule(t); return (
                <label key={t} className="row" style={{ padding: '6px 0', borderBottom: '1px solid #eee', opacity: why ? 0.55 : 1 }}>
                  <input type="radio" name="ctype" checked={f.type === t} disabled={!!why} onChange={() => set('type', t)} />
                  <strong>{t}</strong>{why && <span className="small muted"> — {why}</span>}
                </label>); })}
            </div>
            {errors.type && <div className="err">{errors.type}</div>}
          </>)}

          {step === 3 && (<>
            <h2>3. Fault</h2>
            <div className="grid3">
              <Field label="Fault area" htmlFor="cl-area" required error={errors.faultArea}>
                <select id="cl-area" value={f.faultArea} onChange={e => { const a = e.target.value; setF(x => ({ ...x, faultArea: a, ...(staleDropdowns ? {} : { component: '', symptom: '' }) })); setDirty(true); }} data-testid="fault-area">
                  <option value="">Fault area…</option>{FAULT_AREAS.map(a => <option key={a}>{a}</option>)}
                </select></Field>
              <Field label="Component" htmlFor="cl-comp" required error={errors.component}>
                <select id="cl-comp" value={f.component} disabled={!f.faultArea} onChange={e => { const c = e.target.value; setF(x => ({ ...x, component: c, ...(staleDropdowns ? {} : { symptom: '' }) })); setDirty(true); }} data-testid="fault-component">
                  <option value="">Component…</option>{comps.map(c => <option key={c}>{c}</option>)}
                  {staleDropdowns && f.component && !comps.includes(f.component) && <option>{f.component}</option>}
                </select></Field>
              <Field label="Symptom" htmlFor="cl-sym" required error={errors.symptom}>
                <select id="cl-sym" value={f.symptom} disabled={!f.component} onChange={e => set('symptom', e.target.value)} data-testid="fault-symptom">
                  <option value="">Symptom…</option>{syms.map(s => <option key={s}>{s}</option>)}
                  {staleDropdowns && f.symptom && !syms.includes(f.symptom) && <option>{f.symptom}</option>}
                </select></Field>
            </div>
            <p className="small">Fault code: <strong data-testid="fault-code">{f.faultArea ? faultCode(f.faultArea, comps.includes(f.component) ? f.component : undefined, syms.includes(f.symptom) ? f.symptom : undefined) : '—'}</strong></p>
            <div className="grid3">
              <Field label="Date of failure" htmlFor="cl-fdate" required error={errors.failureDate}><input id="cl-fdate" type="date" placeholder="Date of failure" max={SANDBOX_TODAY} value={f.failureDate} onChange={e => set('failureDate', e.target.value)} /></Field>
              {mh && <Field label="Mileage" htmlFor="cl-miles" required error={errors.mileage}><input id="cl-miles" inputMode="numeric" placeholder="Odometer miles" value={f.mileage} onChange={e => set('mileage', e.target.value)} /></Field>}
            </div>
            <Field label="Customer complaint" htmlFor="cl-complaint" required error={errors.complaint}><textarea id="cl-complaint" placeholder="What the customer reported" value={f.complaint} onChange={e => set('complaint', e.target.value)} /></Field>
            <Field label="Cause" htmlFor="cl-cause" required error={errors.cause}><textarea id="cl-cause" placeholder="Root cause found on inspection" value={f.cause} onChange={e => set('cause', e.target.value)} /></Field>
            <Field label="Correction" htmlFor="cl-correction" required error={errors.correction}><textarea id="cl-correction" placeholder="Work carried out" value={f.correction} onChange={e => set('correction', e.target.value)} /></Field>
          </>)}

          {step === 4 && (<>
            <h2>4. Parts</h2>
            <div className="row">
              <input aria-label="Search parts" placeholder="Part number or description (min 2 characters)" value={partQ} onChange={e => setPartQ(e.target.value)} style={{ width: 340 }} data-testid="claim-part-search" />
              <span className="small muted">Showing parts that fit {model?.name} {model?.year}</span>
            </div>
            {errors.partsSearch && <Notice kind="error">{errors.partsSearch}</Notice>}
            {partResults.length > 0 && (
              <table className="grid small" data-testid="claim-part-results"><thead><tr><th>Part</th><th>Description</th><th>Price</th><th>Status</th><th>Qty</th><th /></tr></thead>
                <tbody>{partResults.map(p => (
                  <tr key={p.partNo}><td>{p.partNo}</td><td>{p.desc}{p.minQty > 1 && <div className="muted">Min qty {p.minQty}</div>}</td><td>{money(p.price)}</td>
                    <td>{p.status === 'superseded' ? <>Superseded by <button className="link" onClick={() => setPartQ(p.supersededBy!)}>{p.supersededBy}</button></> : p.status}</td>
                    <td><input aria-label={`Qty ${p.partNo}`} placeholder="Qty" style={{ width: 60 }} value={partQty[p.partNo] ?? String(p.minQty)} onChange={e => setPartQty(q => ({ ...q, [p.partNo]: e.target.value }))} /></td>
                    <td><button type="button" className="btn btn-sm" disabled={ro} onClick={() => addPart(p.partNo)}>{L('Add part')}</button></td></tr>))}</tbody></table>
            )}
            {partQ.trim().length >= 2 && partResults.length === 0 && <p className="muted small">No parts found that fit this vehicle.</p>}
            <h3>Parts on this claim</h3>
            {f.parts.length === 0 ? <p className="muted">No parts added. Labour-only claims are allowed.</p> : (
              <table className="grid" data-testid="claim-parts"><thead><tr><th>Part</th><th>Description</th><th>Source</th><th>Qty</th><th>Unit</th><th>Line</th><th /></tr></thead>
                <tbody>{f.parts.map(p => { const part = partByNo(p.partNo); return (
                  <tr key={p.partNo}>
                    <td>{p.partNo}</td>
                    <td>{p.desc}{part?.price == null && <div className="small muted">POA — Waymark will price this line</div>}
                      {part?.status === 'superseded' && <div className="small"><span className="err">Superseded by {part.supersededBy}.</span> <button className="link" onClick={() => { const rep = partByNo(part.supersededBy!); if (rep) set('parts', f.parts.map(x => x.partNo === p.partNo ? { ...x, partNo: rep.partNo, desc: rep.desc, unitPrice: rep.price ?? 0 } : x)); }}>Replace with {part.supersededBy}</button></div>}
                      {errors['part-' + p.partNo] && <div className="err small">{errors['part-' + p.partNo]}</div>}</td>
                    <td><select aria-label={`Source ${p.partNo}`} value={p.source} onChange={e => set('parts', f.parts.map(x => x.partNo === p.partNo ? { ...x, source: e.target.value as 'own' | 'order' } : x))}><option value="order">Order from Waymark</option><option value="own">Own stock</option></select></td>
                    <td><input aria-label={`Quantity ${p.partNo}`} placeholder="Qty" style={{ width: 70 }} value={p.qty} onChange={e => set('parts', f.parts.map(x => x.partNo === p.partNo ? { ...x, qty: Number(e.target.value) } : x))} /></td>
                    <td>{money(p.unitPrice)}</td><td>{money(p.qty * p.unitPrice)}</td>
                    <td><button className="link" onClick={() => set('parts', f.parts.filter(x => x.partNo !== p.partNo))}>Remove</button></td>
                  </tr>); })}</tbody></table>
            )}
          </>)}

          {step === 5 && (<>
            <h2>5. Labour</h2>
            <div className="grid3">
              <Field label="Repair date (completed or booked)" htmlFor="cl-rdate" required error={errors.repairDate} hint={`Labour rate £64.00/h before ${fmtDate(RATE_CHANGE_DATE)}, £68.00/h from then`}><input id="cl-rdate" type="date" placeholder="Repair date" max={MAX_REPAIR_DATE} value={f.repairDate} onChange={e => set('repairDate', e.target.value)} /></Field>
              <div className="field"><label>Labour rate</label><strong data-testid="labour-rate">{money(rate)}/h</strong></div>
            </div>
            <div className="row" style={{ margin: '8px 0' }}>
              <select aria-label="Labour operation" value={opSel} onChange={e => setOpSel(e.target.value)} data-testid="labour-op-select">
                <option value="">Labour operation…</option>{opsForArea.map(o => <option key={o.op} value={o.op}>{o.op} — {o.desc} ({o.std}h)</option>)}
              </select>
              <button type="button" className="btn btn-sm" disabled={!opSel || ro} onClick={() => { const o = LABOUR_TIMES.find(x => x.op === opSel)!; if (f.labour.some(l => l.op === o.op)) { setErrors({ labour: `${o.op} is already on this claim.` }); return; } set('labour', [...f.labour, { op: o.op, desc: o.desc, std: o.std, hours: o.std }]); setOpSel(''); log('claim-labour-added', { op: o.op }); }}>{L('Add operation')}</button>
              <a href="/warranty/labour-times" target="_blank" className="small">Browse labour times</a>
            </div>
            {errors.labour && <div className="err">{errors.labour}</div>}
            {f.labour.length > 0 && (
              <table className="grid" data-testid="claim-labour"><thead><tr><th>Op</th><th>Description</th><th>Std h</th><th>Claimed h</th><th>Line</th><th /></tr></thead>
                <tbody>{f.labour.map(l => (
                  <tr key={l.op}><td>{l.op}</td>
                    <td>{l.desc}{l.hours > l.std && <div><input aria-label={`Justification ${l.op}`} placeholder="Justify hours above standard" style={{ width: '100%', marginTop: 4 }} value={l.justification ?? ''} onChange={e => set('labour', f.labour.map(x => x.op === l.op ? { ...x, justification: e.target.value } : x))} />{errors['just-' + l.op] && <div className="err small">{errors['just-' + l.op]}</div>}</div>}</td>
                    <td>{l.std}</td>
                    <td><input aria-label={`Hours ${l.op}`} placeholder="Hours" style={{ width: 60 }} value={l.hours} onChange={e => set('labour', f.labour.map(x => x.op === l.op ? { ...x, hours: Number(e.target.value) } : x))} />{errors['lab-' + l.op] && <div className="err small">{errors['lab-' + l.op]}</div>}</td>
                    <td>{money(l.hours * rate)}</td><td><button className="link" onClick={() => set('labour', f.labour.filter(x => x.op !== l.op))}>Remove</button></td></tr>))}</tbody></table>
            )}
          </>)}

          {step === 6 && (<>
            <h2>6. Evidence</h2>
            <p className="small muted">Water ingress: at least 1 photo. Transit damage: at least 2 photos. Claims over £500: a job card or invoice (PDF).</p>
            <Upload files={f.evidence} onChange={x => set('evidence', x)} disabled={ro} testId="claim-evidence" />
            {errors.evidence && <div className="err">{errors.evidence}</div>}
          </>)}

          {step === 7 && v && (<>
            <h2>7. Review &amp; submit</h2>
            <dl className="kv" data-testid="claim-review">
              <dt>Vehicle</dt><dd>{model && `${brandName(model.brand)} ${model.name} ${model.year}`} · {v.chassis}</dd>
              <dt>Claim type</dt><dd>{f.type}</dd>
              <dt>Fault</dt><dd>{f.faultArea} › {f.component} › {f.symptom} ({faultCode(f.faultArea, f.component, f.symptom)})</dd>
              <dt>Failure / repair</dt><dd>{fmtDate(f.failureDate)} / {fmtDate(f.repairDate)}{mh && ` · ${Number(f.mileage).toLocaleString()} miles`}</dd>
              <dt>Complaint</dt><dd>{f.complaint}</dd><dt>Cause</dt><dd>{f.cause}</dd><dt>Correction</dt><dd>{f.correction}</dd>
              <dt>Evidence</dt><dd>{f.evidence.map(x => x.name).join(', ') || 'None'}</dd>
            </dl>
            <table className="totals" data-testid="claim-totals"><tbody>
              <tr><td>Parts ({f.parts.length} line{f.parts.length === 1 ? '' : 's'})</td><td className="right">{money(totals.parts)}</td></tr>
              <tr><td>Labour ({f.labour.reduce((a, l) => a + l.hours, 0).toFixed(1)}h @ {money(rate)})</td><td className="right">{money(totals.labour)}</td></tr>
              <tr className="grand"><td>Total claimed (ex VAT)</td><td className="right">{money(totals.total)}</td></tr>
            </tbody></table>
            <Field label="Your reference (optional)" htmlFor="cl-ref"><input id="cl-ref" placeholder="e.g. job number" value={f.dealerRef} maxLength={20} onChange={e => set('dealerRef', e.target.value)} style={{ maxWidth: 220 }} /></Field>
            <label className="row" style={{ marginTop: 10 }}><input type="checkbox" checked={f.declaration} onChange={e => set('declaration', e.target.checked)} data-testid="claim-declaration" /> I declare the work described has been carried out, the failed parts are retained for 90 days, and the information is accurate.</label>
            {errors.declaration && <div className="err">{errors.declaration}</div>}
            {Object.keys(errors).filter(k => k !== 'declaration').length > 0 && <Notice kind="error">Some earlier steps have problems: {Object.values(errors).slice(0, 3).join(' ')}</Notice>}
          </>)}

          <div className="w-actions" data-unsaved-safe>
            <div className="row">
              {step > 1 && <button type="button" className="btn" onClick={() => goto(step - 1)} data-testid="claim-back">{L('Back')}</button>}
              <button type="button" className="btn" disabled={busy || ro || !v} onClick={saveDraft} data-testid="claim-save-draft">{L('Save draft')}</button>
            </div>
            <div className="row">
              {busy && <Spinner inline label="Working" />}
              {step < 7 ? <button type="button" className="btn btn-primary" disabled={busy} onClick={() => goto(step + 1)} data-testid="claim-next">{L('Next')}</button>
                : <button type="button" className="btn btn-primary" disabled={busy || ro} onClick={() => submit()} data-testid="claim-submit">{L('Submit claim')}</button>}
            </div>
          </div>
        </div>

        <Modal open={!!dup} onClose={() => setDup(null)} title="Possible duplicate claim" testId="duplicate-modal"
          footer={<><button className="btn" onClick={() => setDup(null)}>Cancel</button><button className="btn btn-primary" disabled={dupReason.trim().length < 15} onClick={() => { setDup(null); log('claim-duplicate-override', { existing: dup?.id, reason: dupReason }); void submit(true); }} data-testid="duplicate-confirm">Submit anyway</button></>}>
          {dup && <p>Claim <a href={`/warranty/claims/${dup.id}`} target="_blank">{dup.id}</a> ({dup.status}, {fmtDate(dup.createdAt)}) is already open for chassis {dup.chassis} in <strong>{dup.faultArea}</strong>. Explain why this is a separate failure:</p>}
          <textarea aria-label="Reason this is not a duplicate" placeholder="Reason (at least 15 characters)" value={dupReason} onChange={e => setDupReason(e.target.value)} data-testid="duplicate-reason" />
        </Modal>
      </div>
    </>
  );
}
