type TraversalGuard = (event: PopStateEvent) => void;

let guard: TraversalGuard | undefined;

export function historyIndex() {
  const { navigation } = window as Window & {
    navigation?: { currentEntry?: { index: number } };
  };
  return navigation?.currentEntry?.index;
}

// Chrome은 window의 popstate를 등록 순서대로 처리할 수 있다.
// Next 라우터가 작성 화면을 없애기 전에 루트에서 먼저 구독한다.
export function observeHistoryTraversal() {
  const onPop = (event: PopStateEvent) => guard?.(event);
  window.addEventListener('popstate', onPop, true);
  return () => window.removeEventListener('popstate', onPop, true);
}

export function guardHistoryTraversal(onPop: TraversalGuard) {
  guard = onPop;
  return () => {
    if (guard === onPop) guard = undefined;
  };
}
