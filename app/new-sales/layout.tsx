'use client';
import './sales.css';
import { usePathname } from 'next/navigation';
import { SubNav } from '@/components/ui';

export default function SalesLayout({ children }: { children: React.ReactNode }) {
  const p = usePathname();
  const active = p.startsWith('/new-sales/order') ? 'Product Ordering' : p.startsWith('/new-sales/stock') || p.startsWith('/new-sales/demonstrators') ? 'Stock' : p.startsWith('/new-sales/price-lists') ? 'Price Lists' : p.startsWith('/new-sales/order-bank') ? 'Order Bank' : undefined;
  return (
    <>
      <SubNav active={p.startsWith('/new-sales/order-bank') ? 'Order Bank' : active} items={[
        { label: 'Product Ordering', children: [{ label: 'Place a product order', href: '/new-sales/order' }, { label: 'My orders', href: '/new-sales/orders' }] },
        { label: 'Stock', children: [{ label: 'Factory stock', href: '/new-sales/stock' }, { label: 'Demonstrators', href: '/new-sales/demonstrators' }] },
        { label: 'Price Lists', href: '/new-sales/price-lists' },
        { label: 'Order Bank', href: '/new-sales/order-bank' },
      ]} />
      {children}
    </>
  );
}
