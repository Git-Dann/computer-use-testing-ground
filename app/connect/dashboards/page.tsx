'use client';
import { useState } from 'react';
import { Breadcrumb, Field, Spinner } from '@/components/ui';
import { dashboardSeries } from '@/lib/data/technical';
import { useStore } from '@/lib/store';
import { money } from '@/lib/rng';
import { simulate } from '@/lib/lab';

function Bars({ labels, values, fmt, color }: { labels: string[]; values: number[]; fmt: (n: number) => string; color: string }) {
  const W = 420, H = 180, pad = 28, max = Math.max(...values) || 1;
  const bw = (W - pad * 2) / values.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 20}`} width="100%" role="img">
      <line x1={pad} y1={H} x2={W - pad} y2={H} stroke="#c9d3de" />
      {values.map((v, i) => {
        const h = (v / max) * (H - 20);
        return <g key={i}><rect x={pad + i * bw + 2} y={H - h} width={Math.max(2, bw - 4)} height={h} fill={color} rx={2}><title>{`${labels[i]}: ${fmt(v)}`}</title></rect>
          {(values.length <= 12 || i % 3 === 0) && <text x={pad + i * bw + bw / 2} y={H + 14} textAnchor="middle">{labels[i]}</text>}</g>;
      })}
      <text x={pad} y={12}>max {fmt(max)}</text>
    </svg>
  );
}
function Line({ labels, values }: { labels: string[]; values: number[] }) {
  const W = 420, H = 180, pad = 28, max = Math.max(...values) * 1.1 || 1;
  const X = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, values.length - 1);
  const Y = (v: number) => H - (v / max) * (H - 20);
  return (
    <svg viewBox={`0 0 ${W} ${H + 20}`} width="100%" role="img">
      <line x1={pad} y1={H} x2={W - pad} y2={H} stroke="#c9d3de" />
      <line x1={pad} y1={Y(5)} x2={W - pad} y2={Y(5)} stroke="#c62828" strokeDasharray="4 3" /><text x={W - pad} y={Y(5) - 4} textAnchor="end">target 5 days</text>
      <polyline points={values.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} fill="none" stroke="#14304f" strokeWidth={2} />
      {values.map((v, i) => <circle key={i} cx={X(i)} cy={Y(v)} r={3} fill="#f2a541"><title>{`${labels[i]}: ${v} days`}</title></circle>)}
      <text x={pad} y={H + 14}>{labels[0]}</text><text x={W - pad} y={H + 14} textAnchor="end">{labels[labels.length - 1]}</text>
    </svg>
  );
}

export default function Dashboards() {
  const { log, showServerError } = useStore();
  const [range, setRange] = useState(6);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(() => dashboardSeries(6));
  const change = async (n: number) => {
    setRange(n); setLoading(true);
    try { const d = await simulate(() => dashboardSeries(n), { extraMs: 400 }); setData(d); log('dashboard-range', { months: n }); }
    catch (e) { showServerError(e); } finally { setLoading(false); }
  };
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const half = Math.floor(data.claims.length / 2);
  const trend = sum(data.claims.slice(half)) - sum(data.claims.slice(0, half));
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Connect' }, { label: 'Dashboards' }]} />
      <div className="content" style={{ position: 'relative' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Dealer dashboard</h1>
          <Field label="Date range" htmlFor="dash-range"><select id="dash-range" value={range} onChange={e => change(Number(e.target.value))}><option value={3}>Last 3 months</option><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option><option value={24}>Last 24 months</option></select></Field>
        </div>
        {loading && <div className="overlay-spin"><Spinner label="Refreshing…" /></div>}
        <div className="kpis" data-testid="kpis">
          <div className="kpi"><div className="l">Warranty claims</div><div className="v">{sum(data.claims)}</div><div className={`d small ${trend > 0 ? 'down' : 'up'}`}>{trend > 0 ? '▲' : '▼'} {Math.abs(trend)} vs previous half</div></div>
          <div className="kpi"><div className="l">Parts spend</div><div className="v">{money(sum(data.partsSpend))}</div></div>
          <div className="kpi"><div className="l">Avg claim turnaround</div><div className="v">{(sum(data.turnaround) / data.turnaround.length).toFixed(1)} days</div></div>
          <div className="kpi"><div className="l">First-time approval rate</div><div className="v">{78 + (range % 7)}%</div></div>
        </div>
        <div className="charts">
          <div className="chart"><h3>Claims by month</h3><Bars labels={data.labels} values={data.claims} fmt={n => String(n)} color="#2f6db3" /></div>
          <div className="chart"><h3>Parts spend</h3><Bars labels={data.labels} values={data.partsSpend} fmt={money} color="#c4572e" /></div>
          <div className="chart"><h3>Average claim turnaround (days)</h3><Line labels={data.labels} values={data.turnaround} /></div>
          <div className="chart"><h3>Data table</h3>
            <div style={{ maxHeight: 200, overflow: 'auto' }}><table className="grid small"><thead><tr><th>Month</th><th>Claims</th><th>Spend</th><th>Days</th></tr></thead>
              <tbody>{data.labels.map((l, i) => <tr key={l}><td>{l}</td><td>{data.claims[i]}</td><td>{money(data.partsSpend[i])}</td><td>{data.turnaround[i]}</td></tr>)}</tbody></table></div>
          </div>
        </div>
      </div>
    </>
  );
}
