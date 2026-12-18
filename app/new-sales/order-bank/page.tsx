'use client';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { ALLOCATIONS } from '@/lib/data/sales';
import { modelById } from '@/lib/data/catalog';
import { Breadcrumb } from '@/components/ui';
import { useAllOrders } from '../useOrders';

export default function OrderBank() {
  const { dealer } = useStore();
  const orders = useAllOrders();
  const me = dealer?.code ?? '10HARBR';
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'New Sales', href: '/new-sales' }, { label: 'Order bank' }]} />
      <div className="content" data-testid="order-bank">
        <h1>Model-year allocation</h1>
        <p className="muted">Units committed against your allocation (all non-cancelled orders for {me}).</p>
        <table className="grid"><thead><tr><th>Model year</th><th style={{ width: '50%' }}>Committed</th><th>Used / allocation</th><th>Remaining</th></tr></thead>
          <tbody>{Object.entries(ALLOCATIONS).map(([y, alloc]) => {
            const used = orders.filter(o => o.status !== 'Cancelled' && o.dealer === me && modelById(o.modelId)?.year === Number(y)).reduce((a, o) => a + o.qty, 0);
            const pct = Math.min(100, (used / alloc) * 100);
            return (
              <tr key={y} data-testid={`alloc-${y}`}><td>{y}</td>
                <td><div className="bar" role="meter" aria-valuenow={used} aria-valuemin={0} aria-valuemax={alloc} aria-label={`${y} allocation used`}><span className={used >= alloc ? 'over' : ''} style={{ width: `${pct}%` }} /></div></td>
                <td>{used} / {alloc}</td><td>{Math.max(0, alloc - used)}{used > alloc && <strong style={{ color: 'var(--bad)' }}> (over by {used - alloc})</strong>}</td></tr>);
          })}</tbody></table>
        <p style={{ marginTop: 12 }}><Link className="btn btn-primary" href="/new-sales/order?year=2027">Place a 2027 order</Link></p>
      </div>
    </>
  );
}
