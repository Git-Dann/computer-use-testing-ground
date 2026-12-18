'use client';
import './faults.css';
import { usePathname } from 'next/navigation';
import { SubNav } from '@/components/ui';

export default function FaultsLayout({ children }: { children: React.ReactNode }) {
  const p = usePathname();
  const active = p.startsWith('/faults/report') ? 'Report a Fault' : p.startsWith('/faults/known-issues') ? 'Known Issues' : 'Track Faults';
  return (
    <>
      <SubNav active={active} items={[
        { label: 'Report a Fault', href: '/faults/report' },
        { label: 'Track Faults', href: '/faults' },
        { label: 'Known Issues', href: '/faults/known-issues' },
      ]} />
      {children}
    </>
  );
}
