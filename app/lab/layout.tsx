'use client';
import './lab.css';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from '@/lib/store';

export default function LabLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { state, lab } = useStore();
  const links = [['/lab', 'Control panel'], ['/lab/tasks', 'Tasks'], ['/lab/state', 'State'], ['/lab/log', 'Event log'], ['/lab/sitemap', 'Sitemap']];
  return (
    <div className="lab">
      <nav className="lab-nav" aria-label="Lab">
        <span className="brand-sm">Dealer Hub · Testing Lab</span>
        {links.map(([h, l]) => <Link key={h} href={h} className={path === h ? 'on' : ''}>{l}</Link>)}
        <span style={{ flex: 1 }} />
        <span className="small muted">Scenario: <strong>{lab.scenario}</strong> · {state.session ? <>Signed in as <strong>{state.session.username}</strong></> : 'Signed out'}</span>
        <Link href={state.session ? '/' : '/login'} style={{ background: 'var(--amber)', color: 'var(--navy)' }}>Open portal →</Link>
      </nav>
      {children}
    </div>
  );
}
