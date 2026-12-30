import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useRouter, useSearchParams } from 'next/navigation';
import ReviewModify from '@/app/(primary)/review/modify/page';
import ReviewRegister from '@/app/(primary)/review/register/page';
import { observeHistoryTraversal } from '@/utils/historyTraversal';
import useModalStore from '@/store/modalStore';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

jest.mock('@/hooks/useSingleApiCall', () => ({
  useSingleApiCall: () => ({
    isProcessing: false,
    executeApiCall: jest.fn(),
  }),
}));

jest.mock('@/hooks/useKeyboardVisible', () => ({
  useKeyboardVisible: () => false,
}));

jest.mock('@/app/(primary)/review/hook/useAlcoholDetails', () => ({
  useAlcoholDetails: () => ({ alcoholData: null, userRating: mockRating }),
}));

const showErrorModal = jest.fn();
let mockRating = 0;

jest.mock('@/hooks/useErrorModal', () => ({
  useErrorModal: () => ({ showErrorModal }),
}));

jest.mock('@/app/(primary)/review/hook/useReviewSubmission', () => ({
  useReviewSubmission: () => ({ submitReview: jest.fn() }),
}));

jest.mock('@/app/(primary)/review/hook/useReviewAutoSave', () => ({
  useReviewAutoSave: () => ({
    removeSavedReview: jest.fn(),
    isToastVisible: false,
    toastMessage: '',
  }),
}));

jest.mock('@/hooks/parseApiError', () => ({
  parseApiError: () => null,
}));

const mockReviewData = {
  alcoholInfo: { alcoholId: 1 },
  reviewInfo: {
    reviewContent: '기존 리뷰',
    status: 'PUBLIC',
    sizeType: null,
    price: null,
    tastingTagList: [],
    rating: 4,
    locationInfo: null,
  },
  reviewImageList: [],
};

jest.mock('@/queries/useReviewDetailQuery', () => ({
  useReviewDetailQuery: () => ({
    data: mockReviewData,
    error: null,
    isLoading: false,
    refetch: jest.fn(),
  }),
}));

jest.mock(
  '@/app/(primary)/review/_components/ReviewHeaderLayout',
  () =>
    function MockReviewHeaderLayout({ onBack }: { onBack: () => void }) {
      return <button onClick={onBack}>뒤로가기</button>;
    },
);

jest.mock('@/app/(primary)/review/_components/form/ReviewForm', () => {
  // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
  const { useFormContext } = require('react-hook-form');

  return function MockReviewForm() {
    const { setValue, watch } = useFormContext();

    return (
      <>
        <output>{watch('review')}</output>
        <button
          onClick={() =>
            setValue('review', '변경된 리뷰', { shouldDirty: true })
          }
        >
          리뷰 내용 변경
        </button>
      </>
    );
  };
});

jest.mock(
  '@/app/(primary)/review/_components/AlcoholSearchBottomSheet',
  () =>
    function MockAlcoholSearchBottomSheet() {
      return null;
    },
);

jest.mock(
  '@/components/ui/Button/Button',
  () =>
    function MockButton() {
      return <button>리뷰 저장</button>;
    },
);

beforeEach(() => {
  Object.defineProperty(window, 'navigation', {
    configurable: true,
    value: { canGoBack: true },
  });
});

afterEach(() => {
  Reflect.deleteProperty(window, 'navigation');
});

describe('ReviewModify 뒤로가기 확인 모달', () => {
  const routerBack = jest.fn();

  beforeEach(() => {
    routerBack.mockReset();
    showErrorModal.mockReset();
    useModalStore.getState().handleCloseModal();
    (useRouter as jest.Mock).mockReturnValue({ back: routerBack });
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('reviewId=1'),
    );
  });

  const openBackConfirmation = () => {
    render(<ReviewModify />);
    fireEvent.click(screen.getByRole('button', { name: '리뷰 내용 변경' }));
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }));

    return useModalStore.getState().state;
  };

  it('예를 선택하면 변경사항을 버리고 이전 화면으로 이동한다', () => {
    const modalState = openBackConfirmation();

    expect(modalState.isShowModal).toBe(true);
    act(() => modalState.handleConfirm?.());

    expect(routerBack).toHaveBeenCalledTimes(1);
    expect(useModalStore.getState().state.isShowModal).toBe(false);
  });

  it('아니요를 선택하면 모달만 닫고 수정 화면에 머문다', () => {
    const modalState = openBackConfirmation();

    act(() => modalState.handleCancel?.());

    expect(routerBack).not.toHaveBeenCalled();
    expect(useModalStore.getState().state.isShowModal).toBe(false);
  });
});

