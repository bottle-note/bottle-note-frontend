// eslint-disable-next-line import/no-extraneous-dependencies
import { render, screen } from '@testing-library/react';
import StickySearchBar from '@/components/feature/Search/StickySearchBar';
import TabbedListPageHeader from './TabbedListPageHeader';

jest.mock('@/components/ui/Layout/NavLayout', () => ({
  useNavLayout: () => ({
    isNavigationVisible: true,
    setNavbarSuppressed: jest.fn(),
  }),
}));

jest.mock('@/components/ui/Navigation/Tab', () => ({
  __esModule: true,
  default: () => <div data-testid="tabs" />,
}));

jest.mock('@/components/ui/Navigation/AutoHideLogoHeader', () => ({
  __esModule: true,
  default: () => <header data-testid="logo-header" />,
}));

const tabList = [{ id: 'A', name: '탭' }];

describe('TabbedListPageHeader', () => {
  it('목록 안에서 그린 검색창을 책갈피 탭과 같은 고정 영역에 붙인다', () => {
    render(
      <TabbedListPageHeader
        tabList={tabList}
        currentTab={tabList[0]}
        onTabChange={jest.fn()}
      >
        {({ isSearchActive, onSearchActiveChange }) => (
          <section data-testid="list-content">
            <StickySearchBar
              testId="search-bar"
              isSearchActive={isSearchActive}
              onSearchActiveChange={onSearchActiveChange}
              ariaLabel="검색"
              onValueChange={jest.fn()}
            />
          </section>
        )}
      </TabbedListPageHeader>,
    );

    const stickyArea = screen.getByTestId('tabbed-list-sticky-area');
    expect(stickyArea).toContainElement(screen.getByTestId('search-bar'));
    expect(screen.getByTestId('list-content')).not.toContainElement(
      screen.getByTestId('search-bar'),
    );
  });
});
