import {
  navigateWithMotion,
  observeHistory,
  returnWithMotion,
  routeCommitted,
} from './routeMotion';

describe('화면 전환', () => {
  let clean: () => void;
  const root = document.documentElement;
  const doc = document as Document & { startViewTransition?: jest.Mock };
  const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const navigate = (path: string) => {
    window.history.replaceState(null, '', path);
    routeCommitted(path);
  };
  beforeEach(() => {
    jest.useFakeTimers();
    clean = observeHistory();
    window.history.replaceState(null, '', '/explore');
    doc.startViewTransition = jest.fn((update: () => Promise<void>) => ({
      finished: Promise.resolve().then(update),
      skipTransition: jest.fn(),
    }));
  });
  afterEach(() => {
    clean();
    delete doc.startViewTransition;
    jest.useRealTimers();
    jest.clearAllMocks();
  });
  it('목적지 렌더 전에 전환을 끝내지 않고 복귀하면 출발 위치를 복원한다', async () => {
    const start = jest.fn();
    navigateWithMotion('push', '/alcohols/1', start);
    await Promise.resolve();
    expect(start).toHaveBeenCalledTimes(1);
    expect(root.dataset.routeMotion).toBe('push');
    navigate('/alcohols/1');
    returnWithMotion(() => navigate('/explore'));
    expect(root.dataset.routeMotion).toBe('pop');
    await Promise.resolve();
    expect(scroll).toHaveBeenCalledTimes(1);
  });
  it('화면을 빨리 바꾸면 마지막 목적지만 연다', async () => {
    const stale = jest.fn();
    const last = jest.fn();
    navigateWithMotion('tab-left', '/', stale);
    navigateWithMotion('tab-right', '/curation', last);
    await Promise.resolve();
    expect(stale).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
  });
  it('응답이 느리면 화면 잠금을 풀고 라우터를 다시 호출하지 않는다', async () => {
    const start = jest.fn();
    navigateWithMotion('push', '/alcohols/1', start);
    await Promise.resolve();
    jest.advanceTimersByTime(500);
    expect(root.dataset.routeMotion).toBeUndefined();
    navigate('/alcohols/1');
    expect(start).toHaveBeenCalledTimes(1);
  });
  it('동작 줄이기에서는 스냅숏 없이 이동한다', () => {
    const original = window.matchMedia;
    window.matchMedia = jest.fn().mockReturnValue({ matches: true });
    try {
      navigateWithMotion('review-enter', '/review/register', () =>
        navigate('/review/register'),
      );
      expect(window.location.pathname).toBe('/review/register');
      expect(doc.startViewTransition).not.toHaveBeenCalled();
    } finally {
      window.matchMedia = original;
    }
  });
  it('API가 없어도 기기 뒤로 가기로 목록이 복원된다', () => {
    delete doc.startViewTransition;
    navigateWithMotion('push', '/alcohols/1', () => navigate('/alcohols/1'));
    window.history.replaceState(null, '', '/explore');
    window.dispatchEvent(new PopStateEvent('popstate'));
    routeCommitted('/explore');
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});
