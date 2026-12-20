'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AutoHideLogoHeader from '@/components/ui/Navigation/AutoHideLogoHeader';
import Tab from '@/components/ui/Navigation/Tab';
import { useNavLayout } from '@/components/ui/Layout/NavLayout';
import { useTab } from '@/hooks/useTab';

type TabItem = { id: string; name: string };

interface TabbedListPageSearchContextValue {
  isSearchActive: boolean;
  onSearchActiveChange: (active: boolean) => void;
}

const TabbedListPageSearchContext =
  createContext<TabbedListPageSearchContextValue | null>(null);

// 검색창을 책갈피 탭과 같은 고정 영역에 붙이는 자리. 헤더 밖에서는 undefined다.
const TabbedListPageSearchSlotContext = createContext<
  HTMLElement | null | undefined
>(undefined);

export function useTabbedListPageSearchSlot() {
  return useContext(TabbedListPageSearchSlotContext);
}

interface TabbedListPageHeaderProps<T extends TabItem> {
  tabList: readonly T[];
  currentTab: T;
  onTabChange: (id: string) => void;
  children:
    | React.ReactNode
    | ((search: TabbedListPageSearchContextValue) => React.ReactNode);
}

export function useTabbedListPageSearch() {
  const context = useContext(TabbedListPageSearchContext);

  if (!context) {
    throw new Error(
      'useTabbedListPageSearch must be used within TabbedListPageHeader.',
    );
  }

  return context;
}

export default function TabbedListPageHeader<T extends TabItem>({
  tabList,
  currentTab,
  onTabChange,
  children,
}: TabbedListPageHeaderProps<T>) {
  const { setNavbarSuppressed } = useNavLayout();
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchSlot, setSearchSlot] = useState<HTMLDivElement | null>(null);
  const {
    currentTab: activeTab,
    refs,
    registerTab,
  } = useTab({
    tabList: [...tabList],
    activeTab: currentTab,
    scroll: true,
  });

  const onSearchActiveChange = useCallback(
    (active: boolean) => {
      setIsSearchActive(active);
      setNavbarSuppressed(active);
    },
    [setNavbarSuppressed],
  );

  useEffect(() => {
    onSearchActiveChange(false);
  }, [activeTab.id, onSearchActiveChange]);

  useEffect(
    () => () => {
      setNavbarSuppressed(false);
    },
    [setNavbarSuppressed],
  );

  const searchContextValue = useMemo(
    () => ({ isSearchActive, onSearchActiveChange }),
    [isSearchActive, onSearchActiveChange],
  );

  return (
    <TabbedListPageSearchContext.Provider value={searchContextValue}>
      <TabbedListPageSearchSlotContext.Provider value={searchSlot}>
        <div data-testid="tabbed-list-page" data-search-active={isSearchActive}>
          {/* 시스템 바 자리는 숨거나 스크롤되는 로고 헤더가 아니라 이 칸이 늘 차지한다.
              헤더가 사라져도 아래 고정 영역과 목록이 함께 밀려 첫 항목이 가려지지 않는다. */}
          <div
            aria-hidden
            data-testid="tabbed-list-safe-area"
            className="sticky top-0 z-20 h-[var(--safe-area-top)] bg-bg-layer-default"
          />
          <AutoHideLogoHeader
            isVisible={!isSearchActive}
            sticky={false}
            reservesSafeArea={false}
          />
          <div
            data-testid="tabbed-list-sticky-area"
            className="sticky top-[var(--safe-area-top)] z-10"
          >
            <div
              data-testid="tabbed-list-bookmark"
              className="relative z-[1] bg-bg-layer-default"
            >
              <Tab
                variant="bookmark"
                tabList={[...tabList]}
                handleTab={onTabChange}
                currentTab={activeTab}
                scrollContainerRef={refs.scrollContainerRef}
                registerTab={registerTab}
              />
            </div>
            <div ref={setSearchSlot} data-testid="tabbed-list-search-slot" />
          </div>
          {typeof children === 'function'
            ? children(searchContextValue)
            : children}
        </div>
      </TabbedListPageSearchSlotContext.Provider>
    </TabbedListPageSearchContext.Provider>
  );
}
