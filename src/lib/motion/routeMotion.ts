import { historyIndex } from '@/utils/historyTraversal';

type Entry = 'push' | 'tab-left' | 'tab-right' | 'review-enter';
type Motion = Entry | 'pop' | 'review-exit';

interface Transition {
  ready?: Promise<void>;
  finished: Promise<void>;
  skipTransition(): void;
}

interface Change {
  destination: string;
  complete: (committed: boolean) => void;
}

interface ReturnRoute {
  from: string;
  to: string;
  motion: 'pop' | 'review-exit';
  scroll: number;
}

let pending: Change | undefined;
let running: Transition | undefined;
let returns: ReturnRoute[] = [];
let historyTarget: string | undefined;
let previousIndex: number | undefined;
let slide: Animation | undefined;

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function stopTransition() {
  running?.skipTransition();
  running = undefined;
  delete document.documentElement.dataset.routeMotion;
}

function cancel() {
  slide?.cancel();
  slide = undefined;
  pending?.complete(false);
  stopTransition();
}

function slideContent(fromLeft: boolean) {
  if (reduced()) return;
  const content =
    document.querySelector('[data-motion-content]') ??
    document.querySelector('[data-route-body]');
  // transform으로 본문을 옮기면 내부 fixed 버튼의 기준이 뷰포트에서 본문으로 바뀐다.
  slide = content?.animate?.(
    [{ left: fromLeft ? '-16px' : '16px' }, { left: '0px' }],
    { duration: 200, easing: 'cubic-bezier(0.22, 0.68, 0.35, 1)' },
  );
}

// Next 라우터 호출은 동기식이지만 목적지의 React 커밋은 나중에 올 수 있다.
function changeRoute(
  motion: Motion,
  destination: string,
  navigate: () => void,
  onCommit: () => void,
) {
  cancel();
  const doc = document as Document & {
    startViewTransition?: (update: () => Promise<void>) => Transition;
  };
  const useSnapshots = !reduced() && !!doc.startViewTransition;
  let release: () => void;
  const committed = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started = false;
  const change: Change = {
    destination,
    complete(success) {
      if (pending !== change) return;
      pending = undefined;
      window.clearTimeout(expiry);
      window.clearTimeout(snapshotDeadline);
      if (success) {
        onCommit();
        if (!running) {
          slideContent(
            motion === 'pop' ||
              motion === 'review-exit' ||
              motion === 'tab-left',
          );
        }
      } else {
        stopTransition();
      }
      release();
    },
  };
  pending = change;
  const start = () => {
    if (pending === change && !started) {
      started = true;
      navigate();
    }
    return committed;
  };
  // 느린 연결에서 새 화면이 준비될 때까지 WebView 전체가 멈추지 않도록 한다.
  const snapshotDeadline = window.setTimeout(() => {
    if (pending !== change) return;
    stopTransition();
    release();
    start();
  }, 450);
  const expiry = window.setTimeout(() => change.complete(false), 10000);
  if (!useSnapshots) {
    start();
    return;
  }
  doc.documentElement.dataset.routeMotion = motion;
  try {
    const transition = doc.startViewTransition!(start);
    // skipTransition은 ready를 거부하지만 라우팅 자체는 계속된다.
    transition.ready?.catch(() => undefined);
    running = transition;
    const cleanUp = () => {
      if (running === transition) {
        running = undefined;
        delete doc.documentElement.dataset.routeMotion;
      }
    };
    transition.finished.then(cleanUp, cleanUp);
  } catch {
    stopTransition();
    start();
  }
}

export function navigateWithMotion(
  motion: Entry,
  href: string,
  navigate: () => void,
) {
  const destination = new URL(href, window.location.href).pathname;
  const from = window.location.pathname;
  const scroll = window.scrollY;
  if (destination === from) {
    cancel();
    navigate();
    return;
  }
  changeRoute(motion, destination, navigate, () => {
    if (motion === 'push' || motion === 'review-enter') {
      returns.push({
        from: destination,
        to: from,
        motion: motion === 'push' ? 'pop' : 'review-exit',
        scroll,
      });
    } else {
      returns = [];
    }
  });
}

function restore(route: ReturnRoute) {
  returns.pop();
  window.scrollTo({ top: route.scroll, behavior: 'instant' });
}

export function returnWithMotion(back: () => void) {
  const route = returns.at(-1);
  if (!route || route.from !== window.location.pathname) {
    cancel();
    back();
    return;
  }
  changeRoute(route.motion, route.to, back, () => restore(route));
}

export function observeHistory() {
  previousIndex = historyIndex();
  const onPop = () => {
    historyTarget = window.location.pathname;
  };
  window.addEventListener('popstate', onPop, true);
  return () => {
    window.removeEventListener('popstate', onPop, true);
    cancel();
    returns = [];
    historyTarget = undefined;
  };
}

export function routeCommitted(pathname: string) {
  const popped = historyTarget === pathname;
  const index = historyIndex();
  // popstate는 앞으로 가기에도 발생한다. 기록 순서를 알 수 없는 WebView에서는 뒤로 가기로 본다.
  const back =
    popped && (index == null || previousIndex == null || index < previousIndex);
  previousIndex = index;
  historyTarget = undefined;
  if (pending?.destination === pathname) {
    pending.complete(true);
    return;
  }
  cancel();
  const route = returns.at(-1);
  if (back && route?.to === pathname) {
    restore(route);
  } else {
    returns = [];
  }
  slideContent(back);
}
