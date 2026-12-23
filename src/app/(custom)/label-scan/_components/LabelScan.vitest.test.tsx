import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthSession,
  getAuthSnapshot,
  resetAuthSessionForTest,
  setAuthenticatedSession,
} from '@/lib/auth/session-store';
import useModalStore from '@/store/modalStore';
import LabelScan from './LabelScan';

const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn() };

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    onError,
  }: {
    src: string;
    alt: string;
    onError?: () => void;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} onError={onError} />
  ),
}));
vi.mock('@/components/ui/Display/BaseImage', () => ({ default: () => null }));
vi.mock('@/components/ui/Loading/Loading', () => ({ default: () => null }));

const quota = {
  limit: 10,
  used: 7,
  pending: 0,
  remaining: 3,
  resetsAt: '2026-12-24T00:00:00+09:00',
};
const analysis = {
  analysisId: 123,
  outcome: 'MATCHED',
  alcohol: {
    alcoholId: 31,
    korName: '글렌 12년',
    engName: 'Glen 12',
    age: '12',
    imageUrl: null,
  },
  candidates: [],
  label: { name: 'Glen 12', age: 12, visibleText: null },
  registrationAvailable: false,
  registrationRequested: false,
  quota: { ...quota, used: 8, remaining: 2 },
};
const noMatch = {
  ...analysis,
  outcome: 'NO_MATCH',
  alcohol: null,
  registrationAvailable: true,
};

type Handler = () => Response | Promise<Response>;

const ok = (data: unknown) => () =>
  new Response(JSON.stringify({ code: 200, data, errors: [] }));
const fail =
  (status: number, code: string, message: string, charged?: boolean) => () =>
    new Response(
      JSON.stringify({
        code: status,
        data: [],
        errors: [{ code, message }],
        meta: { charged },
      }),
      { status },
    );

const handlers: Record<string, Handler> = {};
const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
  const handler = handlers[url.replace('/bottle-api/v1/vision/', '')];
  if (!handler) throw new Error(`Unexpected request: ${url}`);
  return handler();
});

const requestsTo = (path: string) =>
  fetchMock.mock.calls.filter(([url]) => url.endsWith(`/vision/${path}`));

const photo = (size = 3, type = 'image/jpeg') =>
  new File([new Uint8Array(size)], 'label.jpg', { type });

const selectPhoto = (file = photo()) =>
  fireEvent.change(screen.getByLabelText('라벨 사진 선택'), {
    target: { files: [file] },
  });

const logIn = (userId = 1) =>
  setAuthenticatedSession({
    accessToken: 'access-token',
    user: {
      userId,
      sub: 'tester@bottle-note.com',
      profile: null,
      roles: 'ROLE_USER',
    },
  });

const renderScan = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LabelScan />
    </QueryClientProvider>,
  );

