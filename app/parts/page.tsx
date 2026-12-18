'use client';
import Link from 'next/link';
import { Breadcrumb } from '@/components/ui';
import PartsNav from './_components/PartsNav';

const Illus = ({ kind }: { kind: 'enquiry' | 'order' | 'track' | 'basket' }) => (
  <svg width="120" height="90" viewBox="0 0 120 90" aria-hidden>
    <rect x="4" y="70" width="112" height="8" rx="4" fill="#dbe6f1" />
    {kind === 'enquiry' && <><rect x="30" y="12" width="56" height="44" rx="8" fill="#5d84ad" /><path d="M44 56l-6 12 16-12" fill="#5d84ad" /><text x="58" y="44" textAnchor="middle" fontSize="28" fill="#fff" fontWeight="700">?</text></>}
    {kind === 'order' && <><rect x="26" y="26" width="58" height="40" rx="4" fill="#c4572e" /><path d="M26 38h58M55 26v40" stroke="#fff" strokeWidth="3" /><circle cx="92" cy="22" r="10" fill="#f2a541" /><path d="M88 22h8M92 18v8" stroke="#14304f" strokeWidth="2.5" /></>}
    {kind === 'track' && <><rect x="14" y="30" width="54" height="32" rx="3" fill="#14304f" /><path d="M68 40h18l12 12v10H68z" fill="#1f4672" /><circle cx="32" cy="66" r="7" fill="#333" /><circle cx="84" cy="66" r="7" fill="#333" /><path d="M22 46h30" stroke="#f2a541" strokeWidth="4" /></>}
    {kind === 'basket' && <><path d="M24 34h72l-8 32H32z" fill="#f2a541" /><path d="M42 34l18-20 18 20" stroke="#14304f" strokeWidth="4" fill="none" /></>}
  </svg>
);

export default function PartsHome() {
  const tiles = [
    { href: '/parts/enquiries/new', label: 'Raise a parts enquiry', k: 'enquiry' as const },
    { href: '/parts/ordering', label: 'Order parts by chassis, model or part number', k: 'order' as const },
    { href: '/parts/basket', label: 'Review basket & checkout', k: 'basket' as const },
    { href: '/parts/tracking', label: 'Track parts orders', k: 'track' as const },
  ];
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts' }]} />
      <PartsNav />
      <div className="parts-tiles" data-testid="parts-tiles">
        {tiles.map(t => <Link key={t.href} href={t.href} className="parts-tile"><span>{t.label}</span><Illus kind={t.k} /></Link>)}
      </div>
    </>
  );
}
