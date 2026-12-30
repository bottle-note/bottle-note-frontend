'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { enterReview } from '@/lib/motion/reviewEntry';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import useModalStore from '@/store/modalStore';
import { ROUTES } from '@/constants/routes';
import { handleWebViewMessage } from '@/utils/flutterUtil';
import { navigateWithMotion } from '@/lib/motion/routeMotion';
import { cn } from '@/lib/utils';

export interface NavItem {
  name: string;
  link: string;
  icon: string;
  requiresAuth?: boolean;
}

interface NavbarProps {
  maxWidth?: string;
  isSuppressed?: boolean;
  isNavigationVisible?: boolean;
}

function Navbar({
  maxWidth,
  isSuppressed = false,
  isNavigationVisible = true,
}: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isLoggedIn } = useAuthSession();
  const { handleLoginModal } = useModalStore();
  const [isMounted, setIsMounted] = useState(false);
  const [lastTapTime, setLastTapTime] = useState<{ [key: string]: number }>({});
  const shouldShowNavbar = isNavigationVisible && !isSuppressed;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const [pendingTab, setPendingTab] = useState<string>();
  useEffect(() => {
    setPendingTab(undefined);
  }, [pathname]);

  useEffect(() => {
    if (!pendingTab) return undefined;
    const timeout = window.setTimeout(() => setPendingTab(undefined), 10000);
    return () => window.clearTimeout(timeout);
  }, [pendingTab]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const navItems: NavItem[] = [
    { name: '홈', link: ROUTES.HOME, icon: '/icon/navbar/home.svg' },
    {
      name: '리뷰',
      link: ROUTES.REVIEW.REGISTER_BASE,
      icon: '/icon/navbar/review.svg',
    },
    {
      name: '시음회&정보',
      link: ROUTES.CURATION.BASE,
      icon: '/icon/navbar/curation.svg',
    },
    {
      name: '둘러보기',
      link: ROUTES.EXPLORE.BASE,
      icon: '/icon/navbar/explorer.svg',
    },
    {
      name: '수입통관',
      // ponytail: 전용 아이콘 자산이 없어 자체 제작한 임시 상자 아이콘. 디자인 확정 전 placeholder.
      link: ROUTES.IMPORT_CLEARANCE.BASE,
      icon: '/icon/navbar/import-clearance.svg',
    },
  ];

  const handleNavigation = async (menu: NavItem) => {
    if (pendingTab === menu.link) return;
    const currentTime = Date.now();
    const lastTap = lastTapTime[menu.link] || 0;
    const timeDiff = currentTime - lastTap;

    if (menu.link === ROUTES.REVIEW.REGISTER_BASE && isLoggedIn) {
      enterReview((href) => router.push(href));
      return;
    }

    if (isActive(menu.link) && timeDiff < 1000) {
      scrollToTop();
      return;
    }

    if (isActive(menu.link)) {
      setLastTapTime((prev) => ({
        ...prev,
        [menu.link]: currentTime,
      }));

      return;
    }

    setLastTapTime((prev) => ({
      ...prev,
      [menu.link]: currentTime,
    }));

    if (menu.requiresAuth && !isLoggedIn) {
      return handleLoginModal();
    }

    const tabs = navItems.filter(
      (item) => item.link !== ROUTES.REVIEW.REGISTER_BASE,
    );
    const from = tabs.findIndex((item) => item.link === pathname);
    const to = tabs.findIndex((item) => item.link === menu.link);
    if (from < 0 || to < 0) {
      router.push(menu.link);
      return;
    }

    if (from === to) {
      // 첫 이동이 끝나기 전에 원래 탭을 다시 선택하면 검색 조건도 유지한다.
      const current =
        window.location.pathname +
        window.location.search +
        window.location.hash;
      setPendingTab(undefined);
      navigateWithMotion('tab-left', current, () =>
        router.replace(current, { scroll: false }),
      );
      return;
    }
    setPendingTab(menu.link);
    navigateWithMotion(to > from ? 'tab-right' : 'tab-left', menu.link, () =>
      router.push(menu.link),
    );
  };

  const isActive = (link: string) => {
    if (pendingTab) return pendingTab === link;
    if (link === '') {
      return false;
    }

    if (link === '/') {
      return pathname === '/';
    }

    return pathname === link || pathname.startsWith(link);
  };

  return (
    <nav
      aria-hidden={!shouldShowNavbar}
      className={cn(
        'scroll-navigation-motion fixed bottom-0 left-0 right-0 mx-auto w-full z-10 transition-transform border-t border-stroke-neutral-subtle bg-bg-layer-default',
        shouldShowNavbar
          ? 'translate-y-0'
          : 'pointer-events-none translate-y-full',
        maxWidth ? `max-w-[${maxWidth}]` : 'max-w-content',
      )}
      style={{ paddingBottom: 'var(--safe-area-bottom)' }}
    >
      <section className="mx-auto h-[var(--navbar-height)] max-w-[600px] grid grid-cols-5 text-fg-neutral">
        {navItems.map((menu) => (
          <button
            key={menu.link}
            aria-current={isActive(menu.link) ? 'page' : undefined}
            className={`flex flex-col items-center justify-center space-y-2 ${isMounted && !isActive(menu.link) ? 'opacity-40' : ''}`}
            tabIndex={shouldShowNavbar ? undefined : -1}
            onClick={() => handleNavigation(menu)}
            onTouchEnd={() =>
              handleWebViewMessage('triggerHaptic', { type: 'light' })
            }
          >
            <Image
              src={menu.icon}
              alt={menu.name}
              width={26}
              height={26}
              style={{ width: 26, height: 26 }}
            />
            <span className="text-10 font-medium text-fg-brand">
              {menu.name}
            </span>
          </button>
        ))}
      </section>
    </nav>
  );
}

export default Navbar;
