'use client';
import './warranty.css';
import { usePathname } from 'next/navigation';
import { SubNav } from '@/components/ui';

const ITEMS = [
  { label: 'Delivery Acceptance', children: [{ label: 'Submit checksheet', href: '/warranty/delivery-acceptance/new' }, { label: 'View submitted', href: '/warranty/delivery-acceptance' }] },
  { label: 'Handover', children: [{ label: 'Submit handover', href: '/warranty/handover/new' }, { label: 'View handovers', href: '/warranty/handover' }] },
  { label: 'Pre Delivery Inspection', children: [{ label: 'Submit PDI checklist', href: '/warranty/pdi/new' }, { label: 'View PDIs', href: '/warranty/pdi' }] },
  { label: 'Servicing', href: '/warranty/servicing' },
  { label: 'Warranty Claims', children: [
    { label: 'New claim', href: '/warranty/claims/new' }, { label: 'All claims', href: '/warranty/claims' },
    { label: 'Drafts', href: '/warranty/claims?status=Draft' }, { label: 'Queried claims', href: '/warranty/claims?status=Queried' },
    { label: 'Credit notes', href: '/warranty/credit-notes' }] },
  { label: 'Labour times', href: '/warranty/labour-times' },
];

export default function WarrantyLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const active =
    path.startsWith('/warranty/delivery-acceptance') ? 'Delivery Acceptance' :
    path.startsWith('/warranty/handover') ? 'Handover' :
    path.startsWith('/warranty/pdi') ? 'Pre Delivery Inspection' :
    path.startsWith('/warranty/servicing') ? 'Servicing' :
    path.startsWith('/warranty/claims') || path.startsWith('/warranty/credit-notes') ? 'Warranty Claims' :
    path.startsWith('/warranty/labour-times') ? 'Labour times' : undefined;
  return (
    <div data-testid="warranty-section">
      <SubNav items={ITEMS} active={active} />
      {children}
    </div>
  );
}
