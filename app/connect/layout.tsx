'use client';
import './connect.css';
import { usePathname } from 'next/navigation';
import { SubNav } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function ConnectLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { user } = useStore();
  const items = [
    { label: 'Contacts', href: '/connect/contacts' },
    ...(user?.financial ? [{ label: 'Financial documents', href: '/connect/financial-documents' }] : []),
    { label: 'Academy', href: '/connect/academy' },
    { label: 'Dashboards', href: '/connect/dashboards' },
    { label: 'Help Centre', href: '/connect/help' },
  ];
  const active = items.find(i => path.startsWith(i.href))?.label;
  return <><SubNav items={items} active={active} />{children}</>;
}
