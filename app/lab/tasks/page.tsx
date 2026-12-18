'use client';
import { useMemo, useState } from 'react';
import { useStore } from '@/lib/store';
import { ALL_TASKS, LabTask } from '@/lib/tasks';
import { SCENARIOS, BREAKS } from '@/lib/scenarios';
import { USERS } from '@/lib/data/users';
import { Field } from '@/components/ui';
import { downloadBlob } from '../../technical/download';

const withTest = (url: string, test: string) => {
  if (!test) return url;
  const n = test.replace('test-', '');
  return url + (url.includes('?') ? '&' : '?') + 'test=' + n;
};

export default function Tasks() {
  const { state } = useStore();
  const [section, setSection] = useState('');
  const [diff, setDiff] = useState('');
  const [account, setAccount] = useState('');
  const [q, setQ] = useState('');
  const [scenario, setScenario] = useState('');
  const sections = [...new Set(ALL_TASKS.map(t => t.section))];
  const rows = ALL_TASKS.filter(t => (!section || t.section === section) && (!diff || t.difficulty === diff) && (!account || t.account === account) &&
    (!q || (t.id + t.title + t.prompt).toLowerCase().includes(q.toLowerCase())));
  const grouped = useMemo(() => {
    const g: Record<string, LabTask[]> = {};
    rows.forEach(t => (g[t.section] ||= []).push(t));
    return g;
  }, [rows]);
  const status = (t: LabTask) => {
    if (!t.check) return 'na';
    try { return t.check(state) ? 'pass' : 'fail'; } catch { return 'fail'; }
  };
  const passed = ALL_TASKS.filter(t => status(t) === 'pass').length;

  const exportJson = () => {
    const data = {
      generated: new Date().toISOString(),
      app: 'Waymark Dealer Hub testing ground (fictional)',
      accounts: USERS.map(({ username, password, note, sections, readOnly, mfa, locked, passwordExpired, dealers }) => ({ username, password, note, sections, readOnly: !!readOnly, mfa: !!mfa, locked: !!locked, passwordExpired: !!passwordExpired, dealers })),
      scenarios: SCENARIOS.map(s => ({ ...s, url: `/login?test=${s.id.replace('test-', '')}` })),
      breaks: BREAKS,
      tasks: ALL_TASKS.map(({ check, ...t }) => ({ ...t, machineCheck: !!check, startUrlsByScenario: Object.fromEntries(SCENARIOS.map(s => [s.id, withTest(t.startUrl, s.id)])) })),
      stateEndpoint: '/lab/state (window.__DEALER_HUB_STATE__)',
    };
    downloadBlob('dealer-hub-tasks.json', JSON.stringify(data, null, 2), 'application/json');
  };

  return (
    <div data-testid="lab-tasks">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>Task catalogue</h1>
        <div className="row"><span className="small muted">{ALL_TASKS.length} tasks · {passed} passing in this browser</span><button className="btn btn-primary" onClick={exportJson}>Export JSON</button></div>
      </div>
      <p className="muted">Each task is a natural-language instruction for a computer-use agent. Live badge: <span className="badge pass">PASS</span> / <span className="badge fail">FAIL</span> evaluated against this browser’s state, <span className="badge na">—</span> = needs human/visual check. Choose a scenario to launch tasks under a specific test.</p>
      <div className="row" style={{ alignItems: 'flex-end', marginBottom: 12, background: '#fff', padding: 10, border: '1px solid var(--line)', borderRadius: 6 }}>
        <Field label="Launch under scenario" htmlFor="t-sc"><select id="t-sc" value={scenario} onChange={e => setScenario(e.target.value)}><option value="">Current lab settings</option>{SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Section" htmlFor="t-sec"><select id="t-sec" value={section} onChange={e => setSection(e.target.value)}><option value="">All</option>{sections.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Difficulty" htmlFor="t-diff"><select id="t-diff" value={diff} onChange={e => setDiff(e.target.value)}><option value="">All</option><option>easy</option><option>medium</option><option>hard</option></select></Field>
        <Field label="Account" htmlFor="t-acc"><select id="t-acc" value={account} onChange={e => setAccount(e.target.value)}><option value="">All</option>{USERS.map(u => <option key={u.username}>{u.username}</option>)}</select></Field>
        <Field label="Search" htmlFor="t-q"><input id="t-q" type="search" value={q} onChange={e => setQ(e.target.value)} /></Field>
      </div>
      {Object.entries(grouped).map(([sec, list]) => (
        <section key={sec}>
          <h3 style={{ textTransform: 'capitalize' }}>{sec} ({list.length})</h3>
          {list.map(t => {
            const st = status(t);
            return (
              <div className="task" key={t.id} data-task-id={t.id}>
                <div className="task-h">
                  <strong>{t.id} · {t.title}</strong>
                  <span className="row"><span className="small muted">{t.difficulty} · {t.account}</span><span className={`badge ${st}`}>{st === 'pass' ? 'PASS' : st === 'fail' ? 'FAIL' : '—'}</span></span>
                </div>
                <p style={{ margin: '6px 0' }}>“{t.prompt}”</p>
                <div className="small">Start: <a href={withTest(t.startUrl, scenario)} target="_blank" rel="noreferrer">{withTest(t.startUrl, scenario)}</a>
                  {' · '}Per scenario: {SCENARIOS.map((s, i) => <a key={s.id} href={withTest(t.startUrl, s.id)} target="_blank" rel="noreferrer" style={{ marginRight: 4 }} title={s.name}>T{i + 1}</a>)}</div>
                <div className="small">Success: {t.success}</div>
                {t.edgeCases.length > 0 && <div className="small muted">Edge cases: {t.edgeCases.join(' · ')}</div>}
              </div>
            );
          })}
        </section>
      ))}
      {rows.length === 0 && <p className="muted">No tasks match.</p>}
    </div>
  );
}
