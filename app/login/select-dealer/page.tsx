'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { dealerByCode } from '@/lib/data/catalog';
import { Notice } from '@/components/ui';
import Link from 'next/link';

export default function SelectDealer() {
  const { state, setState, user, log } = useStore();
  const router = useRouter();
  const [sel, setSel] = useState(state.session?.dealer ?? '');
  const [err, setErr] = useState('');
  if (!state.session || !user) return <div className="login-wrap"><Notice kind="warn">Sign in first. <Link href="/login">Sign in</Link></Notice></div>;
  return (
    <div className="login-wrap"><div className="login-card">
      <h1>Choose a dealer site</h1>
      <p className="muted">Your account is linked to {user.dealers.length} sites. Orders, claims and notifications are shown for the selected site only.</p>
      {err && <Notice kind="error">{err}</Notice>}
      <form onSubmit={e => {
        e.preventDefault();
        if (!sel) return setErr('Select a dealer site to continue.');
        setState(s => ({ ...s, session: s.session && { ...s.session, dealer: sel, stage: 'ok' } }));
        log('dealer-selected', { dealer: sel });
        const next = new URLSearchParams(window.location.search).get('next') || '/';
        router.push(next);
      }}>
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend className="sr-only">Dealer site</legend>
          {user.dealers.map(c => { const d = dealerByCode(c)!; return (
            <label key={c} className="row" style={{ padding: '8px 0', borderBottom: '1px solid #eee' }}>
              <input type="radio" name="dealer" value={c} checked={sel === c} onChange={() => setSel(c)} />
              <span><strong>{d.code}</strong> – {d.name}<br /><span className="small muted">{d.town}, {d.postcode}</span></span>
            </label>); })}
        </fieldset>
        <div className="row" style={{ marginTop: 12 }}><button className="btn btn-primary">Continue</button></div>
      </form>
    </div></div>
  );
}
