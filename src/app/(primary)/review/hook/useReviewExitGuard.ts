import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { returnWithMotion } from '@/lib/motion/routeMotion';
import useModalStore from '@/store/modalStore';
import { guardHistoryTraversal } from '@/utils/historyTraversal';
import { backOrHome } from '@/utils/headerBack';

function currentIndex() {
  const { navigation } = window as Window & {
    navigation?: { currentEntry?: { index: number } };
  };
  return navigation?.currentEntry?.index;
}

export function useReviewExitGuard(isDirty: boolean) {
  const router = useRouter();
  const leaving = useRef(false);

  const confirmExit = useCallback((leave: () => void) => {
    const { state, handleModalState, handleCloseModal } =
      useModalStore.getState();
    if (state.isShowModal || leaving.current) return;

    handleModalState({
      isShowModal: true,
      mainText: '작성 중인 내용이 있습니다.\n정말 뒤로 가시겠습니까?',
      type: 'CONFIRM',
      handleCancel: handleCloseModal,
      handleConfirm: () => {
        if (leaving.current) return;
        leaving.current = true;
        handleCloseModal();
        leave();
      },
    });
  }, []);

  useEffect(() => {
    if (!isDirty) return undefined;

    const path = window.location.pathname;
    let index = currentIndex();
    let pendingDelta = 0;

    const onPop = (event: PopStateEvent) => {
      if (leaving.current) return;

      if (window.location.pathname === path) {
        // 테이스팅 노트 등 작성 화면 내부의 기록은 그대로 처리한다.
        if (!pendingDelta) {
          index = currentIndex();
          return;
        }
        event.stopImmediatePropagation();
        const delta = pendingDelta;
        pendingDelta = 0;
        confirmExit(() => {
          if (delta === -1) returnWithMotion(() => window.history.back());
          else window.history.go(delta);
        });
        return;
      }

      // popstate 시점에는 URL이 이미 바뀌었다. Next가 폼을 내리기 전에
      // 원래 기록으로 복귀하고, 확인한 경우에만 요청한 이동을 다시 실행한다.
      event.stopImmediatePropagation();
      const destination = currentIndex();
      pendingDelta =
        index != null && destination != null && destination !== index
          ? destination - index
          : -1;
      window.history.go(-pendingDelta);
    };

    const onUnload = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
      event.preventDefault();
      // 이전 WebView는 preventDefault만으로 이탈을 막지 못한다.
      // eslint-disable-next-line no-param-reassign
      event.returnValue = true;
    };

    const stopGuard = guardHistoryTraversal(onPop);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      stopGuard();
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [confirmExit, isDirty]);

  return () => {
    const leave = () => backOrHome(router);
    if (isDirty) confirmExit(leave);
    else leave();
  };
}
