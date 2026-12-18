'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { KNOWN_ISSUES } from '@/lib/data/faults';
import { Breadcrumb, EmptyState } from '@/components/ui';

export default function KnownIssues() {
  const { log } = useStore();
  const [q, setQ] = useState('');
  useEffect(() => { setQ(new URLSearchParams(window.location.search).get('q') ?? ''); }, []);
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = KNOWN_ISSUES.filter(k => terms.every(t => [k.id, k.title, k.models, k.symptoms, k.fix, k.bulletin ?? ''].join(' ').toLowerCase().includes(t)));
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Fault Reporting', href: '/faults' }, { label: 'Known issues' }]} />
      <div className="content" data-testid="known-issues">
        <h1>Known issues</h1>
        <div className="row" style={{ marginBottom: 10 }}>
          <label htmlFor="ki-q">Search</label>
          <input id="ki-q" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search known issues: symptom, model, bulletin…" style={{ width: 320 }} data-testid="ki-search" />
          <span className="small muted">{rows.length} of {KNOWN_ISSUES.length}</span>
        </div>
        {rows.length === 0 ? <EmptyState>No known issues match “{q}”. If the problem is new, <Link href="/faults/report">report a fault</Link>.</EmptyState> :
          rows.map(k => (
            <details key={k.id} className="ki-row" data-testid={`ki-${k.id}`} onToggle={e => { if ((e.target as HTMLDetailsElement).open) log('known-issue-opened', { id: k.id }); }}>
              <summary>{k.id} — {k.title} <span className="small muted">({k.models})</span></summary>
              <div className="ki-body">
                <p><strong>Symptoms:</strong> {k.symptoms}</p>
                <p><strong>Fix:</strong> {k.fix}</p>
                <p className="small muted">Updated {k.updated}{k.bulletin && <> · Bulletin <Link href={`/technical/bulletins/${k.bulletin}`}>{k.bulletin}</Link></>}</p>
              </div>
            </details>))}
      </div>
    </>
  );
}
