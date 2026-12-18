'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
export default function Logout() {
  const { setState, ready } = useStore();
  const router = useRouter();
  useEffect(() => { if (ready) { setState(s => ({ ...s, session: null })); router.replace('/login?loggedout=1'); } }, [ready, setState, router]);
  return <p>Signing out…</p>;
}
