import React from 'react';

type P = { size?: number; className?: string; title?: string };
const S = (size: number, children: React.ReactNode, title?: string, className?: string) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
    {title && <title>{title}</title>}
    {children}
  </svg>
);

export const IconCaravan = ({ size = 24, title, className }: P) => S(size, <><path d="M3 17V8a3 3 0 0 1 3-3h10a5 5 0 0 1 5 5v7H3z" /><rect x="6" y="8" width="5" height="4" rx="1" /><path d="M14 8h3v9" /><circle cx="8" cy="18" r="2" /><path d="M21 15h2" /></>, title, className);
export const IconClipboard = ({ size = 24, title, className }: P) => S(size, <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1" /><path d="M8 10l2 2 4-4M8 16h8" /></>, title, className);
export const IconBox = ({ size = 24, title, className }: P) => S(size, <><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7M12 11v10" /></>, title, className);
export const IconTruck = ({ size = 24, title, className }: P) => S(size, <><path d="M2 6h12v10H2zM14 9h4l3 3v4h-7" /><circle cx="6" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>, title, className);
export const IconBook = ({ size = 24, title, className }: P) => S(size, <><path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5z" /></>, title, className);
export const IconAlert = ({ size = 24, title, className }: P) => S(size, <><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v4M12 17.5v.5" /></>, title, className);
export const IconPeople = ({ size = 24, title, className }: P) => S(size, <><circle cx="9" cy="8" r="3" /><path d="M3 20a6 6 0 0 1 12 0" /><circle cx="17" cy="9" r="2.5" /><path d="M15.5 14.5A5 5 0 0 1 21 19" /></>, title, className);
export const IconCap = ({ size = 24, title, className }: P) => S(size, <><path d="M2 9l10-5 10 5-10 5L2 9z" /><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6" /></>, title, className);
export const IconGauge = ({ size = 24, title, className }: P) => S(size, <><path d="M4 18a8 8 0 1 1 16 0" /><path d="M12 18l4-6" /></>, title, className);
export const IconHelp = ({ size = 24, title, className }: P) => S(size, <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 4.9.8c0 1.7-2.4 2.2-2.4 3.7M12 17v.5" /></>, title, className);
export const IconPound = ({ size = 24, title, className }: P) => S(size, <><path d="M16 6.5A3.5 3.5 0 0 0 9.5 8v9.5M7 12h7M7 18h10" /></>, title, className);
export const IconBasket = ({ size = 24, title, className }: P) => S(size, <><path d="M3 9h18l-2 11H5L3 9z" /><path d="M8 9l4-5 4 5" /></>, title, className);
export const IconPlus = ({ size = 24, title, className }: P) => S(size, <><path d="M12 5v14M5 12h14" /></>, title, className);
export const IconCheck = ({ size = 24, title, className }: P) => S(size, <path d="M5 12l5 5 9-10" />, title, className);
export const IconX = ({ size = 24, title, className }: P) => S(size, <path d="M6 6l12 12M18 6L6 18" />, title, className);
export const IconClock = ({ size = 24, title, className }: P) => S(size, <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, title, className);
export const IconLock = ({ size = 24, title, className }: P) => S(size, <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>, title, className);
export const IconSearch = ({ size = 24, title, className }: P) => S(size, <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>, title, className);
export const IconChat = ({ size = 24, title, className }: P) => S(size, <><path d="M4 5h16v11H9l-5 4V5z" /></>, title, className);
export const IconBell = ({ size = 24, title, className }: P) => S(size, <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2z" /><path d="M10 20a2 2 0 0 0 4 0" /></>, title, className);
export const IconDoc = ({ size = 24, title, className }: P) => S(size, <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>, title, className);
export const IconDownload = ({ size = 24, title, className }: P) => S(size, <><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></>, title, className);
export const IconChevron = ({ size = 24, title, className }: P) => S(size, <path d="M9 6l6 6-6 6" />, title, className);
export const IconCaret = ({ size = 12, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 12 12" className={className} aria-hidden><path d="M2 4h8l-4 5z" fill="currentColor" /></svg>
);

/** Brand mark: a fictional waymarker post. Original artwork. */
export const BrandMark = ({ size = 56 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
    <circle cx="32" cy="32" r="30" fill="#14304f" />
    <circle cx="32" cy="32" r="26" fill="none" stroke="#f2a541" strokeWidth="3" />
    <path d="M32 12v40" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path d="M32 18h14l5 5-5 5H32z" fill="#f2a541" />
    <path d="M32 31H19l-5 5 5 5h13z" fill="#8fb8de" />
  </svg>
);

export const SECTION_META = {
  'new-sales': { label: 'New Sales', color: '#3b7d4f', Icon: IconCaravan, href: '/new-sales' },
  warranty: { label: 'Warranty Admin', color: '#2f6db3', Icon: IconClipboard, href: '/warranty' },
  parts: { label: 'Parts', color: '#c4572e', Icon: IconBox, href: '/parts' },
  technical: { label: 'Technical', color: '#6a4c9c', Icon: IconBook, href: '/technical' },
  faults: { label: 'Fault Reporting', color: '#b07d12', Icon: IconAlert, href: '/faults' },
} as const;

export function SectionBadge({ section, size = 64, dim = false }: { section: keyof typeof SECTION_META; size?: number; dim?: boolean }) {
  const m = SECTION_META[section];
  const I = m.Icon;
  return (
    <span className="section-badge" style={{ width: size, height: size, background: m.color, opacity: dim ? 0.28 : 1, borderRadius: size * 0.22 }}>
      <I size={size * 0.58} />
    </span>
  );
}
