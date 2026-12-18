'use client';
import { use } from 'react';
import { alertById } from '@/lib/data/content';
import { Breadcrumb } from '@/components/ui';

export default function AlertPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const a = alertById(id);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Alerts' }, { label: a?.title ?? 'Not found' }]} />
      <div className="content">
        {a ? <><h1>{a.title}</h1><p className="muted">{a.date} · {a.id}</p><p>{a.body}</p></> : <p>That alert no longer exists.</p>}
      </div>
    </>
  );
}
