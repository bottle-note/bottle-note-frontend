// eslint-disable-next-line import/no-extraneous-dependencies
import { fireEvent, render, screen } from '@testing-library/react';
import ExplorePage from './page';

const mockUseNavLayout = jest.fn();
const mockSetNavbarSuppressed = jest.fn();
const mockRouterReplace = jest.fn();
let mockSearchParams = 'tab=REVIEW_WHISKEY';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mockSearchParams),
  useRouter: () => ({ replace: mockRouterReplace }),
  usePathname: () => '/explore',
}));

jest.mock('@/components/ui/Layout/NavLayout', () => ({
  useNavLayout: () => mockUseNavLayout(),
}));

jest.mock('@/components/ui/Navigation/Tab', () => ({
  __esModule: true,
  default: ({
    tabList,
    handleTab,
  }: {
    tabList: { id: string; name: string }[];
    handleTab: (id: string) => void;
  }) => (
    <div data-testid="explore-tabs">
      {tabList.map((tab) => (
        <button key={tab.id} type="button" onClick={() => handleTab(tab.id)}>
          {tab.name}
        </button>
      ))}
    </div>
  ),
}));

jest.mock('@/components/ui/Navigation/AutoHideLogoHeader', () => ({
  __esModule: true,
  default: ({ isVisible = true }: { isVisible?: boolean }) => (
    <div data-testid="explore-logo-row" data-visible={String(isVisible)} />
  ),
}));

jest.mock('./_components/ReviewExploreList', () => ({
  ReviewExplorerList: ({
    onSearchActiveChange,
  }: {
    onSearchActiveChange: (active: boolean) => void;
  }) => (
    <div>
      review list
      <button type="button" onClick={() => onSearchActiveChange(true)}>
        focus review search
      </button>
      <button type="button" onClick={() => onSearchActiveChange(false)}>
        blur review search
      </button>
    </div>
  ),
}));

jest.mock('./_components/WhiskeyExploreList', () => ({
  WhiskeyExplorerList: () => <div>whiskey list</div>,
}));

describe('ExplorePage scroll header', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = 'tab=REVIEW_WHISKEY';
    window.scrollTo = jest.fn();
    mockUseNavLayout.mockReturnValue({
      isNavigationVisible: true,
      setNavbarSuppressed: mockSetNavbarSuppressed,
    });
  });

  it('스크롤 상단에서는 BottleNote 로고 영역을 표시한다', () => {
    render(<ExplorePage />);

    expect(screen.getByTestId('explore-page')).toHaveClass(
      'bg-bg-layer-default',
      'text-fg-neutral',
    );
    expect(screen.getByTestId('explore-logo-row')).toBeInTheDocument();
    expect(screen.getByTestId('explore-logo-row')).toHaveAttribute(
      'data-visible',
      'true',
    );
  });

  it('로고는 문서 흐름에 남아 스크롤로 사라지고, 책갈피는 safe area 아래에 붙는다', () => {
    mockUseNavLayout.mockReturnValue({
      isNavigationVisible: false,
      setNavbarSuppressed: mockSetNavbarSuppressed,
    });

    render(<ExplorePage />);

    expect(screen.getByTestId('explore-logo-row')).toHaveAttribute(
      'data-visible',
      'true',
    );
    const stickyArea = screen.getByTestId('tabbed-list-sticky-area');
    expect(stickyArea).toHaveClass('sticky', 'top-[var(--safe-area-top)]');
    expect(stickyArea).toContainElement(
      screen.getByTestId('tabbed-list-bookmark'),
    );
    expect(screen.getByTestId('explore-tabs')).toBeInTheDocument();
  });

  it('검색으로 로고가 숨어도 시스템 바 자리는 문서 흐름 안에 남아 첫 항목을 밀어 둔다', () => {
    render(<ExplorePage />);

    fireEvent.click(
      screen.getByRole('button', { name: 'focus review search' }),
    );

    const safeArea = screen.getByTestId('tabbed-list-safe-area');
    expect(safeArea).toHaveClass('sticky', 'top-0', 'h-[var(--safe-area-top)]');
    expect(safeArea).not.toHaveClass('fixed-content');
  });

  it('리뷰 검색 focus도 헤더를 접고 Navbar를 suppression한다', () => {
    render(<ExplorePage />);

    fireEvent.click(
      screen.getByRole('button', { name: 'focus review search' }),
    );

    expect(screen.getByTestId('tabbed-list-page')).toHaveAttribute(
      'data-search-active',
      'true',
    );
    expect(screen.getByTestId('explore-logo-row')).toHaveAttribute(
      'data-visible',
      'false',
    );
    expect(mockSetNavbarSuppressed).toHaveBeenLastCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'blur review search' }));

    expect(screen.getByTestId('tabbed-list-page')).toHaveAttribute(
      'data-search-active',
      'false',
    );
    expect(mockSetNavbarSuppressed).toHaveBeenLastCalledWith(false);
  });

  it('focus 상태에서 route unmount 시 Navbar suppression을 해제한다', () => {
    const { unmount } = render(<ExplorePage />);

    fireEvent.click(
      screen.getByRole('button', { name: 'focus review search' }),
    );
    expect(mockSetNavbarSuppressed).toHaveBeenLastCalledWith(true);

    unmount();

    expect(mockSetNavbarSuppressed).toHaveBeenLastCalledWith(false);
  });

  it('리뷰에서 위스키 탭으로 전환하면 모든 검색·필터·정렬 조건을 초기화한다', () => {
    mockSearchParams =
      'tab=REVIEW_WHISKEY&keyword=peaty&keywords=legacy&sortType=RATING&sortOrder=ASC&rating=EXACT_5_0&category=SINGLE_MALT&regionIds=12';
    render(<ExplorePage />);
    fireEvent.click(screen.getByRole('button', { name: '위스키 둘러보기' }));

    const [url] = mockRouterReplace.mock.calls.at(-1);
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('tab')).toBe('EXPLORER_WHISKEY');
    expect(params.has('keyword')).toBe(false);
    expect(params.has('keywords')).toBe(false);
    expect(params.has('sortType')).toBe(false);
    expect(params.has('sortOrder')).toBe(false);
    expect(params.has('rating')).toBe(false);
    expect(params.has('category')).toBe(false);
    expect(params.has('regionIds')).toBe(false);
  });

  it('위스키에서 리뷰 탭으로 전환해도 모든 검색·필터·정렬 조건을 초기화한다', () => {
    mockSearchParams =
      'tab=EXPLORER_WHISKEY&keyword=macallan&sortType=RATING&sortOrder=DESC&rating=AT_LEAST_4_5&category=SINGLE_MALT&regionIds=12&regionIds=34';
    render(<ExplorePage />);
    fireEvent.click(screen.getByRole('button', { name: '리뷰 둘러보기' }));

    const [url] = mockRouterReplace.mock.calls.at(-1);
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('tab')).toBe('REVIEW_WHISKEY');
    expect(params.has('keyword')).toBe(false);
    expect(params.has('keywords')).toBe(false);
    expect(params.has('sortType')).toBe(false);
    expect(params.has('sortOrder')).toBe(false);
    expect(params.has('rating')).toBe(false);
    expect(params.has('category')).toBe(false);
    expect(params.has('regionIds')).toBe(false);
  });
});
