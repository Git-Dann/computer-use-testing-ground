'use client';
import Link from 'next/link';
import { IconBook, IconDoc, IconCaravan, IconChat } from '@/components/Icons';
import { BULLETINS } from '@/lib/data/technical';
import { useCol } from '@/lib/store';

export default function TechnicalHome() {
  const [read] = useCol<Record<string, boolean>>('bulletinsRead', {});
  const unread = BULLETINS.filter(b => !read[b.id]).length;
  const tiles = [
    { href: '/technical/bulletins', label: 'Read technical bulletins', I: IconBook, sub: `${unread} unread` },
    { href: '/technical/documents', label: 'Download handbooks & diagrams', I: IconDoc, sub: 'By year, brand and model' },
    { href: '/technical/blueprints', label: 'View vehicle blueprints', I: IconCaravan, sub: 'Interactive area drawings' },
    { href: '/technical/videos', label: 'Watch training videos', I: IconChat, sub: '8 videos' },
  ];
  return (
    <div className="tiles four" data-testid="technical-tiles">
      {tiles.map(t => (
        <Link key={t.href} href={t.href} className="tile">
          <span>{t.label}</span>
          <span className="section-badge" style={{ width: 90, height: 90, background: '#6a4c9c', borderRadius: 20 }}><t.I size={52} /></span>
          <span className="small muted">{t.sub}</span>
        </Link>
      ))}
    </div>
  );
}
