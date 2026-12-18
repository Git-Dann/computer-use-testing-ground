'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Notice } from '@/components/ui';
import { COURSES } from '@/lib/data/technical';
import { useCol, useStore } from '@/lib/store';
import { SANDBOX_TODAY, addDays } from '@/lib/rng';
import type { Cert } from '../page';

export default function Quiz({ params }: { params: Promise<{ course: string }> }) {
  const { course } = use(params);
  const c = COURSES.find(x => x.id.toLowerCase() === course.toLowerCase());
  const { log } = useStore();
  const [, setCerts] = useCol<Cert[]>('academyCerts', []);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<{ score: number; pass: boolean } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!c) return <div className="content"><Notice kind="error">Course not found.</Notice><Link href="/connect/academy">Back to Academy</Link></div>;
  if (!c.questions.length) return <div className="content"><Notice kind="warn">This course has no assessment.</Notice><Link href="/connect/academy">Back to Academy</Link></div>;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = c.questions.map((_, i) => i).filter(i => answers[i] === undefined);
    if (missing.length) { setErr(`Answer all questions. Missing: ${missing.map(i => i + 1).join(', ')}.`); return; }
    setErr(null);
    const right = c.questions.filter((q, i) => answers[i] === q.answer).length;
    const score = Math.round((right / c.questions.length) * 100);
    const pass = score >= 80;
    setResult({ score, pass });
    log('academy-assessment', { course: c.id, score, pass });
    if (pass) setCerts(cs => [...cs.filter(x => x.course !== c.id), { course: c.id, passed: SANDBOX_TODAY, expires: addDays(SANDBOX_TODAY, Math.round(c.certValidMonths * 30.4)), score }]);
  };
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Academy', href: '/connect/academy' }, { label: c.id }]} />
      <div className="content">
        <h1>{c.title} — assessment</h1>
        <p className="muted">Pass mark 80%. {c.questions.length} question(s).</p>
        {err && <Notice kind="error">{err}</Notice>}
        {result && <Notice kind={result.pass ? 'success' : 'error'}>You scored {result.score}%. {result.pass ? 'Passed — your certificate has been added to My certifications.' : 'Not passed. Review the material and try again.'}</Notice>}
        <form onSubmit={submit} data-testid="quiz">
          {c.questions.map((q, i) => (
            <fieldset key={i} className={`quiz-q ${result ? (answers[i] === q.answer ? 'right' : 'wrong') : ''}`}>
              <legend><strong>{i + 1}. {q.q}</strong></legend>
              {q.options.map((o, j) => (
                <label key={j} className="row" style={{ padding: '3px 0' }}>
                  <input type="radio" name={`q${i}`} checked={answers[i] === j} disabled={!!result} onChange={() => setAnswers(a => ({ ...a, [i]: j }))} /> {o}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="row">
            {!result ? <button className="btn btn-primary">Submit answers</button> : <button type="button" className="btn" onClick={() => { setResult(null); setAnswers({}); }}>Retake</button>}
            <Link href="/connect/academy">Back to Academy</Link>
          </div>
        </form>
      </div>
    </>
  );
}
