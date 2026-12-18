export type Section = 'new-sales' | 'warranty' | 'parts' | 'technical' | 'faults';
export const ALL_SECTIONS: Section[] = ['new-sales', 'warranty', 'parts', 'technical', 'faults'];

export interface User {
  username: string; password: string; name: string; email: string;
  dealers: string[]; sections: Section[]; readOnly?: boolean;
  locked?: boolean; mfa?: boolean; passwordExpired?: boolean; financial?: boolean;
  note: string;
}

// Every account uses a fictional dealer and example.com addresses. Shown on the login page under "Test accounts".
export const USERS: User[] = [
  { username: 'dealer.admin', password: 'Waymark!2026', name: 'Alex Morgan', email: 'alex.morgan@harbour-leisure.example.com', dealers: ['10HARBR'], sections: ALL_SECTIONS, financial: true, note: 'Full access, single dealer.' },
  { username: 'parts.desk', password: 'Waymark!2026', name: 'Sam Rivers', email: 'sam.rivers@harbour-leisure.example.com', dealers: ['10HARBR'], sections: ['parts', 'technical'], note: 'Parts + Technical only. Other tabs hidden; notification tray shows 2 icons.' },
  { username: 'warranty.clerk', password: 'Waymark!2026', name: 'Jordan Pike', email: 'jordan.pike@harbour-leisure.example.com', dealers: ['10HARBR'], sections: ['warranty', 'faults'], note: 'Warranty Admin + Fault Reporting only.' },
  { username: 'viewer', password: 'Waymark!2026', name: 'Robin Shaw', email: 'robin.shaw@harbour-leisure.example.com', dealers: ['10HARBR'], sections: ALL_SECTIONS, readOnly: true, note: 'Read-only: every submit/add button disabled.' },
  { username: 'multi.site', password: 'Waymark!2026', name: 'Taylor Quinn', email: 'taylor.quinn@group.example.com', dealers: ['10HARBR', '22MOORL', '31COAST', '47VALE'], sections: ALL_SECTIONS, financial: true, note: 'Must pick a dealer site after login; can switch site later.' },
  { username: 'mfa.user', password: 'Waymark!2026', name: 'Casey Hart', email: 'casey.hart@moorland.example.com', dealers: ['22MOORL'], sections: ALL_SECTIONS, mfa: true, note: 'Requires a 6-digit code. Valid code: 246810.' },
  { username: 'expired.pw', password: 'Waymark!2026', name: 'Jamie Lowe', email: 'jamie.lowe@coastline.example.com', dealers: ['31COAST'], sections: ALL_SECTIONS, passwordExpired: true, note: 'Forced password change before entry.' },
  { username: 'locked.out', password: 'Waymark!2026', name: 'Riley Stone', email: 'riley.stone@harbour-leisure.example.com', dealers: ['10HARBR'], sections: ALL_SECTIONS, locked: true, note: 'Account locked; login always refused.' },
];
export const MFA_CODE = '246810';
export const userByName = (u: string) => USERS.find(x => x.username.toLowerCase() === u.trim().toLowerCase());
