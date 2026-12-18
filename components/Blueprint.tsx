'use client';
// STUB — replaced by the Technical section build. API is fixed:
import type { Model } from '@/lib/data/catalog';
export interface BlueprintProps {
  model: Model;
  view?: 'plan' | 'nearside' | 'offside' | 'front' | 'rear';
  selectedArea?: string | null;          // one of AREAS from lib/data/parts
  onSelectArea?: (area: string) => void; // called when a hotspot is clicked
  compact?: boolean;                     // thumbnail mode (no labels, no interactivity)
}
export default function Blueprint({ model }: BlueprintProps) {
  return <svg viewBox="0 0 400 200" role="img" aria-label={`Blueprint of ${model.name}`}><rect x="10" y="10" width="380" height="180" fill="none" stroke="#14304f" /></svg>;
}
