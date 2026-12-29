'use client';

import { useEffect, useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { observeHistory, routeCommitted } from './routeMotion';
import './routeMotion.css';

export default function RouteMotionObserver() {
  const pathname = usePathname();
  useEffect(observeHistory, []);
  useLayoutEffect(() => {
    routeCommitted(pathname);
  }, [pathname]);
  return null;
}
