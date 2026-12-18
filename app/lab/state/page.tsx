'use client';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';

declare global { interface Window { __DEALER_HUB_STATE__?: unknown; __DEALER_HUB_LAB__?: unknown } }

export default function StatePage() {
  const { state, lab } = useStore();
  const [copied, setCopied] = useState(false);
  useEffect(() => { window.__DEALER_HUB_STATE__ = state; window.__DEALER_HUB_LAB__ = lab; }, [state, lab]);
  const json = JSON.stringify({ lab, ...state }, null, 2);
  return (
    <div data-testid="lab-state">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>Application state</h1>
        <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(json); } catch {} setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied ✓' : 'Copy JSON'}</button>
      </div>
      <p className="muted small">Also available to scripts as <code>window.__DEALER_HUB_STATE__</code> and <code>window.__DEALER_HUB_LAB__</code> on this page, or <code>JSON.parse(localStorage[&apos;wdh:state:v1&apos;])</code> on any page.</p>
      <pre className="json" id="state-json">{json}</pre>
    </div>
  );
}
