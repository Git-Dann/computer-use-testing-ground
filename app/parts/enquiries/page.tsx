'use client';
import { useState } from 'react';
import Link from 'next/link';
import { fmtDate } from '@/lib/rng';
import { Breadcrumb, StatusPill, EmptyState } from '@/components/ui';
import PartsNav from '../_components/PartsNav';
import { useEnquiries } from '../_components/hooks';

export default function Enquiries() {
  const { enquiries } = useEnquiries();
  const [tab, setTab] = useState<'All' | 'Open' | 'Answered' | 'Closed'>('All');
  const rows = enquiries.filter(e => tab === 'All' || e.status === tab).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Parts', href: '/parts' }, { label: 'Parts Enquiries' }]} />
      <PartsNav active="Parts Enquiries" />
      <div className="content" data-testid="enquiries-page">
        <div className="row" style={{ justifyContent: 'space-between' }}><h1>Parts enquiries</h1><Link className="btn btn-primary" href="/parts/enquiries/new" data-testid="enquiry-new">New parts enquiry</Link></div>
        <div className="tabs-inline" role="tablist">
          {(['All', 'Open', 'Answered', 'Closed'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t} ({enquiries.filter(e => t === 'All' || e.status === t).length})</button>)}
        </div>
        {rows.length === 0 ? <EmptyState>No {tab === 'All' ? '' : tab.toLowerCase() + ' '}enquiries.</EmptyState> : (
          <table className="grid" data-testid="enquiries-table">
            <thead><tr><th>Enquiry</th><th>Raised</th><th>Chassis</th><th>Part / description</th><th>Urgency</th><th>Status</th><th>Messages</th></tr></thead>
            <tbody>{rows.map(e => (
              <tr key={e.id} data-testid={`enquiry-row-${e.id}`}>
                <td><Link href={`/parts/enquiries/${e.id}`}>{e.id}</Link></td><td className="nowrap">{fmtDate(e.createdAt)}</td><td>{e.chassis ?? '—'}</td>
                <td>{e.partNo && <strong>{e.partNo} </strong>}{e.partDesc}</td><td>{e.urgency === 'VOR' ? <span className="pbadge discontinued">VOR</span> : e.urgency}</td>
                <td><StatusPill status={e.status} /></td><td>{e.messages.length}</td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
