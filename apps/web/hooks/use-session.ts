'use client';
import { useEffect, useState } from 'react';
import { getSessionUser, getToken, type SessionUser } from '@/lib/api';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';
// Initial state 'loading' ở cả server lẫn client render đầu → skeleton khớp nhau, không hydration mismatch.
// Redirect không nằm trong hook — component tự gọi router khi status đổi (để hook tái sử dụng được).
export function useSession(): { status: SessionStatus; user: SessionUser | null } {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);
  useEffect(() => {
    const token = getToken();
    const sessionUser = getSessionUser();
    if (token && sessionUser) {
      setUser(sessionUser);
      setStatus('authenticated');
    } else setStatus('unauthenticated');
  }, []);
  return { status, user };
}
