import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import RouteMotionObserver from './RouteMotionObserver';
import { navigateWithMotion } from './routeMotion';

let mockPath = '/';
jest.mock('next/navigation', () => ({ usePathname: () => mockPath }));

function screenAt(path: string) {
  mockPath = path;
  return (
    <StrictMode>
      <RouteMotionObserver />
    </StrictMode>
  );
}

describe('기본 페이지 전환', () => {
  const content = document.createElement('main');
  const animate = jest.fn();

  beforeEach(() => {
    content.dataset.routeBody = '';
    content.animate = animate;
    document.body.append(content);
  });

  afterEach(() => {
    content.remove();
    animate.mockClear();
  });

  it('첫 화면과 같은 경로는 그대로 두고 일반 이동과 복귀에 한 번씩 적용한다', () => {
    const { rerender } = render(screenAt('/'));
    rerender(screenAt('/'));
    expect(animate).not.toHaveBeenCalled();

    rerender(screenAt('/settings'));
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledWith(
      [{ left: '16px' }, { left: '0px' }],
      expect.objectContaining({ duration: 200 }),
    );

    window.dispatchEvent(new PopStateEvent('popstate'));
    rerender(screenAt('/'));
    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate).toHaveBeenLastCalledWith(
      [{ left: '-16px' }, { left: '0px' }],
      expect.objectContaining({ duration: 200 }),
    );
  });

  it('브라우저 앞으로 가기는 오른쪽에서 진입한다', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'navigation');
    const entry = { index: 0 };
    Object.defineProperty(window, 'navigation', {
      configurable: true,
      value: { currentEntry: entry },
    });
    try {
      const { rerender } = render(screenAt('/'));
      entry.index = 1;
      window.history.replaceState(null, '', '/settings');
      window.dispatchEvent(new PopStateEvent('popstate'));
      rerender(screenAt('/settings'));
      expect(animate).toHaveBeenCalledWith(
        [{ left: '16px' }, { left: '0px' }],
        expect.objectContaining({ duration: 200 }),
      );
    } finally {
      window.history.replaceState(null, '', '/');
      if (original) Object.defineProperty(window, 'navigation', original);
      else Reflect.deleteProperty(window, 'navigation');
    }
  });

  it('연속 이동하면 이전 슬라이드를 중단하고 마지막 화면만 움직인다', () => {
    const cancel = jest.fn();
    animate.mockReturnValueOnce({ cancel });
    const { rerender } = render(screenAt('/'));
    rerender(screenAt('/settings'));
    rerender(screenAt('/login'));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledTimes(2);
  });

  it('전용 모션이 실행되면 기본 전환을 겹치지 않는다', async () => {
    const doc = document as Document & { startViewTransition?: jest.Mock };
    doc.startViewTransition = jest.fn((update: () => Promise<void>) => ({
      finished: Promise.resolve().then(update),
      skipTransition: jest.fn(),
    }));
    try {
      const { rerender } = render(screenAt('/'));
      navigateWithMotion('tab-right', '/explore', () => {
        rerender(screenAt('/explore'));
      });
      await Promise.resolve();
      expect(doc.startViewTransition).toHaveBeenCalledTimes(1);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      delete doc.startViewTransition;
    }
  });

  it('동작 줄이기에서는 기본 전환도 생략한다', () => {
    const original = window.matchMedia;
    window.matchMedia = jest.fn().mockReturnValue({ matches: true });
    try {
      const { rerender } = render(screenAt('/'));
      rerender(screenAt('/bartender-note'));
      expect(animate).not.toHaveBeenCalled();
    } finally {
      window.matchMedia = original;
    }
  });
});
