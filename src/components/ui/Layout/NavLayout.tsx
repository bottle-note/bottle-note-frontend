'use client';

import React, { createContext, useContext, useMemo, useState } from 'react';
import Navbar from '@/components/ui/Navigation/Navbar';
import { useScrollState } from '@/hooks/useScrollState';

interface NavLayoutContextValue {
  isNavbarSuppressed: boolean;
  isNavigationVisible: boolean;
  setNavbarSuppressed: (suppressed: boolean) => void;
}

const NavLayoutContext = createContext<NavLayoutContextValue | null>(null);

export function useNavLayout() {
  const context = useContext(NavLayoutContext);

  if (!context) {
    throw new Error('useNavLayout must be used within NavLayout');
  }

  return context;
}

interface Props {
  route?: string;
  showNavbar?: boolean;
  children: React.ReactNode;
}

export default function NavLayout({
  showNavbar = true,
  route,
  children,
}: Props) {
  const [isNavbarSuppressed, setNavbarSuppressed] = useState(false);
  const { isVisible: isNavigationVisible } = useScrollState(100, route);
  const contextValue = useMemo(
    () => ({ isNavbarSuppressed, isNavigationVisible, setNavbarSuppressed }),
    [isNavbarSuppressed, isNavigationVisible],
  );

  return (
    <NavLayoutContext.Provider value={contextValue}>
      <main data-route-body data-motion-content className="relative">
        {children}
      </main>
      {showNavbar && (
        <Navbar
          isSuppressed={isNavbarSuppressed}
          isNavigationVisible={isNavigationVisible}
        />
      )}
    </NavLayoutContext.Provider>
  );
}