describe('ReviewRegister 뒤로가기 확인 모달', () => {
  const routerBack = jest.fn();
  const replace = jest.fn();
  let stopObserver: () => void;

  afterEach(() => stopObserver());

  beforeEach(() => {
    mockRating = 0;
    stopObserver = observeHistoryTraversal();
    replace.mockReset();
    routerBack.mockReset();
    showErrorModal.mockReset();
    useModalStore.getState().handleCloseModal();
    (useRouter as jest.Mock).mockReturnValue({
      back: routerBack,
      replace,
    });
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('alcoholId=1'),
    );
  });

  const openBackConfirmation = () => {
    render(<ReviewRegister />);
    fireEvent.click(screen.getByRole('button', { name: '리뷰 내용 변경' }));
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }));

    return useModalStore.getState().state;
  };

  it('위스키 선택 전에도 이탈을 취소하면 본문을 유지한다', () => {
    (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams());
    const modal = openBackConfirmation();

    expect(modal.isShowModal).toBe(true);
    act(() => modal.handleCancel?.());
    expect(screen.getByText('변경된 리뷰')).toBeInTheDocument();
    expect(routerBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('뒤로가기'));
    act(() => useModalStore.getState().state.handleConfirm?.());
    expect(routerBack).toHaveBeenCalledTimes(1);
  });

  it('본문을 쓴 뒤 기존 별점이 도착해도 이탈을 확인한다', () => {
    const { rerender } = render(<ReviewRegister />);
    fireEvent.click(screen.getByText('리뷰 내용 변경'));
    mockRating = 4;
    rerender(<ReviewRegister />);
    fireEvent.click(screen.getByText('뒤로가기'));
    expect(useModalStore.getState().state.isShowModal).toBe(true);
    expect(screen.getByText('변경된 리뷰')).toBeInTheDocument();
    expect(routerBack).not.toHaveBeenCalled();
  });

  it('브라우저 뒤로 가기를 취소하면 기록과 본문을 유지하고 확인하면 한 번만 나간다', async () => {
    const reviewUrl = '/review/register?alcoholId=1';
    window.history.replaceState({}, '', '/alcohols/1');
    window.history.pushState({ review: true }, '', reviewUrl);
    const length = window.history.length;
    // Next 라우터처럼 작성 화면보다 먼저 등록된 리스너로 이동을 감지한다.
    const onNavigate = jest.fn();
    window.addEventListener('popstate', onNavigate, true);
    try {
      render(<ReviewRegister />);
      fireEvent.click(screen.getByText('리뷰 내용 변경'));
      window.history.back();
      await waitFor(() =>
        expect(useModalStore.getState().state.isShowModal).toBe(true),
      );
      expect(window.location.href).toBe(window.location.origin + reviewUrl);
      expect(window.history.state).toEqual({ review: true });
      expect(window.history.length).toBe(length);
      act(() => useModalStore.getState().state.handleCancel?.());
      expect(screen.getByText('변경된 리뷰')).toBeInTheDocument();
      expect(onNavigate).not.toHaveBeenCalled();

      window.history.back();
      await waitFor(() =>
        expect(useModalStore.getState().state.isShowModal).toBe(true),
      );
      act(() => useModalStore.getState().state.handleConfirm?.());
      await waitFor(() => expect(onNavigate).toHaveBeenCalledTimes(1));
      expect(window.location.pathname).toBe('/alcohols/1');
      expect(useModalStore.getState().state.isShowModal).toBe(false);
    } finally {
      window.removeEventListener('popstate', onNavigate, true);
    }
  });

  it('테이스팅 노트만 닫을 때는 이탈 확인을 띄우지 않는다', async () => {
    window.history.replaceState({}, '', '/review/register');
    render(<ReviewRegister />);
    fireEvent.click(screen.getByText('리뷰 내용 변경'));
    window.history.pushState({ tastingNoteModal: true }, '');
    const onClose = jest.fn();
    window.addEventListener('popstate', onClose, { once: true });
    window.history.back();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(useModalStore.getState().state.isShowModal).toBe(false);
  });

  it('테이스팅 노트에서 처음 입력해도 닫은 뒤 작성 화면으로 복귀한다', () => {
    const navigation = { canGoBack: true, currentEntry: { index: 2 } };
    Object.defineProperty(window, 'navigation', {
      configurable: true,
      value: navigation,
    });
    const go = jest.spyOn(window.history, 'go').mockImplementation(() => {});
    try {
      window.history.replaceState(
        { tastingNoteModal: true },
        '',
        '/review/register',
      );
      render(<ReviewRegister />);
      fireEvent.click(screen.getByText('리뷰 내용 변경'));

      navigation.currentEntry.index = 1;
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(go).not.toHaveBeenCalled();
      navigation.currentEntry.index = 0;
      window.history.replaceState({}, '', '/alcohols/1');
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(go).toHaveBeenCalledWith(1);
    } finally {
      go.mockRestore();
    }
  });

  it('작성 중에는 문서 이탈을 막고 화면을 닫으면 해제한다', () => {
    const unload = () =>
      window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    const { unmount } = render(<ReviewRegister />);
    expect(unload()).toBe(true);
    fireEvent.click(screen.getByText('리뷰 내용 변경'));
    expect(unload()).toBe(false);
    unmount();
    expect(unload()).toBe(true);
  });

  it('입력하지 않았으면 바로 돌아간다', () => {
    render(<ReviewRegister />);
    fireEvent.click(screen.getByText('뒤로가기'));
    expect(routerBack).toHaveBeenCalledTimes(1);
    expect(useModalStore.getState().state.isShowModal).toBe(false);
  });

  it('예를 선택하면 작성 중인 리뷰를 버리고 이전 화면으로 이동한다', () => {
    const modalState = openBackConfirmation();

    expect(modalState.isShowModal).toBe(true);
    act(() => modalState.handleConfirm?.());

    expect(routerBack).toHaveBeenCalledTimes(1);
    expect(useModalStore.getState().state.isShowModal).toBe(false);
  });

  it('직접 들어온 경우에도 작성 취소를 확인한 뒤에만 홈으로 이동한다', () => {
    Reflect.deleteProperty(window, 'navigation');
    const modalState = openBackConfirmation();

    expect(replace).not.toHaveBeenCalled();
    act(() => modalState.handleConfirm?.());

    expect(routerBack).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('아니요를 선택하면 모달만 닫고 작성 화면에 머문다', () => {
    const modalState = openBackConfirmation();

    act(() => modalState.handleCancel?.());

    expect(routerBack).not.toHaveBeenCalled();
    expect(useModalStore.getState().state.isShowModal).toBe(false);
  });
});
