'use client';
import { useRef, useState } from 'react';
import type { EvidenceFile } from '@/lib/data/warranty';

const ALLOWED: Record<string, EvidenceFile['kind']> = {
  'image/jpeg': 'photo', 'image/png': 'photo', 'image/heic': 'photo', 'image/webp': 'photo',
  'video/mp4': 'video', 'video/quicktime': 'video', 'application/pdf': 'document',
};
const EXT: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', pdf: 'application/pdf' };
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

const SAMPLES: EvidenceFile[] = [
  { name: 'damp_meter_reading.jpg', type: 'image/jpeg', size: 2_340_000, kind: 'photo' },
  { name: 'overall_view_nearside.jpg', type: 'image/jpeg', size: 3_120_000, kind: 'photo' },
  { name: 'failed_part_closeup.png', type: 'image/png', size: 1_200_000, kind: 'photo' },
  { name: 'leak_test.mp4', type: 'video/mp4', size: 38_000_000, kind: 'video' },
  { name: 'job_card_4471.pdf', type: 'application/pdf', size: 480_000, kind: 'document' },
  { name: 'huge_raw_photo.jpg', type: 'image/jpeg', size: 14_800_000, kind: 'photo' },
  { name: 'notes.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: 90_000, kind: 'document' },
];

export function validateFile(f: { name: string; type: string; size: number }): string | null {
  const type = f.type || EXT[f.name.split('.').pop()?.toLowerCase() ?? ''] || '';
  const kind = ALLOWED[type];
  if (!kind) return `${f.name}: file type not allowed. Use JPG, PNG, HEIC, WEBP, MP4, MOV or PDF.`;
  if (f.size === 0) return `${f.name}: file is empty.`;
  if (kind === 'video' ? f.size > MAX_VIDEO_BYTES : f.size > MAX_BYTES) return `${f.name}: file is ${(f.size / 1048576).toFixed(1)} MB. Maximum is ${kind === 'video' ? 50 : 10} MB.`;
  return null;
}

export const fmtSize = (b: number) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

/** File picker with validation + "add sample file" helper (agents can't always drive native file dialogs). */
export default function Upload({ files, onChange, max = 10, disabled, testId = 'upload', label = 'Attach files' }: { files: EvidenceFile[]; onChange: (f: EvidenceFile[]) => void; max?: number; disabled?: boolean; testId?: string; label?: string }) {
  const [errors, setErrors] = useState<string[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  const add = (incoming: { name: string; type: string; size: number }[]) => {
    const errs: string[] = []; const ok: EvidenceFile[] = [];
    for (const f of incoming) {
      const e = validateFile(f);
      if (e) { errs.push(e); continue; }
      if (files.some(x => x.name === f.name) || ok.some(x => x.name === f.name)) { errs.push(`${f.name}: already attached.`); continue; }
      const type = f.type || EXT[f.name.split('.').pop()!.toLowerCase()];
      ok.push({ name: f.name, type, size: f.size, kind: ALLOWED[type] });
    }
    if (files.length + ok.length > max) { errs.push(`You can attach a maximum of ${max} files.`); ok.splice(max - files.length); }
    setErrors(errs);
    if (ok.length) onChange([...files, ...ok]);
  };
  return (
    <div className="upload" data-testid={testId}>
      <div className="row">
        <button type="button" className="btn btn-sm" disabled={disabled} onClick={() => ref.current?.click()}>{label}…</button>
        <input ref={ref} type="file" multiple hidden accept=".jpg,.jpeg,.png,.heic,.webp,.mp4,.mov,.pdf" onChange={e => { add(Array.from(e.target.files ?? []).map(f => ({ name: f.name, type: f.type, size: f.size }))); e.target.value = ''; }} />
        <select aria-label="Add a sample file" disabled={disabled} value="" onChange={e => { const s = SAMPLES.find(x => x.name === e.target.value); if (s) add([s]); }} data-testid={`${testId}-sample`}>
          <option value="">Add a sample file…</option>
          {SAMPLES.map(s => <option key={s.name} value={s.name}>{s.name} ({fmtSize(s.size)})</option>)}
        </select>
        <span className="small muted">{files.length}/{max} · JPG/PNG/HEIC/WEBP/PDF ≤ 10 MB, MP4/MOV ≤ 50 MB</span>
      </div>
      {errors.map(e => <div key={e} className="err small" role="alert">{e}</div>)}
      {files.length > 0 && (
        <ul className="file-list">
          {files.map(f => (
            <li key={f.name}><span className={`fk fk-${f.kind}`}>{f.kind}</span> {f.name} <span className="muted small">{fmtSize(f.size)}</span>
              {!disabled && <button type="button" className="link small" onClick={() => onChange(files.filter(x => x.name !== f.name))} aria-label={`Remove ${f.name}`}>Remove</button>}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
