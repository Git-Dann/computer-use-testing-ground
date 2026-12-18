'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { simulate } from '@/lib/lab';
import { SANDBOX_TODAY } from '@/lib/rng';
import { AREAS, partByNo } from '@/lib/data/parts';
import { findVehicles, normaliseChassis, modelById } from '@/lib/data/catalog';
import { Enquiry } from '@/lib/data/partsOrders';
import { Breadcrumb, Field, Notice, Spinner } from '@/components/ui';
import PartsNav from '../../_components/PartsNav';
import { useEnquiries, RO_TITLE } from '../../_components/hooks';

const ALLOWED = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 5;
interface Up { name: string; size: number; type: string; url?: string }

export default function NewEnquiry() {
  const { user, dealer, log, showServerError } = useStore();
  const { setUserEnq } = useEnquiries();
  const router = useRouter();
  const [chassis, setChassis] = useState('');
  const [modelNote, setModelNote] = useState('');
  const [desc, setDesc] = useState('');
  const [partNo, setPartNo] = useState('');
  const [area, setArea] = useState('');
  const [qty, setQty] = useState('1');
  const [urgency, setUrgency] = useState<Enquiry['urgency'] | ''>('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<Up[]>([]);
  const [fileErrs, setFileErrs] = useState<string[]>([]);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const sent = useRef(false);
  const ro = !!user?.readOnly;

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('chassis')) setChassis(q.get('chassis')!);
    const m = q.get('model') ? modelById(q.get('model')!) : null;
    if (m) setModelNote(`${m.year} ${m.name}`);
    if (q.get('part')) { const p = partByNo(q.get('part')!); setPartNo(q.get('part')!); if (p) { setDesc(p.desc); setArea(p.area); } }
  }, []);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const errsF: string[] = [];
    const next = [...files];
    Array.from(list).forEach(f => {
      if (next.length >= MAX_FILES) { errsF.push(`${f.name}: maximum of ${MAX_FILES} files.`); return; }
      if (!ALLOWED.includes(f.type)) { errsF.push(`${f.name}: only JPG, PNG or PDF files are accepted.`); return; }
      if (f.size > MAX_BYTES) { errsF.push(`${f.name}: file is larger than 5 MB.`); return; }
      if (f.size === 0) { errsF.push(`${f.name}: file is empty.`); return; }
      if (next.some(x => x.name === f.name && x.size === f.size)) { errsF.push(`${f.name}: already attached.`); return; }
      next.push({ name: f.name, size: f.size, type: f.type, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined });
    });
    setFiles(next); setFileErrs(errsF);
    log('enquiry-files', { count: next.length, rejected: errsF.length });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (ro || sent.current) return;
    const er: Record<string, string> = {};
    if (chassis.trim()) {
      const vs = findVehicles(chassis);
      if (!vs.length) er.chassis = `Chassis ${normaliseChassis(chassis)} was not recognised. Leave blank if unknown.`;
    }
    if (desc.trim().length < 5) er.desc = 'Describe the part you need (at least 5 characters).';
    if (desc.length > 200) er.desc = 'Description must be 200 characters or fewer.';
    if (partNo.trim() && !partByNo(partNo)) er.partNo = 'Unknown part number — leave blank if you don’t know it.';
    if (!area) er.area = 'Choose the area of the vehicle.';
    if (!/^\d+$/.test(qty.trim()) || Number(qty) < 1 || Number(qty) > 999) er.qty = 'Quantity must be a whole number from 1 to 999.';
    if (!urgency) er.urgency = 'Choose an urgency.';
    if (urgency === 'VOR' && notes.trim().length < 10) er.notes = 'For vehicle-off-road enquiries, explain the situation in the notes (at least 10 characters).';
    setErrs(er);
    if (Object.keys(er).length) { log('enquiry-invalid', Object.keys(er)); return; }
    sent.current = true; setBusy(true);
    try {
      const enq = await simulate((): Enquiry => ({
        id: `PE-${Math.floor(41000 + Math.random() * 8999)}`, dealer: dealer?.code ?? '10HARBR', createdAt: SANDBOX_TODAY, status: 'Open',
        chassis: chassis.trim() ? normaliseChassis(chassis) : null, partDesc: desc.trim(), partNo: partNo.trim().toUpperCase() || undefined, area,
        qty: Number(qty), urgency: urgency as Enquiry['urgency'], notes: notes.trim(), files: files.map(({ name, size, type }) => ({ name, size, type })),
        messages: [{ at: new Date().toISOString(), from: 'dealer', author: user?.name ?? 'Dealer', text: notes.trim() || desc.trim() }], source: 'user',
      }));
      setUserEnq(list => [enq, ...list]);
      log('enquiry-submitted', { id: enq.id, partNo: enq.partNo, chassis: enq.chassis, urgency: enq.urgency, files: enq.files.length });
      router.push(`/parts/enquiries/${enq.id}?new=1`);
    } catch (err) { showServerError(err); sent.current = false; } finally { setBusy(false); }
  }

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Parts Enquiries', href: '/parts/enquiries' }, { label: 'New' }]} />
      <PartsNav active="Parts Enquiries" />
      <form className="content stack" onSubmit={submit} noValidate data-testid="enquiry-form" style={{ maxWidth: 760 }}>
        <h1>New parts enquiry</h1>
        <p className="muted">Use this when you can’t find a part in the catalogue or need advice on fitment. The parts desk replies within 1 working day (VOR: same day).</p>
        {modelNote && <Notice kind="info">Model: {modelNote}</Notice>}
        <div className="grid2">
          <Field label="Chassis number (optional)" htmlFor="e-chassis" error={errs.chassis}><input id="e-chassis" value={chassis} onChange={e => setChassis(e.target.value)} data-testid="enq-chassis" /></Field>
          <Field label="Part number (if known)" htmlFor="e-part" error={errs.partNo}><input id="e-part" value={partNo} onChange={e => setPartNo(e.target.value)} data-testid="enq-part" /></Field>
        </div>
        <Field label="Part description" htmlFor="e-desc" required error={errs.desc} hint={`${desc.length}/200`}><input id="e-desc" value={desc} onChange={e => setDesc(e.target.value)} data-testid="enq-desc" /></Field>
        <div className="grid2">
          <Field label="Area" htmlFor="e-area" required error={errs.area}><select id="e-area" value={area} onChange={e => setArea(e.target.value)} data-testid="enq-area"><option value="">Select…</option>{AREAS.map(a => <option key={a}>{a}</option>)}</select></Field>
          <Field label="Quantity" htmlFor="e-qty" required error={errs.qty}><input id="e-qty" value={qty} onChange={e => setQty(e.target.value)} data-testid="enq-qty" /></Field>
        </div>
        <Field label="Urgency" required error={errs.urgency}>
          <div className="row" role="radiogroup" aria-label="Urgency">
            {(['Routine', 'Urgent', 'VOR'] as const).map(u => <label key={u} className="row" style={{ gap: 4 }}><input type="radio" name="urgency" checked={urgency === u} onChange={() => setUrgency(u)} data-testid={`enq-urgency-${u}`} />{u === 'VOR' ? 'VOR (vehicle off road)' : u}</label>)}
          </div>
        </Field>
        <Field label="Notes" htmlFor="e-notes" error={errs.notes}><textarea id="e-notes" maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} data-testid="enq-notes" /></Field>
        <Field label={`Photos / documents (JPG, PNG or PDF, max 5 MB each, up to ${MAX_FILES})`} htmlFor="e-files">
          <input id="e-files" type="file" multiple accept=".jpg,.jpeg,.png,.pdf" onChange={e => { addFiles(e.target.files); e.target.value = ''; }} data-testid="enq-files" disabled={ro} />
        </Field>
        {fileErrs.length > 0 && <Notice kind="error"><ul style={{ margin: 0 }}>{fileErrs.map(f => <li key={f}>{f}</li>)}</ul></Notice>}
        {files.length > 0 && <div className="files" data-testid="enq-file-list">{files.map((f, i) => (
          <div className="f" key={i}>{f.url ? <img src={f.url} alt={f.name} /> : <span>📄</span>}<span>{f.name}<br /><span className="muted">{Math.round(f.size / 1024)} KB</span></span>
            <button type="button" className="link" onClick={() => setFiles(fs => fs.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>Remove</button></div>))}</div>}
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={busy || ro} title={ro ? RO_TITLE : undefined} data-testid="enq-submit">{busy ? <Spinner inline label="Sending" /> : null} Submit enquiry</button>
          <Link href="/parts/enquiries" className="btn">Cancel</Link>
        </div>
      </form>
    </>
  );
}
