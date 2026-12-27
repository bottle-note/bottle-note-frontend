import { StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  renderHook,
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
import { useScanDetailEntry } from '@/components/domain/label-scan/scanNavigation';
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
const event = (name: string, data: unknown) =>
  `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const stream = (body: BodyInit) =>
  new Response(body, {
    headers: { 'Content-Type': 'text/event-stream;charset=UTF-8' },
  });
const completed = (data: unknown) => () => stream(event('completed', data));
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

const renderScan = (strict = false, client = new QueryClient()) =>
  render(
    <QueryClientProvider client={client}>
      {strict ? (
        <StrictMode>
          <LabelScan />
        </StrictMode>
      ) : (
        <LabelScan />
      )}
    </QueryClientProvider>,
  );

describe('라벨 스캔', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/label-scan');
    resetAuthSessionForTest();
    logIn();
    delete handlers['analyses/123'];
    handlers.quota = ok(quota);
    handlers['analyses/stream'] = completed(analysis);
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
      handlers['analyses/stream'] = completed(noMatch);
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
      handlers['analyses/stream'] = stage === '분석 중' ? delayed : expired;
      handlers['/api/auth/refresh'] = delayed;
      renderScan();
      await screen.findByText('사진 촬영');
      selectPhoto();
      await waitFor(() => expect(finish).toBeDefined());
      act(() => logIn(2));
      await screen.findByText('사진 촬영');
      handlers['analyses/stream'] = completed(analysis);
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
      expect(requestsTo('analyses/stream')).toHaveLength(1);
      expect(getAuthSnapshot().session?.user.userId).toBe(2);
      expect(screen.getByText('사진 촬영')).toBeInTheDocument();
    },
  );

  it('연달아 선택해도 사진 한 장만 multipart로 보내고 상세로 이동한다', async () => {
    renderScan();
    await screen.findByText('사진 촬영');
    expect(screen.queryByText(/장 남|12월 24일/)).toBeNull();

    selectPhoto();
    selectPhoto();
    fireEvent.click(await screen.findByText('위스키 상세 보기'));

    const requests = requestsTo('analyses/stream');
    expect(requests).toHaveLength(1);
    const init = requests[0][1] as RequestInit;
    expect(init.method).toBe('POST');
    expect((init.headers as Headers).get('Accept')).toBe('text/event-stream');
    expect((init.headers as Headers).get('Authorization')).toBe(
      'Bearer access-token',
    );
    expect(requestsTo('analyses')).toHaveLength(0);
    expect((init.body as FormData).getAll('photo')).toHaveLength(1);
    expect((init.headers as Headers).has('Content-Type')).toBe(false);
    expect(router.push).toHaveBeenCalledWith('/alcohols/31');
    expect(screen.queryByText(/장 남/)).toBeNull();
  });

  it('조각난 진행 이벤트를 받아 완료 전에 단계를 바꾸고 한국어 결과를 읽는다', async () => {
    let channel!: ReadableStreamDefaultController<Uint8Array>;
    const encoder = new TextEncoder();
    handlers['analyses/stream'] = () =>
      stream(
        new ReadableStream({
          start(controller) {
            channel = controller;
          },
        }),
      );
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();
    await waitFor(() => expect(channel).toBeDefined());
    const stages = [
      ['CHECKING_PHOTO', '사진을 확인하고 있어요'],
      ['READING_LABEL', '제품명과 숙성 연수를 읽고 있어요'],
      ['MATCHING', '위스키를 찾고 있어요'],
      ['FINALIZING', '결과를 저장하고 있어요'],
    ];
    for (const [stage, text] of stages) {
      const frame = event('progress', { stage }).replaceAll('\n', '\r\n');
      channel.enqueue(encoder.encode(':keep-alive\n\n' + frame.slice(0, -1)));
      channel.enqueue(encoder.encode(frame.slice(-1)));
      expect(await screen.findByText(text)).toBeInTheDocument();
    }
    const bytes = encoder.encode(event('completed', analysis));
    const split = bytes.findIndex((byte) => byte > 127) + 1;
    channel.enqueue(bytes.slice(0, split));
    channel.enqueue(bytes.slice(split));
    expect(await screen.findByText('글렌 12년')).toBeInTheDocument();
    expect(requestsTo('analyses/stream')).toHaveLength(1);
  });

  it('판독을 생략하고 한 번에 온 여러 이벤트도 서버 순서와 점수대로 표시한다', async () => {
    const candidates = [0.4, 0.9, 0.9, 0, null].map((decisionScore, i) => ({
      ...analysis.alcohol,
      alcoholId: i + 1,
      korName: `후보 ${i}`,
      decisionScore,
    }));
    handlers['analyses/stream'] = () =>
      stream(
        event('progress', { stage: 'CHECKING_PHOTO' }) +
          event('progress', { stage: 'MATCHING' }) +
          event('completed', { ...noMatch, outcome: 'CANDIDATES', candidates }),
      );
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();
    await screen.findByText('어떤 위스키인가요?');
    expect(screen.getAllByText(/^후보 /).map((row) => row.textContent)).toEqual(
      candidates.map((c) => c.korName),
    );
    const bars = screen.getAllByRole('meter');
    expect(bars.map((bar) => bar.getAttribute('aria-valuenow'))).toEqual([
      '0.4',
      '0.9',
      '0.9',
      '0',
    ]);
    expect(
      bars.map((bar) => (bar.firstElementChild as HTMLElement).style.width),
    ).toEqual(['40%', '90%', '90%', '0%']);
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('후보 1'));
    expect(router.push).toHaveBeenCalledWith('/alcohols/2');
  });

  it.each([true, false, undefined])(
    'HTTP 200 중 시간 초과가 오면 차감 정보(%s)만 안내하고 한도만 갱신한다',
    async (charged) => {
      handlers['analyses/stream'] = () =>
        stream(
          event('error', {
            code: 504,
            errors: [
              { code: 'ANALYSIS_TIMEOUT', message: '분석 시간이 초과됐어요' },
            ],
            meta: { charged },
          }),
        );
      renderScan();
      await screen.findByText('사진 촬영');
      selectPhoto();
      await screen.findByText('분석 시간이 초과됐어요');
      if (charged === undefined) expect(screen.queryByText(/차감/)).toBeNull();
      else
        expect(
          screen.getByText(charged ? /1장이 차감/ : /차감되지/),
        ).toBeInTheDocument();
      expect(requestsTo('quota')).toHaveLength(2);
      expect(requestsTo('analyses/stream')).toHaveLength(1);
      expect(requestsTo('analyses')).toHaveLength(0);
    },
  );

  it.each([
    ':keep-alive\n\n',
    'event:completed\ndata:{\n\n',
    event('completed', {}),
  ])(
    '종료 이벤트가 없거나 깨지면 대기를 끝내고 한도만 확인한다 (%s)',
    async (body) => {
      handlers['analyses/stream'] = () => stream(body);
      renderScan();
      await screen.findByText('사진 촬영');
      selectPhoto();
      await screen.findByText('검색을 마치지 못했어요');
      expect(screen.queryByText(/차감/)).toBeNull();
      expect(requestsTo('quota')).toHaveLength(2);
      expect(requestsTo('analyses/stream')).toHaveLength(1);
      expect(requestsTo('analyses')).toHaveLength(0);
    },
  );

  it('스트림이 끊기면 한도 응답 전에도 오류를 알리고 재촬영을 잠시 막는다', async () => {
    let finish!: (response: Response) => void;
    handlers['analyses/stream'] = () =>
      stream(event('progress', { stage: 'MATCHING' }));
    renderScan();
    await screen.findByText('사진 촬영');
    handlers.quota = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    selectPhoto();
    await screen.findByText('검색을 마치지 못했어요');
    await waitFor(() => expect(screen.getByText('다시 찾기')).toBeDisabled());
    expect(screen.getByText('앨범에서 선택')).toBeDisabled();
    finish(ok(quota)());
    await waitFor(() => expect(screen.getByText('다시 찾기')).toBeEnabled());
    expect(requestsTo('analyses/stream')).toHaveLength(1);
  });

  it('토큰을 갱신해도 분석 사진은 자동 재전송하지 않는다', async () => {
    handlers['analyses/stream'] = fail(403, 'EXPIRED_TOKEN', '세션 만료');
    handlers['/api/auth/refresh'] = () =>
      new Response(
        JSON.stringify({
          accessToken: 'renewed',
          user: { userId: 1, roles: 'ROLE_USER' },
        }),
      );
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();
    await screen.findByText('검색을 마치지 못했어요');
    expect(requestsTo('analyses/stream')).toHaveLength(1);
    expect(requestsTo('analyses')).toHaveLength(0);
    expect(requestsTo('quota')).toHaveLength(2);
  });

  it('브라우저는 마지막 한 장만 촬영 전에 알린다', async () => {
    handlers.quota = ok({ ...quota, remaining: 1, used: 9 });
    handlers['analyses/stream'] = completed({
      ...analysis,
      quota: { ...quota, remaining: 0, used: 10 },
    });
    renderScan();
    await screen.findByText('오늘 1장 남았어요');
    expect(screen.queryByText(/12월 24일/)).toBeNull();
    selectPhoto();
    await screen.findByText('위스키 상세 보기');
    await waitFor(() => expect(screen.queryByText('다시 찾기')).toBeNull());
    expect(screen.queryByText(/장 남|12월 24일/)).toBeNull();
  });

  it('분석 응답에 한도가 없으면 재조회 중에도 마지막 사진을 다시 쓰지 않는다', async () => {
    let finish!: (response: Response) => void;
    const postMessage = vi.fn().mockResolvedValue({
      status: 'success',
      mimeType: 'image/jpeg',
      base64: btoa('photo'),
    });
    window.AppBridge = { scanLabel: { postMessage } };
    handlers.quota = vi
      .fn()
      .mockImplementationOnce(ok({ ...quota, remaining: 1, used: 9 }))
      .mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      );
    handlers['analyses/stream'] = completed({ ...analysis, quota: undefined });
    renderScan();
    await waitFor(() => expect(requestsTo('quota')).toHaveLength(2));
    expect(screen.queryByText('다시 찾기')).toBeNull();
    finish(ok({ ...quota, remaining: 0, used: 10 })());
    await screen.findByText('위스키 상세 보기');
    expect(screen.queryByText('다시 찾기')).toBeNull();
    expect(postMessage).toHaveBeenCalledOnce();
  });

  it('앱은 선택 화면 없이 한 번 열고 취소하면 이전 화면으로 돌아간다', async () => {
    vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
    const postMessage = vi.fn().mockResolvedValue({ status: 'cancelled' });
    window.AppBridge = { scanLabel: { postMessage } };
    renderScan(true);
    await waitFor(() => expect(router.back).toHaveBeenCalledOnce());
    expect(postMessage).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledWith({
      remaining: 3,
      resetsAt: quota.resetsAt,
      source: 'camera',
    });
    expect(screen.queryByText('사진 촬영')).toBeNull();
    expect(requestsTo('analyses/stream')).toHaveLength(0);
  });

  it('캐시만으로 촬영하지 않고 앱 복귀로 한도를 다시 읽어도 한 번만 연다', async () => {
    const client = new QueryClient();
    const queryKey = ['vision', 'quota', 1];
    client.setQueryData(queryKey, quota);
    const postMessage = vi.fn().mockReturnValue(new Promise(() => {}));
    window.AppBridge = { scanLabel: { postMessage } };
    handlers.quota = ok({ ...quota, remaining: 1, used: 9 });
    renderScan(true, client);
    await waitFor(() =>
      expect(postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ remaining: 1 }),
      ),
    );
    await act(async () => {
      await client.refetchQueries({ queryKey });
    });
    expect(postMessage).toHaveBeenCalledOnce();
    expect(screen.queryByText('사진 촬영')).toBeNull();
  });

  it('앱 카메라 오류 후 앨범에서 사진을 선택할 수 있다', async () => {
    const postMessage = vi
      .fn()
      .mockResolvedValueOnce({ status: 'error', code: 'CAMERA_UNAVAILABLE' })
      .mockResolvedValueOnce({
        status: 'success',
        mimeType: 'image/jpeg',
        base64: btoa('photo'),
      });
    window.AppBridge = { scanLabel: { postMessage } };
    renderScan();
    fireEvent.click(await screen.findByText('앨범에서 선택'));
    await screen.findByText('위스키 상세 보기');
    expect(postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'album' }),
    );
    expect(requestsTo('analyses/stream')).toHaveLength(1);
  });

  it('이전 화면이 없으면 촬영 취소 시 바텐더 노트로 이동한다', async () => {
    vi.spyOn(window.history, 'length', 'get').mockReturnValue(1);
    const postMessage = vi.fn().mockResolvedValue({ status: 'cancelled' });
    window.AppBridge = { scanLabel: { postMessage } };
    renderScan();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/bartender-note'),
    );
  });

  it('앱 사진을 한 번만 보내고 재촬영을 취소하면 결과를 유지한다', async () => {
    const postMessage = vi
      .fn()
      .mockResolvedValueOnce({
        status: 'success',
        mimeType: 'image/jpeg',
        base64: btoa('photo'),
      })
      .mockResolvedValue({ status: 'cancelled' });
    window.AppBridge = { scanLabel: { postMessage } };
    renderScan();
    await screen.findByText('위스키 상세 보기');
    expect(postMessage).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText('다시 찾기'));
    await waitFor(() =>
      expect(postMessage).toHaveBeenLastCalledWith(
        expect.objectContaining({ source: 'camera', remaining: 2 }),
      ),
    );
    expect(screen.getByText('글렌 12년')).toBeInTheDocument();
    expect(window.location.search).toBe('?analysisId=123');
    expect(router.back).not.toHaveBeenCalled();
    expect(requestsTo('analyses/stream')).toHaveLength(1);
    const body = requestsTo('analyses/stream')[0][1]?.body as FormData;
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

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(requestsTo('analyses/stream')).toHaveLength(0);
  });

  it.each([
    [{ used: 9, pending: 1, remaining: 0 }, '마지막 사진을 확인 중이에요'],
    [{ used: 10, pending: 0, remaining: 0 }, '오늘 사진을 모두 썼어요'],
  ])('남은 장수가 없으면 상태를 구분한다', async (usage, title) => {
    const postMessage = vi.fn();
    window.AppBridge = { scanLabel: { postMessage } };
    handlers.quota = ok({ ...quota, ...usage });
    renderScan();

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(postMessage).not.toHaveBeenCalled();
    expect(Boolean(screen.queryByText(/12월 24일/))).toBe(usage.pending === 0);
    expect(screen.queryByText('사진 촬영')).toBeNull();
  });

  it('한도 조회에 실패하면 조회만 다시 한다', async () => {
    const postMessage = vi.fn();
    window.AppBridge = { scanLabel: { postMessage } };
    handlers.quota = fail(503, 'ANALYSIS_QUOTA_UNAVAILABLE', '확인 불가');
    renderScan();
    const refresh = await screen.findByText('남은 장수 확인');

    handlers.quota = ok(quota);
    fireEvent.click(refresh);
    expect(await screen.findByText('사진 촬영')).toBeInTheDocument();
    expect(postMessage).not.toHaveBeenCalled();
    expect(requestsTo('analyses/stream')).toHaveLength(0);
  });

  it('분석에 실패하면 다시 보내지 않고 한도만 다시 읽는다', async () => {
    handlers['analyses/stream'] = fail(
      502,
      'LABEL_READER_REJECTED',
      '판독 실패',
      true,
    );
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();

    expect(await screen.findByText('판독 실패')).toBeInTheDocument();
    expect(
      screen.getByText('분석 횟수에서 1장이 차감됐어요.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(requestsTo('quota')).toHaveLength(2));
    expect(requestsTo('analyses/stream')).toHaveLength(1);
  });

  it('응답을 받지 못하면 차감 여부를 추측하지 않는다', async () => {
    handlers['analyses/stream'] = () =>
      Promise.reject(new TypeError('Failed to fetch'));
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto();

    expect(
      await screen.findByText('검색을 마치지 못했어요'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/차감/)).toBeNull();
    expect(requestsTo('analyses/stream')).toHaveLength(1);
  });

  it('줄일 수 없는 큰 사진은 보내지 않는다', async () => {
    renderScan();
    await screen.findByText('사진 촬영');
    selectPhoto(photo(4 * 1024 * 1024 + 1));

    expect(await screen.findByText(/사진을 열 수 없어요/)).toBeInTheDocument();
    expect(requestsTo('analyses/stream')).toHaveLength(0);
  });

  it('추가 요청이 끊기면 같은 분석 ID로 요청만 다시 보낸다', async () => {
    handlers['analyses/stream'] = completed(noMatch);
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
    expect(requestsTo('analyses/stream')).toHaveLength(1);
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
    await waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('사진 촬영')).toBeNull();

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

    expect(requestsTo('analyses/stream')).toHaveLength(0);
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

    const visitDetail = async (client: QueryClient, candidates = false) => {
      handlers['analyses/stream'] = completed({
        ...analysis,
        ...(candidates && {
          outcome: 'CANDIDATES',
          alcohol: null,
          candidates: [
            { ...analysis.alcohol, decisionScore: 0.9 },
            {
              ...analysis.alcohol,
              alcoholId: 11,
              korName: '다른 후보',
              decisionScore: 0.5,
            },
          ],
          registrationAvailable: true,
        }),
        photoUrl: 'https://private/photo',
        label: { ...analysis.label, visibleText: 'private OCR' },
      });
      const view = renderScan(true, client);
      await screen.findByText('사진 촬영');
      selectPhoto();
      const name = await screen.findByText('글렌 12년');
      const list = view.container.querySelector('[aria-live="polite"]')!;
      list.scrollTop = 191;
      fireEvent.click(candidates ? name : screen.getByText('위스키 상세 보기'));
      expect(router.push).toHaveBeenCalledWith('/alcohols/31');
      view.unmount();
      fetchMock.mockClear();
    };

    it('선택한 상세에 처음 진입할 때만 전환 효과를 적용한다', async () => {
      const client = new QueryClient();
      await visitDetail(client);
      const enter = (id: string) =>
        renderHook(() => useScanDetailEntry(1, id), {
          wrapper: ({ children }) => (
            <QueryClientProvider client={client}>
              {children}
            </QueryClientProvider>
          ),
        }).result.current;
      expect(enter('32')).toBe(false);
      expect(enter('31')).toBe(true);
      expect(enter('31')).toBe(false);
      client.clear();
    });

    it.each([
      ['화면 안에 있는 후보는 원래 위치에 표시한다', 320, 220, 91],
      ['하단만 보이던 대표 카드는 목록 상단에 표시한다', 86, 69, 69],
    ] as const)('상세 복귀 시 %s', async (_, before, after, expectedScroll) => {
      const client = new QueryClient();
      let rowTop: number = before;
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(
        81,
      );
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(
        function (this: HTMLElement) {
          return this.tagName === 'BUTTON' ? rowTop : 0;
        },
      );
      await visitDetail(client, true);
      rowTop = after;
      handlers['analyses/123'] = () => new Promise(() => {});
      const view = renderScan(true, client);
      const list = view.container.querySelector('[aria-live="polite"]')!;
      expect(list.scrollTop).toBe(expectedScroll);
      expect(screen.queryByRole('meter')).toBeNull();
    });

    it('후보와 스크롤을 먼저 복원하고 조회 후에는 사용자가 옮긴 위치를 유지한다', async () => {
      const client = new QueryClient();
      await visitDetail(client, true);
      const snapshot = JSON.stringify(
        client.getQueryData(['vision', 'scan-return']),
      );
      expect(snapshot).toContain('글렌 12년');
      expect(snapshot).not.toMatch(
        /private|photoUrl|visibleText|blob:|decisionScore/,
      );
      let finish!: (response: Response) => void;
      handlers['analyses/123'] = () =>
        new Promise((resolve) => {
          finish = resolve;
        });
      const postMessage = vi.fn();
      window.AppBridge = { scanLabel: { postMessage } };
      const view = renderScan(true, client);
      expect(screen.getByText('글렌 12년')).toBeInTheDocument();
      expect(screen.queryByRole('meter')).toBeNull();
      expect(screen.getByText('위스키 추가 요청')).toBeDisabled();
      const list = view.container.querySelector('[aria-live="polite"]')!;
      expect(list.scrollTop).toBe(191);
      expect(list).toHaveClass('motion-safe:animate-scan-return');
      expect(client.getQueryData(['vision', 'scan-return'])).toBeUndefined();
      list.scrollTop = 42;
      finish(
        ok({
          ...noMatch,
          outcome: 'CANDIDATES',
          candidates: [{ ...analysis.alcohol, korName: '글렌 15년' }],
        })(),
      );
      await screen.findByText('글렌 15년');
      expect(screen.getByText('위스키 추가 요청')).toBeEnabled();
      expect(
        view.container.querySelector('[aria-live="polite"]')?.scrollTop,
      ).toBe(42);
      fireEvent.click(screen.getByText('위스키 추가 요청'));
      fireEvent.click(screen.getByLabelText('이전'));
      const reopened = view.container.querySelector('[aria-live="polite"]')!;
      expect(reopened.scrollTop).toBe(42);
      expect(reopened).not.toHaveClass('motion-safe:animate-scan-return');
      expect(postMessage).not.toHaveBeenCalled();
      expect(requestsTo('analyses/stream')).toHaveLength(0);
      expect(requestsTo('analyses/123')).toHaveLength(1);
      expect(requestsTo('quota')).toHaveLength(1);
    });

    it('한도를 다시 읽는 동안에는 다시 찾기를 누를 수 없다', async () => {
      const client = new QueryClient();
      await visitDetail(client);
      let finish!: (response: Response) => void;
      handlers.quota = () =>
        new Promise((resolve) => {
          finish = resolve;
        });
      handlers['analyses/123'] = ok(analysis);
      renderScan(false, client);
      expect(screen.getByText('다시 찾기')).toBeDisabled();
      finish(ok(quota)());
      await waitFor(() => expect(screen.getByText('다시 찾기')).toBeEnabled());
    });

    it('단일 결과도 바로 보이고 다시 조회해 삭제된 결과면 닫는다', async () => {
      const client = new QueryClient();
      await visitDetail(client);
      handlers['analyses/123'] = fail(404, 'ANALYSIS_NOT_FOUND', '없음');
      renderScan(false, client);
      expect(screen.getByText('글렌 12년')).toBeInTheDocument();
      await screen.findByText('검색 결과를 볼 수 없어요');
      expect(screen.queryByText('글렌 12년')).toBeNull();
    });

    it('일시 오류면 후보를 유지하고 재조회 후 추가 요청을 허용한다', async () => {
      const client = new QueryClient();
      await visitDetail(client, true);
      handlers['analyses/123'] = fail(500, 'ERROR', '오류');
      renderScan(false, client);
      const retry = await screen.findByText('다시 불러오기');
      expect(screen.getByText('글렌 12년')).toBeInTheDocument();
      expect(screen.queryByText('위스키 추가 요청')).toBeNull();
      handlers['analyses/123'] = ok(noMatch);
      fireEvent.click(retry);
      await screen.findByText('일치하는 위스키가 없어요');
      expect(screen.getByText('위스키 추가 요청')).toBeEnabled();
      expect(requestsTo('analyses/stream')).toHaveLength(0);
    });

    it.each(['다른 계정', '재로그인', '다른 분석'])(
      '%s에는 직전 결과를 노출하지 않는다',
      async (change) => {
        const client = new QueryClient();
        await visitDetail(client);
        if (change === '다른 계정') logIn(2);
        if (change === '재로그인') {
          clearAuthSession();
          logIn();
        }
        if (change === '다른 분석') {
          window.history.replaceState(null, '', '/label-scan?analysisId=124');
        } else {
          expect(
            client.getQueryData(['vision', 'scan-return']),
          ).toBeUndefined();
        }
        handlers['analyses/123'] = ok(noMatch);
        handlers['analyses/124'] = ok({ ...noMatch, analysisId: 124 });
        renderScan(false, client);
        expect(screen.queryByText('글렌 12년')).toBeNull();
        expect(
          screen.getByLabelText('검색 결과 불러오는 중'),
        ).toBeInTheDocument();
        await screen.findByText('일치하는 위스키가 없어요');
      },
    );

    it('첫 결과는 다시 조회하지 않고 현재 기록의 주소만 바꾼다', async () => {
      renderScan();
      await screen.findByText('사진 촬영');
      const historyLength = window.history.length;
      selectPhoto();
      await screen.findByText('글렌 12년');

      expect(window.location.search).toBe('?analysisId=123');
      expect(window.history.length).toBe(historyLength);
      expect(requestsTo('analyses/stream')).toHaveLength(1);
      expect(requestsTo('analyses/123')).toHaveLength(0);
    });

    it('상세에서 돌아오면 사진을 보내지 않고 결과와 한도를 조회한다', async () => {
      const view = renderScan();
      await screen.findByText('사진 촬영');
      selectPhoto();
      await screen.findByText('글렌 12년');
      view.unmount();
      fetchMock.mockClear();

      const postMessage = vi.fn();
      window.AppBridge = { scanLabel: { postMessage } };
      handlers['analyses/123'] = ok({ ...analysis, quota: undefined });
      renderScan();

      expect(await screen.findByText('글렌 12년')).toBeInTheDocument();
      expect(screen.queryByText(/장 남/)).toBeNull();
      expect(postMessage).not.toHaveBeenCalled();
      expect(requestsTo('analyses/123')).toHaveLength(1);
      expect(requestsTo('quota')).toHaveLength(1);
      expect(requestsTo('analyses/stream')).toHaveLength(0);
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
      expect(requestsTo('analyses/stream')).toHaveLength(0);
    });

    it('남은 장수가 없어도 복원한 결과로 추가를 요청한다', async () => {
      handlers.quota = ok({ ...quota, used: 10, remaining: 0 });
      handlers['analyses/123'] = ok(noMatch);
      handlers['registration-requests'] = ok({
        registrationId: 1,
        analysisId: 123,
      });
      openResult();
      await screen.findByText('위스키 추가 요청');
      await waitFor(() => expect(screen.queryByText('다시 찾기')).toBeNull());

      fireEvent.click(screen.getByText('위스키 추가 요청'));
      fireEvent.click(screen.getByText('추가 요청 보내기'));
      expect(
        await screen.findByText('추가 요청을 접수했어요'),
      ).toBeInTheDocument();
      expect(requestsTo('registration-requests')).toHaveLength(1);
      expect(requestsTo('analyses/stream')).toHaveLength(0);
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
      expect(requestsTo('analyses/stream')).toHaveLength(0);
    });

    it('HEIC 사진은 서버가 변환한 사진으로 보여 준다', async () => {
      handlers['analyses/stream'] = completed(noMatch);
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
      expect(requestsTo('analyses/stream')).toHaveLength(1);
    });

    it('복원한 결과에서 다시 찾으면 새 사진 한 장만 보내고 주소를 바꾼다', async () => {
      handlers['analyses/123'] = ok({
        ...noMatch,
        outcome: 'UNREADABLE',
        registrationAvailable: false,
      });
      handlers['analyses/stream'] = completed({ ...analysis, analysisId: 456 });
      openResult();
      await screen.findByText('다시 찾기');
      const openPicker = vi
        .spyOn(HTMLInputElement.prototype, 'click')
        .mockImplementation(() => {});
      fireEvent.click(screen.getByText('다시 찾기'));
      expect(openPicker).toHaveBeenCalledTimes(1);

      selectPhoto();
      selectPhoto();
      expect(await screen.findByText('글렌 12년')).toBeInTheDocument();
      expect(window.location.search).toBe('?analysisId=456');
      expect(requestsTo('analyses/stream')).toHaveLength(1);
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
