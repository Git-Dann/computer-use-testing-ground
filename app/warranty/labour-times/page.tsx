'use client';
import { useState } from 'react';
import { LABOUR_TIMES, LABOUR_RATE_OLD, LABOUR_RATE_NEW, RATE_CHANGE_DATE } from '@/lib/data/warranty';
import { fmtDate, money } from '@/lib/rng';
import { Breadcrumb, EmptyState } from '@/components/ui';

export default function LabourTimes() {
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const areas = [...new Set(LABOUR_TIMES.map(o => o.area))];
  const rows = LABOUR_TIMES.filter(o => (!area || o.area === area) && (!q || (o.op + ' ' + o.desc).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Warranty Admin', href: '/warranty' }, { label: 'Labour times' }]} />
      <div className="content">
        <h1>Standard labour times</h1>
        <p className="muted">Warranty labour rate: {money(LABOUR_RATE_OLD)}/h for repairs before {fmtDate(RATE_CHANGE_DATE)}, {money(LABOUR_RATE_NEW)}/h from that date. Hours above standard need a justification.</p>
        <div className="row" style={{ marginBottom: 8 }}>
          <input aria-label="Search operations" placeholder="Search op code or description" value={q} onChange={e => setQ(e.target.value)} data-testid="labour-search" />
          <select aria-label="Filter by area" value={area} onChange={e => setArea(e.target.value)}><option value="">All areas</option>{areas.map(a => <option key={a}>{a}</option>)}</select>
          <span className="small muted">{rows.length} operations</span>
        </div>
        {rows.length === 0 ? <EmptyState>No operations match “{q}”.</EmptyState> : (
          <table className="grid" data-testid="labour-table"><thead><tr><th>Op code</th><th>Description</th><th>Area</th><th className="right">Std hours</th><th className="right">@ {money(LABOUR_RATE_OLD)}</th><th className="right">@ {money(LABOUR_RATE_NEW)}</th></tr></thead>
            <tbody>{rows.map(o => <tr key={o.op}><td><code>{o.op}</code></td><td>{o.desc}</td><td>{o.area}</td><td className="right">{o.std.toFixed(1)}</td><td className="right">{money(o.std * LABOUR_RATE_OLD)}</td><td className="right">{money(o.std * LABOUR_RATE_NEW)}</td></tr>)}</tbody></table>
        )}
      </div>
    </>
  );
}
