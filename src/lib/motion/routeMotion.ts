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

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function stopTransition() {
  running?.skipTransition();
  running = undefined;
  delete document.documentElement.dataset.routeMotion;
}

function cancel() {
  pending?.complete(false);
  stopTransition();
}

function fadeContent() {
  if (reduced()) return;
  const content =
    document.querySelector('[data-motion-content]') ??
    document.querySelector('[data-route-body]');
  content?.animate?.([{ opacity: 0.65 }, { opacity: 1 }], {
    duration: 160,
    easing: 'cubic-bezier(0.22, 0.68, 0.35, 1)',
  });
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
        if (!running) fadeContent();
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
  historyTarget = undefined;
  if (pending?.destination === pathname) {
    pending.complete(true);
    return;
  }
  cancel();
  const route = returns.at(-1);
  if (popped && route?.to === pathname) {
    restore(route);
    fadeContent();
  } else {
    returns = [];
  }
}
