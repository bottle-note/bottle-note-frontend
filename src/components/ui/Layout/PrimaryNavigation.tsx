'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { ROUTES } from '@/constants/routes';
import AutoHideLogoHeader from '@/components/ui/Navigation/AutoHideLogoHeader';
import NavLayout from './NavLayout';

const lists = new Set<string>([
  ROUTES.CURATION.BASE,
  ROUTES.EXPLORE.BASE,
  ROUTES.IMPORT_CLEARANCE.BASE,
]);

export function navigationFor(path: string) {
  const logo = path === ROUTES.HOME || /^\/user\/[^/]+$/.test(path);
  const detail =
    /^\/alcohols\/[^/]+$/.test(path) ||
    (/^\/review\/[^/]+$/.test(path) &&
      path !== '/review/modify' &&
      path !== ROUTES.REVIEW.REGISTER_BASE);
  return {
    logo,
    navbar: logo || lists.has(path) || detail || path === ROUTES.HISTORY.BASE,
  };
}

export default function PrimaryNavigation({
  children,
}: {
  children: ReactNode;
}) {
  const path = usePathname();
  const { logo, navbar } = navigationFor(path);
  return (
    <NavLayout showNavbar={navbar} route={path}>
      {logo && <AutoHideLogoHeader />}
      {children}
    </NavLayout>
  );
}
