'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore, useCol, newId } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SANDBOX_TODAY } from '@/lib/rng';
import { BODY_AREAS, EvidenceFile } from '@/lib/data/warranty';
import { Breadcrumb, Field, Notice, Spinner } from '@/components/ui';
import ChassisLookup, { LookupResult } from '../../_components/ChassisLookup';
import Upload from '../../_components/Upload';
import { DARecord, useReadOnly, useUnsavedGuard, useBreaks } from '../../_components/hooks';

type Level = 'None' | 'Minor' | 'Major';
const DOCS = ['Owner handbook', 'Service book', 'Gas & electrical certificate', 'Spare keys tag', 'Accessory pack'];

export default function NewDA() {
  const { user, log, showServerError } = useStore();
  const ro = useReadOnly();
  const { L } = useBreaks();
  const router = useRouter();
  const [, setDAs] = useCol<DARecord[]>('deliveryAcceptance', []);
  const [lk, setLk] = useState<LookupResult | null>(null);
  const [date, setDate] = useState(SANDBOX_TODAY);
  const [driver, setDriver] = useState('');
  const [damage, setDamage] = useState<Record<string, { level: Level; notes: string; photos: EvidenceFile[] }>>(Object.fromEntries(BODY_AREAS.map(a => [a, { level: 'None', notes: '', photos: [] }])));
  const [keys, setKeys] = useState('2');
  const [docs, setDocs] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<DARecord['outcome'] | ''>('');
  const [rejectReason, setRejectReason] = useState('');
  const [sig, setSig] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const dirty = !!lk && (driver !== '' || sig !== '' || Object.values(damage).some(d => d.level !== 'None'));
  useUnsavedGuard(dirty && !busy);

  const anyDamage = Object.values(damage).some(d => d.level !== 'None');
  const setD = (a: string, patch: Partial<{ level: Level; notes: string; photos: EvidenceFile[] }>) => setDamage(d => ({ ...d, [a]: { ...d[a], ...patch } }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!lk) return;
    const v = lk.vehicle;
    const errs: Record<string, string> = {};
    if (!date) errs.date = 'Enter the delivery date.';
    else if (date > SANDBOX_TODAY) errs.date = 'Delivery date cannot be in the future.';
    else if (date < v.buildDate) errs.date = `Delivery date cannot be before the build date (${v.buildDate}).`;
    if (!driver.trim()) errs.driver = 'Enter the transport driver’s name.';
    const k = Number(keys);
    if (keys.trim() === '' || !Number.isInteger(k) || k < 0 || k > 6) errs.keys = 'Keys received must be a whole number from 0 to 6.';
    else if (k < 2 && outcome !== 'Rejected') errs.keys = 'Fewer than 2 keys: record the shortage in the damage notes or reject the delivery.';
    BODY_AREAS.forEach(a => {
      const d = damage[a];
      if (d.level !== 'None' && !d.notes.trim()) errs['dmg-' + a] = `Describe the ${d.level.toLowerCase()} damage to ${a.toLowerCase()}.`;
      if (d.level !== 'None' && !d.photos.length) errs['dmgp-' + a] = `Attach at least one photo of the damage to ${a.toLowerCase()}.`;
    });
    if (!outcome) errs.outcome = 'Choose an outcome.';
    else if (outcome === 'Accepted' && anyDamage) errs.outcome = 'Damage has been recorded — choose “Accept with damage” or “Reject delivery”.';
    else if (outcome === 'Accepted with damage' && !anyDamage) errs.outcome = 'No damage recorded. Choose “Accept” instead.';
    if (outcome === 'Rejected' && rejectReason.trim().length < 10) errs.reject = 'Give a reason for rejecting the delivery (at least 10 characters).';
    if (!sig.trim()) errs.sig = 'Type your full name to sign.';
    else if (user && sig.trim().toLowerCase() !== user.name.toLowerCase()) errs.sig = `Signature must match your account name (${user.name}).`;
    setErrors(errs);
    if (Object.keys(errs).length) { log('da-validation-failed', { fields: Object.keys(errs) }); return; }
    setBusy(true);
    try {
      const rec: DARecord = await simulate(() => ({ id: newId('DA'), chassis: v.chassis, modelId: v.modelId, deliveryDate: date, driver, damage: Object.fromEntries(Object.entries(damage).filter(([, d]) => d.level !== 'None')), keys: k, docs, outcome: outcome as DARecord['outcome'], signature: sig, submittedAt: SANDBOX_TODAY, by: user?.username ?? '' }));
      if (outcome === 'Rejected') (rec as DARecord & { rejectReason?: string }).rejectReason = rejectReason;
      setDAs(a => [rec, ...a]);
      log('da-submitted', { id: rec.id, chassis: v.chassis, outcome });
      router.push(`/warranty/delivery-acceptance/${rec.id}?submitted=1`);
    } catch (err) { showServerError(err); } finally { setBusy(false); }
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Delivery Acceptance', href: '/warranty/delivery-acceptance' }, { label: 'Submit checksheet' }]} />
      <div className="content">
        <h1>Delivery Acceptance checksheet</h1>
        <p className="muted">Complete this checksheet when a vehicle is delivered to your site, before the transport driver leaves.</p>
        <ChassisLookup purpose="da" onResolved={setLk} resolved={lk} />
        {lk && (
          <form className="w-form" onSubmit={submit} noValidate data-testid="da-form">
            <h2>Delivery</h2>
            <div className="grid3">
              <Field label="Delivery date" htmlFor="da-date" required error={errors.date}><input id="da-date" type="date" value={date} max={SANDBOX_TODAY} onChange={e => setDate(e.target.value)} placeholder="Delivery date" /></Field>
              <Field label="Transport driver" htmlFor="da-driver" required error={errors.driver}><input id="da-driver" value={driver} onChange={e => setDriver(e.target.value)} placeholder="Driver full name" /></Field>
              <Field label="Keys received" htmlFor="da-keys" required error={errors.keys} hint="0–6"><input id="da-keys" type="number" min={0} max={6} value={keys} onChange={e => setKeys(e.target.value)} placeholder="0–6" /></Field>
            </div>
            <h2>Transport damage</h2>
            <table className="dmg-grid" data-testid="da-damage-grid">
              <thead><tr><th>Area</th><th>Damage</th><th>Notes &amp; photos</th></tr></thead>
              <tbody>
                {BODY_AREAS.map(a => (
                  <tr key={a}>
                    <td><strong>{a}</strong></td>
                    <td>
                      <div className="seg" role="radiogroup" aria-label={`${a} damage`}>
                        {(['None', 'Minor', 'Major'] as Level[]).map(l => (
                          <label key={l}><input type="radio" name={`dmg-${a}`} checked={damage[a].level === l} onChange={() => setD(a, { level: l })} /><span>{l}</span></label>
                        ))}
                      </div>
                    </td>
                    <td style={{ width: '55%' }}>
                      {damage[a].level !== 'None' ? (
                        <div className="stack">
                          <Field label={`Notes — ${a}`} required error={errors['dmg-' + a]}><input value={damage[a].notes} onChange={e => setD(a, { notes: e.target.value })} placeholder={`Describe damage to ${a.toLowerCase()}`} /></Field>
                          <Upload files={damage[a].photos} onChange={p => setD(a, { photos: p })} max={5} testId={`da-photos-${a.replace(/\W+/g, '-').toLowerCase()}`} label="Add photos" />
                          {errors['dmgp-' + a] && <div className="err small">{errors['dmgp-' + a]}</div>}
                        </div>
                      ) : <span className="muted small">No damage</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h2>Documents received</h2>
            <div className="row">
              {DOCS.map(d => <label key={d} className="row"><input type="checkbox" checked={docs.includes(d)} onChange={e => setDocs(x => (e.target.checked ? [...x, d] : x.filter(y => y !== d)))} /> {d}</label>)}
            </div>
            {docs.length < DOCS.length && <p className="small muted">{DOCS.length - docs.length} document(s) not received — Waymark will send replacements.</p>}
            <h2>Outcome</h2>
            <Field label="Delivery outcome" required error={errors.outcome}>
              <div className="row" role="radiogroup" aria-label="Delivery outcome">
                {(['Accepted', 'Accepted with damage', 'Rejected'] as const).map(o => (
                  <label key={o} className="row"><input type="radio" name="outcome" checked={outcome === o} onChange={() => setOutcome(o)} /> {o === 'Accepted' ? 'Accept' : o === 'Accepted with damage' ? 'Accept with damage' : 'Reject delivery'}</label>
                ))}
              </div>
            </Field>
            {outcome === 'Rejected' && <Field label="Reason for rejection" required error={errors.reject}><textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Reason for rejecting delivery" /></Field>}
            {outcome === 'Accepted with damage' && <Notice kind="info">A Transit damage claim can be raised from the submitted checksheet.</Notice>}
            <h2>Signature</h2>
            <Field label="Type your full name" htmlFor="da-sig" required error={errors.sig} hint="By signing you confirm the above is an accurate record of the delivery."><input id="da-sig" value={sig} onChange={e => setSig(e.target.value)} placeholder="Type your full name" style={{ maxWidth: 320 }} /></Field>
            <div className="w-actions">
              <span className="small muted">{Object.keys(errors).length ? <span className="err">{Object.keys(errors).length} problem(s) to fix</span> : null}</span>
              <button className="btn btn-primary" type="submit" disabled={busy || ro} data-testid="da-submit">{busy && <Spinner inline label="Submitting" />}{L('Submit checksheet')}</button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
