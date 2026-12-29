import { backOrHome, trackInternalHistory } from './headerBack';

describe('Navigation API가 없는 WebView의 상단 뒤로가기', () => {
  const router = { back: jest.fn(), replace: jest.fn() };
  let stop: ReturnType<typeof trackInternalHistory>;

  beforeEach(() => {
    jest.clearAllMocks();
    window.history.replaceState(null, '', '/');
    stop = trackInternalHistory();
  });

  afterEach(() => {
    stop?.();
    jest.restoreAllMocks();
  });

  it('외부 또는 직접 진입 후 주소만 교체하면 홈으로 이동한다', () => {
    jest.spyOn(window.history, 'length', 'get').mockReturnValue(3);
    window.history.replaceState({ filter: true }, '', '/settings');
    backOrHome(router);
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('내부 이동 후 주소 교체나 새로고침을 거쳐도 이전 화면으로 간다', () => {
    window.history.pushState({ page: 1 }, '', '/explore');
    expect(window.history.state.page).toBe(1);
    window.history.replaceState({ page: 2 }, '', '/explore?page=2');
    stop?.();
    stop = trackInternalHistory();

    backOrHome(router);
    expect(window.history.state.page).toBe(2);
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('처음 열었던 화면으로 돌아오면 앞으로 갈 기록만 남아 있어도 홈으로 이동한다', async () => {
    window.history.pushState({}, '', '/terms');
    const returned = new Promise((resolve) =>
      window.addEventListener('popstate', resolve, { once: true }),
    );
    window.history.back();
    await returned;
    backOrHome(router);
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.back).not.toHaveBeenCalled();
  });
});
