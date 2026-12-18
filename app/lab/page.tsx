'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { DEFAULT_LAB, LabConfig, writeLab } from '@/lib/lab';
import { SCENARIOS, BREAKS, scenarioById, scenarioConfig } from '@/lib/scenarios';
import { USERS } from '@/lib/data/users';
import { Field, Notice } from '@/components/ui';

export default function LabPanel() {
  const { lab, setState, resetAll, log } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState<string>(lab.scenario === 'custom' ? 'custom' : lab.scenario || 'test-1');
  const [msg, setMsg] = useState<string | null>(null);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(x => (x === m ? null : x)), 3000); };
  const update = (patch: Partial<LabConfig>) => writeLab({ ...lab, ...patch });
  const groups = useMemo(() => {
    const g: Record<string, typeof BREAKS> = {};
    BREAKS.forEach(b => { (g[b.scope] ||= []).push(b); });
    return g;
  }, []);
  const sc = scenarioById(tab);

  const apply = (id: string) => {
    const s = scenarioById(id);
    if (!s) return;
    writeLab({ ...scenarioConfig(s, DEFAULT_LAB), ribbon: lab.ribbon });
    log('lab-scenario', { scenario: id });
    flash(`${s.name} applied. Open the portal to test it.`);
  };
  const toggleBreak = (id: string, on: boolean) => {
    const breaks = on ? [...new Set([...lab.breaks, id])] : lab.breaks.filter(b => b !== id);
    writeLab({ ...lab, breaks, scenario: 'custom' });
    setTab('custom');
  };
  const signIn = (username: string) => {
    const u = USERS.find(x => x.username === username)!;
    const stage = u.mfa ? 'mfa' : u.passwordExpired ? 'change-password' : u.dealers.length > 1 ? 'select-dealer' : 'ok';
    if (u.locked) { flash(`${u.username} is locked — sign-in is refused. Try it from the login page to see the error.`); return; }
    setState(s => ({ ...s, session: { username: u.username, dealer: u.dealers.length === 1 ? u.dealers[0] : null, stage, loginAt: Date.now(), lastActive: Date.now() } }));
    log('lab-signin', { username: u.username, stage });
    router.push(stage === 'mfa' ? '/login/mfa' : stage === 'change-password' ? '/login/change-password' : stage === 'select-dealer' ? '/login/select-dealer' : '/');
  };

  return (
    <div data-testid="lab-panel">
      <h1>Testing Lab</h1>
      <p className="muted">Pick a test scenario, or build a custom one from individual breakages. Settings are saved in this browser and apply across the portal. Any portal URL also accepts <code>?test=N</code> (e.g. <code>/parts/ordering?test=3</code>) or <code>?lab.breaks=a,b</code>.</p>
      {msg && <Notice kind="success">{msg}</Notice>}

      <h3>Scenarios</h3>
      <div className="sc-tabs" role="tablist">
        {SCENARIOS.map((s, i) => (
          <button key={s.id} role="tab" aria-selected={tab === s.id} className={`${tab === s.id ? 'on' : ''} ${lab.scenario === s.id ? 'active-cfg' : ''}`} onClick={() => setTab(s.id)} title={s.name}>Test {i + 1}</button>
        ))}
        <button role="tab" aria-selected={tab === 'custom'} className={`${tab === 'custom' ? 'on' : ''} ${lab.scenario === 'custom' ? 'active-cfg' : ''}`} onClick={() => setTab('custom')}>Custom</button>
      </div>
      <div className="sc-card" data-testid="scenario-card">
        {sc ? (
          <>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ color: 'var(--navy)' }}>{sc.name}</h2>
              {lab.scenario === sc.id ? <span className="chip ok">Active</span> : <button className="btn btn-primary" onClick={() => apply(sc.id)}>Apply {sc.name.split(' · ')[0]}</button>}
            </div>
            <p>{sc.summary}</p>
            <div>Breaks: {sc.breaks.length ? sc.breaks.map(b => <span key={b} className="chip" title={BREAKS.find(x => x.id === b)?.desc}>{b}</span>) : <span className="chip ok">none</span>}</div>
            <p className="small muted">Config: latency {sc.config.latencyMs ?? DEFAULT_LAB.latencyMs} ms ± {sc.config.jitterMs ?? DEFAULT_LAB.jitterMs} · error rate {Math.round((sc.config.errorRate ?? 0) * 100)}% · chat {sc.config.chat ?? DEFAULT_LAB.chat} · cookies {String(sc.config.cookieBanner ?? DEFAULT_LAB.cookieBanner)} · session timeout {sc.config.sessionTimeoutMin || 'off'}</p>
            <p className="small">Direct link: <Link href={`/login?test=${sc.id.replace('test-', '')}`}>/login?test={sc.id.replace('test-', '')}</Link></p>
          </>
        ) : (
          <>
            <h2 style={{ color: 'var(--navy)' }}>Custom</h2>
            <p>Tick individual breakages below. Changing any tick switches the lab to the custom scenario.</p>
            <div>Active breaks: {lab.breaks.length ? lab.breaks.map(b => <span key={b} className="chip">{b}</span>) : <span className="chip ok">none</span>}</div>
            {lab.breaks.length > 0 && <p className="small">Share: <code>/login?lab.breaks={lab.breaks.join(',')}</code></p>}
          </>
        )}
      </div>

      <h3>Breakages</h3>
      <div className="break-groups" data-testid="breaks">
        {Object.entries(groups).map(([scope, list]) => (
          <div className="break-group" key={scope}>
            <h4>{scope}</h4>
            {list.map(b => (
              <label key={b.id}><input type="checkbox" checked={lab.breaks.includes(b.id)} onChange={e => toggleBreak(b.id, e.target.checked)} /><span><code>{b.id}</code><br /><span className="small muted">{b.desc}</span></span></label>
            ))}
          </div>
        ))}
      </div>

      <h3 style={{ marginTop: 18 }}>Environment settings</h3>
      <div className="cfg-grid">
        <Field label={`Latency (${lab.latencyMs} ms)`} htmlFor="c-lat"><input id="c-lat" type="range" min={0} max={6000} step={50} value={lab.latencyMs} onChange={e => update({ latencyMs: Number(e.target.value) })} /></Field>
        <Field label={`Jitter (${lab.jitterMs} ms)`} htmlFor="c-jit"><input id="c-jit" type="range" min={0} max={4000} step={50} value={lab.jitterMs} onChange={e => update({ jitterMs: Number(e.target.value) })} /></Field>
        <Field label={`Server error rate (${Math.round(lab.errorRate * 100)}%)`} htmlFor="c-err"><input id="c-err" type="range" min={0} max={1} step={0.05} value={lab.errorRate} onChange={e => update({ errorRate: Number(e.target.value) })} /></Field>
        <Field label="Chat widget" htmlFor="c-chat"><select id="c-chat" value={lab.chat} onChange={e => update({ chat: e.target.value as LabConfig['chat'] })}><option value="popup">Popup ("Need any help?")</option><option value="bubble">Bubble only</option><option value="off">Off</option></select></Field>
        <Field label="Layout" htmlFor="c-lay"><select id="c-lay" value={lab.layout} onChange={e => update({ layout: e.target.value as LabConfig['layout'] })}><option value="classic">Classic (fixed 1000px)</option><option value="compact">Compact (fluid)</option></select></Field>
        <Field label="Session timeout (minutes, 0 = never)" htmlFor="c-to"><input id="c-to" type="number" min={0} max={240} value={lab.sessionTimeoutMin} onChange={e => update({ sessionTimeoutMin: Math.max(0, Number(e.target.value) || 0) })} /></Field>
        <label className="row"><input type="checkbox" checked={lab.cookieBanner} onChange={e => update({ cookieBanner: e.target.checked })} /> Cookie banner</label>
        <label className="row"><input type="checkbox" checked={lab.maintenanceBanner} onChange={e => update({ maintenanceBanner: e.target.checked })} /> Maintenance banner</label>
        <label className="row"><input type="checkbox" checked={lab.shuffleQuickLinks} onChange={e => update({ shuffleQuickLinks: e.target.checked })} /> Shuffle quick links</label>
        <label className="row"><input type="checkbox" checked={lab.slowImages} onChange={e => update({ slowImages: e.target.checked })} /> Slow images</label>
        <label className="row"><input type="checkbox" checked={lab.showTestIds} onChange={e => update({ showTestIds: e.target.checked })} /> Outline data-testid elements</label>
        <label className="row"><input type="checkbox" checked={lab.ribbon} onChange={e => update({ ribbon: e.target.checked })} /> Show “TEST n” ribbon on portal pages</label>
      </div>

      <h3 style={{ marginTop: 18 }}>Quick sign-in</h3>
      <div className="row">
        {USERS.map(u => <button key={u.username} className="btn btn-sm" onClick={() => signIn(u.username)} title={u.note}>Sign in as {u.username}</button>)}
        <button className="btn btn-sm" onClick={() => { setState(s => ({ ...s, session: null })); flash('Signed out.'); }}>Sign out</button>
      </div>

      <h3 style={{ marginTop: 18 }}>Data</h3>
      <div className="row">
        <button className="btn btn-danger" onClick={() => { if (!confirm('Reset all portal data (basket, orders, claims, forms, log) and sign out?')) return; resetAll(); localStorage.removeItem('wdh:cookies'); flash('All data reset to the seeded state.'); }}>Reset all data</button>
        <button className="btn" onClick={() => { localStorage.removeItem('wdh:cookies'); flash('Cookie consent cleared — the banner will show again.'); }}>Clear cookie consent</button>
        <button className="btn" onClick={() => { writeLab({ ...DEFAULT_LAB }); setTab('test-1'); flash('Lab settings restored to defaults.'); }}>Restore default lab settings</button>
      </div>
    </div>
  );
}
