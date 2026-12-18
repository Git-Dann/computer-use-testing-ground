'use client';
import '../connect/connect.css';
import { useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Notice } from '@/components/ui';
import { useCol, useStore } from '@/lib/store';

const SECTIONS = [
  ['1. About these terms', 'These terms govern access to Waymark Dealer Hub, a fictional portal operated for testing purposes by the fictional Waymark Leisure Group. Nothing in this sandbox relates to any real company, vehicle or person.'],
  ['2. Accounts', 'Each user must have their own account. Sharing credentials is prohibited. Accounts are locked after five failed sign-in attempts.'],
  ['3. Prices', 'Parts prices shown are indicative on the day they are displayed and are confirmed only when an order is acknowledged. Items marked POA require a quotation.'],
  ['4. Warranty claims', 'Claims must be submitted within 30 days of repair with supporting evidence. Claims over £500 require prior authorisation. Claims on vehicles with void warranty are rejected.'],
  ['5. Hazardous goods', 'Gas regulators and some consumables are classed as hazardous and may only be shipped by approved courier.'],
  ['6. Returns', 'Returns require a Returns Merchandise Authorisation (RMA). Electrical items cannot be returned once fitted. A restocking fee of 15% may apply.'],
  ['7. Data protection', 'Customer data entered for handover and servicing is processed only to administer warranty. Use example data only in this sandbox.'],
  ['8. Availability', 'The portal may be unavailable during planned maintenance. Orders placed during maintenance windows are queued.'],
  ['9. Acceptable use', 'Automated access is permitted in this sandbox for testing computer-use agents. Do not attempt to access other dealers’ data.'],
  ['10. Changes', 'We may update these terms. Continued use after an update means you accept the revised terms.'],
];

export default function Terms() {
  const { state, log } = useStore();
  const [accepted, setAccepted] = useCol<Record<string, string>>('termsAccepted', {});
  const who = state.session?.username ?? 'anonymous';
  const [tick, setTick] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [err, setErr] = useState('');
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Terms & Conditions' }]} />
      <div className="content">
        <h1>Terms &amp; Conditions</h1>
        <p className="muted">Version 2026.4 · effective 01 Dec 2026. Scroll to the end to enable acceptance.</p>
        <div className="terms-body" data-testid="terms-body" onScroll={e => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) setScrolled(true); }}>
          {SECTIONS.map(([h, p]) => <section key={h}><h3>{h}</h3><p>{p}</p><p>{p}</p></section>)}
          <p><strong>End of terms.</strong></p>
        </div>
        {accepted[who] ? <Notice kind="success">Accepted by {who} on {new Date(accepted[who]).toLocaleString('en-GB')}.</Notice> : (
          <form onSubmit={e => { e.preventDefault(); if (!tick) { setErr('Tick the box to accept the terms.'); return; } setAccepted(a => ({ ...a, [who]: new Date().toISOString() })); log('terms-accepted', { who }); }} style={{ marginTop: 10 }}>
            {err && <Notice kind="error">{err}</Notice>}
            <label className="row"><input type="checkbox" disabled={!scrolled} checked={tick} onChange={e => { setTick(e.target.checked); setErr(''); }} /> I accept the Terms &amp; Conditions {!scrolled && <span className="small muted">(scroll to the end first)</span>}</label>
            <button className="btn btn-primary" style={{ marginTop: 8 }}>Save acceptance</button>
          </form>
        )}
        <p><Link href="/">Return to Home</Link></p>
      </div>
    </>
  );
}
