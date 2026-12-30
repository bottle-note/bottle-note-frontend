import { render, fireEvent, screen } from '@testing-library/react';
import { observeHistory } from '@/lib/motion/routeMotion';
import Navbar from './Navbar';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({
  usePathname: () => '/explore',
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));
jest.mock('@/hooks/auth/useAuthSession', () => ({
  useAuthSession: () => ({ isLoggedIn: true }),
}));
jest.mock('@/utils/flutterUtil', () => ({ handleWebViewMessage: jest.fn() }));

describe('하단 탭 이동', () => {
  let clean: () => void;
  beforeEach(() => {
    clean = observeHistory();
    window.history.replaceState(null, '', '/explore');
  });
  afterEach(() => {
    clean();
    jest.clearAllMocks();
  });
  it('연속해서 탭을 누르면 마지막 탭만 선택되고 같은 목적지를 중복 요청하지 않는다', () => {
    render(<Navbar />);
    fireEvent.click(screen.getByText('홈'));
    fireEvent.click(screen.getByText('수입통관'));
    fireEvent.click(screen.getByText('수입통관'));
    expect(screen.getAllByRole('button', { current: 'page' })).toHaveLength(1);
    expect(screen.getByRole('button', { current: 'page' })).toHaveTextContent(
      '수입통관',
    );
    expect(mockPush).toHaveBeenCalledTimes(2);
    expect(mockPush).toHaveBeenLastCalledWith('/import-clearance');
  });
  it('대기 중 원래 탭을 선택하면 검색 조건을 보존하고 재선택이 가능하다', () => {
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    window.history.replaceState(null, '', '/explore?keyword=oak');
    render(<Navbar />);
    fireEvent.click(screen.getByText('홈'));
    fireEvent.click(screen.getByText('둘러보기'));
    expect(mockReplace).toHaveBeenCalledWith('/explore?keyword=oak', {
      scroll: false,
    });
    expect(screen.getByRole('button', { current: 'page' })).toHaveTextContent(
      '둘러보기',
    );
    fireEvent.click(screen.getByText('둘러보기'));
    expect(scroll).toHaveBeenCalled();
    scroll.mockRestore();
  });
  it('이미 선택한 탭을 다시 두 번 누르면 화면을 바꾸지 않고 맨 위로 이동한다', () => {
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(<Navbar />);
    fireEvent.click(screen.getByText('둘러보기'));
    fireEvent.click(screen.getByText('둘러보기'));
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    expect(mockPush).not.toHaveBeenCalled();
    scroll.mockRestore();
  });
});
