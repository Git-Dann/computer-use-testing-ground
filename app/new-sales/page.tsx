'use client';
import Link from 'next/link';
import { IconCaravan, IconClipboard, IconTruck, IconDoc, IconGauge } from '@/components/Icons';

const TILES = [
  { label: 'Place a product order', href: '/new-sales/order', I: IconCaravan },
  { label: 'Track my product orders', href: '/new-sales/orders', I: IconClipboard },
  { label: 'Browse factory stock', href: '/new-sales/stock', I: IconTruck },
  { label: 'Download price lists', href: '/new-sales/price-lists', I: IconDoc },
];
export default function SalesHome() {
  return (
    <>
      <div className="sales-tiles" data-testid="sales-tiles">
        {TILES.map(t => (
          <Link key={t.href} href={t.href} className="sales-tile"><span>{t.label}</span><span className="section-badge" style={{ width: 88, height: 88, borderRadius: 20, background: '#3b7d4f' }}><t.I size={50} /></span></Link>
        ))}
      </div>
      <div className="content"><p className="muted"><IconGauge size={14} /> Model year 2027 order bank is open. See <Link href="/new-sales/order-bank">Order Bank</Link> for your remaining allocation.</p></div>
    </>
  );
}
