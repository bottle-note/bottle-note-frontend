'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { observeHistory, routeCommitted } from './routeMotion';
import './routeMotion.css';

export default function RouteMotionObserver() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  // 레이아웃이 유지되는 동안 브라우저의 뒤로·앞으로 가기를 감지한다.
  useEffect(observeHistory, []);

  // 새 화면을 그리기 전에 필요한 스크롤 복원을 마치고 전환 대기를 해제한다.
  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    routeCommitted(pathname);
  }, [pathname]);
  return null;
}
