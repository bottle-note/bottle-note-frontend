import type { useRouter } from 'next/navigation';
import { returnWithMotion } from '@/lib/motion/routeMotion';
import { ROUTES } from '@/constants/routes';

const INTERNAL_BACK = '__bottleNoteInternalBack';

function getNavigation() {
  return (window as Window & { navigation?: { canGoBack: boolean } })
    .navigation;
}

export function hasInternalPreviousPage(): boolean {
  // Navigation API는 현재 페이지와 출처가 같은 연속된 기록만 본다.
  return (
    getNavigation()?.canGoBack ?? window.history.state?.[INTERNAL_BACK] === true
  );
}

export function backOrHome(
  router: Pick<ReturnType<typeof useRouter>, 'back' | 'replace'>,
) {
  if (hasInternalPreviousPage()) returnWithMotion(() => router.back());
  else router.replace(ROUTES.HOME);
}

// Navigation API가 없는 WebView에서는 앱이 실제로 추가한 기록만 신뢰한다.
// replace는 새 기록을 만들지 않으므로 기존 표시만 유지한다.
export function trackInternalHistory() {
  if (getNavigation()?.canGoBack !== undefined) return undefined;

  const { history } = window;
  const { pushState, replaceState } = history;

  history.pushState = (data, title, url) => {
    pushState.call(history, { ...data, [INTERNAL_BACK]: true }, title, url);
  };
  history.replaceState = (data, title, url) => {
    const state = history.state?.[INTERNAL_BACK]
      ? { ...data, [INTERNAL_BACK]: true }
      : data;
    replaceState.call(history, state, title, url);
  };

  return () => {
    history.pushState = pushState;
    history.replaceState = replaceState;
  };
}
