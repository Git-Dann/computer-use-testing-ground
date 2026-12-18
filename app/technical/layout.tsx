'use client';
import './technical.css';
import { usePathname } from 'next/navigation';
import { SubNav } from '@/components/ui';

export default function TechnicalLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const active = path.startsWith('/technical/bulletins') ? 'Bulletins' : path.startsWith('/technical/documents') ? 'Documents' : path.startsWith('/technical/blueprints') ? 'Blueprints' : path.startsWith('/technical/videos') ? 'Training videos' : undefined;
  return (
    <>
      <SubNav active={active} items={[
        { label: 'Bulletins', href: '/technical/bulletins' },
        { label: 'Documents', children: [
          { label: 'Owner handbooks', href: '/technical/documents?type=handbooks' },
          { label: 'Service schedules', href: '/technical/documents?type=service' },
          { label: 'Wiring diagrams', href: '/technical/documents?type=wiring' },
          { label: 'Gas & water schematics', href: '/technical/documents?type=schematics' },
        ] },
        { label: 'Blueprints', href: '/technical/blueprints' },
        { label: 'Training videos', href: '/technical/videos' },
      ]} />
      {children}
    </>
  );
}
