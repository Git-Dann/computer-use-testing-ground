'use client';
import { useCallback, useEffect } from 'react';
import { useStore, useCol } from '@/lib/store';
import { SEED_CLAIMS, Claim } from '@/lib/data/warranty';
import { Vehicle, VEHICLES } from '@/lib/data/catalog';
import { SANDBOX_TODAY } from '@/lib/rng';

// ---------- Records stored per form ----------
export interface DARecord {
  id: string; chassis: string; modelId: string; deliveryDate: string; driver: string;
  damage: Record<string, { level: 'None' | 'Minor' | 'Major'; notes: string; photos: { name: string; size: number; type: string }[] }>;
  keys: number; docs: string[]; outcome: 'Accepted' | 'Accepted with damage' | 'Rejected'; signature: string; submittedAt: string; by: string;
}
export interface PDIRecord {
  id: string; chassis: string; modelId: string; results: Record<string, { r: 'Pass' | 'Fail' | 'N/A'; remark?: string }>;
  gasPressure: string; rcdMs: string; technician: string; date: string; submittedAt: string; by: string; failures: number;
}
export interface HandoverRecord {
  id: string; chassis: string; modelId: string; handoverDate: string;
  customer: { title: string; first: string; last: string; email: string; phone: string; postcode: string; address1: string; address2: string; town: string };
  finance: string; partEx: boolean; partExDetails?: { make: string; model: string; year: string; reg: string; value: string };
  marketing: boolean; terms: boolean; submittedAt: string; by: string;
}
export interface ServiceRecord { id: string; chassis: string; date: string; type: string; mileage?: number; damp: { location: string; pct: number }[]; nextDue: string; notes: string; by: string; submittedAt: string }
export interface OwnerChange { id: string; chassis: string; name: string; email: string; phone: string; postcode: string; date: string; by: string }

/** All claims = seed (with overrides) + user-created. */
export function useClaims() {
  const [created, setCreated] = useCol<Claim[]>('claims', []);
  const [overrides, setOverrides] = useCol<Record<string, Partial<Claim>>>('claimOverrides', {});
  const [deleted, setDeleted] = useCol<string[]>('claimsDeleted', []);
  const seed = SEED_CLAIMS.map(c => (overrides[c.id] ? { ...c, ...overrides[c.id] } as Claim : c));
  const all = [...created, ...seed].filter(c => !deleted.includes(c.id));
  const update = useCallback((id: string, patch: Partial<Claim>) => {
    if (created.some(c => c.id === id)) setCreated(cs => cs.map(c => (c.id === id ? { ...c, ...patch, updatedAt: SANDBOX_TODAY } : c)));
    else setOverrides(o => ({ ...o, [id]: { ...(o[id] ?? {}), ...patch, updatedAt: SANDBOX_TODAY } }));
  }, [created, setCreated, setOverrides]);
  const upsert = useCallback((c: Claim) => {
    if (created.some(x => x.id === c.id)) setCreated(cs => cs.map(x => (x.id === c.id ? c : x)));
    else if (SEED_CLAIMS.some(x => x.id === c.id)) setOverrides(o => ({ ...o, [c.id]: c }));
    else setCreated(cs => [c, ...cs]);
  }, [created, setCreated, setOverrides]);
  const remove = useCallback((id: string) => {
    if (created.some(c => c.id === id)) setCreated(cs => cs.filter(c => c.id !== id));
    else setDeleted(d => [...d, id]);
  }, [created, setCreated, setDeleted]);
  return { claims: all, update, upsert, remove };
}

