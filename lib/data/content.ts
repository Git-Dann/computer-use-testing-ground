import type { Section } from './users';

export interface Alert { id: string; date: string; title: string; body: string; sections?: Section[] }
export const ALERTS: Alert[] = [
  { id: 'AL-1120', date: '20 Nov 2026', title: 'Dealer Hub update', body: 'Parts Ordering now remembers your last chassis search. Warranty claims can include up to 10 photos per line. The Area diagram viewer has been rebuilt for faster loading.' },
  { id: 'AL-1204', date: '04 Dec 2026', title: 'Christmas despatch cut-off', body: 'The last date for next-day parts despatch before the holiday period is 21 Dec 2026. Orders placed after 14:00 on 21 Dec will be despatched on 05 Jan 2027.', sections: ['parts'] },
  { id: 'AL-1211', date: '11 Dec 2026', title: 'Warranty labour rate review', body: 'From 01 Jan 2027 the standard warranty labour rate is £68.00/hr. Claims submitted after this date for work completed before it will be paid at the old rate of £64.00/hr.', sections: ['warranty'] },
];
export const alertById = (id: string) => ALERTS.find(a => a.id === id);
