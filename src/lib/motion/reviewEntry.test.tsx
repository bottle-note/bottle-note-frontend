import { fireEvent, render, screen } from '@testing-library/react';
import { useNavigateReviewWrite } from '@/hooks/useNavigateReviewWrite';
import HomeQuickLinks from '@/components/feature/home/HomeQuickLinks';
import Navbar from '@/components/ui/Navigation/Navbar';
import {
  observeHistory,
  routeCommitted,
  returnWithMotion,
} from './routeMotion';

const mockPush = jest.fn();
const mockLogin = jest.fn();
let mockLoggedIn = true;
jest.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/hooks/auth/useAuthSession', () => ({
  useAuthSession: () => ({ isLoggedIn: mockLoggedIn }),
}));
jest.mock('@/store/modalStore', () => () => ({ handleLoginModal: mockLogin }));
jest.mock('@/utils/analytics/ga4', () => ({ trackGA4Event: jest.fn() }));
jest.mock('@/utils/flutterUtil', () => ({ handleWebViewMessage: jest.fn() }));

function EntryPoints() {
  const { handleReviewWrite } = useNavigateReviewWrite();
  return (
    <>
      <HomeQuickLinks />
      <Navbar />
      <button type="button" onClick={() => handleReviewWrite(9030)}>
        상세 작성
      </button>
    </>
  );
}
describe('리뷰 진입 경로', () => {
  let clean: () => void;
  beforeEach(() => {
    clean = observeHistory();
    mockLoggedIn = true;
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => {
    clean();
    jest.clearAllMocks();
  });
  it.each([
    ['리뷰', '/review/register'],
    ['리뷰 쓰기', '/review/register'],
    ['상세 작성', '/review/register?alcoholId=9030'],
  ])('%s 버튼으로 작성 화면 한 번 열기', (label, href) => {
    render(<EntryPoints />);
    fireEvent.click(screen.getByText(label));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(href);
  });
  it('비회원은 홈과 상세에서 로그인 안내를 보고 하단은 기존 로그인 필요 경로로 진입한다', () => {
    mockLoggedIn = false;
    render(<EntryPoints />);
    fireEvent.click(screen.getByText('리뷰 쓰기'));
    fireEvent.click(screen.getByText('상세 작성'));
    expect(mockLogin).toHaveBeenCalledTimes(2);
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('리뷰'));
    expect(mockPush).toHaveBeenCalledWith('/review/register');
  });
  it('위스키 변경 후에도 실제 이탈 시에만 아래로 닫는다', async () => {
    const doc = document as Document & { startViewTransition?: jest.Mock };
    doc.startViewTransition = jest.fn((update: () => Promise<void>) => ({
      finished: Promise.resolve().then(update),
      skipTransition: jest.fn(),
    }));
    try {
      render(<EntryPoints />);
      fireEvent.click(screen.getByText('리뷰'));
      expect(document.documentElement.dataset.routeMotion).toBe('review-enter');
      await Promise.resolve();
      window.history.pushState(null, '', '/review/register');
      routeCommitted('/review/register');
      window.history.replaceState(null, '', '/review/register?alcoholId=9030');
      expect(doc.startViewTransition).toHaveBeenCalledTimes(1);
      returnWithMotion(() => {});
      expect(document.documentElement.dataset.routeMotion).toBe('review-exit');
    } finally {
      delete doc.startViewTransition;
    }
  });
});