/** Vehicle as modified by dealer submissions (delivery acceptance, handover, servicing, owner changes). */
export function useEffectiveVehicle() {
  const [das] = useCol<DARecord[]>('deliveryAcceptance', []);
  const [hos] = useCol<HandoverRecord[]>('handover', []);
  const [svc] = useCol<ServiceRecord[]>('servicing', []);
  const [owners] = useCol<OwnerChange[]>('ownerChanges', []);
  return useCallback((v: Vehicle): Vehicle => {
    let out: Vehicle = { ...v, services: [...v.services] };
    const da = das.find(d => d.chassis === v.chassis && d.modelId === v.modelId);
    if (da && da.outcome !== 'Rejected' && (out.status === 'Awaiting delivery' || out.status === 'In build')) out.status = 'Delivered to dealer';
    const ho = hos.find(h => h.chassis === v.chassis && h.modelId === v.modelId);
    if (ho) {
      const end = new Date(ho.handoverDate); end.setFullYear(end.getFullYear() + 3);
      out = { ...out, status: 'Sold', handoverDate: ho.handoverDate, warrantyStart: ho.handoverDate, warrantyEnd: end.toISOString().slice(0, 10), warranty: 'In warranty',
        owner: { name: `${ho.customer.first} ${ho.customer.last}`, email: ho.customer.email, phone: ho.customer.phone, postcode: ho.customer.postcode } };
    }
    svc.filter(s => s.chassis === v.chassis).forEach(s => out.services.push({ date: s.date, type: s.type, dealer: 'You', mileage: s.mileage }));
    out.services.sort((a, b) => a.date.localeCompare(b.date));
    const oc = owners.filter(o => o.chassis === v.chassis).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (oc) out.owner = { name: oc.name, email: oc.email, phone: oc.phone, postcode: oc.postcode };
    return out;
  }, [das, hos, svc, owners]);
}

export function vehicleByKey(chassis: string, modelId: string) {
  return VEHICLES.find(v => v.chassis === chassis && v.modelId === modelId) ?? VEHICLES.find(v => v.chassis === chassis);
}

/** Read a query param once on mount (avoids useSearchParams/Suspense requirements). */
export function useQueryParam(name: string, cb: (v: string | null) => void) {
  useEffect(() => { cb(new URLSearchParams(window.location.search).get(name)); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export function setQuery(params: Record<string, string | number | null | undefined>) {
  const q = new URLSearchParams(window.location.search);
  Object.entries(params).forEach(([k, v]) => (v === null || v === undefined || v === '' ? q.delete(k) : q.set(k, String(v))));
  const s = q.toString();
  window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : ''));
}

export function useReadOnly() {
  const { user } = useStore();
  return !!user?.readOnly;
}

/** Warn before leaving with unsaved changes. */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    // Intercept in-app link clicks.
    const c = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a');
      if (!a || !a.href || a.target === '_blank' || a.href.startsWith('javascript')) return;
      if (a.closest('[data-unsaved-safe]')) return;
      if (!window.confirm('You have unsaved changes. Leave this page? Your changes will be lost unless you save a draft.')) { e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener('click', c, true);
    return () => { window.removeEventListener('beforeunload', h); document.removeEventListener('click', c, true); };
  }, [dirty]);
}

export const todayISO = () => SANDBOX_TODAY;
export const nowTime = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Breakage flags from the active test scenario (lib/scenarios.ts). */
export function useBreaks() {
  const { lab } = useStore();
  const breaks: string[] = (lab as { breaks?: string[] }).breaks ?? [];
  const has = (f: string) => breaks.includes(f);
  const DRIFT: Record<string, string> = {
    'Next': 'Continue ›', 'Back': '‹ Previous', 'Submit claim': 'Send', 'Save draft': 'Park',
    'Find vehicle': 'Locate', 'Submit checksheet': 'File sheet', 'Submit PDI': 'Lodge inspection',
    'Submit handover': 'Register keeper', 'Add service record': 'Log visit', 'Export CSV': 'Download',
    'Respond & resubmit': 'Reply', 'Add part': 'Attach part', 'Add operation': 'Attach op', 'Find address': 'Search PC',
  };
  /** Label with optional drift when 'label-drift' is active. */
  const L = (s: string) => (has('label-drift') && DRIFT[s] ? DRIFT[s] : s);
  return { has, L, staleDropdowns: has('dropdown-stale') };
}
