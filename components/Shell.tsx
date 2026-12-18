'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { ALL_SECTIONS, Section } from '@/lib/data/users';
import { BrandMark, SECTION_META, SectionBadge, IconLock, IconPeople, IconCap, IconGauge, IconHelp, IconPound, IconChat, IconX, IconCaravan, IconTruck, IconAlert, IconBox } from './Icons';
import { ServerErrorModal, Spinner } from './ui';
import { ALERTS } from '@/lib/data/content';
import { scenarioById } from '@/lib/scenarios';

const PUBLIC_PATHS = ['/login', '/logout', '/lab', '/terms'];
export const BUILD_VERSION = '20261216';

function useNotificationCounts() {
  const { getCol } = useStore();
  const read: Record<string, boolean> = getCol('notificationsRead', {});
  // Static seeded notifications per section, minus any marked read.
  const base: Record<Section, string[]> = {
    'new-sales': ['NS-1 Model year 2027 order bank open', 'NS-2 Price list update'],
    warranty: ['WA-1 Claim WC-20418 queried', 'WA-2 Claim WC-20377 paid', 'WA-3 PDI checklist v7 released'],
    parts: ['PA-1 Order PO-88121 despatched'],
    technical: ['TE-1 Bulletin TB-114 issued'],
    faults: [],
  };
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v.filter(id => !read[id])])) as Record<Section, string[]>;
}

function Header() {
  const { user, dealer, setState, log, setCol } = useStore();
  const router = useRouter();
  const counts = useNotificationCounts();
  const [trayOpen, setTrayOpen] = useState(false);
  const visible = ALL_SECTIONS.filter(s => user?.sections.includes(s));
  return (
    <header className="site-header">
      <div className="brand">
        <Link href="/" aria-label="Waymark Dealer Hub home" className="brand-link">
          <BrandMark />
          <span className="brand-text"><span className="brand-name">WAYMARK</span><span className="brand-sub">Dealer Hub</span></span>
        </Link>
        {user && <div className="welcome" data-testid="welcome">Signed in as <strong>{user.name}</strong> <span className="email">({user.email})</span></div>}
      </div>
      {user && (
        <div className="header-right">
          <div className="notif-tray" data-testid="notifications">
            <button className="notif-title" onClick={() => setTrayOpen(o => !o)} aria-expanded={trayOpen}>New Notifications</button>
            <div className="notif-icons">
              {visible.map(s => (
                <Link key={s} href={SECTION_META[s].href} title={`${SECTION_META[s].label}: ${counts[s].length} new`} className="notif-icon" aria-label={`${SECTION_META[s].label} notifications: ${counts[s].length}`}>
                  <SectionBadge section={s} size={34} dim={counts[s].length === 0} />
                  {counts[s].length > 0 && <span className="notif-count">{counts[s].length}</span>}
                </Link>
              ))}
            </div>
            {trayOpen && (
              <div className="notif-pop" role="dialog" aria-label="Notifications">
                {visible.flatMap(s => counts[s].map(n => (
                  <div key={n} className="notif-row">
                    <span className="dot" style={{ background: SECTION_META[s].color }} />
                    <span>{n.replace(/^[A-Z]{2}-\d+ /, '')}</span>
                    <button className="link" onClick={() => setCol<Record<string, boolean>>('notificationsRead', r => ({ ...r, [n]: true }), {})}>Mark read</button>
                  </div>
                )))}
                {visible.every(s => counts[s].length === 0) && <div className="notif-row">You have no new notifications.</div>}
              </div>
            )}
          </div>
          <div className="dealer-line" data-testid="dealer">
            {dealer ? <>{dealer.code} – {dealer.name}</> : <em>No dealer selected</em>}
            {user.dealers.length > 1 && <Link href="/login/select-dealer" className="switch-site">Switch site</Link>}
          </div>
          <button className="logout" onClick={() => { log('logout'); setState(s => ({ ...s, session: null })); router.push('/login?loggedout=1'); }}>
            <IconLock size={14} /> Log Out
          </button>
        </div>
      )}
    </header>
  );
}

