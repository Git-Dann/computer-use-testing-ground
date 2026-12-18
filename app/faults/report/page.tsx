'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore, useCol, newId } from '@/lib/store';
import { simulate, ServerError } from '@/lib/lab';
import { findVehicles, normaliseChassis, modelById, Vehicle } from '@/lib/data/catalog';
import { FAULT_CATEGORIES, SEVERITIES, ALLOWED_ATTACH, MAX_ATTACH_MB, MAX_ATTACH_COUNT, Fault, Severity } from '@/lib/data/faults';
import { SANDBOX_TODAY } from '@/lib/rng';
import { Breadcrumb, Field, Notice, Spinner, Modal } from '@/components/ui';

const MIN_DESC = 30, MAX_DESC = 2000;

export default function ReportFault() {
  const { user, dealer, log, showServerError, lab } = useStore();
  const stale = lab.breaks.includes('dropdown-stale');
  const drift = lab.breaks.includes('label-drift');
  const [faults, setFaults] = useCol<Fault[]>('faults', []);
  const [chassis, setChassis] = useState('');
  const [veh, setVeh] = useState<Vehicle | null>(null);
  const [lookup, setLookup] = useState<{ busy: boolean; msg?: string; kind?: 'error' | 'warn' }>({ busy: false });
  const [category, setCategory] = useState('');
  const [sub, setSub] = useState('');
  const [severity, setSeverity] = useState<Severity | ''>('');
  const [phone, setPhone] = useState('');
  const [vor, setVor] = useState(false);
  const [desc, setDesc] = useState('');
  const [noticed, setNoticed] = useState('');
  const [repro, setRepro] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const [contact, setContact] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState(false);
  const [done, setDone] = useState<Fault | null>(null);

  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('chassis');
    if (c) { setChassis(c); void doLookup(c); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function doLookup(raw = chassis) {
    setVeh(null);
    const n = normaliseChassis(raw);
    if (!n) { setLookup({ busy: false, msg: 'Enter a chassis number.', kind: 'error' }); return; }
    setLookup({ busy: true });
    try {
      const res = await simulate(() => findVehicles(n));
      if (res.some(v => v.flags.includes('error-404'))) throw new ServerError(404);
      log('fault-chassis-lookup', { q: n, found: res.length });
      if (!res.length) return setLookup({ busy: false, msg: `No vehicle found for ${n}.`, kind: 'error' });
      const v = res.find(x => x.dealer === (dealer?.code ?? '10HARBR')) ?? res[0];
      if (res.length > 1) setLookup({ busy: false, msg: `${res.length} vehicles share ${n}; using the one registered to your dealership.`, kind: 'warn' });
      if (v.dealer !== (dealer?.code ?? '10HARBR')) return setLookup({ busy: false, msg: 'This chassis is registered to another dealer. You cannot report faults against it.', kind: 'error' });
      if (v.flags.includes('stolen')) return setLookup({ busy: false, msg: 'This vehicle is reported stolen. Do not proceed — contact the security desk on 01632 960999.', kind: 'error' });
      if (v.status === 'In build') return setLookup({ busy: false, msg: 'This vehicle is still in build. Faults can only be reported after delivery.', kind: 'error' });
      setVeh(v);
      if (res.length <= 1) setLookup({ busy: false, msg: v.warranty === 'Expired' || v.warranty === 'Void' ? `Warranty is ${v.warranty.toLowerCase()} — the fault will be logged for quality purposes only.` : undefined, kind: 'warn' });
    } catch (e) { setLookup({ busy: false }); showServerError(e); }
  }

  function addFiles(list: FileList | null) {
    setFileErr(null);
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (!ALLOWED_ATTACH.includes(f.type)) { setFileErr(`${f.name}: file type not allowed. Use JPG, PNG, PDF or MP4.`); continue; }
      if (f.size > MAX_ATTACH_MB * 1024 * 1024) { setFileErr(`${f.name}: larger than ${MAX_ATTACH_MB} MB.`); continue; }
      if (f.size === 0) { setFileErr(`${f.name}: file is empty.`); continue; }
      if (next.some(x => x.name === f.name)) { setFileErr(`${f.name}: already attached.`); continue; }
      if (next.length >= MAX_ATTACH_COUNT) { setFileErr(`Maximum ${MAX_ATTACH_COUNT} attachments.`); break; }
      next.push(f);
    }
    setFiles(next);
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!veh) e.chassis = 'Look up and confirm a valid chassis first.';
    if (!category) e.category = 'Choose a category.';
    if (category && !sub) e.sub = 'Choose a sub-category.';
    if (!severity) e.severity = 'Choose a severity.';
    if (severity === 'Safety-critical') {
      if (!/^(\+44\s?|0)\d[\d\s]{8,12}$/.test(phone.trim())) e.phone = 'A valid UK phone number is required for safety-critical faults.';
      if (!vor) e.vor = 'Confirm the vehicle has been taken off the road.';
    }
    if (desc.trim().length < MIN_DESC) e.desc = `Description must be at least ${MIN_DESC} characters.`;
    if (desc.length > MAX_DESC) e.desc = `Description must be ${MAX_DESC} characters or fewer.`;
    if (!noticed) e.noticed = 'Enter the date the fault was first noticed.';
    else if (noticed > SANDBOX_TODAY) e.noticed = 'Date cannot be in the future.';
    else if (veh?.handoverDate && noticed < veh.handoverDate) e.noticed = `Date cannot be before handover (${veh.handoverDate}).`;
    if (!repro) e.repro = 'Is the fault reproducible?';
    if (!contact) e.contact = 'Choose a contact preference.';
    if (contact === 'Phone' && !phone.trim()) e.phone = 'Enter a phone number for phone contact.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) { log('fault-validation-failed'); return; }
    setBusy(true);
    try {
      const f = await simulate<Fault>(() => ({
        id: newId('FR'), chassis: veh!.chassis, category, sub, severity: severity as Severity, status: 'Open', description: desc.trim(), firstNoticed: noticed,
        reproducible: repro as Fault['reproducible'], contact: contact as Fault['contact'], phone: phone || undefined, vor, created: SANDBOX_TODAY, updated: SANDBOX_TODAY,
        attachments: files.map(x => x.name), timeline: [{ date: SANDBOX_TODAY, by: user?.name ?? 'Dealer', text: 'Fault reported.' }], dealer: dealer?.code ?? '10HARBR',
      }));
      setFaults(x => [f, ...x]);
      log('fault-submitted', { id: f.id, chassis: f.chassis, severity: f.severity });
      setDone(f);
    } catch (e) { showServerError(e); } finally { setBusy(false); }
  }

  if (done) return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Fault Reporting', href: '/faults' }, { label: 'Fault reported' }]} />
      <div className="content" data-testid="fault-confirmation">
        <Notice kind="success">Fault <strong>{done.id}</strong> has been reported for chassis {done.chassis}.{done.severity === 'Safety-critical' && ' A product safety engineer will call you within 4 working hours.'}</Notice>
        <div className="row"><Link className="btn btn-primary" href={`/faults/${done.id}`}>View fault</Link><Link className="btn" href="/faults">Track faults</Link></div>
      </div>
    </>
  );

  const m = veh ? modelById(veh.modelId) : null;
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Fault Reporting', href: '/faults' }, { label: 'Report a fault' }]} />
      <form className="content stack" onSubmit={submit} noValidate data-testid="fault-form">
        <h1>{drift ? 'Log an issue' : 'Report a fault'}</h1>
        {Object.keys(errors).length > 0 && <Notice kind="error">Please correct the {Object.keys(errors).length} highlighted field(s).</Notice>}
        <Field label="Chassis number" htmlFor="fr-chassis" required error={errors.chassis}>
          <div className="row">
            <input id="fr-chassis" value={chassis} onChange={e => { setChassis(e.target.value); setVeh(null); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void doLookup(); } }} placeholder="Chassis number or VIN" data-testid="fr-chassis" />
            <button type="button" className="btn btn-sm" onClick={() => doLookup()} disabled={lookup.busy} data-testid="fr-lookup">{lookup.busy && <Spinner inline />} {drift ? 'Find' : 'Look up'}</button>
            {veh && m && <span data-testid="fr-vehicle">✓ {m.name} ({m.year}) — warranty: {veh.warranty}</span>}
          </div>
        </Field>
        {lookup.msg && <Notice kind={lookup.kind ?? 'info'}>{lookup.msg}</Notice>}
        <div className="grid2">
          <Field label="Category" htmlFor="fr-cat" required error={errors.category}>
            <select id="fr-cat" value={category} onChange={e => { setCategory(e.target.value); if (!stale) setSub(''); }} aria-label="Category" data-testid="fr-category"><option value="">-- Select --</option>{Object.keys(FAULT_CATEGORIES).map(c => <option key={c}>{c}</option>)}</select>
          </Field>
          <Field label="Sub-category" htmlFor="fr-sub" required error={errors.sub}>
            <select id="fr-sub" value={sub} disabled={!category} onChange={e => setSub(e.target.value)} aria-label="Sub-category" data-testid="fr-sub"><option value="">-- Select --</option>{(FAULT_CATEGORIES[category] ?? []).map(c => <option key={c}>{c}</option>)}</select>
          </Field>
        </div>
        <Field label="Severity" required error={errors.severity}>
          <div className="row" role="radiogroup" aria-label="Severity">
            {SEVERITIES.map(s => <label key={s} className="row"><input type="radio" name="sev" checked={severity === s} onChange={() => { setSeverity(s); if (s === 'Safety-critical') { setGuide(true); log('fault-safety-guidance-shown'); } }} data-testid={`fr-sev-${s.toLowerCase()}`} /> {s}</label>)}
          </div>
        </Field>
        {(severity === 'Safety-critical' || contact === 'Phone' || contact === 'Either') && (
          <Field label="Contact phone" htmlFor="fr-phone" required={severity === 'Safety-critical' || contact === 'Phone'} error={errors.phone}><input id="fr-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Contact phone, e.g. 01632 960123" data-testid="fr-phone" /></Field>
        )}
        {severity === 'Safety-critical' && (
          <Field label="Vehicle off road" required error={errors.vor}><label className="row"><input type="checkbox" checked={vor} onChange={e => setVor(e.target.checked)} data-testid="fr-vor" /> I confirm the vehicle has been taken off the road and the customer advised not to use it.</label></Field>
        )}
        <Field label="Description" htmlFor="fr-desc" required error={errors.desc} hint={`Minimum ${MIN_DESC} characters. Include where, when and what you tested.`}>
          <textarea id="fr-desc" value={desc} onChange={e => setDesc(e.target.value)} maxLength={MAX_DESC + 50} placeholder="Describe the fault (min 30 characters)" data-testid="fr-desc" />
          <div className={`counter ${desc.length > MAX_DESC || (desc.length > 0 && desc.trim().length < MIN_DESC) ? 'bad' : ''}`} data-testid="fr-desc-counter">{desc.length} / {MAX_DESC}</div>
        </Field>
        <div className="grid2">
          <Field label="Date first noticed" htmlFor="fr-date" required error={errors.noticed}><input id="fr-date" type="date" max={SANDBOX_TODAY} value={noticed} onChange={e => setNoticed(e.target.value)} placeholder="Date first noticed" aria-label="Date first noticed" data-testid="fr-date" /></Field>
          <Field label="Reproducible?" required error={errors.repro}>
            <div className="row">{['Yes', 'No', 'Intermittent'].map(r => <label key={r} className="row"><input type="radio" name="repro" checked={repro === r} onChange={() => setRepro(r)} data-testid={`fr-repro-${r.toLowerCase()}`} /> {r}</label>)}</div>
          </Field>
        </div>
        <Field label={`Attachments (max ${MAX_ATTACH_COUNT}, ${MAX_ATTACH_MB} MB each — JPG, PNG, PDF, MP4)`} htmlFor="fr-files" error={fileErr}>
          <input id="fr-files" type="file" multiple accept=".jpg,.jpeg,.png,.pdf,.mp4" onChange={e => { addFiles(e.target.files); e.target.value = ''; }} data-testid="fr-files" />
          {files.length > 0 && <ul className="small">{files.map(f => <li key={f.name}>{f.name} ({(f.size / 1024).toFixed(0)} KB) <button type="button" className="link" onClick={() => setFiles(x => x.filter(y => y !== f))}>Remove</button></li>)}</ul>}
        </Field>
        <Field label="Contact preference" htmlFor="fr-contact" required error={errors.contact}>
          <select id="fr-contact" value={contact} onChange={e => setContact(e.target.value)} aria-label="Contact preference" data-testid="fr-contact"><option value="">-- Select --</option><option>Email</option><option>Phone</option><option>Either</option></select>
        </Field>
        <div className="row">
          <button className="btn btn-amber" type="submit" disabled={busy || user?.readOnly} data-testid="fr-submit">{busy && <Spinner inline />} {drift ? 'Log issue' : 'Submit fault'}</button>
          <Link className="btn" href="/faults">Cancel</Link>
        </div>
      </form>
      <Modal open={guide} onClose={() => setGuide(false)} title="Safety-critical fault: immediate actions" testId="safety-guidance"
        footer={<button className="btn btn-primary" onClick={() => setGuide(false)} data-testid="guidance-ok">I understand</button>}>
        <ol>
          <li>Advise the customer to stop using the vehicle immediately.</li>
          <li>If gas is suspected: turn off the cylinder, ventilate, no naked flames.</li>
          <li>Do not attempt a repair before Waymark Product Safety has called you.</li>
          <li>Provide a direct phone number on this form — it is mandatory.</li>
        </ol>
      </Modal>
    </>
  );
}
