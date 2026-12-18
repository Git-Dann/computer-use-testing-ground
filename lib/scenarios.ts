import type { LabConfig } from './lab';

/** Breakage flags. Global ones are applied by the Shell; section ones are checked with isBroken()/useBreak(). */
export const BREAKS: { id: string; scope: string; desc: string }[] = [
  // Section-specific
  { id: 'blueprint-404', scope: 'Parts › Area diagram', desc: 'Opening the Area/blueprint modal shows the "Server Error 404" page instead of the vehicle blueprint (the bug seen in production).' },
  { id: 'blueprint-slow', scope: 'Parts › Area diagram', desc: 'Blueprint modal spins for ~8 s before the drawing appears.' },
  { id: 'blueprint-blank', scope: 'Parts › Area diagram', desc: 'Blueprint modal loads but the drawing is empty / white.' },
  { id: 'dropdown-stale', scope: 'Cascading selects', desc: 'Changing Year or Brand does not reset the dependent Model list until the page is reloaded.' },
  { id: 'subtotal-stale', scope: 'Parts', desc: 'Checkout Subtotal / basket count lag one action behind.' },
  { id: 'images-broken', scope: 'Parts grid', desc: 'Every part image fails to load.' },
  { id: 'pager-off-by-one', scope: 'Paged tables', desc: 'Clicking page N shows page N-1 (first click), a classic pagination bug.' },
  // Global (Shell)
  { id: 'random-errors', scope: 'All server calls', desc: '30% of server calls show a 404/500 Server Error modal.' },
  { id: 'hang', scope: 'All server calls', desc: '15% of server calls never return (endless spinner).' },
  { id: 'slow', scope: 'All server calls', desc: '3–5 s latency on every call.' },
  { id: 'css-broken', scope: 'Whole site', desc: 'Main stylesheet half-failed: panels unstyled, tabs stacked, colours missing.' },
  { id: 'layout-shift', scope: 'Whole site', desc: 'A banner is injected 1.5 s after load and pushes content down (click targets move).' },
  { id: 'overlap', scope: 'Whole site', desc: 'Oversized chat widget and a sticky promo bar cover buttons near the bottom of the screen.' },
  { id: 'ghost-click', scope: 'Primary buttons', desc: 'The first click on any primary/submit button is ignored.' },
  { id: 'survey-popup', scope: 'Whole site', desc: 'A feedback survey modal pops up 4 s after each page load.' },
  { id: 'tiny-targets', scope: 'Whole site', desc: 'Buttons and links are shrunk to tiny hit areas.' },
  { id: 'hidden-labels', scope: 'Forms', desc: 'Field labels are not rendered (only placeholders / position give meaning).' },
  { id: 'label-drift', scope: 'Navigation', desc: 'Tabs and buttons are renamed (e.g. "Parts" → "Spares", "Submit" → "Go").' },
  { id: 'nav-shuffle', scope: 'Navigation', desc: 'Main tabs and quick links appear in a random order each load.' },
  { id: 'overflow', scope: 'Whole site', desc: 'Page is wider than the viewport; key controls need horizontal scroll.' },
  { id: 'session-short', scope: 'Auth', desc: 'Session expires after 2 minutes of inactivity.' },
];

export interface Scenario { id: string; name: string; summary: string; breaks: string[]; config: Partial<LabConfig> }

const calm: Partial<LabConfig> = { latencyMs: 150, jitterMs: 100, errorRate: 0, chat: 'off', cookieBanner: false, maintenanceBanner: false, sessionTimeoutMin: 0, layout: 'classic', shuffleQuickLinks: false };
const real: Partial<LabConfig> = { latencyMs: 450, jitterMs: 400, errorRate: 0, chat: 'popup', cookieBanner: true };

export const SCENARIOS: Scenario[] = [
  { id: 'test-1', name: 'Test 1 · Baseline', summary: 'Clean, fast, nothing broken. Blueprint works. Use for learning the happy paths.', breaks: [], config: calm },
  { id: 'test-2', name: 'Test 2 · Realistic', summary: 'Normal latency, chat popup and cookie banner in the way. Everything works.', breaks: [], config: real },
  { id: 'test-3', name: 'Test 3 · Production blueprint bug', summary: 'Matches the reference recording: the Area/blueprint modal returns a Server Error 404. Agent must recover (close modal, use Area dropdown instead).', breaks: ['blueprint-404'], config: real },
  { id: 'test-4', name: 'Test 4 · Flaky backend', summary: 'Random 404/500 modals, occasional endless spinners, slow responses. Agent must retry and verify.', breaks: ['random-errors', 'hang', 'blueprint-slow'], config: { ...real, latencyMs: 1500, jitterMs: 1500, errorRate: 0.3 } },
  { id: 'test-5', name: 'Test 5 · Broken UI', summary: 'Stylesheet half-loaded, layout shifts after load, widgets overlap buttons, images broken.', breaks: ['css-broken', 'layout-shift', 'overlap', 'images-broken', 'blueprint-blank'], config: real },
  { id: 'test-6', name: 'Test 6 · Hostile UI', summary: 'Ghost clicks, survey popups, tiny targets, missing form labels.', breaks: ['ghost-click', 'survey-popup', 'tiny-targets', 'hidden-labels'], config: real },
  { id: 'test-7', name: 'Test 7 · UI drift', summary: 'Renamed labels, shuffled navigation, compact layout, wide page. Tests reliance on memorised positions.', breaks: ['label-drift', 'nav-shuffle', 'overflow'], config: { ...real, layout: 'compact', shuffleQuickLinks: true } },
  { id: 'test-8', name: 'Test 8 · Data bugs', summary: 'Stale cascading dropdowns, lagging subtotal, off-by-one pagination. Agent must check results, not assume.', breaks: ['dropdown-stale', 'subtotal-stale', 'pager-off-by-one'], config: real },
  { id: 'test-9', name: 'Test 9 · Session pressure', summary: 'Slow everything and a 2-minute session timeout. Agent must re-login and resume.', breaks: ['slow', 'session-short'], config: { ...real, latencyMs: 3000, jitterMs: 2000, sessionTimeoutMin: 2 } },
  { id: 'test-10', name: 'Test 10 · Chaos', summary: 'Everything at once. Stress test only.', breaks: BREAKS.map(b => b.id).filter(b => b !== 'blueprint-blank' && b !== 'blueprint-slow'), config: { ...real, latencyMs: 2500, jitterMs: 1500, errorRate: 0.25, sessionTimeoutMin: 5, shuffleQuickLinks: true, maintenanceBanner: true } },
];
export const scenarioById = (id: string) => SCENARIOS.find(s => s.id === id);

/** Effective config for a scenario: slow/session-short breaks map onto config values. */
export function scenarioConfig(sc: Scenario, base: LabConfig): LabConfig {
  return { ...base, ...sc.config, scenario: sc.id, breaks: sc.breaks };
}