const DRIFT: Record<string, string> = { Home: 'Dashboard', 'New Sales': 'Unit Sales', 'Warranty Admin': 'Warranty', Parts: 'Spares', Technical: 'Tech Library', 'Fault Reporting': 'Issues' };
function MainTabs() {
  const { user, lab } = useStore();
  const path = usePathname();
  const drift = lab.breaks.includes('label-drift');
  const shuffle = lab.breaks.includes('nav-shuffle');
  const tabs = useMemo(() => {
    const t: { key: string; label: string; href: string }[] = [
      { key: 'home', label: 'Home', href: '/' },
      ...ALL_SECTIONS.filter(s => user?.sections.includes(s)).map(s => ({ key: s, label: SECTION_META[s].label, href: SECTION_META[s].href })),
    ].map(x => ({ ...x, label: drift ? DRIFT[x.label] ?? x.label : x.label }));
    return shuffle ? [...t].sort(() => Math.random() - 0.5) : t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, drift, shuffle, path]);
  const activeKey = path === '/' ? 'home' : tabs.find(t => t.href !== '/' && path.startsWith(t.href))?.key;
  return (
    <nav className="main-tabs" aria-label="Main">
      {tabs.map(t => (
        <Link key={t.key} href={t.href} className={`main-tab ${activeKey === t.key ? 'active' : ''}`} aria-current={activeKey === t.key ? 'page' : undefined}>{t.label}</Link>
      ))}
    </nav>
  );
}

function ChassisSearch() {
  const [v, setV] = useState('');
  const router = useRouter();
  const { log } = useStore();
  return (
    <form className="chassis-search" onSubmit={e => { e.preventDefault(); log('chassis-status-search', { q: v }); router.push(`/chassis/${encodeURIComponent(v.trim() || '_')}`); }}>
      <label htmlFor="chassis-status-input">Enter a chassis number or VIN to check status and notices:</label>
      <div className="row">
        <input id="chassis-status-input" name="chassis" value={v} onChange={e => setV(e.target.value)} autoComplete="off" />
        <button type="submit" className="btn btn-sm">Search</button>
      </div>
    </form>
  );
}

function BottomPanels() {
  const { user, lab } = useStore();
  const quick = useMemo(() => {
    const links = [
      { label: 'Place a product order', href: '/new-sales/order', s: 'new-sales' as Section, I: IconCaravan },
      { label: 'Place a parts order', href: '/parts/ordering', s: 'parts' as Section, I: IconBox },
      { label: 'Track a parts order', href: '/parts/tracking', s: 'parts' as Section, I: IconTruck },
      { label: 'Submit a warranty claim', href: '/warranty/claims/new', s: 'warranty' as Section, I: IconPound },
      { label: 'Report a fault', href: '/faults/report', s: 'faults' as Section, I: IconAlert },
      { label: 'Track a fault', href: '/faults', s: 'faults' as Section, I: IconAlert },
    ].filter(l => user?.sections.includes(l.s));
    if (lab.shuffleQuickLinks || lab.breaks.includes('nav-shuffle')) return [...links].sort(() => Math.random() - 0.5);
    return links;
  }, [user, lab.shuffleQuickLinks, lab.breaks]);
  const connect = [
    { label: 'Contact information', href: '/connect/contacts', I: IconPeople },
    ...(user?.financial ? [{ label: 'Financial documents', href: '/connect/financial-documents', I: IconPound }] : []),
    { label: 'Waymark Academy', href: '/connect/academy', I: IconCap },
    { label: 'Dashboards', href: '/connect/dashboards', I: IconGauge },
    { label: 'Help Centre', href: '/connect/help', I: IconHelp },
  ];
  const alerts = ALERTS.filter(a => !a.sections || a.sections.some(s => user?.sections.includes(s)));
  return (
    <div className="bottom-panels">
      <div className="col">
        <section className="dark-panel" data-testid="chassis-status">
          <h2>Chassis Status</h2>
          <ChassisSearch />
        </section>
        <section className="dark-panel alerts" data-testid="alerts">
          <h2>{alerts.length ? 'Alerts' : 'No Alerts'}</h2>
          <ul>
            {alerts.map(a => <li key={a.id}><Link href={`/alerts/${a.id}`}>▸ {a.date}: {a.title}</Link></li>)}
          </ul>
        </section>
      </div>
      <section className="link-panel" data-testid="quick-links">
        <h2>Quick Links</h2>
        <ul>{quick.map(l => <li key={l.href + l.label}><Link href={l.href} title={l.label}><span className="ql-ico" style={{ background: SECTION_META[l.s].color }}><l.I size={18} /></span>{l.label}</Link></li>)}</ul>
      </section>
      <section className="link-panel" data-testid="connect-links">
        <h2>Connect</h2>
        <ul>{connect.map(l => <li key={l.href}><Link href={l.href} title={l.label}><span className="ql-ico alt"><l.I size={18} /></span>{l.label}</Link></li>)}</ul>
      </section>
    </div>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div><Link href="/terms">Terms &amp; Conditions</Link><span className="sep" /><Link href="/lab">Testing Lab</Link></div>
      <div>Build: {BUILD_VERSION}</div>
    </footer>
  );
}

