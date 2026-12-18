'use client';
import { useMemo } from 'react';
import { useCol } from '@/lib/store';
import { SEED_FAULTS, Fault } from '@/lib/data/faults';

/** Seeded faults + user-created faults, with persisted patches (status, timeline) applied. */
export function useAllFaults() {
  const [mine] = useCol<Fault[]>('faults', []);
  const [patches] = useCol<Record<string, Partial<Fault>>>('faultPatches', {});
  return useMemo(() => [...mine, ...SEED_FAULTS].map(f => ({ ...f, ...(patches[f.id] ?? {}) })), [mine, patches]);
}
