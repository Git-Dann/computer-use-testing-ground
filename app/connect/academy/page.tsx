'use client';
import Link from 'next/link';
import { Breadcrumb, StatusPill, Notice } from '@/components/ui';
import { COURSES, SEED_CERTS } from '@/lib/data/technical';
import { useCol, useStore } from '@/lib/store';
import { fmtDate, SANDBOX_TODAY } from '@/lib/rng';
import { simulate } from '@/lib/lab';
import { useState } from 'react';

export interface Enrolment { course: string; status: 'Enrolled' | 'Waitlisted'; at: string }
export interface Cert { course: string; passed: string; expires: string; score?: number }

export default function Academy() {
  const { user, log, showServerError } = useStore();
  const [enrol, setEnrol] = useCol<Enrolment[]>('academyEnrolments', []);
  const [certs] = useCol<Cert[]>('academyCerts', SEED_CERTS);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const mine = (id: string) => enrol.find(e => e.course === id);
  const hasCert = (id: string) => certs.some(c => c.course === id && c.expires >= SANDBOX_TODAY);

  const act = async (id: string, kind: 'Enrolled' | 'Waitlisted' | 'cancel') => {
    setBusy(id); setMsg(null);
    try {
      await simulate(() => null);
      if (kind === 'cancel') setEnrol(es => es.filter(e => e.course !== id));
      else setEnrol(es => [...es.filter(e => e.course !== id), { course: id, status: kind, at: new Date().toISOString() }]);
      log('academy-' + (kind === 'cancel' ? 'cancel' : kind.toLowerCase()), { course: id });
      setMsg(kind === 'cancel' ? `Booking for ${id} cancelled.` : kind === 'Waitlisted' ? `You have joined the waiting list for ${id}.` : `You are enrolled on ${id}.`);
    } catch (e) { showServerError(e); } finally { setBusy(null); }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Connect' }, { label: 'Waymark Academy' }]} />
      <div className="content">
        <h1>Waymark Academy</h1>
        {msg && <Notice kind="success">{msg}</Notice>}
        <div className="courses" data-testid="courses">
          {COURSES.map(c => {
            const full = c.booked >= c.capacity && c.capacity > 0;
            const retired = c.capacity === 0;
            const e = mine(c.id);
            const prereqMissing = c.prerequisite && !hasCert(c.prerequisite);
            return (
              <div className="course-card" key={c.id}>
                <div className="row" style={{ justifyContent: 'space-between' }}><strong>{c.id}</strong><StatusPill status={retired ? 'Closed' : full ? 'Full' : c.mode} /></div>
                <h3 style={{ margin: 0 }}>{c.title}</h3>
                <p className="small" style={{ margin: 0 }}>{c.desc}</p>
                <p className="small muted" style={{ margin: 0 }}>{c.hours}h · {c.date ? fmtDate(c.date) : 'Self-paced'}{c.prerequisite ? ` · Requires ${c.prerequisite}` : ''}</p>
                {c.capacity < 9999 && !retired && <><div className="capbar" aria-label={`${c.booked + (e?.status === 'Enrolled' ? 1 : 0)} of ${c.capacity} places booked`}><span className={full ? 'full' : ''} style={{ width: `${Math.min(100, ((c.booked + (e?.status === 'Enrolled' ? 1 : 0)) / c.capacity) * 100)}%` }} /></div><span className="small muted">{Math.max(0, c.capacity - c.booked - (e?.status === 'Enrolled' ? 1 : 0))} place(s) left</span></>}
                <div className="row">
                  {retired ? <button className="btn btn-sm" disabled>Unavailable</button>
                    : e ? <><StatusPill status={e.status} /><button className="btn btn-sm" disabled={busy === c.id || user?.readOnly} onClick={() => act(c.id, 'cancel')}>{e.status === 'Waitlisted' ? 'Leave waiting list' : 'Cancel booking'}</button></>
                    : prereqMissing ? <button className="btn btn-sm" disabled title={`Complete ${c.prerequisite} first`}>Prerequisite required</button>
                    : full ? <button className="btn btn-sm" disabled={busy === c.id || user?.readOnly} onClick={() => act(c.id, 'Waitlisted')}>Join waiting list</button>
                    : <button className="btn btn-sm btn-primary" disabled={busy === c.id || user?.readOnly} onClick={() => act(c.id, 'Enrolled')}>Enrol</button>}
                  {c.questions.length > 0 && (c.mode === 'Online' || e?.status === 'Enrolled') && <Link className="btn btn-sm" href={`/connect/academy/${c.id}`}>Take assessment</Link>}
                </div>
              </div>
            );
          })}
        </div>
        <h3 style={{ marginTop: 20 }}>My certifications</h3>
        <table className="grid" data-testid="certs-table">
          <thead><tr><th>Course</th><th>Passed</th><th>Expires</th><th>Status</th></tr></thead>
          <tbody>{certs.map(c => {
            const expired = c.expires < SANDBOX_TODAY;
            const soon = !expired && c.expires < '2027-02-18';
            return <tr key={c.course + c.passed}><td>{c.course} — {COURSES.find(x => x.id === c.course)?.title}</td><td>{fmtDate(c.passed)}</td><td>{fmtDate(c.expires)}</td><td><StatusPill status={expired ? 'Expired' : soon ? 'Expires soon' : 'Active'} /></td></tr>;
          })}</tbody>
        </table>
      </div>
    </>
  );
}
