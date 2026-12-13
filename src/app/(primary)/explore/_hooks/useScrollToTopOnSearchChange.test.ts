// eslint-disable-next-line import/no-extraneous-dependencies
import { renderHook } from '@testing-library/react';
import { useScrollToTopOnSearchChange } from './useScrollToTopOnSearchChange';

describe('useScrollToTopOnSearchChange', () => {
  let scrollTo: jest.SpyInstance;

  beforeEach(() => {
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    scrollTo.mockRestore();
  });

  it('검색 조건이 바뀌면 첫 결과가 보이도록 맨 위로 스크롤한다', () => {
    const { rerender } = renderHook(
      ({ key }) => useScrollToTopOnSearchChange(key),
      { initialProps: { key: '["글렌"]' } },
    );

    rerender({ key: '["글렌피딕"]' });

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('처음 그릴 때와 조건이 그대로일 때는 스크롤 위치를 유지한다', () => {
    const { rerender } = renderHook(
      ({ key }) => useScrollToTopOnSearchChange(key),
      { initialProps: { key: '["글렌"]' } },
    );

    rerender({ key: '["글렌"]' });

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