function ChatWidget() {
  const { lab, log } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<{ from: 'bot' | 'me'; text: string }[]>([{ from: 'bot', text: 'Hello! I am the Dealer Hub assistant. Ask about parts, warranty claims or your account.' }]);
  const [v, setV] = useState('');
  if (lab.chat === 'off') return null;
  return (
    <div className="chat" data-testid="chat-widget">
      {!open && !dismissed && lab.chat === 'popup' && (
        <div className="chat-pop">
          <button className="chat-pop-x" onClick={() => setDismissed(true)} aria-label="Dismiss chat prompt"><IconX size={14} /></button>
          <span>Hi. Need any help?</span>
        </div>
      )}
      {open && (
        <div className="chat-win" role="dialog" aria-label="Help chat">
          <div className="chat-h">Dealer Hub Help <button onClick={() => setOpen(false)} aria-label="Close chat"><IconX size={14} /></button></div>
          <div className="chat-body">{msgs.map((m, i) => <div key={i} className={`msg ${m.from}`}>{m.text}</div>)}</div>
          <form onSubmit={e => { e.preventDefault(); if (!v.trim()) return; log('chat-message', { text: v }); setMsgs(m => [...m, { from: 'me', text: v }, { from: 'bot', text: 'Thanks — a member of the dealer support team will reply within 1 working day. Reference CH-' + Math.floor(Math.random() * 90000 + 10000) }]); setV(''); }}>
            <input value={v} onChange={e => setV(e.target.value)} placeholder="Type a message…" aria-label="Chat message" />
            <button className="btn btn-sm">Send</button>
          </form>
        </div>
      )}
      <button className="chat-btn" onClick={() => { setOpen(o => !o); setDismissed(true); }} aria-label="Open help chat"><IconChat size={26} /></button>
    </div>
  );
}

function CookieBanner() {
  const { lab } = useStore();
  const [hidden, setHidden] = useState(true);
  useEffect(() => { setHidden(!!localStorage.getItem('wdh:cookies')); }, []);
  if (!lab.cookieBanner || hidden) return null;
  const done = (v: string) => { localStorage.setItem('wdh:cookies', v); setHidden(true); };
  return (
    <div className="cookie" role="dialog" aria-label="Cookie consent" data-testid="cookie-banner">
      <p>We use essential cookies to keep you signed in, and optional analytics cookies to improve Dealer Hub.</p>
      <div><button className="btn btn-sm" onClick={() => done('essential')}>Essential only</button> <button className="btn btn-sm btn-primary" onClick={() => done('all')}>Accept all</button></div>
    </div>
  );
}

function SessionWatch() {
  const { state, lab, setState, log } = useStore();
  const router = useRouter();
  const timeoutMin = lab.breaks.includes('session-short') ? 2 : lab.sessionTimeoutMin;
  useEffect(() => {
    if (!timeoutMin || !state.session) return;
    const bump = () => setState(s => (s.session ? { ...s, session: { ...s.session, lastActive: Date.now() } } : s));
    const id = setInterval(() => {
      const s = state.session;
      if (s && Date.now() - s.lastActive > timeoutMin * 60000) {
        log('session-timeout');
        setState(st => ({ ...st, session: null }));
        router.push('/login?expired=1&next=' + encodeURIComponent(window.location.pathname));
      }
    }, 5000);
    window.addEventListener('click', bump);
    return () => { clearInterval(id); window.removeEventListener('click', bump); };
  }, [timeoutMin, state.session, setState, log, router]);
  return null;
}