describe('라벨 스캔', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/label-scan');
    resetAuthSessionForTest();
    logIn();
    delete handlers['analyses/123'];
    handlers.quota = ok(quota);
    handlers.analyses = ok(analysis);
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    delete window.AppBridge;
    useModalStore.getState().handleCloseModal();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockClear();
    Object.values(router).forEach((mock) => mock.mockClear());
  });

  it('비로그인이면 요청 없이 로그인 후 돌아올 주소로 보낸다', () => {
    window.history.replaceState(null, '', '/label-scan');
    clearAuthSession();
    renderScan();

    expect(router.replace).toHaveBeenCalledWith(
      '/login?returnTo=%2Flabel-scan&required=1',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['quota', 'registration-requests'])(
    '이전 계정의 %s 401 응답 후에도 새 계정을 유지한다',
    async (request) => {
      let finish!: (response: Response) => void;
      handlers[request] = () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        });
      handlers.analyses = ok(noMatch);
      renderScan();
      if (request === 'registration-requests') {
        await screen.findByText('사진 촬영');
        selectPhoto();
        fireEvent.click(await screen.findByText('위스키 추가 요청'));
        fireEvent.click(screen.getByText('추가 요청 보내기'));
      }
      await waitFor(() => expect(requestsTo(request)).toHaveLength(1));
      handlers.quota = ok(quota);
      act(() => logIn(2));
      await screen.findByText('사진 촬영');
      await act(async () => {
        finish(fail(401, 'JWT_TOKEN_EXCEPTION', '세션 만료')());
      });
      expect(router.replace).not.toHaveBeenCalled();
      expect(screen.getByText('사진 촬영')).toBeInTheDocument();
    },
  );

  it.each(['분석 중', '토큰 갱신 중'])(
    '%s 계정 전환 시 이전 사진을 다시 보내지 않는다',
    async (stage) => {
      let finish!: (response: Response) => void;
      const delayed = () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        });
      const expired = fail(403, 'EXPIRED_TOKEN', '세션 만료');
      handlers.analyses = stage === '분석 중' ? delayed : expired;
      handlers['/api/auth/refresh'] = delayed;
      renderScan();
      await screen.findByText('사진 촬영');
      selectPhoto();
      await waitFor(() => expect(finish).toBeDefined());
      act(() => logIn(2));
      await screen.findByText('사진 촬영');
      handlers.analyses = ok(analysis);
      await act(async () => {
        finish(
          stage === '분석 중'
            ? expired()
            : new Response(
                JSON.stringify({
                  accessToken: 'test',
                  user: { userId: 1, roles: 'ROLE_USER' },
                }),
              ),
        );
        await vi.dynamicImportSettled();
      });
      expect(requestsTo('analyses')).toHaveLength(1);
      expect(getAuthSnapshot().session?.user.userId).toBe(2);
      expect(screen.getByText('사진 촬영')).toBeInTheDocument();
    },
  );

  it('연달아 선택해도 사진 한 장만 multipart로 보내고 상세로 이동한다', async () => {
    renderScan();
    await screen.findByText('오늘 3장 남음');
    expect(screen.getByText(/12월 24일/)).toBeInTheDocument();

    selectPhoto();
    selectPhoto();
    fireEvent.click(await screen.findByText('위스키 상세 보기'));

    const requests = requestsTo('analyses');
    expect(requests).toHaveLength(1);
    const init = requests[0][1] as RequestInit;
    expect((init.body as FormData).getAll('photo')).toHaveLength(1);
    expect((init.headers as Headers).has('Content-Type')).toBe(false);
    expect(router.push).toHaveBeenCalledWith('/alcohols/31');
    expect(await screen.findByText('오늘 2장 남음')).toBeInTheDocument();
  });

  it('앱에서 취소하면 분석하지 않고, 사진을 받으면 실제 형식으로 보낸다', async () => {
    const postMessage = vi
      .fn()
      .mockResolvedValueOnce({ status: 'cancelled' })
      .mockResolvedValueOnce({
        status: 'success',
        mimeType: 'image/jpeg',
        base64: btoa('photo'),
      });
    window.AppBridge = { scanLabel: { postMessage } };
    renderScan();

    fireEvent.click(await screen.findByText('사진 촬영'));
    expect(postMessage).toHaveBeenCalledWith({
      remaining: 3,
      resetsAt: quota.resetsAt,
      source: 'camera',
    });
    await act(async () => {});
    expect(requestsTo('analyses')).toHaveLength(0);

    fireEvent.click(screen.getByText('앨범에서 선택'));
    await screen.findByText('위스키 상세 보기');
    const body = requestsTo('analyses')[0][1]?.body as FormData;
    expect((body.get('photo') as File).type).toBe('image/jpeg');
  });

  it.each([
    [{ status: 'error', code: 'CAMERA_UNAVAILABLE' }, /카메라를 열지 못했어요/],
    [{ success: true }, /사진을 열 수 없어요/],
  ])('앱 응답 %j는 분석 없이 오류로 안내한다', async (response, message) => {
    window.AppBridge = {
      scanLabel: { postMessage: vi.fn().mockResolvedValue(response) },
    };
    renderScan();
    fireEvent.click(await screen.findByText('사진 촬영'));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(requestsTo('analyses')).toHaveLength(0);
  });

  it.each([
    [{ used: 9, pending: 1, remaining: 0 }, '마지막 사진을 확인 중이에요'],
    [{ used: 10, pending: 0, remaining: 0 }, '오늘 사진을 모두 썼어요'],
  ])('남은 장수가 없으면 상태를 구분한다', async (usage, title) => {
    handlers.quota = ok({ ...quota, ...usage });
    renderScan();

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.queryByText('사진 촬영')).toBeNull();
  });

  it('한도 조회에 실패하면 조회만 다시 한다', async () => {
    handlers.quota = fail(503, 'ANALYSIS_QUOTA_UNAVAILABLE', '확인 불가');
    renderScan();
    const refresh = await screen.findByText('남은 장수 확인');

    handlers.quota = ok(quota);
    fireEvent.click(refresh);
    expect(await screen.findByText('사진 촬영')).toBeInTheDocument();
    expect(requestsTo('analyses')).toHaveLength(0);
  });

  it('분석에 실패하면 다시 보내지 않고 한도만 다시 읽는다', async () => {
    handlers.analyses = fail(502, 'LABEL_READER_REJECTED', '판독 실패', true);
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();

    expect(await screen.findByText('판독 실패')).toBeInTheDocument();
    expect(
      screen.getByText('분석 횟수에서 1장이 차감됐어요.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(requestsTo('quota')).toHaveLength(2));
    expect(requestsTo('analyses')).toHaveLength(1);
  });

  it('응답을 받지 못하면 차감 여부를 추측하지 않는다', async () => {
    handlers.analyses = () => Promise.reject(new TypeError('Failed to fetch'));
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();

    expect(
      await screen.findByText('검색을 마치지 못했어요'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/차감/)).toBeNull();
    expect(requestsTo('analyses')).toHaveLength(1);
  });

  it('줄일 수 없는 큰 사진은 보내지 않는다', async () => {
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto(photo(4 * 1024 * 1024 + 1));

    expect(await screen.findByText(/사진을 열 수 없어요/)).toBeInTheDocument();
    expect(requestsTo('analyses')).toHaveLength(0);
  });

  it('추가 요청이 끊기면 같은 분석 ID로 요청만 다시 보낸다', async () => {
    handlers.analyses = ok(noMatch);
    handlers['registration-requests'] = fail(500, 'UNKNOWN_ERROR', '오류');
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();

    fireEvent.click(await screen.findByText('위스키 추가 요청'));
    expect(requestsTo('registration-requests')).toHaveLength(0);
    fireEvent.click(screen.getByText('추가 요청 보내기'));
    await waitFor(() =>
      expect(useModalStore.getState().state.isShowModal).toBe(true),
    );

    handlers['registration-requests'] = ok({
      registrationId: 1,
      analysisId: 123,
    });
    fireEvent.click(await screen.findByText('추가 요청 보내기'));
    expect(
      await screen.findByText('추가 요청을 접수했어요'),
    ).toBeInTheDocument();

    const bodies = requestsTo('registration-requests').map(
      ([, init]) => init?.body,
    );
    expect(bodies).toEqual(['{"analysisId":123}', '{"analysisId":123}']);
    expect(requestsTo('analyses')).toHaveLength(1);
  });

  it('계정이 바뀌면 이전 결과를 보여 주지 않는다', async () => {
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();
    await screen.findByText('글렌 12년');

    act(() => logIn(2));
    expect(screen.queryByText('글렌 12년')).toBeNull();
    expect(await screen.findByText('사진 촬영')).toBeInTheDocument();
  });

  it('사진을 고르는 중 계정이 바뀌면 이전 사진을 보내지 않는다', async () => {
    let returnPhoto!: (result: unknown) => void;
    const pendingPhoto = new Promise((resolve) => {
      returnPhoto = resolve;
    });
    const postMessage = vi.fn().mockReturnValue(pendingPhoto);
    window.AppBridge = { scanLabel: { postMessage } };
    renderScan();
    fireEvent.click(await screen.findByText('사진 촬영'));
    expect(postMessage).toHaveBeenCalledTimes(1);

    act(() => logIn(2));
    await screen.findByText('사진 촬영');
    await act(async () => {
      returnPhoto({
        status: 'success',
        mimeType: 'image/jpeg',
        base64: btoa('photo'),
      });
      // 업로드가 시작될 수 있는 비동기 단계를 모두 흘려보낸다.
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(requestsTo('analyses')).toHaveLength(0);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(screen.getByText('사진 촬영')).toBeInTheDocument();
  });

  describe('결과 복원', () => {
    const openResult = (analysisId = '123') => {
      window.history.replaceState(
        null,
        '',
        `/label-scan?analysisId=${analysisId}`,
      );
      return renderScan();
    };
    const savedPhoto = () => screen.queryByAltText('선택한 라벨 사진');

    it('첫 결과는 다시 조회하지 않고 현재 기록의 주소만 바꾼다', async () => {
      renderScan();
      await screen.findByText('사진 촬영');
      const historyLength = window.history.length;
      selectPhoto();
      await screen.findByText('글렌 12년');

      expect(window.location.search).toBe('?analysisId=123');
      expect(window.history.length).toBe(historyLength);
      expect(requestsTo('analyses')).toHaveLength(1);
      expect(requestsTo('analyses/123')).toHaveLength(0);
    });

    it('상세에서 돌아오면 사진을 보내지 않고 결과와 한도를 조회한다', async () => {
      const view = renderScan();
      await screen.findByText('사진 촬영');
      selectPhoto();
      await screen.findByText('글렌 12년');
      view.unmount();
      fetchMock.mockClear();

      handlers['analyses/123'] = ok({ ...analysis, quota: undefined });
      renderScan();

      expect(await screen.findByText('글렌 12년')).toBeInTheDocument();
      expect(await screen.findByText('오늘 3장 남음')).toBeInTheDocument();
      expect(requestsTo('analyses/123')).toHaveLength(1);
      expect(requestsTo('quota')).toHaveLength(1);
      expect(requestsTo('analyses')).toHaveLength(0);
    });

    it('로그인하면 보던 결과 주소로 돌아온다', () => {
      clearAuthSession();
      openResult();

      expect(router.replace).toHaveBeenCalledWith(
        '/login?returnTo=%2Flabel-scan%3FanalysisId%3D123&required=1',
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('없는 결과는 안내하고 새로 찾을 수 있게 한다', async () => {
      handlers['analyses/123'] = fail(404, 'ANALYSIS_NOT_FOUND', '없음');
      openResult();

      fireEvent.click(await screen.findByText('새 사진으로 찾기'));
      expect(await screen.findByText('사진 촬영')).toBeInTheDocument();
      expect(window.location.search).toBe('');
      expect(requestsTo('analyses/123')).toHaveLength(1);
    });

    it.each(['abc', '0', '-1', '1.5', '99999999999999999999', ''])(
      '잘못된 ID "%s"는 조회하지 않는다',
      async (analysisId) => {
        openResult(analysisId);
        expect(
          await screen.findByText('검색 결과를 볼 수 없어요'),
        ).toBeInTheDocument();
        await waitFor(() => expect(requestsTo('quota')).toHaveLength(1));
        expect(fetchMock).toHaveBeenCalledTimes(1);
      },
    );

    it('연결이 끊기면 사용자가 결과 조회만 다시 한다', async () => {
      handlers['analyses/123'] = () =>
        Promise.reject(new TypeError('Failed to fetch'));
      openResult();
      const retry = await screen.findByText('다시 불러오기');
      expect(requestsTo('analyses/123')).toHaveLength(1);

      handlers['analyses/123'] = ok(analysis);
      fireEvent.click(retry);
      expect(await screen.findByText('글렌 12년')).toBeInTheDocument();
      expect(requestsTo('analyses')).toHaveLength(0);
    });

    it('남은 장수가 없어도 복원한 결과로 추가를 요청한다', async () => {
      handlers.quota = ok({ ...quota, used: 10, remaining: 0 });
      handlers['analyses/123'] = ok(noMatch);
      handlers['registration-requests'] = ok({
        registrationId: 1,
        analysisId: 123,
      });
      openResult();
      await screen.findByText('오늘 0장 남음');
      expect(screen.queryByText('다시 찾기')).toBeNull();

      fireEvent.click(screen.getByText('위스키 추가 요청'));
      fireEvent.click(screen.getByText('추가 요청 보내기'));
      expect(
        await screen.findByText('추가 요청을 접수했어요'),
      ).toBeInTheDocument();
      expect(requestsTo('registration-requests')).toHaveLength(1);
      expect(requestsTo('analyses')).toHaveLength(0);
    });

    it('이미 접수한 결과는 다시 요청할 수 없다', async () => {
      handlers['analyses/123'] = ok({
        ...noMatch,
        registrationRequested: true,
      });
      openResult();

      expect(
        await screen.findByText('추가 요청을 접수했어요'),
      ).toBeInTheDocument();
      expect(screen.queryByText('위스키 추가 요청')).toBeNull();
    });

    it('만료된 사진 주소를 갱신하고, 새 주소도 바로 실패하면 조회를 멈춘다', async () => {
      let version = 0;
      handlers['analyses/123'] = () => {
        version += 1;
        return ok({ ...noMatch, photoUrl: `https://photo.test/${version}` })();
      };
      const startedAt = Date.now();
      const now = vi.spyOn(Date, 'now').mockReturnValue(startedAt);
      const findPhoto = (expected: number) =>
        waitFor(() =>
          expect(savedPhoto()).toHaveAttribute(
            'src',
            `https://photo.test/${expected}`,
          ),
        );
      openResult();
      await findPhoto(1);
      fireEvent.error(savedPhoto() as HTMLElement);
      await findPhoto(2);

      now.mockReturnValue(startedAt + 5 * 60 * 1000);
      fireEvent.error(savedPhoto() as HTMLElement);
      await findPhoto(3);

      fireEvent.error(savedPhoto() as HTMLElement);
      await act(async () => {});
      expect(savedPhoto()).toBeNull();
      expect(requestsTo('analyses/123')).toHaveLength(3);
      expect(screen.getByText('위스키 추가 요청')).toBeInTheDocument();
      expect(requestsTo('analyses')).toHaveLength(0);
    });

    it('HEIC 사진은 서버가 변환한 사진으로 보여 준다', async () => {
      handlers.analyses = ok(noMatch);
      handlers['analyses/123'] = ok({
        ...noMatch,
        photoUrl: 'https://photo.test/converted',
      });
      renderScan();
      await screen.findByText('사진 촬영');
      selectPhoto(photo(3, 'image/heic'));

      expect(await screen.findByAltText('선택한 라벨 사진')).toHaveAttribute(
        'src',
        'https://photo.test/converted',
      );
      expect(requestsTo('analyses/123')).toHaveLength(1);
      expect(requestsTo('analyses')).toHaveLength(1);
    });

    it('복원한 결과에서 다시 찾으면 새 사진 한 장만 보내고 주소를 바꾼다', async () => {
      handlers['analyses/123'] = ok({
        ...noMatch,
        outcome: 'UNREADABLE',
        registrationAvailable: false,
      });
      handlers.analyses = ok({ ...analysis, analysisId: 456 });
      openResult();
      await screen.findByText('오늘 3장 남음');
      const openPicker = vi
        .spyOn(HTMLInputElement.prototype, 'click')
        .mockImplementation(() => {});
      fireEvent.click(screen.getByText('다시 찾기'));
      expect(openPicker).toHaveBeenCalledTimes(1);

      selectPhoto();
      selectPhoto();
      expect(await screen.findByText('글렌 12년')).toBeInTheDocument();
      expect(window.location.search).toBe('?analysisId=456');
      expect(requestsTo('analyses')).toHaveLength(1);
    });

    it('보던 중 계정이 바뀌면 이전 계정의 결과를 조회하지 않는다', async () => {
      handlers['analyses/123'] = ok(analysis);
      openResult();
      await screen.findByText('글렌 12년');

      act(() => logIn(2));
      expect(screen.queryByText('글렌 12년')).toBeNull();
      expect(await screen.findByText('사진 촬영')).toBeInTheDocument();
      expect(window.location.search).toBe('');
      expect(requestsTo('analyses/123')).toHaveLength(1);
    });
  });
});
