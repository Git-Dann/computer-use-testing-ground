'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { IconX, IconCaret, IconChevron } from './Icons';
import { useStore } from '@/lib/store';

export function Panel({ title, children, className = '', actions, testId }: { title?: React.ReactNode; children: React.ReactNode; className?: string; actions?: React.ReactNode; testId?: string }) {
  return (
    <section className={`panel ${className}`} data-testid={testId}>
      {title && <header className="panel-h"><h2>{title}</h2>{actions && <div className="panel-actions">{actions}</div>}</header>}
      <div className="panel-b">{children}</div>
    </section>
  );
}

export function Spinner({ label = 'Loading…', inline = false }: { label?: string; inline?: boolean }) {
  return (
    <span className={inline ? 'spinner-inline' : 'spinner-block'} role="status" aria-live="polite">
      <span className="spinner" aria-hidden />
      <span className={inline ? 'sr-only' : 'spinner-label'}>{label}</span>
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide = false, testId, footer }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; wide?: boolean; testId?: string; footer?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} tabIndex={-1} ref={ref} data-testid={testId}>
        <div className="modal-h">
          <h2>{title}</h2>
          <button className="modal-x" onClick={onClose} aria-label="Close" title="Close"><IconX size={18} /></button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

/** Global server error overlay (IIS-style 404/500 inside a dark modal frame). */
export function ServerErrorModal() {
  const { serverError, clearServerError } = useStore();
  if (!serverError) return null;
  return (
    <div className="modal-backdrop srv-backdrop">
      <div className="modal srv-modal" role="alertdialog" aria-modal="true" aria-labelledby="srv-title" data-testid="server-error">
        <div className="srv-h"><h2 id="srv-title">Server Error</h2>
          <button className="srv-x" onClick={clearServerError} aria-label="Close" title="Close"><IconX size={18} /></button>
        </div>
        <div className="srv-b">
          <div className="srv-box">
            <h3>{serverError.status} - {serverError.message}</h3>
            <p>{serverError.status === 404
              ? 'The resource you requested could not be located. It may have moved, been renamed, or be temporarily offline.'
              : 'Something went wrong while processing your request. Please try again in a few minutes.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((it, i) => (
          <li key={i}>
            {it.href && i < items.length - 1 ? <Link href={it.href}>{it.label}</Link> : <span aria-current={i === items.length - 1 ? 'page' : undefined}>{it.label}</span>}
            {i < items.length - 1 && <IconChevron size={12} className="crumb-sep" />}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export interface SubNavItem { label: string; href?: string; children?: { label: string; href: string; disabled?: boolean }[] }
/** Secondary tab bar with optional dropdown menus (click to open, also opens on hover). */
export function SubNav({ items, active }: { items: SubNavItem[]; active?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const close = () => setOpen(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);
  return (
    <div className="subnav" role="menubar">
      {items.map(it => {
        const isActive = active === it.label;
        if (!it.children) return (
          <Link key={it.label} href={it.href!} className={`subnav-item ${isActive ? 'active' : ''}`} role="menuitem">{it.label}</Link>
        );
        return (
          <div key={it.label} className={`subnav-item has-menu ${isActive ? 'active' : ''}`} onMouseEnter={() => setOpen(it.label)} onMouseLeave={() => setOpen(null)}>
            <button type="button" aria-haspopup="true" aria-expanded={open === it.label} onClick={e => { e.stopPropagation(); setOpen(open === it.label ? null : it.label); }}>
              {it.label} <IconCaret />
            </button>
            {open === it.label && (
              <ul className="dropdown" role="menu">
                {it.children.map(c => (
                  <li key={c.href} role="none">
                    {c.disabled ? <span className="disabled" role="menuitem" aria-disabled="true">{c.label}</span> : <Link role="menuitem" href={c.href} onClick={() => setOpen(null)}>{c.label}</Link>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return <span className="tt" data-tip={text}>{children}</span>;
}

export function Field({ label, children, error, hint, required, htmlFor }: { label: string; children: React.ReactNode; error?: string | null; hint?: string; required?: boolean; htmlFor?: string }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={htmlFor}>{label}{required && <span className="req" aria-hidden> *</span>}</label>
      {children}
      {hint && !error && <div className="hint">{hint}</div>}
      {error && <div className="err" role="alert">{error}</div>}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const cls = status.toLowerCase().replace(/[^a-z]+/g, '-');
  return <span className={`pill pill-${cls}`}>{status}</span>;
}

export function Pager({ page, pages, onPage: rawOnPage, maxShown = 16 }: { page: number; pages: number; onPage: (p: number) => void; maxShown?: number }) {
  const { lab } = useStore();
  // 'pager-off-by-one' break: the first click on a page number lands one page early.
  const missed = useRef(false);
  const onPage = (p: number) => {
    if (lab.breaks.includes('pager-off-by-one') && !missed.current && p > 1) { missed.current = true; rawOnPage(p - 1); return; }
    rawOnPage(p);
  };
  if (pages <= 1) return <div className="pager"><span>Page:</span> <span className="cur">1</span></div>;
  // Window of up to `maxShown` numbers, then an ellipsis link that jumps forward.
  const start = Math.max(1, Math.min(page - Math.floor(maxShown / 2), pages - maxShown + 1));
  const end = Math.min(pages, start + maxShown - 1);
  const nums = [];
  for (let i = start; i <= end; i++) nums.push(i);
  return (
    <div className="pager" role="navigation" aria-label="Pagination">
      <span>Page:</span>
      {start > 1 && <button className="pg" onClick={() => onPage(Math.max(1, start - maxShown))}>…</button>}
      {nums.map(n => n === page ? <span key={n} className="cur" aria-current="page">{n}</span> : <button key={n} className="pg" onClick={() => onPage(n)}>{n}</button>)}
      {end < pages && <button className="pg" onClick={() => onPage(Math.min(pages, end + 1))} title={`Pages ${end + 1}–${pages}`}>…</button>}
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Notice({ kind = 'info', children }: { kind?: 'info' | 'warn' | 'error' | 'success'; children: React.ReactNode }) {
  return <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

/** Simple confirm dialog hook. */
export function useConfirm() {
  const [state, setState] = useState<{ msg: string; resolve: (v: boolean) => void } | null>(null);
  const confirm = (msg: string) => new Promise<boolean>(resolve => setState({ msg, resolve }));
  const dialog = state ? (
    <Modal open title="Please confirm" onClose={() => { state.resolve(false); setState(null); }}
      footer={<><button className="btn" onClick={() => { state.resolve(false); setState(null); }}>Cancel</button><button className="btn btn-primary" onClick={() => { state.resolve(true); setState(null); }}>OK</button></>}>
      <p>{state.msg}</p>
    </Modal>
  ) : null;
  return { confirm, dialog };
}
