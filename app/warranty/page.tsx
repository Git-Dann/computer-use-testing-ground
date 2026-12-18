'use client';
import Link from 'next/link';
import { useClaims } from './_components/hooks';

// Simple original line illustrations.
const Ill = {
  checksheet: <svg viewBox="0 0 120 110" aria-hidden><rect x="30" y="8" width="60" height="90" rx="4" fill="#fff" stroke="#14304f" strokeWidth="3" /><rect x="48" y="3" width="24" height="10" rx="3" fill="#5d84ad" />{[28, 44, 60, 76].map(y => <g key={y}><path d={`M38 ${y}l4 4 7-8`} stroke="#3b7d4f" strokeWidth="3" fill="none" /><path d={`M55 ${y}h26`} stroke="#9aa9b8" strokeWidth="3" /></g>)}<path d="M92 40l10-10 6 6-10 10-8 2z" fill="#f2a541" /></svg>,
  handover: <svg viewBox="0 0 120 110" aria-hidden><circle cx="34" cy="22" r="11" fill="#5d84ad" /><circle cx="86" cy="22" r="11" fill="#8fb8de" /><path d="M20 100V52a14 14 0 0 1 28 0v48M72 100V52a14 14 0 0 1 28 0v48" fill="#dbe6f1" stroke="#14304f" strokeWidth="3" /><path d="M46 62h28" stroke="#14304f" strokeWidth="6" strokeLinecap="round" /><rect x="54" y="54" width="12" height="7" rx="2" fill="#f2a541" /></svg>,
  pdi: <svg viewBox="0 0 120 110" aria-hidden><circle cx="40" cy="20" r="11" fill="#5d84ad" /><path d="M26 102V50a14 14 0 0 1 28 0v52" fill="#dbe6f1" stroke="#14304f" strokeWidth="3" /><rect x="60" y="36" width="44" height="56" rx="3" fill="#fff" stroke="#14304f" strokeWidth="3" />{[50, 62, 74].map(y => <path key={y} d={`M67 ${y}h30`} stroke="#9aa9b8" strokeWidth="3" />)}<path d="M50 58l14 2" stroke="#14304f" strokeWidth="5" strokeLinecap="round" /></svg>,
  service: <svg viewBox="0 0 120 110" aria-hidden><path d="M10 80V40a8 8 0 0 1 8-8h60a22 22 0 0 1 22 22v26z" fill="#dbe6f1" stroke="#14304f" strokeWidth="3" /><rect x="22" y="44" width="22" height="16" rx="2" fill="#fff" stroke="#14304f" strokeWidth="2" /><circle cx="40" cy="84" r="9" fill="#14304f" /><path d="M78 92l26-26m-4-8a8 8 0 1 0 8 8" stroke="#f2a541" strokeWidth="6" strokeLinecap="round" fill="none" /></svg>,
  claim: <svg viewBox="0 0 120 110" aria-hidden><path d="M60 8l40 14v28c0 26-18 44-40 52C38 94 20 76 20 50V22z" fill="#dbe6f1" stroke="#14304f" strokeWidth="3" /><path d="M66 36a10 10 0 0 0-17 7v24M44 54h18M44 72h28" stroke="#2f6db3" strokeWidth="5" strokeLinecap="round" fill="none" /></svg>,
};

const TILES = [
  { href: '/warranty/delivery-acceptance/new', label: 'Submit a Delivery Acceptance checksheet', ill: Ill.checksheet, id: 'tile-da' },
  { href: '/warranty/handover/new', label: 'Submit Handover Information', ill: Ill.handover, id: 'tile-handover' },
  { href: '/warranty/pdi/new', label: 'Submit a Pre Delivery Inspection checklist', ill: Ill.pdi, id: 'tile-pdi' },
  { href: '/warranty/servicing', label: 'Enter service history & owner information', ill: Ill.service, id: 'tile-servicing' },
  { href: '/warranty/claims/new', label: 'Make a warranty claim', ill: Ill.claim, id: 'tile-claim' },
];

export default function WarrantyHome() {
  const { claims } = useClaims();
  const q = claims.filter(c => c.status === 'Queried').length;
  const d = claims.filter(c => c.status === 'Draft').length;
  return (
    <>
      <div className="w-tiles">
        {TILES.map(t => <Link key={t.href} href={t.href} className="w-tile" data-testid={t.id}><span>{t.label}</span>{t.ill}</Link>)}
      </div>
      <div className="content row" style={{ gap: 18 }}>
        <Link href="/warranty/claims?status=Queried" data-testid="queried-count"><strong>{q}</strong> queried claim{q === 1 ? '' : 's'} need a response</Link>
        <Link href="/warranty/claims?status=Draft"><strong>{d}</strong> draft claim{d === 1 ? '' : 's'}</Link>
        <Link href="/warranty/credit-notes">Credit notes</Link>
      </div>
    </>
  );
}
