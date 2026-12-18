'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { MFA_CODE } from '@/lib/data/users';
import { Field, Notice } from '@/components/ui';

export default function Mfa() {
  const { state, setState, log, user } = useStore();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [resent, setResent] = useState(false);
  if (!state.session || state.session.stage !== 'mfa') return <div className="login-wrap"><Notice kind="warn">No sign-in in progress. <Link href="/login">Start again</Link>.</Notice></div>;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(c)) { setErr('Enter the 6-digit code.'); return; }
    if (c !== MFA_CODE) {
      const t = tries + 1; setTries(t); log('mfa-failed', { attempt: t });
      if (t >= 3) { setState(s => ({ ...s, session: null })); router.push('/login?expired=1'); return; }
      setErr(`That code is incorrect. ${3 - t} attempt(s) left.`); return;
    }
    const multi = (user?.dealers.length ?? 0) > 1;
    setState(s => ({ ...s, session: s.session && { ...s.session, stage: multi ? 'select-dealer' : 'ok' } }));
    log('mfa-ok');
    router.push(multi ? '/login/select-dealer' : '/');
  };
  return (
    <div className="login-wrap"><div className="login-card">
      <h1>Verify it’s you</h1>
      <p>We sent a 6-digit code to the authenticator registered to <strong>{user?.email.replace(/^(.).*(@.*)$/, '$1•••$2')}</strong>.</p>
      {resent && <Notice kind="success">A new code has been sent. (Sandbox code: {MFA_CODE})</Notice>}
      {err && <Notice kind="error">{err}</Notice>}
      <form onSubmit={submit}>
        <Field label="Verification code" htmlFor="otp" required hint="6 digits, no spaces">
          <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={e => setCode(e.target.value)} />
        </Field>
        <div className="row"><button className="btn btn-primary">Verify</button><button type="button" className="link" onClick={() => setResent(true)}>Resend code</button><Link href="/login" onClick={() => setState(s => ({ ...s, session: null }))}>Cancel</Link></div>
      </form>
    </div></div>
  );
}
