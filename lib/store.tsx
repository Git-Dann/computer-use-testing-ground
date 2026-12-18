'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readLab, LabConfig, DEFAULT_LAB, ServerError } from './lab';
import { userByName, User } from './data/users';
import { dealerByCode, Dealer } from './data/catalog';

/**
 * Global client state. Every collection is a generic record so each section can
 * keep its own data without editing this file: use `getCol(name)` / `setCol(name, fn)`.
 * Well-known collections: basket, partsOrders, enquiries, claims, deliveryAcceptance,
 * handover, pdi, servicing, productOrders, faults, notificationsRead, drafts.
 */
export interface Session {
  username: string;
  dealer: string | null;      // null until a multi-dealer user picks a site
  stage: 'ok' | 'mfa' | 'select-dealer' | 'change-password';
  loginAt: number;
  lastActive: number;
}
export interface LogEvent { t: number; type: string; detail?: unknown; path?: string }
export interface AppState {
  session: Session | null;
  cols: Record<string, any>;
  log: LogEvent[];
}
const KEY = 'wdh:state:v1';
const EMPTY: AppState = { session: null, cols: {}, log: [] };

function load(): AppState {
  if (typeof window === 'undefined') return EMPTY;
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return EMPTY; }
}

interface Ctx {
  ready: boolean;
  state: AppState;
  lab: LabConfig;
  user: User | null;
  dealer: Dealer | null;
  setState: (fn: (s: AppState) => AppState) => void;
  getCol: <T = any>(name: string, fallback: T) => T;
  setCol: <T = any>(name: string, fn: (prev: T) => T, fallback: T) => void;
  log: (type: string, detail?: unknown) => void;
  serverError: ServerError | null;
  showServerError: (e: unknown) => void;
  clearServerError: () => void;
  resetAll: () => void;
}
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setRaw] = useState<AppState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [lab, setLab] = useState<LabConfig>(DEFAULT_LAB);
  const [serverError, setServerError] = useState<ServerError | null>(null);
  const stateRef = useRef(state);

  useEffect(() => {
    const s = load();
    stateRef.current = s;
    setRaw(s);
    setLab(readLab());
    setReady(true);
    const onLab = () => setLab(readLab());
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) { const n = load(); stateRef.current = n; setRaw(n); } };
    window.addEventListener('wdh:lab', onLab);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener('wdh:lab', onLab); window.removeEventListener('storage', onStorage); };
  }, []);

  const setState = useCallback((fn: (s: AppState) => AppState) => {
    const next = fn(stateRef.current);
    stateRef.current = next;
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
    setRaw(next);
  }, []);

  const log = useCallback((type: string, detail?: unknown) => {
    setState(s => ({ ...s, log: [...s.log.slice(-999), { t: Date.now(), type, detail, path: typeof window !== 'undefined' ? window.location.pathname + window.location.search : '' }] }));
  }, [setState]);

  const getCol = useCallback(<T,>(name: string, fallback: T): T => (name in state.cols ? state.cols[name] : fallback), [state]);
  const setCol = useCallback(<T,>(name: string, fn: (prev: T) => T, fallback: T) => {
    setState(s => ({ ...s, cols: { ...s.cols, [name]: fn(name in s.cols ? s.cols[name] : fallback) } }));
  }, [setState]);

  const showServerError = useCallback((e: unknown) => {
    const err = e instanceof ServerError ? e : new ServerError(500, e instanceof Error ? e.message : 'Unexpected error');
    setServerError(err);
    log('server-error', { status: err.status, message: err.message });
  }, [log]);

  const resetAll = useCallback(() => {
    localStorage.removeItem(KEY);
    sessionStorage.clear();
    stateRef.current = EMPTY;
    setRaw(EMPTY);
  }, []);

  const user = state.session ? userByName(state.session.username) ?? null : null;
  const dealer = state.session?.dealer ? dealerByCode(state.session.dealer) ?? null : null;

  const value = useMemo<Ctx>(() => ({
    ready, state, lab, user, dealer, setState, getCol, setCol, log,
    serverError, showServerError, clearServerError: () => setServerError(null), resetAll,
  }), [ready, state, lab, user, dealer, setState, getCol, setCol, log, serverError, showServerError, resetAll]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside provider');
  return c;
}

/** Convenience hook for a single collection. */
export function useCol<T>(name: string, fallback: T): [T, (fn: (prev: T) => T) => void] {
  const { getCol, setCol } = useStore();
  return [getCol<T>(name, fallback), (fn: (prev: T) => T) => setCol<T>(name, fn, fallback)];
}

export function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;
}
