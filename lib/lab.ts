'use client';
import { scenarioById } from './scenarios';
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
  scenario: string;         // active test scenario id ('test-1'.. or 'custom')
  breaks: string[];         // active breakage flags, see lib/scenarios.ts BREAKS
  ribbon: boolean;          // show the "TEST n" ribbon at the top of the page
}
export const DEFAULT_LAB: LabConfig = {
  latencyMs: 350, jitterMs: 250, errorRate: 0, chat: 'popup', cookieBanner: true, maintenanceBanner: false,
  sessionTimeoutMin: 0, layout: 'classic', shuffleQuickLinks: false, slowImages: false, showTestIds: false,
  scenario: 'test-1', breaks: [], ribbon: true,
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
  if (q.has('lab.breaks')) { cfg.breaks = q.get('lab.breaks')!.split(',').filter(Boolean); cfg.scenario = 'custom'; changed = true; }
  bool('lab.ribbon', 'ribbon');
  const t = q.get('test') ?? q.get('lab.test');
  if (t) {
    const sc = scenarioById(/^\d+$/.test(t) ? `test-${t}` : t);
    if (sc && cfg.scenario !== sc.id) { cfg = { ...DEFAULT_LAB, ...sc.config, scenario: sc.id, breaks: sc.breaks, ribbon: cfg.ribbon }; changed = true; }
  }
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
  const slow = cfg.breaks.includes('slow') ? 3000 + Math.random() * 2000 : 0;
  const wait = Math.max(0, cfg.latencyMs + Math.random() * cfg.jitterMs + (opts.extraMs ?? 0) + slow);
  await new Promise(r => setTimeout(r, wait));
  if (opts.force404) throw new ServerError(404);
  if (!opts.noFail && cfg.breaks.includes('hang') && Math.random() < 0.15) {
    await new Promise(() => {}); // never resolves: endless spinner
  }
  const rate = Math.max(cfg.errorRate, cfg.breaks.includes('random-errors') ? 0.3 : 0);
  if (!opts.noFail && Math.random() < rate) {
    throw Math.random() < 0.7 ? new ServerError(404) : new ServerError(500, 'Internal server error. The request could not be completed.');
  }
  return fn();
}

/** True when a breakage flag is active (see lib/scenarios.ts). Safe on the server (returns false). */
export function isBroken(flag: string): boolean {
  if (typeof window === 'undefined') return false;
  return readLab().breaks.includes(flag);
}