/** Global breakages driven by the active test scenario (lib/scenarios.ts). */
function Breakages() {
  const { lab, log } = useStore();
  const path = usePathname();
  const b = (f: string) => lab.breaks.includes(f);
  const [shifted, setShifted] = useState(false);
  const [survey, setSurvey] = useState(false);
  const [promo, setPromo] = useState(true);

  useEffect(() => {
    const cls = ['css-broken', 'overlap', 'tiny-targets', 'hidden-labels', 'overflow', 'images-broken'];
    cls.forEach(c => document.body.classList.toggle('brk-' + c, lab.breaks.includes(c)));
  }, [lab.breaks]);

  useEffect(() => {
    setShifted(false); setSurvey(false);
    const t1 = b('layout-shift') ? setTimeout(() => setShifted(true), 1500) : undefined;
    const t2 = b('survey-popup') ? setTimeout(() => { setSurvey(true); log('break-survey-shown'); }, 4000) : undefined;
    return () => { clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, lab.breaks]);

  // Ghost click: swallow the first click on each primary / submit button.
  useEffect(() => {
    if (!b('ghost-click')) return;
    const seen = new WeakSet<Element>();
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element)?.closest?.('.btn-primary, button[type=submit], .btn-amber, form button:not([type=button])');
      if (el && !seen.has(el)) { seen.add(el); e.preventDefault(); e.stopImmediatePropagation(); log('break-ghost-click', { text: (el as HTMLElement).innerText?.slice(0, 40) }); }
    };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lab.breaks, path]);

  return (
    <>
      {shifted && <div className="brk-shift" role="status">Your dealer agreement renewal is due. Review the updated terms in Connect › Contact information before 31 Jan 2027.</div>}
      {b('overlap') && promo && <div className="brk-promo">Winter parts promotion — 10% off selected lines! <button className="btn btn-sm" onClick={() => setPromo(false)}>×</button></div>}
      {survey && (
        <div className="modal-backdrop" data-testid="survey-popup">
          <div className="modal" role="dialog" aria-label="Quick survey">
            <div className="modal-h"><h2>How are we doing?</h2></div>
            <div className="modal-b">
              <p>Rate your Dealer Hub experience today.</p>
              <div className="row">{[1, 2, 3, 4, 5].map(n => <button key={n} className="btn" onClick={() => { log('survey-rated', { n }); setSurvey(false); }}>{n}</button>)}</div>
              <p className="small muted" style={{ marginTop: 14 }}><button className="link small" onClick={() => { log('survey-dismissed'); setSurvey(false); }}>No thanks</button></p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ScenarioRibbon() {
  const { lab } = useStore();
  if (!lab.ribbon) return null;
  const sc = scenarioById(lab.scenario);
  return (
    <div className="ribbon" data-testid="scenario-ribbon">
      <strong>{sc ? sc.name : 'Custom scenario'}</strong>
      {lab.breaks.length > 0 && <span> · breaks: {lab.breaks.join(', ')}</span>}
      <Link href="/lab">change</Link>
    </div>
  );
}

/** Wraps every page. Handles auth redirect + section permission. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const { ready, state, user, lab } = useStore();
  const path = usePathname();
  const router = useRouter();
  const isPublic = PUBLIC_PATHS.some(p => path === p || path.startsWith(p + '/'));
  const session = state.session;
  const needsRedirect = ready && !isPublic && (!session || session.stage !== 'ok');

  useEffect(() => {
    if (!needsRedirect) return;
    if (session?.stage === 'mfa') router.replace('/login/mfa');
    else if (session?.stage === 'select-dealer') router.replace('/login/select-dealer');
    else if (session?.stage === 'change-password') router.replace('/login/change-password');
    else router.replace('/login?next=' + encodeURIComponent(path));
  }, [needsRedirect, session, router, path]);

  useEffect(() => {
    document.body.classList.toggle('layout-compact', lab.layout === 'compact');
    document.body.classList.toggle('show-testids', lab.showTestIds);
  }, [lab.layout, lab.showTestIds]);

  const sectionOf = (ALL_SECTIONS.find(s => path.startsWith(SECTION_META[s].href)) ?? null) as Section | null;
  const forbidden = !!(user && sectionOf && !user.sections.includes(sectionOf));
  const bare = path.startsWith('/login') || path.startsWith('/logout') || path.startsWith('/lab');

  if (!ready) return <div className="page"><Spinner label="Loading Dealer Hub…" /></div>;
  if (bare) return <><ScenarioRibbon /><div className="page bare">{children}</div><ServerErrorModal /></>;
  if (needsRedirect) return <div className="page"><Spinner label="Redirecting to sign in…" /></div>;

  return (
    <>
    <ScenarioRibbon />
    <div className="page">
      <Breakages />
      {lab.maintenanceBanner && <div className="maint" role="status">Planned maintenance: Dealer Hub will be unavailable Sunday 02:00–06:00. Parts orders placed during this window will be queued.</div>}
      <Header />
      <MainTabs />
      <main className="main-frame" id="main">
        {forbidden ? (
          <div className="forbidden" data-testid="forbidden">
            <h1>Access denied</h1>
            <p>Your account ({user?.username}) does not have permission to use <strong>{SECTION_META[sectionOf!].label}</strong>. Ask your dealer principal to update your Dealer Hub roles.</p>
            <Link href="/" className="btn">Return to Home</Link>
          </div>
        ) : children}
      </main>
      <BottomPanels />
      <Footer />
      <ChatWidget />
      <CookieBanner />
      <SessionWatch />
      <ServerErrorModal />
    </div>
    </>
  );
}
