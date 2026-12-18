'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { USERS, userByName } from '@/lib/data/users';
import { simulate, writeLab, DEFAULT_LAB } from '@/lib/lab';
import { SCENARIOS, scenarioById, scenarioConfig, BREAKS } from '@/lib/scenarios';
import { BrandMark } from '@/components/Icons';
import { Field, Notice, Spinner } from '@/components/ui';

export default function LoginPage() {
  const { setState, log, getCol, setCol, state, lab } = useStore();
  const activeSc = scenarioById(lab.scenario);
  const router = useRouter();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [next, setNext] = useState('/');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('expired')) setMsg('Your session expired due to inactivity. Please sign in again.');
    if (q.get('loggedout')) setMsg('You have been signed out.');
    if (q.get('reset')) setMsg('If that username exists, a reset link has been sent to the registered email address.');
    if (q.get('changed')) setMsg('Password changed. Sign in with your new password.');
    setNext(q.get('next') || '/');
    const remembered = localStorage.getItem('wdh:remember');
    if (remembered) { setU(remembered); setRemember(true); }
  }, []);

  useEffect(() => { if (state.session?.stage === 'ok') router.replace(next); }, [state.session, router, next]);

  const failures: Record<string, number> = getCol('loginFailures', {});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!u.trim() || !p) { setErr('Enter your username and password.'); return; }
    setBusy(true);
    try {
      await simulate(() => null, { noFail: true });
      const user = userByName(u);
      const passwords: Record<string, string> = getCol('passwords', {});
      const expected = user ? passwords[user.username] ?? user.password : null;
      if (!user || expected !== p) {
        const n = (failures[u.toLowerCase()] ?? 0) + 1;
        setCol<Record<string, number>>('loginFailures', f => ({ ...f, [u.toLowerCase()]: n }), {});
        log('login-failed', { username: u, attempts: n });
        setErr(n >= 3 ? `Incorrect username or password. ${Math.max(0, 5 - n)} attempt(s) remaining before the account is locked.` : 'Incorrect username or password.');
        return;
      }
      if (user.locked || (failures[user.username] ?? 0) >= 5) {
        log('login-locked', { username: user.username });
        setErr('This account is locked. Contact your dealer principal or the Waymark dealer support desk on 01632 960500.');
        return;
      }
      if (remember) localStorage.setItem('wdh:remember', user.username); else localStorage.removeItem('wdh:remember');
      const changed: Record<string, boolean> = getCol('passwordChanged', {});
      const stage = user.mfa ? 'mfa' : user.passwordExpired && !changed[user.username] ? 'change-password' : user.dealers.length > 1 ? 'select-dealer' : 'ok';
      setState(s => ({ ...s, session: { username: user.username, dealer: user.dealers.length === 1 ? user.dealers[0] : null, stage, loginAt: Date.now(), lastActive: Date.now() } }));
      setCol<Record<string, number>>('loginFailures', f => ({ ...f, [user.username]: 0 }), {});
      log('login', { username: user.username, stage });
      if (stage === 'mfa') router.push('/login/mfa');
      else if (stage === 'change-password') router.push('/login/change-password');
      else if (stage === 'select-dealer') router.push('/login/select-dealer?next=' + encodeURIComponent(next));
      else router.push(next);
    } finally { setBusy(false); }
  }

  return (
    <div className="login-wrap wide">
      <section aria-label="Test scenario" data-testid="scenario-picker">
        <label htmlFor="scenario-select" className="small"><strong>Test scenario</strong></label>
        <div className="scenario-tabs" role="tablist">
          {SCENARIOS.map((sc, i) => (
            <button key={sc.id} role="tab" aria-selected={lab.scenario === sc.id} className={lab.scenario === sc.id ? 'on' : ''}
              onClick={() => { writeLab(scenarioConfig(sc, { ...DEFAULT_LAB, ribbon: lab.ribbon })); log('scenario-selected', { scenario: sc.id }); }}>Test {i + 1}</button>
          ))}
          <select id="scenario-select" aria-label="Test scenario" value={lab.scenario} onChange={e => { const sc = scenarioById(e.target.value); if (sc) writeLab(scenarioConfig(sc, { ...DEFAULT_LAB, ribbon: lab.ribbon })); }}>
            {SCENARIOS.map(sc => <option key={sc.id} value={sc.id}>{sc.name}</option>)}
            {lab.scenario === 'custom' && <option value="custom">Custom (from /lab)</option>}
          </select>
        </div>
        <div className="scenario-card">
          <strong>{activeSc ? activeSc.name : 'Custom scenario'}</strong> — {activeSc ? activeSc.summary : 'Configured on the Testing Lab page.'}
          {lab.breaks.length > 0 && <ul className="small" style={{ margin: '6px 0 0' }}>{lab.breaks.map(b => <li key={b}><code>{b}</code>: {BREAKS.find(x => x.id === b)?.desc}</li>)}</ul>}
          <div className="small muted" style={{ marginTop: 6 }}>Also selectable by URL: <code>/login?test=3</code>. Fine-grained controls: <Link href="/lab">/lab</Link></div>
        </div>
      </section>
      <div className="login-card" style={{ marginTop: 14 }}>
        <Link href="/login" className="brand-link"><BrandMark /><span className="brand-text"><span className="brand-name">WAYMARK</span><span className="brand-sub">Dealer Hub</span></span></Link>
        <h1>Dealer sign in</h1>
        {msg && <Notice kind="info">{msg}</Notice>}
        {err && <Notice kind="error">{err}</Notice>}
        <form onSubmit={submit} noValidate data-testid="login-form">
          <Field label="Username" htmlFor="username" required>
            <input id="username" name="username" autoComplete="username" value={u} onChange={e => setU(e.target.value)} />
          </Field>
          <Field label="Password" htmlFor="password" required>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input id="password" name="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" value={p} onChange={e => setP(e.target.value)} />
              <button type="button" className="btn btn-sm" onClick={() => setShowPw(s => !s)} aria-pressed={showPw}>{showPw ? 'Hide' : 'Show'}</button>
            </div>
          </Field>
          <label className="row small" style={{ marginBottom: 12 }}><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember my username</label>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? <Spinner inline label="Signing in" /> : null} Sign in</button>
            <Link href="/login/forgot" className="small">Forgotten your password?</Link>
          </div>
        </form>
      </div>
      <details className="accounts" open>
        <summary><strong>Test accounts</strong> (sandbox only — all data is fictional)</summary>
        <table>
          <thead><tr><th>Username</th><th>Password</th><th>Scenario</th></tr></thead>
          <tbody>{USERS.map(x => <tr key={x.username}><td><code>{x.username}</code></td><td><code>{x.password}</code></td><td>{x.note}</td></tr>)}</tbody>
        </table>
        <p>Testing controls: <Link href="/lab">/lab</Link> · Task catalogue: <Link href="/lab/tasks">/lab/tasks</Link></p>
      </details>
    </div>
  );
}
