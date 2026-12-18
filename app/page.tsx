'use client';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { ALL_SECTIONS } from '@/lib/data/users';
import { SECTION_META, SectionBadge } from '@/components/Icons';

export default function Home() {
  const { user } = useStore();
  return (
    <div className="tiles" data-testid="home-tiles">
      {ALL_SECTIONS.map(s => {
        const allowed = user?.sections.includes(s);
        return (
          <Link key={s} href={SECTION_META[s].href} className={`tile ${allowed ? '' : 'locked'}`} aria-disabled={!allowed} tabIndex={allowed ? 0 : -1} title={allowed ? SECTION_META[s].label : `${SECTION_META[s].label} (no access)`}>
            <span>{SECTION_META[s].label}</span>
            <SectionBadge section={s} size={104} />
          </Link>
        );
      })}
    </div>
  );
}
