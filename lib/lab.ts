'use client';
// Lab / chaos configuration. Persisted in localStorage, overridable by URL (?lab.latency=1500 etc.).
export interface LabConfig {
  latencyMs: number;        // base latency for simulated server calls
  jitterMs: number;
  errorRate: number;        // 0..1 probability of a simulated server error modal
  chat: 'popup' | 'bubble' | 'off';
  cookieBanner: boolean;
  maintenanceBanner: boolean;
  sessionTimeoutMin: number; // 0 = never
  layout: 'classic' | 'compact';
  shuffleQuickLinks: boolean;
  slowImages: boolean;
  showTestIds: boolean;     // outline elements that carry data-testid
}
export const DEFAULT_LAB: LabConfig = {
  latencyMs: 350, jitterMs: 250, errorRate: 0, chat: 'popup', cookieBanner: true, maintenanceBanner: false,
  sessionTimeoutMin: 0, layout: 'classic', shuffleQuickLinks: false, slowImages: false, showTestIds: false,
};
const KEY = 'wdh:lab';

export function readLab(): LabConfig {
  if (typeof window === 'undefined') return DEFAULT_LAB;
  let cfg: LabConfig = { ...DEFAULT_LAB };
  try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  const q = new URLSearchParams(window.location.search);
  let changed = false;
  const num = (k: string, f: keyof LabConfig) => { if (q.has(k)) { (cfg as any)[f] = Number(q.get(k)); changed = true; } };
  const bool = (k: string, f: keyof LabConfig) => { if (q.has(k)) { (cfg as any)[f] = ['1', 'true', 'on', 'yes'].includes(q.get(k)!); changed = true; } };
  num('lab.latency', 'latencyMs'); num('lab.jitter', 'jitterMs'); num('lab.errors', 'errorRate'); num('lab.timeout', 'sessionTimeoutMin');
  bool('lab.cookies', 'cookieBanner'); bool('lab.maintenance', 'maintenanceBanner'); bool('lab.shuffle', 'shuffleQuickLinks');
  bool('lab.slowimages', 'slowImages'); bool('lab.testids', 'showTestIds');
  if (q.has('lab.chat')) { cfg.chat = q.get('lab.chat') as LabConfig['chat']; changed = true; }
  if (q.has('lab.layout')) { cfg.layout = q.get('lab.layout') as LabConfig['layout']; changed = true; }
  if (changed) localStorage.setItem(KEY, JSON.stringify(cfg));
  return cfg;
}
export function writeLab(cfg: LabConfig) {
  localStorage.setItem(KEY, JSON.stringify(cfg));
  window.dispatchEvent(new Event('wdh:lab'));
}

export class ServerError extends Error {
  status: number;
  constructor(status = 404, msg = 'File or directory not found.') { super(msg); this.status = status; }
}

/** Simulate a server round-trip: latency + optional random failure. `force404` always fails. */
export async function simulate<T>(fn: () => T, opts: { force404?: boolean; noFail?: boolean; extraMs?: number } = {}): Promise<T> {
  const cfg = readLab();
  const wait = Math.max(0, cfg.latencyMs + Math.random() * cfg.jitterMs + (opts.extraMs ?? 0));
  await new Promise(r => setTimeout(r, wait));
  if (opts.force404) throw new ServerError(404);
  if (!opts.noFail && Math.random() < cfg.errorRate) {
    throw Math.random() < 0.7 ? new ServerError(404) : new ServerError(500, 'Internal server error. The request could not be completed.');
  }
  return fn();
}
