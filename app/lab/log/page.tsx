'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { Field } from '@/components/ui';

export default function LogPage() {
  const { state, setState } = useStore();
  const [f, setF] = useState('');
  const rows = [...state.log].reverse().filter(e => !f || e.type.includes(f) || (e.path ?? '').includes(f) || JSON.stringify(e.detail ?? '').includes(f));
  const types = [...new Set(state.log.map(e => e.type))].sort();
  return (
    <div data-testid="lab-log">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>Event log</h1>
        <div className="row">
          <Field label="Filter" htmlFor="lg-f"><input id="lg-f" list="lg-types" value={f} onChange={e => setF(e.target.value)} placeholder="type, path or detail" /></Field>
          <datalist id="lg-types">{types.map(t => <option key={t} value={t} />)}</datalist>
          <button className="btn" style={{ alignSelf: 'flex-end' }} onClick={() => { if (confirm('Clear the event log?')) setState(s => ({ ...s, log: [] })); }}>Clear log</button>
        </div>
      </div>
      <p className="small muted">{state.log.length} events (last 1,000 kept). Updates live as the portal is used in other tabs.</p>
      <table className="grid small">
        <thead><tr><th>Time</th><th>Type</th><th>Path</th><th>Detail</th></tr></thead>
        <tbody>{rows.map((e, i) => <tr key={i}><td className="nowrap">{new Date(e.t).toLocaleTimeString('en-GB')}</td><td><code>{e.type}</code></td><td>{e.path}</td><td><code style={{ wordBreak: 'break-all' }}>{e.detail === undefined ? '' : JSON.stringify(e.detail)}</code></td></tr>)}</tbody>
      </table>
      {rows.length === 0 && <p className="muted">No events yet.</p>}
    </div>
  );
}
