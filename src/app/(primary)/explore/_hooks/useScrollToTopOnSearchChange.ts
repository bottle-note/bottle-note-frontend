import { useEffect, useRef } from 'react';

// 스크롤을 내린 채 검색 조건을 바꾸면 새 결과의 첫 항목이 고정된 검색바 뒤에 가려진다.
// 처음 그릴 때는 상세에서 돌아온 스크롤 위치를 지키기 위해 건너뛴다.
export const useScrollToTopOnSearchChange = (searchConditionKey: string) => {
  const previousKeyRef = useRef(searchConditionKey);

  useEffect(() => {
    if (previousKeyRef.current === searchConditionKey) return;
    previousKeyRef.current = searchConditionKey;
    window.scrollTo(0, 0);
  }, [searchConditionKey]);
};
