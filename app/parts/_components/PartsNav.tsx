'use client';
import { SubNav } from '@/components/ui';

export default function PartsNav({ active }: { active?: 'Parts Enquiries' | 'Parts Ordering' | 'Parts Order Tracking' }) {
  return (
    <SubNav active={active} items={[
      { label: 'Parts Enquiries', children: [
        { label: 'View enquiries', href: '/parts/enquiries' },
        { label: 'New parts enquiry', href: '/parts/enquiries/new' },
      ] },
      { label: 'Parts Ordering', children: [
        { label: 'Order by chassis / model', href: '/parts/ordering?mode=chassis' },
        { label: 'Order by part number', href: '/parts/ordering?mode=part' },
        { label: 'Basket', href: '/parts/basket' },
        { label: 'Checkout', href: '/parts/checkout' },
      ] },
      { label: 'Parts Order Tracking', href: '/parts/tracking' },
    ]} />
  );
}
