// eslint-disable-next-line import/no-extraneous-dependencies
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// eslint-disable-next-line import/no-extraneous-dependencies
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CurationV2Api } from '@/api/curation-v2/curation-v2.api';
import type {
  CurationV2DetailItem,
  ProgramDetailItem,
  RecommendedWhiskyDetailItem,
  TastingEventDetailItem,
  WhiskyPairingDetailItem,
} from '@/api/curation-v2/types';
import CurationDetailClient from './CurationDetailClient';

const mockShareToKakao = jest.fn();
const mockTrackGA4Event = jest.fn();
const mockHandleWebViewMessage = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
}));

jest.mock('@/hooks/auth/useAuthSession', () => ({
  useAuthSession: () => ({ isLoggedIn: false, isLoading: false }),
}));

jest.mock('@/hooks/useLoginBridge', () => ({
  useLoginBridge: () => ({ bridgeToLogin: jest.fn() }),
}));

jest.mock('@/components/feature/auth/useLoginGateTracking', () => ({
  useLoginGateTracking: () => ({ ref: jest.fn(), trackClick: jest.fn() }),
}));

jest.mock('@/hooks/share/useKakaoShare', () => ({
  useKakaoShare: () => ({
    shareToKakao: mockShareToKakao,
    isReady: true,
    isLoading: false,
    error: null,
  }),
}));

jest.mock('@/utils/analytics/ga4', () => ({
  trackGA4Event: (...args: unknown[]) => mockTrackGA4Event(...args),
}));

jest.mock('@/utils/flutterUtil', () => ({
  handleWebViewMessage: (...args: unknown[]) =>
    mockHandleWebViewMessage(...args),
}));

class ResizeObserverMock {
  observe() {}

