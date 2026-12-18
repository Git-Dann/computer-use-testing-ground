'use client';
import Link from 'next/link';
import { SCENARIOS, BREAKS } from '@/lib/scenarios';

const ROUTES: [string, string, string][] = [
  // [section, path, description]
  ['Auth', '/login', 'Sign-in form, test account list, remember-me, show/hide password'],
  ['Auth', '/login/mfa', 'Six-digit verification code (mfa.user, code 246810)'],
  ['Auth', '/login/forgot', 'Password reset request'],
  ['Auth', '/login/change-password', 'Forced password change (expired.pw)'],
  ['Auth', '/login/select-dealer', 'Dealer site picker (multi.site)'],
  ['Auth', '/logout', 'Signs out and redirects'],
  ['Home', '/', 'Section tiles, notifications tray, chassis status, alerts, quick links, connect'],
  ['Home', '/alerts/AL-1120', 'Alert detail'],
  ['Chassis', '/chassis/0912345', 'Chassis status — in warranty'],
  ['New Sales', '/new-sales', 'New Sales landing'],
  ['New Sales', '/new-sales/order', 'Product order configurator'],
  ['New Sales', '/new-sales/orders', 'Product orders list'],
  ['New Sales', '/new-sales/stock', 'Dealer stock'],
  ['Warranty', '/warranty', 'Warranty Admin landing'],
  ['Warranty', '/warranty/delivery-acceptance', 'Delivery acceptance list'],
  ['Warranty', '/warranty/delivery-acceptance/new', 'Delivery acceptance checksheet'],
  ['Warranty', '/warranty/handover', 'Handover list'],
  ['Warranty', '/warranty/handover/new', 'Handover information form'],
  ['Warranty', '/warranty/pdi', 'Pre-delivery inspections'],
  ['Warranty', '/warranty/pdi/new', 'PDI checklist'],
  ['Warranty', '/warranty/servicing', 'Service history & owner info'],
  ['Warranty', '/warranty/claims', 'Warranty claims list'],
  ['Warranty', '/warranty/claims/new', 'New claim wizard'],
  ['Parts', '/parts', 'Parts landing'],
  ['Parts', '/parts/enquiries', 'Parts enquiries'],
  ['Parts', '/parts/enquiries/new', 'New parts enquiry'],
  ['Parts', '/parts/ordering', 'Parts ordering (chassis/model/part no, filters, grid, basket, Area blueprint)'],
  ['Parts', '/parts/basket', 'Basket'],
  ['Parts', '/parts/checkout', 'Checkout'],
  ['Parts', '/parts/tracking', 'Parts order tracking'],
  ['Technical', '/technical', 'Technical landing'],
  ['Technical', '/technical/bulletins', 'Bulletins: filters, sort, pagination, read state'],
  ['Technical', '/technical/bulletins/TB-114', 'Bulletin detail (sunroof blind)'],
  ['Technical', '/technical/bulletins/TB-097', 'Bulletin detail requiring acknowledgement'],
  ['Technical', '/technical/documents', 'Document library (Year → Brand → Model)'],
  ['Technical', '/technical/documents?type=wiring', 'Wiring diagrams'],
  ['Technical', '/technical/blueprints', 'Interactive blueprints (zoom, pan, areas, compare)'],
  ['Technical', '/technical/videos', 'Training videos player'],
  ['Faults', '/faults', 'Fault list / tracking'],
  ['Faults', '/faults/report', 'Report a fault'],
  ['Connect', '/connect/contacts', 'Department directory + regional manager lookup'],
  ['Connect', '/connect/financial-documents', 'Statements/invoices/credit notes (finance role only)'],
  ['Connect', '/connect/academy', 'Courses, enrol/waitlist, certifications'],
  ['Connect', '/connect/academy/ACA-101', 'Assessment quiz'],
  ['Connect', '/connect/dashboards', 'KPIs and charts'],
  ['Connect', '/connect/help', 'FAQ + support ticket form'],
  ['Other', '/terms', 'Terms & Conditions with scroll-to-accept'],
  ['Other', '/does-not-exist', 'Not-found page'],
  ['Lab', '/lab', 'Scenario tabs, breakages, environment settings, quick sign-in, reset'],
  ['Lab', '/lab/tasks', 'Task catalogue + JSON export'],
  ['Lab', '/lab/state', 'Application state JSON'],
  ['Lab', '/lab/log', 'Event log'],
  ['Lab', '/lab/sitemap', 'This page'],
];

