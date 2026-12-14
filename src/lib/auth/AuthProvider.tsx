'use client';

import { ReactNode, Suspense, useEffect, useLayoutEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import { trackLoginHistory } from '@/utils/loginHistory';
import { clearReturnToUrl } from '@/utils/loginRedirect';
import { consumeLoginContext } from '@/utils/loginTrigger';
import { restoreAuthSession } from './session-store';

interface Props {
  children: ReactNode;
}

// 앱 전체를 감싸는 곳에서 useSearchParams를 쓰면 모든 정적 페이지가 클라이언트 렌더링으로 빠진다.
// 쿼리만 바뀌는 이동은 Suspense 안의 이 컴포넌트가 기록한다.
function SearchParamsHistoryTracker() {
  const searchParams = useSearchParams();

  useLayoutEffect(() => {
    trackLoginHistory();
  }, [searchParams]);

  return null;
}

export function AuthProvider({ children }: Props) {
  const pathname = usePathname();
  const { isLoading, isLoggedIn } = useAuthSession();

  // 로그인 페이지의 effect보다 먼저 현재 히스토리 위치를 확인한다.
  // 쿼리 기록과 겹쳐 호출돼도 trackLoginHistory가 같은 위치는 건너뛴다.
  useLayoutEffect(() => {
    trackLoginHistory();
  }, [pathname]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      trackLoginHistory();
      void restoreAuthSession();
    };
    window.addEventListener('popstate', trackLoginHistory);
    window.addEventListener('pageshow', handlePageShow);
    void restoreAuthSession();
    return () => {
      window.removeEventListener('popstate', trackLoginHistory);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  useEffect(() => {
    if (isLoading || isLoggedIn) return;
    if (
      pathname === '/login' ||
      pathname.startsWith('/oauth/') ||
      pathname === '/agreements'
    ) {
      return;
    }
    // 상단 버튼뿐 아니라 브라우저 뒤로가기로 취소한 로그인도 정리한다.
    clearReturnToUrl();
    consumeLoginContext();
  }, [pathname, isLoading, isLoggedIn]);

  return (
    <>
      <Suspense fallback={null}>
        <SearchParamsHistoryTracker />
      </Suspense>
      {children}
    </>
  );
}
