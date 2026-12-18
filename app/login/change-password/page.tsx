'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field, Notice } from '@/components/ui';
import { useStore } from '@/lib/store';

const rules = [
  { t: 'At least 12 characters', f: (s: string) => s.length >= 12 },
  { t: 'An uppercase letter', f: (s: string) => /[A-Z]/.test(s) },
  { t: 'A lowercase letter', f: (s: string) => /[a-z]/.test(s) },
  { t: 'A number', f: (s: string) => /\d/.test(s) },
  { t: 'A symbol', f: (s: string) => /[^A-Za-z0-9]/.test(s) },
];

export default function ChangePassword() {
  const { state, setState, setCol, log, user } = useStore();
  const router = useRouter();
  const [cur, setCur] = useState(''); const [a, setA] = useState(''); const [b, setB] = useState('');
  const [err, setErr] = useState<string | null>(null);
  if (!state.session) return <div className="login-wrap"><Notice kind="warn">Sign in first.</Notice></div>;
  return (
    <div className="login-wrap"><div className="login-card">
      <h1>Your password has expired</h1>
      <p className="muted">Choose a new password to continue.</p>
      {err && <Notice kind="error">{err}</Notice>}
      <form onSubmit={e => {
        e.preventDefault();
        if (cur !== user?.password) return setErr('Current password is incorrect.');
        if (!rules.every(r => r.f(a))) return setErr('New password does not meet the requirements.');
        if (a === cur) return setErr('New password must be different from your current password.');
        if (a !== b) return setErr('The new passwords do not match.');
        setCol<Record<string, boolean>>('passwordChanged', x => ({ ...x, [state.session!.username]: true }), {});
        setCol<Record<string, string>>('passwords', x => ({ ...x, [state.session!.username]: a }), {});
        log('password-changed');
        setState(s => ({ ...s, session: null }));
        router.push('/login?changed=1');
      }}>
        <Field label="Current password" htmlFor="cp" required><input id="cp" type="password" value={cur} onChange={e => setCur(e.target.value)} /></Field>
        <Field label="New password" htmlFor="np" required><input id="np" type="password" value={a} onChange={e => setA(e.target.value)} /></Field>
        <ul className="small">{rules.map(r => <li key={r.t} style={{ color: r.f(a) ? 'var(--ok)' : 'var(--muted)' }}>{r.f(a) ? '✓' : '○'} {r.t}</li>)}</ul>
        <Field label="Confirm new password" htmlFor="np2" required><input id="np2" type="password" value={b} onChange={e => setB(e.target.value)} /></Field>
        <button className="btn btn-primary">Change password</button>
      </form>
    </div></div>
  );
}