const EDGE_LINKS: [string, string][] = [
  ['/chassis/0900001', 'Outstanding safety recall'],
  ['/chassis/0900002', 'Warranty expired'],
  ['/chassis/0900003', 'Extended warranty'],
  ['/chassis/0900004', 'Warranty void'],
  ['/chassis/0900005', 'Reported stolen'],
  ['/chassis/0900006', 'In build (future model year)'],
  ['/chassis/0900007', 'Written off'],
  ['/chassis/0900008', 'Belongs to another dealer (access denied)'],
  ['/chassis/0900009', 'Triggers Server Error 404'],
  ['/chassis/0900010', 'Delivered to dealer, not yet sold'],
  ['/chassis/0900012', 'Service overdue'],
  ['/chassis/0900013', 'Owner name with accents/apostrophes'],
  ['/chassis/LGY2300', 'Legacy alphanumeric chassis'],
  ['/chassis/0955555', 'Ambiguous: same chassis on two brands'],
  ['/chassis/931041', 'Leading zero omitted (normalises to 0931041)'],
  ['/parts/ordering?mode=chassis&chassis=0955555', 'Parts ordering with ambiguous chassis'],
  ['/parts/ordering?mode=chassis&chassis=0931041', 'Parts ordering by chassis (Area blueprint available)'],
  ['/technical/blueprints?model=&view=plan', 'Blueprint with no model selected'],
  ['/technical/bulletins/TB-999', 'Unknown bulletin'],
  ['/connect/academy/ACA-999', 'Retired course with no assessment'],
];

const PARAMS: [string, string, string][] = [
  ['test', '1–10 or test-N', 'Apply a whole scenario (see table above).'],
  ['lab.breaks', 'comma list', 'Enable specific breakages; sets scenario to custom.'],
  ['lab.latency', 'ms', 'Base latency of simulated server calls.'],
  ['lab.jitter', 'ms', 'Random extra latency.'],
  ['lab.errors', '0–1', 'Probability of a Server Error modal per call.'],
  ['lab.timeout', 'minutes', 'Inactivity session timeout (0 = off).'],
  ['lab.chat', 'popup | bubble | off', 'Help chat widget mode.'],
  ['lab.cookies', '1 / 0', 'Cookie consent banner.'],
  ['lab.maintenance', '1 / 0', 'Maintenance banner above header.'],
  ['lab.layout', 'classic | compact', 'Fixed-width or fluid layout.'],
  ['lab.shuffle', '1 / 0', 'Shuffle Quick Links order.'],
  ['lab.slowimages', '1 / 0', 'Delay part images.'],
  ['lab.testids', '1 / 0', 'Outline elements with data-testid.'],
  ['lab.ribbon', '1 / 0', 'Show the TEST n ribbon.'],
];

export default function Sitemap() {
  return (
    <div data-testid="lab-sitemap">
      <h1>Sitemap &amp; deep links</h1>
      <h3>Scenarios</h3>
      <table className="grid small">
        <thead><tr><th>Test</th><th>Summary</th><th>Breaks</th><th>Link</th></tr></thead>
        <tbody>{SCENARIOS.map(s => { const n = s.id.replace('test-', ''); return (
          <tr key={s.id}><td className="nowrap"><strong>{s.name}</strong></td><td>{s.summary}</td><td>{s.breaks.join(', ') || '—'}</td><td className="nowrap"><Link href={`/login?test=${n}`}>/login?test={n}</Link></td></tr>); })}</tbody>
      </table>
      <h3>Breakage flags</h3>
      <table className="grid small">
        <thead><tr><th>Flag</th><th>Scope</th><th>Effect</th><th>Link</th></tr></thead>
        <tbody>{BREAKS.map(b => <tr key={b.id}><td><code>{b.id}</code></td><td>{b.scope}</td><td>{b.desc}</td><td className="nowrap"><Link href={`/login?lab.breaks=${b.id}`}>?lab.breaks={b.id}</Link></td></tr>)}</tbody>
      </table>
      <h3>Routes</h3>
      <table className="grid small">
        <thead><tr><th>Section</th><th>Path</th><th>What’s there</th></tr></thead>
        <tbody>{ROUTES.map(([s, p, d]) => <tr key={p}><td>{s}</td><td><Link href={p}>{p}</Link></td><td>{d}</td></tr>)}</tbody>
      </table>
      <h3>Edge-case deep links</h3>
      <table className="grid small">
        <thead><tr><th>URL</th><th>Edge case</th></tr></thead>
        <tbody>{EDGE_LINKS.map(([p, d]) => <tr key={p}><td><Link href={p}>{p}</Link></td><td>{d}</td></tr>)}</tbody>
      </table>
      <h3>URL parameters (work on any page)</h3>
      <table className="grid small">
        <thead><tr><th>Parameter</th><th>Values</th><th>Effect</th></tr></thead>
        <tbody>{PARAMS.map(([k, v, d]) => <tr key={k}><td><code>{k}</code></td><td>{v}</td><td>{d}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
