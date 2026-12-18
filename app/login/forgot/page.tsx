'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Field, Notice } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function Forgot() {
  const [u, setU] = useState('');
  const [email, setEmail] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const { log } = useStore();
  return (
    <div className="login-wrap"><div className="login-card">
      <h1>Reset your password</h1>
      <p className="muted">Enter your username and the email address registered to your Dealer Hub account.</p>
      {err && <Notice kind="error">{err}</Notice>}
      <form onSubmit={e => { e.preventDefault(); if (!u.trim()) return setErr('Username is required.'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setErr('Enter a valid email address.'); log('password-reset-requested', { username: u }); router.push('/login?reset=1'); }}>
        <Field label="Username" htmlFor="fu" required><input id="fu" value={u} onChange={e => setU(e.target.value)} /></Field>
        <Field label="Email address" htmlFor="fe" required><input id="fe" type="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <div className="row"><button className="btn btn-primary">Send reset link</button><Link href="/login">Back to sign in</Link></div>
      </form>
    </div></div>
  );
}