  unobserve() {}

  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

const baseItem = {
  description: '큐레이션 설명입니다.',
  coverImageUrl: 'https://example.com/cover.jpg',
  imageUrls: [],
  exposureStartDate: '2026-12-01',
  exposureEndDate: '2026-12-31',
  displayOrder: 1,
  createAt: '2026-12-01',
};

const spec = (code: string, name: string) => ({
  id: 1,
  code,
  name,
  container: 'object',
  responseSpec: {},
});

const tastingEvent: TastingEventDetailItem = {
  ...baseItem,
  id: 123,
  name: '술카 벤로막 마스터 클래스 – 파복스 (부산)',
  spec: spec('WHISKY_TASTING_EVENT', '시음회'),
  payload: {
    capacity: 30,
    entryFee: 50000,
    eventDate: '2026-12-20',
    eventTime: '15:00',
    guideText: '',
    placeName: '파복스 서면점',
    barAddress: '부산 부산진구 중앙대로680번길 30',
    isRecruiting: true,
    detailAddress: '',
    applicationLink: 'https://example.com/apply',
    alcohols: [],
  },
} as unknown as TastingEventDetailItem;

const program: ProgramDetailItem = {
  ...baseItem,
  id: 200,
  name: '위스키 라이브 2026',
  spec: spec('PROGRAM', '프로그램'),
  payload: {
    eventStartDate: '2026-12-26',
    eventEndDate: '2026-12-27',
    placeName: '코엑스',
    address: '서울 강남구 영동대로 513',
    entryFee: 30000,
    programTags: [],
    programs: [],
  },
} as unknown as ProgramDetailItem;

const pairing: WhiskyPairingDetailItem = {
  ...baseItem,
  id: 18,
  name: '위스키와 잘 어울리는 디저트',
  spec: spec('WHISKY_PAIRING', '위스키 페어링'),
  payload: [],
} as unknown as WhiskyPairingDetailItem;

const recommended: RecommendedWhiskyDetailItem = {
  ...baseItem,
  id: 16,
  name: '10만원대 위스키 추천',
  spec: spec('RECOMMENDED_WHISKY', '추천 위스키'),
  payload: [],
} as unknown as RecommendedWhiskyDetailItem;

const renderDetail = (item: CurationV2DetailItem) => {
  jest.spyOn(CurationV2Api, 'getDetail').mockResolvedValue({
    success: true,
    code: 200,
    data: item,
    errors: [],
    meta: {
      serverEncoding: 'UTF-8',
      serverVersion: 'test',
      serverPathVersion: 'v2',
      serverResponseTime: '2026-12-20T00:00:00Z',
    },
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <CurationDetailClient curationId={String(item.id)} initialData={item} />
    </QueryClientProvider>,
  );
};

const lastShareEvent = () =>
  mockTrackGA4Event.mock.calls.filter(([name]) => name === 'share').at(-1);

describe('큐레이션 상세 공유', () => {
  beforeEach(() => {
    mockShareToKakao.mockResolvedValue(true);
    window.isInApp = false;
    window.scrollTo = jest.fn();
    const modalRoot = document.createElement('div');
    modalRoot.id = 'modal';
    document.body.appendChild(modalRoot);
  });

  afterEach(() => {
    document.getElementById('modal')?.remove();
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it.each([
    ['시음회', tastingEvent],
    ['프로그램', program],
    ['위스키 페어링', pairing],
    ['추천 위스키', recommended],
  ])('%s 상세 상단 바에 공유 버튼이 보인다', (_label, item) => {
    renderDetail(item);

    expect(
      screen.getByRole('button', { name: '공유하기' }),
    ).toBeInTheDocument();
  });

  it('시음회를 카카오톡으로 공유하면 날짜·시간·장소·참가비와 상세 링크가 담긴다', async () => {
    renderDetail(tastingEvent);

    fireEvent.click(screen.getByRole('button', { name: '공유하기' }));
    expect(screen.getByText('이 시음회를 공유할까요?')).toBeInTheDocument();
    fireEvent.click(screen.getByText('카카오톡으로 공유'));

    await waitFor(() => expect(mockShareToKakao).toHaveBeenCalledTimes(1));
    expect(mockShareToKakao).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '술카 벤로막 마스터 클래스 – 파복스 (부산)',
        description: '12월 20일 (일) 15:00 · 파복스 서면점 · 50,000원',
        imageUrl: 'https://example.com/cover.jpg',
        linkUrl: `${window.location.origin}/curation/123`,
        buttonTitle: '시음회 보기',
      }),
    );
    expect(lastShareEvent()?.[1]).toEqual(
      expect.objectContaining({
        content_type: 'curation',
        content_id: '123',
        share_channel: 'kakao',
        share_success: true,
      }),
    );
  });

  it('장소와 대표 이미지가 비어 있어도 빈 구분자 없이 기본 이미지로 공유한다', async () => {
    renderDetail({
      ...tastingEvent,
      coverImageUrl: '',
      payload: { ...tastingEvent.payload, placeName: '', detailAddress: '' },
    } as TastingEventDetailItem);

    fireEvent.click(screen.getByRole('button', { name: '공유하기' }));
    fireEvent.click(screen.getByText('카카오톡으로 공유'));

    await waitFor(() => expect(mockShareToKakao).toHaveBeenCalledTimes(1));
    const [{ description, imageUrl }] = mockShareToKakao.mock.calls[0];
    expect(description).toBe('12월 20일 (일) 15:00 · 50,000원');
    expect(description).not.toMatch(/·\s*·/);
    expect(imageUrl).toBe('/images/og-image.png');
  });

  it('프로그램은 기간·장소·참가비와 자세히 보기 버튼으로 공유한다', async () => {
    renderDetail(program);

    fireEvent.click(screen.getByRole('button', { name: '공유하기' }));
    expect(screen.getByText('이 프로그램을 공유할까요?')).toBeInTheDocument();
    fireEvent.click(screen.getByText('카카오톡으로 공유'));

    await waitFor(() => expect(mockShareToKakao).toHaveBeenCalledTimes(1));
    const [options] = mockShareToKakao.mock.calls[0];
    expect(options.description).toContain('코엑스');
    expect(options.description).toContain('30,000원');
    expect(options.buttonTitle).toBe('자세히 보기');
    expect(options.linkUrl).toBe(`${window.location.origin}/curation/200`);
  });

  it('링크 복사를 누르면 상세 주소를 복사한다', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderDetail(recommended);

    fireEvent.click(screen.getByRole('button', { name: '공유하기' }));
    expect(screen.getByText('이 큐레이션을 공유할까요?')).toBeInTheDocument();
    fireEvent.click(screen.getByText('링크 복사'));

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/curation/16`,
      ),
    );
    await waitFor(() =>
      expect(lastShareEvent()?.[1]).toEqual(
        expect.objectContaining({
          content_type: 'curation',
          share_channel: 'link',
        }),
      ),
    );
  });

  it('설명이 비어 있는 큐레이션도 앱에서 오류 없이 OS 공유 시트를 연다', () => {
    window.isInApp = true;
    renderDetail({
      ...recommended,
      description: null,
    } as unknown as RecommendedWhiskyDetailItem);

    fireEvent.click(screen.getByRole('button', { name: '공유하기' }));

    expect(mockHandleWebViewMessage).toHaveBeenCalledWith(
      'share',
      expect.objectContaining({
        title: '10만원대 위스키 추천',
        description: '',
        linkUrl: `${window.location.origin}/curation/16`,
      }),
    );
  });

  it('앱에서는 웹 시트 없이 OS 공유 시트를 같은 제목과 링크로 연다', () => {
    window.isInApp = true;
    renderDetail(pairing);

    fireEvent.click(screen.getByRole('button', { name: '공유하기' }));

    expect(screen.queryByText('이 큐레이션을 공유할까요?')).toBeNull();
    expect(mockHandleWebViewMessage).toHaveBeenCalledWith(
      'share',
      expect.objectContaining({
        title: '위스키와 잘 어울리는 디저트',
        linkUrl: `${window.location.origin}/curation/18`,
      }),
    );
  });
});
