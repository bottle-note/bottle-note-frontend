import { type RefObject, useLayoutEffect, useState } from 'react';

const measureDocumentOffsetTop = (element: HTMLElement) =>
  element.getBoundingClientRect().top + window.scrollY;

// 검색창이 고정 영역에 붙거나 로고 헤더가 숨으면 목록 시작 위치가 바뀐다.
// 이때 문서 높이도 함께 바뀌므로 body 크기 변화에 맞춰 다시 잰다.
export const useDocumentOffsetTop = (ref: RefObject<HTMLElement>) => {
  const [offsetTop, setOffsetTop] = useState(0);

  useLayoutEffect(() => {
    const updateOffsetTop = () => {
      if (!ref.current) return;
      const nextOffsetTop = measureDocumentOffsetTop(ref.current);
      setOffsetTop((current) =>
        Math.abs(current - nextOffsetTop) < 1 ? current : nextOffsetTop,
      );
    };

    updateOffsetTop();
    window.addEventListener('resize', updateOffsetTop);
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(updateOffsetTop);
    observer?.observe(document.body);

    return () => {
      window.removeEventListener('resize', updateOffsetTop);
      observer?.disconnect();
    };
  }, [ref]);

  return offsetTop;
};
