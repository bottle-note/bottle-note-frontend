import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ComponentProps } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExploreApi } from '@/api/explore/explore.api';
import type { ExploreAlcohol } from '@/api/explore/types';
import { AlcoholsApi } from '@/api/alcohol/alcohol.api';
import type {
  AlcoholDetailsResponse,
  AlcoholLookupItem,
} from '@/api/alcohol/types';
import { MyBottleApi } from '@/api/my-bottle/my-bottle.api';
import type { PickMyBottleItem } from '@/api/my-bottle/types';
import { RateApi } from '@/api/rate/rate.api';
import { ReviewApi } from '@/api/review/review.api';
import { ScenarioApi } from '@/api/scenario/scenario.api';
import { CurationV2Api } from '@/api/curation-v2/curation-v2.api';
import type {
  CurationAlcohol,
  CurationV2DetailItem,
  CurationV2FeedItem,
} from '@/api/curation-v2/types';
import { ApiError } from '@/utils/ApiError';
import type { KakaoPlace } from '@/types/Review';
import BartenderExperience from './BartenderExperience';
import {
  SCENARIO_CONTEXT,
  mockScenarioApi,
} from '../_scenario/__fixtures__/scenario';
import * as scenarioApi from '../_scenario/scenarioApi';
import { trackGA4Event } from '@/utils/analytics/ga4';
import { trackCampaignEvent } from '@/api/campaign-content/campaign-content.api';

vi.mock('@/utils/analytics/ga4', () => ({ trackGA4Event: vi.fn() }));
// 캠페인 이벤트는 전송 큐를 거치는 네트워크 요청이다. 어떤 코드·종류를 보냈는지만 본다.
vi.mock('@/api/campaign-content/campaign-content.api', () => ({
  trackCampaignEvent: vi.fn(),
}));
const { back, push, replace } = vi.hoisted(() => ({
  back: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ back, push, replace }),
  usePathname: () => '/bartender-note',
  useSearchParams: () => new URLSearchParams(),
}));
// 사진은 S3 업로드 URL로 올라간다. 테스트에서는 올린 결과 주소만 돌려준다.
vi.mock('@/utils/S3Upload', () => ({
  uploadImages: vi.fn(async (type: string, files: File | File[]) =>
    [files].flat().map((_, index) => ({
      order: index + 1,
      viewUrl: `https://images.test/${type}/${index + 1}`,
    })),
  ),
}));
// 기본은 로그인한 사용자다. 비로그인 시나리오는 auth.loggedIn을 바꾼다.
const auth = vi.hoisted(() => ({ loggedIn: true }));
vi.mock('@/hooks/auth/useAuthSession', () => ({
  useAuthSession: () => ({
    user: auth.loggedIn
      ? { sub: 'tester', profile: null, userId: 7 }
      : undefined,
    isLoggedIn: auth.loggedIn,
    isLoading: false,
  }),
}));

/** 술 상세 대역이 돌려줄 술. 시나리오 fixture가 쓰는 247·7007·575·504도 담는다. */
type TestAlcohol = {
  id: number;
  name: string;
  category: string;
  abv: number;
  rating: number | null;
  tags: string[];
};

const alcohols: TestAlcohol[] = [
  {
    id: 101,
    name: '라프로익 10년',
    category: '싱글 몰트',
    abv: 40,
    rating: 4.0,
    tags: ['피트', '스모키', '바닷바람'],
  },
  {
    id: 102,
    name: '아드벡 10년',
    category: '싱글 몰트',
    abv: 46,
    rating: 4.2,
    tags: ['피트', '스모키', '레몬'],
  },
  {
    id: 103,
    name: '글렌피딕 12년',
    category: '싱글 몰트',
    abv: 40,
    rating: 3.7,
    tags: ['사과', '배', '바닐라'],
  },
  {
    id: 104,
    name: '조니워커 블랙',
    category: '블렌디드',
    abv: 40,
    rating: 3.6,
    tags: ['스모키', '바닐라', '과일'],
  },
  {
    id: 105,
    name: '메이커스 마크',
    category: '버번',
    abv: 45,
    rating: 3.8,
    tags: ['바닐라', '캐러멜', '오크'],
  },
  {
    id: 247,
    name: '글렌피딕 12년',
    category: '싱글 몰트',
    abv: 40,
    rating: 4.1,
    tags: ['사과', '배', '바닐라', '과일'],
  },
  {
    id: 7007,
    name: '듀어스 12년',
    category: '블렌디드',
    abv: 40,
    rating: 3.4,
    tags: ['바닐라', '꿀', '과일', '부드러운'],
  },
  {
    id: 575,
    name: '메이커스 마크',
    category: '버번',
    abv: 45,
    rating: 4,
    tags: ['바닐라', '캐러멜', '오크', '부드러운'],
  },
  {
    id: 504,
    name: '불렛 라이',
    category: '라이',
    abv: 45,
    rating: null,
    tags: ['시나몬', '후추', '호밀', '스파이시'],
  },
];

/** GET /v2/curations/{id} payload의 술 한 항목. alcoholId가 null이면 보틀노트에 없는 술이다. */
function curationAlcohol(id: number): CurationAlcohol {
  const alcohol = alcohols.find((item) => item.id === id)!;
  return {
    stats: {
      rating: alcohol.rating,
      reviewCount: 3,
      totalRatingsCount: alcohol.rating === null ? 0 : 12,
      totalPickCount: 1,
    },
    source: 'BOTTLE_NOTE',
    alcohol: {
      alcoholId: alcohol.id,
      korName: alcohol.name,
      engName: '',
      imageUrl: '',
      abv: String(alcohol.abv),
      regionName: '스코틀랜드',
      korCategory: alcohol.category,
      selectedTags: alcohol.tags,
      volume: '700ml',
    },
    comment: null,
  };
}

const unlistedAlcohol: CurationAlcohol = {
  stats: null,
  source: 'MANUAL',
  alcohol: {
    alcoholId: null,
    korName: '보틀노트에 없는 술',
    korCategory: '싱글 몰트',
    abv: '43',
    selectedTags: [],
  },
  comment: null,
};

/** 큐레이션 목록 첫 페이지 3개와 다음 페이지 1개. */
const curationFixtures: {
  id: number;
  name: string;
  payload: CurationAlcohol[];
}[] = [
  {
    id: 1,
    name: '집에서 여는 첫 병',
    payload: [curationAlcohol(103), curationAlcohol(104)],
  },
  {
    id: 2,
    name: '선물 5만 원대',
    payload: [curationAlcohol(104), curationAlcohol(105)],
  },
  {
    id: 3,
    name: '선물 10만 원대',
    payload: [curationAlcohol(101), curationAlcohol(102)],
  },
  {
    id: 4,
    name: '피트 입문 두 잔',
    payload: [unlistedAlcohol, curationAlcohol(101)],
  },
];

function curationItem(
  fixture: (typeof curationFixtures)[number],
): CurationV2DetailItem {
  const item: CurationV2FeedItem = {
    id: fixture.id,
    name: fixture.name,
    description: '큐레이션 설명은 길어서 바텐더 노트에는 보이지 않는다.',
    coverImageUrl: '',
    imageUrls: [],
    exposureStartDate: '2026-10-01',
    exposureEndDate: '2026-12-31',
    displayOrder: fixture.id,
    createAt: '2026-10-01T00:00:00',
    payload: fixture.payload,
  };
  return {
    ...item,
    spec: {
      id: 1,
      code: 'RECOMMENDED_WHISKY',
      name: '추천 위스키',
      container: 'LIST',
      responseSpec: {},
    },
  };
}

/** 큐레이션 피드·상세 대역. 피드는 커서로 3개씩 나눠 준다. */
function stubCurationApi(fixtures = curationFixtures) {
  const getFeed = vi
    .spyOn(CurationV2Api, 'getFeed')
    .mockImplementation(async ({ cursor, size = 10 }) => {
      const start = cursor ? Number(cursor) : 0;
      const items = fixtures.slice(start, start + size).map(curationItem);
      const hasNext = start + size < fixtures.length;
      return {
        success: true,
        code: 200,
        data: { items },
        errors: [],
        meta: {
          ...meta,
          pagination: {
            hasNext,
            nextCursor: hasNext ? String(start + size) : null,
          },
        },
      };
    });
  const getDetail = vi
    .spyOn(CurationV2Api, 'getDetail')
    .mockImplementation(async (id) => ({
      success: true,
      code: 200,
      data: curationItem(fixtures.find((item) => item.id === Number(id))!),
      errors: [],
      meta,
    }));
  return { getFeed, getDetail };
}

const lookupItem: AlcoholLookupItem = {
  alcoholId: 900,
  korName: '탈리스커 10년',
  engName: 'Talisker 10',
  imageUrl: '',
  korCategoryName: '싱글 몰트',
  engCategoryName: 'Single Malt',
  categoryGroup: 'SINGLE_MALT',
  korRegion: '스코틀랜드',
  engRegion: 'Scotland',
  korDistillery: '탈리스커',
  engDistillery: 'Talisker',
  regionId: 1,
  distilleryId: 1,
};

const lookupDetails: AlcoholDetailsResponse = {
  alcohols: {
    alcoholId: lookupItem.alcoholId,
    alcoholUrlImg: lookupItem.imageUrl,
    description: '바다 향이 나는 위스키',
    korName: lookupItem.korName,
    engName: lookupItem.engName,
    korCategory: lookupItem.korCategoryName,
    engCategory: lookupItem.engCategoryName,
    korRegion: lookupItem.korRegion,
    engRegion: lookupItem.engRegion,
    cask: '',
    abv: '45.8%',
    korDistillery: lookupItem.korDistillery,
    engDistillery: lookupItem.engDistillery,
    rating: 4.1,
    myAvgRating: 0,
    myRating: 0,
    totalRatingsCount: 12,
    isPicked: false,
    alcoholsTastingTags: ['피트', '바다'],
  },
  friendsInfo: { followerCount: 0, friends: [] },
  reviewInfo: { reviewList: [] },
};

function pickItem(
  alcoholId: number,
  alcoholKorName: string,
  korCategoryName = '싱글 몰트',
): PickMyBottleItem {
  return {
    baseMyBottleInfo: {
      alcoholId,
      alcoholKorName,
      alcoholEngName: '',
      korCategoryName,
      imageUrl: '',
      isHot: false,
    },
    isPicked: true,
    totalPicksCount: 1,
  };
}

/** 서버 찜 목록 대역. 찜 토글 요청이 이 목록을 바꾼다. */
let serverPicks: PickMyBottleItem[] = [];

function stubPickApi() {
  vi.spyOn(MyBottleApi, 'getPicks').mockImplementation(async ({ userId }) => ({
    success: true,
    code: 200,
    data: { userId, isMyPage: true, myBottleList: [...serverPicks] },
    errors: [],
    meta: {
      serverEncoding: 'UTF-8',
      serverVersion: '1.0.0',
      serverPathVersion: 'v1',
      serverResponseTime: '',
      pagination: { hasNext: false, nextCursor: null },
    },
  }));
  return vi
    .spyOn(AlcoholsApi, 'putPick')
    .mockImplementation(async ({ alcoholId, isPicked }) => {
      const alcohol = alcohols.find(({ id }) => id === Number(alcoholId));
      serverPicks = isPicked
        ? [pickItem(Number(alcoholId), alcohol?.name ?? ''), ...serverPicks]
        : serverPicks.filter(
            (item) => item.baseMyBottleInfo.alcoholId !== Number(alcoholId),
          );
      return {
        success: true,
        code: 200,
        data: { message: '', status: isPicked ? 'PICK' : 'UNPICK' },
        errors: [],
        meta: {
          serverEncoding: 'UTF-8',
          serverVersion: '1.0.0',
          serverPathVersion: 'v1',
          serverResponseTime: '',
        },
      };
    });
}

const meta = {
  serverEncoding: 'UTF-8',
  serverVersion: '1.0.0',
  serverPathVersion: 'v1',
  serverResponseTime: '',
};

/** 술 이름 검색(/alcohols/lookup) 한 페이지 응답. nextCursor가 있으면 다음 페이지가 있다. */
function lookupResponse(
  items: AlcoholLookupItem[],
  nextCursor: string | null = null,
) {
  return {
    success: true,
    code: 200,
    data: { items },
    errors: [],
    meta: {
      ...meta,
      pagination: { hasNext: nextCursor !== null, nextCursor },
    },
  };
}

/** 목록 끝 감지 요소를 지켜보는 IntersectionObserver 대역. scrollToEnd로 화면에 들어온 것처럼 알린다. */
const observers = new Set<{
  callback: IntersectionObserverCallback;
  targets: Set<Element>;
}>();
class FakeIntersectionObserver {
  private entry: {
    callback: IntersectionObserverCallback;
    targets: Set<Element>;
  };

  constructor(callback: IntersectionObserverCallback) {
    this.entry = { callback, targets: new Set() };
    observers.add(this.entry);
  }

  observe = (target: Element) => this.entry.targets.add(target);

  unobserve = (target: Element) => this.entry.targets.delete(target);

  disconnect = () => observers.delete(this.entry);
}

function scrollToEnd() {
  observers.forEach(({ callback, targets }) =>
    targets.forEach((target) =>
      callback(
        [{ isIntersecting: true, target } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      ),
    ),
  );
}

/** 리뷰 저장 대역. 저장하면 리뷰 id 77을 돌려준다. */
function stubReviewApi() {
  vi.spyOn(RateApi, 'postRating').mockResolvedValue({
    success: true,
    code: 200,
    data: { rating: '5.0', message: '' },
    errors: [],
    meta,
  });
  return vi.spyOn(ReviewApi, 'registerReview').mockResolvedValue({
    success: true,
    code: 200,
    data: { id: 77, content: '', callback: '' },
    errors: [],
    meta,
  });
}

type KakaoStatus = 'OK' | 'ZERO_RESULT' | 'ERROR';

function kakaoPlace(name: string, address: string): KakaoPlace {
  return {
    id: name,
    place_name: name,
    category_name: '음식점 > 술집 > 칵테일바',
    category_group_code: 'FD6',
    category_group_name: '음식점',
    road_address_name: address,
    address_name: `${address} (지번)`,
    place_url: `https://place.map.kakao.com/${encodeURIComponent(name)}`,
    phone: '',
    distance: '',
    x: '126.92',
    y: '37.55',
  };
}

/**
 * Kakao 장소 검색은 브라우저에서 부르는 외부 SDK다.
 * 검색어·페이지마다 돌려줄 응답을 정해 window.kakao 자리에 둔다.
 */
function stubKakaoPlaces(
  respond: (
    keyword: string,
    page: number,
  ) => { status: KakaoStatus; places?: KakaoPlace[]; hasNextPage?: boolean },
) {
  window.localStorage.clear();
  const keywordSearch = vi.fn(
    (
      keyword: string,
      callback: (
        data: KakaoPlace[],
        status: KakaoStatus,
        pagination: { hasNextPage: boolean },
      ) => void,
      { page }: { page: number },
    ) => {
      const result = respond(keyword, page);
      callback(result.places ?? [], result.status, {
        hasNextPage: result.hasNextPage ?? false,
      });
    },
  );
  window.kakao = {
    maps: {
      load: (ready: () => void) => ready(),
      services: {
        Places: class {
          keywordSearch = keywordSearch;
        },
        Status: { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT', ERROR: 'ERROR' },
      },
    },
  };
  return keywordSearch;
}

/** 장소·가격 단계에서 장소 검색을 열고 검색어로 찾는다. */
async function searchPlace(keyword: string) {
  await press('장소 검색');
  await waitFor(() =>
    expect(dialogue()).toHaveTextContent('가게 이름이나 주소를 알려 주세요.'),
  );
  fireEvent.change(screen.getByRole('textbox', { name: '검색어 입력' }), {
    target: { value: keyword },
  });
  await press('검색');
}

function renderExperience(
  props: Partial<ComponentProps<typeof BartenderExperience>> = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BartenderExperience scenarioContext={SCENARIO_CONTEXT} {...props} />
    </QueryClientProvider>,
  );
}

const dialogue = () =>
  screen.getByRole('button', { name: '노트의 대사, 누르면 이어 보기' });

/** 선택지 버튼은 제목과 설명을 함께 읽으므로 제목으로 시작하는 버튼을 고른다. */
async function choose(title: string) {
  await press((name) => name === title || name.startsWith(`${title} `));
}

/** 다음 질문을 받는 동안 앞 질문의 같은 이름 버튼이 비활성으로 남으므로, 누를 수 있는 버튼을 다시 찾는다. */
async function press(name: string | RegExp | ((name: string) => boolean)) {
  const enabledButton = () =>
    screen
      .getAllByRole('button', { name })
      .find((candidate) => !(candidate as HTMLButtonElement).disabled);
  await waitFor(() => expect(enabledButton()).toBeDefined());
  // React가 대기 중 말풍선을 교체하면 이전 버튼은 이미 DOM에서 사라져 있다.
  fireEvent.click(enabledButton()!);
}

async function answerTasteQuestions(answers: {
  kind: string;
  axis: string;
  abv: string;
  price: string;
}) {
  await choose('위스키 추천해 주세요');
  await choose(answers.kind);
  await choose(answers.axis);
  await choose(answers.abv);
  await choose('잔');
  await choose(answers.price);
}

/** 추천 결과에서 1위를 먼저 건네는 카드. */
const firstPick = () => screen.findByRole('region', { name: '오늘의 첫 잔' });

/** 술 상세에서 리뷰 작성을 시작해 한 줄 리뷰를 쓰고 별점 단계까지 간다. */
async function writeQuickReview(text: string) {
  await press('리뷰 작성');
  await choose('내 느낌 한 줄로 쓸게요');
  fireEvent.change(await screen.findByRole('textbox', { name: '리뷰 본문' }), {
    target: { value: text },
  });
  await press('다 썼어요');
  await press(/다 그렸어요|그래프 없이 넘어갈게요/);
  await press('사진 없이 넘어갈게요');
}

/** 별점 단계에서 키보드로 별점을 고르고 다음으로 눌러 장소·가격 단계로 넘어간다. */
async function giveRating(key: 'End' | 'ArrowRight' = 'End') {
  const rating = await screen.findByRole('slider', { name: '내 별점' });
  fireEvent.keyDown(rating, { key });
  fireEvent.keyUp(rating, { key });
  await screen.findByText(key === 'End' ? '5.0점' : '0.5점');
  // 별점을 골라도 자동으로 넘어가지 않는다.
  expect(dialogue()).toHaveTextContent('오늘의 한 잔은 몇 점인가요?');
  await press('다음으로');
  await waitFor(() =>
    expect(dialogue()).toHaveTextContent('어디에서 드셨나요?'),
  );
}

/** 큐레이션 목록 → 큐레이션의 술 목록 → 술 상세 순서로 연다. */
async function openCurationDetail(
  name: string,
  curation = '집에서 여는 첫 병',
) {
  await choose('큐레이션으로 추천해 주세요');
  await choose(curation);
  await press(new RegExp(name));
  await screen.findByRole('heading', { name });
}

function mockMotionPreference(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
}

beforeEach(() => {
  vi.restoreAllMocks();
  mockScenarioApi();
  back.mockClear();
  push.mockClear();
  replace.mockClear();
  auth.loggedIn = true;
  window.sessionStorage.clear();
  // 테스트마다 새 페이지로 들어온 것처럼 바텐더 노트 히스토리 표시를 지운다
  window.history.replaceState(null, '');
  // 모달은 루트 레이아웃의 #modal에 그린다
  document.getElementById('modal')?.remove();
  document.body.insertAdjacentHTML('beforeend', '<div id="modal"></div>');
  serverPicks = [];
  stubPickApi();
  stubCurationApi();
  vi.mocked(trackGA4Event).mockClear();
  vi.mocked(trackCampaignEvent).mockClear();
  vi.spyOn(AlcoholsApi, 'getWeeklyViewPopular').mockResolvedValue({
    success: true,
    code: 200,
    data: { totalCount: 0, alcohols: [] },
    errors: [],
    meta,
  });
  vi.spyOn(AlcoholsApi, 'getAlcoholDetails').mockImplementation(async (id) => {
    const alcohol = alcohols.find((item) => item.id === Number(id));
    const data =
      Number(id) === 900
        ? lookupDetails
        : {
            ...lookupDetails,
            alcohols: {
              ...lookupDetails.alcohols,
              alcoholId: Number(id),
              korName: alcohol!.name,
              korCategory: alcohol!.category,
              abv: String(alcohol!.abv),
              rating: alcohol!.rating ?? 0,
              totalRatingsCount: alcohol!.rating === null ? 0 : 12,
              alcoholsTastingTags: alcohol!.tags,
            },
          };
    return { success: true, code: 200, data, errors: [], meta };
  });
  // 모션 줄이기 환경에서는 인사 동작과 타자 효과 없이 대사와 선택지가 바로 보인다.
  mockMotionPreference(true);
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 320,
  });
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
  Element.prototype.scrollTo = vi.fn();
  observers.clear();
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
});

describe('바텐더 노트 취향 추천', () => {
  it('응답의 질문·보기로 진행하고 1위를 상세 그대로 먼저 건넨다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    expect(await screen.findByText('질문 1')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    await choose('싱글 몰트');
    await screen.findByText('질문 2');
    // 좁혀진 후보 수는 질문·보기·결과 어디에도 보이지 않는다
    expect(screen.queryByText(/\d+병/)).not.toBeInTheDocument();
    await choose('피트·스모키');
    await choose('상관없어요');
    await choose('병');
    expect(await screen.findByText('질문 5')).toBeInTheDocument();
    await choose('5~10만 원');
    const card = await firstPick();
    expect(
      within(card).getByRole('heading', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();
    expect(within(card).getByText('싱글 몰트 · 40%')).toBeInTheDocument();
    // 첫 잔도 상세와 같은 술 상세 조회로 그리고, 가로 카드에 태그는 세 개까지 둔다
    expect(
      within(within(card).getByRole('list', { name: '테이스팅 태그' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['사과', '배', '바닐라']);
    expect(dialogue()).toHaveTextContent('글렌피딕 12년입니다.');
    expect(screen.queryByText(/\d+병/)).not.toBeInTheDocument();
    expect(AlcoholsApi.getAlcoholDetails).toHaveBeenCalledWith('247');
    expect(within(card).getByRole('button', { name: '찜하기' })).toBeEnabled();
    expect(screen.getByRole('link', { name: '자세히 볼게요' })).toHaveAttribute(
      'href',
      '/alcohols/247',
    );
    expect(
      screen.getByRole('button', { name: '리뷰 작성' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('대략 가격')).not.toBeInTheDocument();
    // 첫 잔을 건넨 것만으로는 술을 골랐다고 기록하지 않는다
    expect(trackGA4Event).not.toHaveBeenCalledWith(
      'bartender_select_alcohol',
      expect.anything(),
    );
    await press('이전 질문');
    expect(await screen.findByText('질문 5')).toBeInTheDocument();
  });

  it('첫 잔에서 다른 후보 목록을 보고, 뒤로 가면 첫 잔과 마지막 질문 순서로 돌아간다', async () => {
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    await press('다른 술도 보여주세요');
    expect(await screen.findByText('바텐더가 고른 술')).toBeInTheDocument();
    // 목록은 1위부터 같은 모양의 행으로 보여 준다
    const rows = screen
      .getAllByRole('button')
      .filter((button) => /^\d/.test(button.textContent ?? ''));
    expect(rows[0]).toHaveTextContent('글렌피딕 12년');
    expect(rows).toHaveLength(4);
    await press('이전 단계');
    await firstPick();
    // 첫 잔과 목록을 오가도 같은 결과 이벤트는 한 번만 보낸다
    expect(
      vi
        .mocked(trackGA4Event)
        .mock.calls.filter(([event]) => event === 'bartender_recommend_result'),
    ).toHaveLength(1);
    await press('이전 질문');
    expect(await screen.findByText('질문 5')).toBeInTheDocument();
  });

  it('후보가 1위 한 병뿐이면 다른 후보 보기를 내놓지 않는다', async () => {
    const evaluate = vi.mocked(ScenarioApi.evaluate);
    const fixture = evaluate.getMockImplementation()!;
    evaluate.mockImplementation(async (id, request, signal) => {
      const response = await fixture(id, request, signal);
      return response.state === 'SCENARIO_END'
        ? {
            ...response,
            candidates: {
              ...response.candidates,
              content: response.candidates.content.slice(0, 1),
            },
          }
        : response;
    });
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    expect(
      screen.queryByRole('button', { name: '다른 술도 보여주세요' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '리뷰 작성' })).toBeEnabled();
  });

  it('1위 술 상세를 미리 받지 못해도 결과로 넘어가 첫 잔에서 다시 조회한다', async () => {
    vi.mocked(AlcoholsApi.getAlcoholDetails).mockRejectedValueOnce(
      new Error('상세 조회 실패'),
    );
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    const card = await firstPick();
    expect(
      within(card).getByRole('heading', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();
  });

  it('빈 후보 결과에서 이전 질문으로 돌아가 답변을 다시 고를 수 있다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    await choose('라이');
    await choose('상관없어요');
    await choose('상관없어요');
    await choose('잔');
    vi.spyOn(scenarioApi, 'getScenarioStep').mockResolvedValueOnce({
      versionId: 3,
      question: null,
      completed: true,
      candidates: { items: [], totalCount: 0, nextCursor: null },
    });
    await choose('상관없어요');
    expect(await screen.findByText('추천 후보가 없어요')).toBeInTheDocument();
    await press('이전 질문');
    expect(await screen.findByText('질문 5')).toBeInTheDocument();
    await choose('1.5만 원 이하');
    expect(await firstPick()).toBeInTheDocument();
  });

  it('서버 ANY 보기도 기존 choiceId 답변으로 누적하고 중복 보기 없이 표시한다', async () => {
    const request = vi.spyOn(scenarioApi, 'getScenarioStep');
    renderExperience();
    await choose('위스키 추천해 주세요');
    await screen.findByRole('button', { name: /^싱글 몰트/ });
    // 고를 수 없는 보기는 비활성으로도 보이지 않는다
    expect(
      screen.queryByRole('button', { name: /^기타/ }),
    ).not.toBeInTheDocument();
    await choose('상관없어요');
    await screen.findByText('질문 2');
    expect(
      await screen.findAllByRole('button', { name: /^상관없어요/ }),
    ).toHaveLength(1);
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        answers: [
          {
            questionId: 11,
            value: { kind: 'choice', choiceId: 'mock:11:any' },
          },
        ],
      }),
      expect.anything(),
    );
  });

  it('다음 질문을 받는 동안 방금 답한 질문과 고른 보기를 그대로 두고, 오면 바로 바꾼다', async () => {
    const real = scenarioApi.getScenarioStep;
    const request = vi.spyOn(scenarioApi, 'getScenarioStep');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    renderExperience();
    await choose('위스키 추천해 주세요');
    await screen.findByText('질문 1');
    request.mockImplementationOnce(async (...args) => {
      await gate;
      return real(...args);
    });
    await choose('싱글 몰트');
    // 로딩 화면으로 바꾸지 않고, 고른 보기만 고른 모습으로 남긴다
    const picked = screen.getByRole('button', { name: /^싱글 몰트/ });
    expect(picked).toHaveAttribute('aria-pressed', 'true');
    expect(picked).toBeDisabled();
    expect(screen.getByText('질문 1')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(dialogue()).not.toHaveTextContent('질문을 준비하고 있어요.');
    release();
    expect(await screen.findByText('질문 2')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^싱글 몰트/ }),
    ).not.toBeInTheDocument();
  });

  it('종류를 다시 고르면 향 질문과 보기가 바뀌고 입력 중인 값은 초기화한다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    await choose('버번');
    expect(
      await screen.findByRole('button', { name: /^부드러운·밀/ }),
    ).toBeInTheDocument();
    await press('이전 질문');
    await choose('라이');
    expect(
      await screen.findByRole('button', { name: /^스파이시·호밀/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^부드러운·밀/ }),
    ).not.toBeInTheDocument();
  });

  it('질문 조회 실패는 오류로 표시하고 같은 답변으로 다시 시도한다', async () => {
    const request = vi.spyOn(scenarioApi, 'getScenarioStep');
    renderExperience();
    await choose('위스키 추천해 주세요');
    request.mockRejectedValueOnce(new Error('질문 조회 실패'));
    await choose('싱글 몰트');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '정보를 불러오지 못했어요',
    );
    await press('다시 시도');
    expect(
      await screen.findByRole('button', { name: /^피트·스모키/ }),
    ).toBeInTheDocument();
  });

  it('게시 버전이 바뀌면 처음부터 다시 조회하고 이전 답변을 보내지 않는다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    vi.mocked(ScenarioApi.evaluate).mockRejectedValueOnce(
      new ApiError('게시 버전 변경', new Response(null, { status: 409 })),
    );
    await choose('싱글 몰트');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '질문지가 업데이트됐어요',
    );
    await press('처음부터 다시 시작');
    await choose('버번');
    expect(
      await screen.findByRole('button', { name: /^부드러운·밀/ }),
    ).toBeInTheDocument();
    expect(ScenarioApi.get).toHaveBeenCalledTimes(2);
    expect(ScenarioApi.evaluate).toHaveBeenLastCalledWith(
      3,
      {
        versionId: 3,
        answers: [{ questionId: 11, optionId: 'mock:11:bourbon' }],
        mode: 'QUESTION',
      },
      expect.anything(),
    );
  });

  it('추천 더 보기는 목록을 유지하며 실패 후 같은 cursor로 재시도한다', async () => {
    const evaluate = vi.mocked(ScenarioApi.evaluate);
    const fixture = evaluate.getMockImplementation()!;
    evaluate.mockImplementation(async (id, request, signal) => {
      const response = await fixture(id, request, signal);
      if (response.state === 'SCENARIO_END') {
        return {
          ...response,
          candidates: {
            content: response.candidates.content.slice(0, 1),
            pagination: { hasNext: true, nextCursor: 'signed-next-page' },
          },
        };
      }
      return response;
    });
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    await press('다른 술도 보여주세요');
    await screen.findByText('바텐더가 고른 술');
    evaluate.mockRejectedValueOnce(new Error('다음 페이지 실패'));
    await press('추천 더 보기');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '다음 추천을 불러오지 못했어요',
    );
    expect(
      screen.getByRole('button', { name: /글렌피딕 12년/ }),
    ).toBeInTheDocument();
    evaluate.mockImplementationOnce(async (id, request, signal) => {
      const response = await fixture(id, request, signal);
      return {
        ...response,
        candidates: {
          content: response.candidates.content.slice(1),
          pagination: { hasNext: false, nextCursor: null },
        },
      };
    });
    await press('다시 불러오기');
    expect(
      await screen.findByRole('button', { name: /불렛 라이/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /글렌피딕 12년/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '추천 더 보기' }),
    ).not.toBeInTheDocument();
    expect(evaluate).toHaveBeenLastCalledWith(
      3,
      expect.objectContaining({
        versionId: 3,
        mode: 'RESULT',
        cursor: 'signed-next-page',
        answers: expect.any(Array),
      }),
      expect.anything(),
    );
  });

  it('대사 재생 중에도 하단 CTA의 첫 클릭으로 리뷰 작성을 시작할 수 있다', async () => {
    mockMotionPreference(false);
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await press('리뷰 작성');
    expect(
      await screen.findByRole('button', { name: /^내 느낌 한 줄/ }),
    ).toBeInTheDocument();
  });

  it('잔·병 선택과 예산은 서버가 제공한 별도 질문의 답변으로 제출한다', async () => {
    const request = vi.spyOn(scenarioApi, 'getScenarioStep');
    renderExperience();
    await choose('위스키 추천해 주세요');
    await choose('상관없어요');
    await choose('상관없어요');
    await choose('상관없어요');
    await choose('병');
    await screen.findByText('질문 5');
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        answers: expect.arrayContaining([
          {
            questionId: 15,
            value: { kind: 'choice', choiceId: 'mock:15:bottle' },
          },
        ]),
      }),
      expect.anything(),
    );
    await choose('5~10만 원');
    await firstPick();
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        answers: expect.arrayContaining([
          {
            questionId: 17,
            value: { kind: 'choice', choiceId: 'mock:17:bottle-50000-100000' },
          },
        ]),
      }),
      expect.anything(),
    );
  });
});

describe('바텐더 노트 첫 잔 이야기', () => {
  const anyAnswers = {
    kind: '상관없어요',
    axis: '상관없어요',
    abv: '상관없어요',
    price: '상관없어요',
  };
  /** 1위 술(247) 상세의 설명만 바꾼다. 결과 전에 미리 받고 첫 잔에서 다시 받아도 같은 설명이다. */
  const withLeadDescription = (description: string) => {
    const details = vi.mocked(AlcoholsApi.getAlcoholDetails);
    const original = details.getMockImplementation()!;
    details.mockImplementation(async (id) => {
      const response = await original(id);
      return id === '247'
        ? {
            ...response,
            data: {
              ...response.data,
              alcohols: { ...response.data.alcohols, description },
            },
          }
        : response;
    });
  };
  const events = (name: string) =>
    vi.mocked(trackGA4Event).mock.calls.filter(([event]) => event === name);

  const conversation = () =>
    screen.getByRole('log', { name: '노트와 나눈 대화' });

  it('들려달라고 하면 카드 아래 말풍선으로 들려주고, 다 들으면 맺은 뒤 다시 듣기와 전체 글을 남긴다', async () => {
    renderExperience();
    await answerTasteQuestions(anyAnswers);
    await firstPick();
    expect(conversation()).toHaveTextContent('오늘의 첫 잔이에요.');
    // 대답은 하단이 아니라 묻는 말풍선에 달린다
    expect(
      await within(conversation()).findByRole('button', { name: '들려주세요' }),
    ).toBeInTheDocument();
    await press('들려주세요');
    await waitFor(() =>
      expect(conversation()).toHaveTextContent('바다 향이 나는 위스키'),
    );
    expect(conversation()).toHaveTextContent('나: 들려주세요');
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_story_start', {
      alcohol_id: '247',
      trigger: 'offer',
    });
    // 한 문장뿐이라 그 문장으로 이야기가 끝난다
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_story_complete', {
      alcohol_id: '247',
    });
    await waitFor(() =>
      expect(dialogue()).toHaveTextContent('이야기는 이쯤 하고요.'),
    );
    expect(
      await screen.findByRole('button', { name: '전체 글 보기' }),
    ).toBeInTheDocument();
    await press('다시 듣기');
    expect(trackGA4Event).toHaveBeenLastCalledWith('bartender_story_start', {
      alcohol_id: '247',
      trigger: 'replay',
    });
  });

  it('이야기를 듣고 술 상세 페이지에 다녀오면 들은 이야기를 펼친 채로 돌려준다', async () => {
    const { unmount } = renderExperience();
    await answerTasteQuestions(anyAnswers);
    await firstPick();
    await press('들려주세요');
    await waitFor(() =>
      expect(conversation()).toHaveTextContent('바다 향이 나는 위스키'),
    );
    await screen.findByRole('button', { name: '다시 듣기' });
    fireEvent.click(screen.getByRole('link', { name: '자세히 볼게요' }));
    unmount();

    renderExperience();
    await firstPick();
    expect(conversation()).toHaveTextContent('나: 들려주세요');
    expect(conversation()).toHaveTextContent('바다 향이 나는 위스키');
    // 이미 들은 이야기라 다시 묻지 않고 다시 듣기를 남긴다
    expect(
      screen.queryByRole('button', { name: '들려주세요' }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: '다시 듣기' }),
    ).toBeInTheDocument();
  });

  it('첫 문단을 한 문장씩 이어 들려주고, 문단이 더 있으면 전체 글로 안내한다', async () => {
    withLeadDescription(
      '첫 문장입니다. 둘째 \n문장입니다.\n\n \n\n다음 문단입니다.',
    );
    renderExperience();
    await answerTasteQuestions(anyAnswers);
    await firstPick();
    await press('들려주세요');
    // 더 청하지 않아도 다음 문장이 이어지고, 문단 안의 줄바꿈은 공백으로 합친다
    await waitFor(() =>
      expect(conversation()).toHaveTextContent('둘째 문장입니다.'),
    );
    expect(conversation()).toHaveTextContent('첫 문장입니다.');
    expect(conversation()).not.toHaveTextContent('다음 문단입니다.');
    await waitFor(() =>
      expect(dialogue()).toHaveTextContent(
        '더 긴 이야기는 전체 글에 적어 뒀어요.',
      ),
    );
    expect(events('bartender_story_complete')).toHaveLength(1);
    await press('전체 글 보기');
    expect(
      await screen.findByRole('heading', { name: '글렌피딕 12년', level: 3 }),
    ).toBeInTheDocument();
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_story_full_text', {
      alcohol_id: '247',
    });
    expect(
      screen.getByText('다음 문단입니다.', { selector: 'p' }),
    ).toBeInTheDocument();
  });

  it('다음에 듣겠다고 하면 답하고, 다른 후보를 보고 돌아와도 같은 술은 다시 묻지 않는다', async () => {
    renderExperience();
    await answerTasteQuestions(anyAnswers);
    await firstPick();
    await press('다음에요');
    await waitFor(() =>
      expect(conversation()).toHaveTextContent(
        '이 술 이야기가 궁금해지면 언제든 말씀하세요.',
      ),
    );
    expect(conversation()).toHaveTextContent('나: 다음에요');
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_story_skip', {
      alcohol_id: '247',
      stage: 'offer',
    });
    await press('다른 술도 보여주세요');
    await screen.findByText('바텐더가 고른 술');
    await press('이전 단계');
    await firstPick();
    expect(
      screen.queryByRole('button', { name: '들려주세요' }),
    ).not.toBeInTheDocument();
    expect(conversation()).not.toHaveTextContent('나: 다음에요');
    expect(
      await screen.findByRole('button', { name: '이야기 듣기' }),
    ).toBeEnabled();
    expect(dialogue()).toHaveTextContent('글렌피딕 12년입니다.');
  });

  it('이야기 도중 그만 들을 수 있다', async () => {
    withLeadDescription('첫 문장입니다. 둘째 문장입니다.');
    renderExperience();
    await answerTasteQuestions(anyAnswers);
    // 문장 사이의 뜸이 있어야 도중에 멈출 수 있다
    mockMotionPreference(false);
    await firstPick();
    fireEvent.click(
      await within(conversation()).findByRole(
        'button',
        { name: '들려주세요' },
        { timeout: 5000 },
      ),
    );
    // 이야기하는 동안의 대답은 멈추는 것 하나뿐이다
    const stop = await screen.findByRole('button', { name: '그만 들을게요' });
    expect(
      screen.queryByRole('button', { name: '다시 듣기' }),
    ).not.toBeInTheDocument();
    fireEvent.click(stop);
    await waitFor(() =>
      expect(conversation()).toHaveTextContent(
        '이 술 이야기가 궁금해지면 언제든 말씀하세요.',
      ),
    );
    expect(conversation()).not.toHaveTextContent('둘째 문장입니다.');
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_story_skip', {
      alcohol_id: '247',
      stage: 'telling',
    });
    expect(events('bartender_story_complete')).toHaveLength(0);
  });

  it('설명이 없는 술은 이야기를 꺼내지 않고 다른 후보만 권한다', async () => {
    withLeadDescription(' \n\n ');
    renderExperience();
    await answerTasteQuestions(anyAnswers);
    await firstPick();
    expect(
      await within(conversation()).findByRole('button', {
        name: '다른 술도 보여주세요',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '들려주세요' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '전체 글 보기' }),
    ).not.toBeInTheDocument();
  });

  it('추천 목록에서 고른 술도 같은 화면에서 이야기를 들려주고, 대답으로 목록에 돌아간다', async () => {
    renderExperience();
    await answerTasteQuestions(anyAnswers);
    await firstPick();
    await press('다른 술도 보여주세요');
    await screen.findByText('바텐더가 고른 술');
    const rows = screen
      .getAllByRole('button')
      .filter((button) => /^\d/.test(button.textContent ?? ''));
    fireEvent.click(rows[1]);
    const card = await screen.findByRole('region', { name: '추천 후보' });
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_select_alcohol', {
      alcohol_id: expect.any(String),
      entry_source: 'taste',
    });
    expect(conversation()).toHaveTextContent('이 병도 잘 맞으실 거예요.');
    expect(within(card).getByRole('button', { name: '찜하기' })).toBeEnabled();
    fireEvent.click(
      await within(conversation()).findByRole('button', {
        name: '들려주세요',
      }),
    );
    await waitFor(() =>
      expect(conversation()).toHaveTextContent('바다 향이 나는 위스키'),
    );
    await press('다른 술도 볼게요');
    expect(await screen.findByText('바텐더가 고른 술')).toBeInTheDocument();
  });

  it('찜에서 고른 술은 찜한 술이라고 건네고, 대답으로 찜 목록에 돌아간다', async () => {
    serverPicks = [pickItem(900, '탈리스커 10년')];
    renderExperience();
    await press('찜한 술 보기');
    await press(/탈리스커 10년/);
    await screen.findByRole('region', { name: '내가 찜한 술' });
    expect(conversation()).toHaveTextContent('찜해 두신 병이에요.');
    expect(dialogue()).toHaveTextContent('찜해 두신 병이네요.');
    await press('다른 찜도 볼게요');
    expect(
      await screen.findByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
  });

  it('첫 잔에서 다른 후보를 보면 그 선택을 기록한다', async () => {
    renderExperience();
    await answerTasteQuestions(anyAnswers);
    await firstPick();
    await press('다른 술도 보여주세요');
    await screen.findByText('바텐더가 고른 술');
    expect(events('bartender_show_other_candidates')).toHaveLength(1);
  });
});

// HYE-83: 끝까지 들은 이야기는 다시 왔을 때 나눈 대화를 한 번에 펼쳐 둔다
describe('바텐더 노트 들은 이야기 다시 보기', () => {
  const conversation = () =>
    screen.getByRole('log', { name: '노트와 나눈 대화' });
  const STORY = '바다 향이 나는 위스키';

  /** 술 상세에서 이야기를 끝까지 듣는다. */
  async function hearStory() {
    await press('들려주세요');
    await within(conversation()).findByRole('button', { name: '다시 듣기' });
  }

  /** 들었던 대화가 기다림 없이 다 펼쳐져 있는지 */
  async function expectExpanded() {
    // 대답은 마지막 말풍선에 달려, 보이면 펼친 대화가 다 그려진 것이다
    expect(
      await within(conversation()).findByRole('button', { name: '다시 듣기' }),
    ).toBeInTheDocument();
    expect(conversation()).toHaveTextContent('이 술 얘기 하나 해 드릴까요?');
    expect(conversation()).toHaveTextContent('나: 들려주세요');
    expect(conversation()).toHaveTextContent(STORY);
    expect(
      screen.queryByRole('status', { name: '이야기를 이어 가는 중' }),
    ).not.toBeInTheDocument();
    expect(
      within(conversation()).queryByRole('button', { name: '들려주세요' }),
    ).not.toBeInTheDocument();
    expect(
      within(conversation()).getByRole('button', { name: '전체 글 보기' }),
    ).toBeInTheDocument();
  }

  it('끝까지 들은 술에 처음부터 다시 오면 나눈 대화를 한 번에 펼쳐 둔다', async () => {
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await hearStory();

    await press('처음으로');
    await openCurationDetail('글렌피딕 12년');

    await expectExpanded();
  });

  it('술 목록에 갔다가 같은 술로 돌아와도 펼쳐 둔다', async () => {
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await hearStory();

    await press('이 큐레이션 더 볼게요');
    await press(/글렌피딕 12년/);

    await expectExpanded();
  });

  it('같은 탭에서 바텐더 노트를 다시 열어도 펼쳐 둔다', async () => {
    const { unmount } = renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await hearStory();
    unmount();

    renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await expectExpanded();
  });

  it('끝까지 듣지 않은 술은 처음부터 다시 오면 지금처럼 들을지 묻는다', async () => {
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await press('다음에요');

    await press('처음으로');
    await openCurationDetail('글렌피딕 12년');

    expect(
      await within(conversation()).findByRole('button', { name: '들려주세요' }),
    ).toBeInTheDocument();
    expect(conversation()).not.toHaveTextContent(STORY);
  });
});

describe('바텐더 노트 큐레이션 추천', () => {
  const events = (name: string) =>
    vi.mocked(trackGA4Event).mock.calls.filter(([event]) => event === name);

  it('큐레이션 제목 3개를 보여 주고, 고른 큐레이션의 술 목록에서 술 상세로 이어진다', async () => {
    renderExperience();

    await choose('큐레이션으로 추천해 주세요');

    expect(
      await screen.findByRole('button', { name: '집에서 여는 첫 병' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('banner')).getByText('보틀노트 큐레이션'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '선물 5만 원대' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '선물 10만 원대' }),
    ).toBeInTheDocument();
    // 긴 설명은 보이지 않고 제목만 보인다
    expect(
      screen.queryByText(/큐레이션 설명은 길어서/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '피트 입문 두 잔' }),
    ).not.toBeInTheDocument();

    await choose('집에서 여는 첫 병');

    const banner = screen.getByRole('banner');
    expect(
      await within(banner).findByText('보틀노트 큐레이션'),
    ).toBeInTheDocument();
    // 큐레이션 흐름 헤더는 서브타이틀 없이 고정한다
    expect(
      within(banner).queryByText('집에서 여는 첫 병'),
    ).not.toBeInTheDocument();
    const row = screen.getByRole('button', { name: /조니워커 블랙/ });
    expect(row).toHaveTextContent('블렌디드 · 40% · ★ 3.6');
    expect(within(row).getByText('스모키')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '큐레이션 전체 보기' }),
    ).toHaveAttribute('href', '/curation/1');
    expect(
      within(screen.getByRole('group', { name: '현재 단계 행동' })).queryByRole(
        'button',
      ),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: '다른 보기' })).getByRole(
        'button',
        { name: '다른 주제 보기' },
      ),
    ).toBeInTheDocument();

    await press(/조니워커 블랙/);

    expect(
      await screen.findByRole('heading', { name: '조니워커 블랙' }),
    ).toBeInTheDocument();
    expect(dialogue()).toHaveTextContent(
      '「집에서 여는 첫 병」에 담긴 병이에요.',
    );
    expect(AlcoholsApi.getAlcoholDetails).toHaveBeenCalledWith('104');
    expect(events('bartender_select_alcohol')).toEqual([
      [
        'bartender_select_alcohol',
        { alcohol_id: '104', entry_source: 'situation' },
      ],
    ]);
  });

  // HYE-91: 큐레이션 경로만 데모 데이터를 써서 설명이 없었고, 이야기를 권하지 않았다
  it('큐레이션에서 고른 술의 상세에 설명이 있으면 이야기를 들을지 묻는다', async () => {
    renderExperience();

    await openCurationDetail('글렌피딕 12년');

    const conversation = screen.getByRole('log', { name: '노트와 나눈 대화' });
    expect(
      await within(conversation).findByRole('button', { name: '들려주세요' }),
    ).toBeInTheDocument();
  });

  it('다른 큐레이션 보기로 다음 페이지를 받고, 마지막 페이지에서는 처음 큐레이션으로 돌아간다', async () => {
    renderExperience();

    await choose('큐레이션으로 추천해 주세요');
    await screen.findByRole('button', { name: '집에서 여는 첫 병' });
    await press('다른 큐레이션 보기');

    expect(
      await screen.findByRole('button', { name: '피트 입문 두 잔' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '집에서 여는 첫 병' }),
    ).not.toBeInTheDocument();
    expect(CurationV2Api.getFeed).toHaveBeenLastCalledWith(
      expect.objectContaining({
        cursor: '3',
        size: 3,
        code: ['RECOMMENDED_WHISKY', 'WHISKY_PAIRING'],
      }),
    );
    expect(
      screen.queryByRole('button', { name: '다른 큐레이션 보기' }),
    ).not.toBeInTheDocument();

    await press('처음 큐레이션부터 보기');

    expect(
      await screen.findByRole('button', { name: '집에서 여는 첫 병' }),
    ).toBeInTheDocument();
    // 받아 둔 페이지는 다시 조회하지 않는다
    expect(CurationV2Api.getFeed).toHaveBeenCalledTimes(2);
  });

  it('보틀노트에 없는 술(alcoholId 없음)은 큐레이션 술 목록에서 뺀다', async () => {
    renderExperience();

    await choose('큐레이션으로 추천해 주세요');
    await screen.findByRole('button', { name: '집에서 여는 첫 병' });
    await press('다른 큐레이션 보기');
    await choose('피트 입문 두 잔');

    const row = await screen.findByRole('button', { name: /라프로익 10년/ });
    expect(row).toHaveTextContent('1');
    expect(screen.queryByText('보틀노트에 없는 술')).not.toBeInTheDocument();
  });

  it('큐레이션 술 목록에서 뒤로 가면 보던 큐레이션 페이지로 돌아간다', async () => {
    renderExperience();

    await choose('큐레이션으로 추천해 주세요');
    await screen.findByRole('button', { name: '집에서 여는 첫 병' });
    await press('다른 큐레이션 보기');
    await choose('피트 입문 두 잔');
    await screen.findByRole('button', { name: /라프로익 10년/ });

    await press('이전 단계');

    expect(
      await screen.findByRole('button', { name: '피트 입문 두 잔' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '집에서 여는 첫 병' }),
    ).not.toBeInTheDocument();
  });

  it('큐레이션 목록을 불러오지 못하면 다시 시도할 수 있다', async () => {
    vi.mocked(CurationV2Api.getFeed).mockRejectedValueOnce(
      new Error('network'),
    );
    renderExperience();

    await choose('큐레이션으로 추천해 주세요');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '큐레이션을 불러오지 못했어요.',
    );
    await press('다시 시도');

    expect(
      await screen.findByRole('button', { name: '집에서 여는 첫 병' }),
    ).toBeInTheDocument();
  });

  it('보여 줄 큐레이션이 없으면 취향 질문으로 이어갈 수 있다', async () => {
    stubCurationApi([]);
    renderExperience();

    await choose('큐레이션으로 추천해 주세요');

    await waitFor(() =>
      expect(dialogue()).toHaveTextContent(
        '지금은 보여 드릴 큐레이션이 없어요.',
      ),
    );
    expect(events('bartender_recommend_result')).toEqual([
      [
        'bartender_recommend_result',
        { mode: 'situation', result_state: 'empty' },
      ],
    ]);
    await press('취향으로 골라 주세요');

    expect(await screen.findByText('질문 1')).toBeInTheDocument();
  });
});

describe('바텐더 노트 첫 화면', () => {
  const menus = [
    '위스키 추천해 주세요',
    '큐레이션으로 추천해 주세요',
    '바텐더님과 함께 리뷰를 쓸게요',
  ];

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(['production', 'preview', undefined])(
    '개발 배포 외에는 사진으로 찾기를 숨긴다 (배포 환경 %s)',
    async (env) => {
      vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', env);
      renderExperience();

      const first = await screen.findByRole('button', { name: menus[0] });
      const buttons = within(first.parentElement!).getAllByRole('button');
      expect(buttons.map((button) => button.textContent)).toEqual(menus);
    },
  );

  it('보기는 설명 없이 기능 이름만으로 고른다', async () => {
    renderExperience();

    for (const name of menus) {
      expect(await screen.findByRole('button', { name })).toBeEnabled();
    }
    for (const description of [
      '몇 가지 여쭤보고 골라 드려요',
      '주제별로 모은 위스키에서 골라 드려요',
      '지금 드시는 술을 기록해 드려요',
    ]) {
      expect(screen.queryByText(description)).not.toBeInTheDocument();
    }
  });

  it('개발 배포에서는 첫 메뉴인 사진으로 찾기로 로그인 없이 라벨 스캔에 진입한다', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', 'development');
    auth.loggedIn = false;
    renderExperience();

    const scan = await screen.findByRole('button', {
      name: '사진으로 찾을래요',
    });
    const menuButtons = within(scan.parentElement!).getAllByRole('button');
    expect(menuButtons.map((button) => button.textContent)).toEqual([
      '사진으로 찾을래요',
      ...menus,
    ]);

    await press('사진으로 찾을래요');

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/label-scan');
    // 로그인 안내는 라벨 스캔 화면이 맡는다
    expect(
      screen.queryByRole('button', { name: /^로그인하고/ }),
    ).not.toBeInTheDocument();
  });

  it('바텐더 대사만 읽어도 취향 질문, 주제별 모음, 술 기록 세 가지를 알 수 있다', async () => {
    renderExperience();

    await waitFor(() =>
      expect(dialogue()).toHaveTextContent(
        '어서 오십시오. 취향을 여쭤보거나 주제별 모음에서 골라 드리고, 드시는 술 기록도 도와드립니다.',
      ),
    );
  });
});

describe('바텐더 노트 질문 추천 준비 중', () => {
  /** 없거나 비활성이거나 게시본이 없는 시나리오, 또는 진행 중에 게시가 내려간 시나리오의 응답. */
  const notFound = () =>
    new ApiError('시나리오 없음', new Response(null, { status: 404 }));
  const closeScenario = () =>
    vi.mocked(ScenarioApi.get).mockRejectedValue(notFound());
  const recommendMenu = () =>
    screen.findByRole('button', { name: '위스키 추천해 주세요' });
  const results = () =>
    vi
      .mocked(trackGA4Event)
      .mock.calls.filter(([event]) => event === 'bartender_recommend_result');

  it('첫 질문을 받지 못하면(404) 추천 메뉴를 남겨 두되 누를 수 없게 하고 준비 중이라고 알린다', async () => {
    closeScenario();
    renderExperience();

    await waitFor(async () => expect(await recommendMenu()).toBeDisabled());
    await waitFor(() =>
      expect(dialogue()).toHaveTextContent('질문 추천은 지금 준비하고 있어요.'),
    );
    expect(
      screen.getByRole('button', { name: /^큐레이션으로 추천해 주세요/ }),
    ).toBeEnabled();
    // 첫 화면에서는 아직 결과를 본 것이 아니다
    expect(results()).toEqual([]);
  });

  it('시나리오 목록에 바텐더 노트 code가 없으면 질문을 받지 않고 준비 중이라고 알린다', async () => {
    vi.mocked(ScenarioApi.list).mockResolvedValue([
      { scenarioId: 3, code: null, title: '바텐더 추천' },
    ]);
    renderExperience();

    await waitFor(async () => expect(await recommendMenu()).toBeDisabled());
    await waitFor(() =>
      expect(dialogue()).toHaveTextContent('질문 추천은 지금 준비하고 있어요.'),
    );
    expect(ScenarioApi.get).not.toHaveBeenCalled();
  });

  it('첫 질문 미리 받기가 404가 아닌 오류면 추천을 시작할 수 있고, 들어가면 다시 받아 온다', async () => {
    vi.mocked(ScenarioApi.get).mockRejectedValueOnce(
      new ApiError('서버 오류', new Response(null, { status: 500 })),
    );
    renderExperience();

    await waitFor(() => expect(ScenarioApi.get).toHaveBeenCalledTimes(1));
    expect(await recommendMenu()).toBeEnabled();
    expect(dialogue()).not.toHaveTextContent('준비하고 있어요');
    await choose('위스키 추천해 주세요');

    expect(await screen.findByText('질문 1')).toBeInTheDocument();
    expect(ScenarioApi.get).toHaveBeenCalledTimes(2);
  });

  it('큐레이션도 비어 있으면 리뷰 쓰기를 권하고 찜한 술 보기와 처음으로를 남긴다', async () => {
    closeScenario();
    stubCurationApi([]);
    renderExperience();
    await waitFor(async () => expect(await recommendMenu()).toBeDisabled());

    await choose('큐레이션으로 추천해 주세요');

    await waitFor(() =>
      expect(dialogue()).toHaveTextContent(
        '오늘 드신 술을 함께 기록해 볼까요?',
      ),
    );
    expect(
      screen.queryByRole('button', { name: '취향으로 골라 주세요' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '찜한 술 보기' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '처음으로' }),
    ).toBeInTheDocument();
    await press('바텐더님과 함께 리뷰를 쓸게요');

    expect(
      await screen.findByRole('textbox', { name: '검색어 입력' }),
    ).toBeInTheDocument();
  });

  it('찜한 술이 없으면 큐레이션 추천을 권한다', async () => {
    closeScenario();
    renderExperience();
    await waitFor(async () => expect(await recommendMenu()).toBeDisabled());

    await press('찜한 술 보기');

    expect(await screen.findByText('찜한 술이 없어요.')).toBeInTheDocument();
    expect(dialogue()).toHaveTextContent(
      '큐레이션에서 끌리는 술부터 찾아볼까요?',
    );
    await press('큐레이션으로 추천해 주세요');

    expect(
      await screen.findByRole('button', { name: '집에서 여는 첫 병' }),
    ).toBeInTheDocument();
  });

  it('답하던 중 게시가 내려가면(404) 다시 시도 없이 다른 추천을 권하고 결과를 한 번만 기록한다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    vi.mocked(ScenarioApi.evaluate).mockRejectedValueOnce(notFound());
    await choose('싱글 몰트');

    await waitFor(() =>
      expect(dialogue()).toHaveTextContent('질문 추천은 지금 준비하고 있어요.'),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '다시 시도' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^바텐더님과 함께 리뷰를 쓸게요/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '처음으로' }),
    ).toBeInTheDocument();
    expect(results()).toEqual([
      [
        'bartender_recommend_result',
        { mode: 'taste', result_state: 'unavailable' },
      ],
    ]);
    // 추천을 끝까지 받지 못했으므로 캠페인 완료는 보내지 않는다
    expect(
      vi
        .mocked(trackCampaignEvent)
        .mock.calls.filter(
          ([code, type]) =>
            code === 'bartender-note-recommend' && type === 'FINISH',
        ),
    ).toEqual([]);

    await choose('큐레이션으로 추천해 주세요');

    expect(
      await screen.findByRole('button', { name: '집에서 여는 첫 병' }),
    ).toBeInTheDocument();
    expect(results()).toHaveLength(1);
  });
});

describe('바텐더 노트 찜', () => {
  it('술 상세에서 찜하면 서버에 저장하고 처음 화면의 찜 목록에서 다시 볼 수 있다', async () => {
    const { unmount } = renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await press('찜하기');

    // 찜 알림 대사가 나오는 동안 선택지가 다시 그려지므로 최종 상태를 기다린다.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '찜 취소' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(AlcoholsApi.putPick).toHaveBeenCalledWith({
      alcoholId: 103,
      isPicked: true,
    });
    expect(dialogue()).toHaveTextContent('찜해 두었습니다.');

    await press('닫기');
    expect(push).toHaveBeenCalledWith('/');
    unmount();
    renderExperience();
    await press('찜한 술 보기');
    await press(/글렌피딕 12년/);

    expect(
      await screen.findByRole('heading', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '찜 취소' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('데모 포함 여부와 관계없이 찜한 술은 내부 상세로 연결한다', async () => {
    serverPicks = [
      pickItem(900, '탈리스커 10년'),
      pickItem(104, '조니워커 블랙', '블렌디드'),
    ];
    renderExperience();

    await press('찜한 술 보기');

    expect(
      await screen.findByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /탈리스커 10년/ }),
    ).not.toBeInTheDocument();
    await press(/탈리스커 10년/);
    expect(
      await screen.findByRole('heading', { name: '탈리스커 10년' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '자세히 볼게요' })).toHaveAttribute(
      'href',
      '/alcohols/900',
    );
    await press('이전 단계');
    await press(/조니워커 블랙/);
    expect(
      await screen.findByRole('heading', { name: '조니워커 블랙' }),
    ).toBeInTheDocument();
  });

  it('찜 저장에 실패하면 찜하지 않은 상태로 되돌리고 알려 준다', async () => {
    vi.spyOn(AlcoholsApi, 'putPick').mockRejectedValue(
      new Error('찜하기 업데이트에 실패했습니다.'),
    );
    renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await press('찜하기');

    await waitFor(() => {
      expect(dialogue()).toHaveTextContent('찜을 바꾸지 못했어요.');
      expect(screen.getByRole('button', { name: '찜하기' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });
  });
});

describe('바텐더 노트 리뷰', () => {
  it('술 상세에서 리뷰를 간편하게 작성해 등록하면 서버에 저장하고 내 리뷰로 갈 수 있다', async () => {
    const register = stubReviewApi();
    renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await writeQuickReview('사과 향이 산뜻하고 부드러워요');
    await giveRating();
    await press('장소·가격 없이 넘어갈게요');

    expect(
      await screen.findByRole('button', { name: '이걸로 등록할게요' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('사과 향이 산뜻하고 부드러워요'),
    ).toBeInTheDocument();
    await press('비공개');
    await press('이걸로 등록할게요');

    // 완료 대사가 나오는 동안 선택지가 다시 그려지므로 최종 상태를 기다린다.
    await waitFor(() =>
      expect(screen.getByText('✓ 등록됨 · 비공개')).toBeInTheDocument(),
    );
    expect(
      screen.getByRole('button', { name: '내 리뷰 볼게요' }),
    ).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({
        alcoholId: '103',
        status: 'PRIVATE',
        content: '사과 향이 산뜻하고 부드러워요',
        sizeType: null,
        price: null,
        rating: 5,
        locationInfo: { locationName: null },
        imageUrlList: null,
        tastingProfile: {
          version: 1,
          maxScore: 5,
          axes: expect.arrayContaining([
            expect.objectContaining({ code: 'FRUITY', score: 2 }),
            expect.objectContaining({ code: 'BODY', score: 2 }),
          ]),
        },
      }),
    );
    expect(RateApi.postRating).toHaveBeenCalledWith({
      alcoholId: 103,
      rating: 5,
    });

    await choose('내 리뷰 볼게요');
    expect(push).toHaveBeenCalledWith('/review/77');

    // 완료 뒤 기기 뒤로 가기는 미리보기가 아닌 처음 화면으로 간다
    window.history.back();
    expect(
      await screen.findByRole('button', { name: /^위스키 추천해 주세요/ }),
    ).toBeInTheDocument();
  });

  it('별점을 고르기 전에는 넘어갈 수 없고, 0.5점을 고르면 등록할 수 있다', async () => {
    const register = stubReviewApi();
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');

    const next = await screen.findByRole('button', { name: '다음으로' });
    expect(next).toBeDisabled();
    expect(screen.queryByText(/^\d\.\d점$/)).not.toBeInTheDocument();
    fireEvent.click(next);
    expect(dialogue()).toHaveTextContent('오늘의 한 잔은 몇 점인가요?');

    await giveRating('ArrowRight');
    await press('장소·가격 없이 넘어갈게요');
    expect(await screen.findByText('★ 0.5')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '이걸로 등록할게요' }),
    ).toBeEnabled();
    await press('이걸로 등록할게요');

    await waitFor(() =>
      expect(screen.getByText('✓ 등록됨 · 공개')).toBeInTheDocument(),
    );
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ rating: 0.5 }),
    );
    expect(RateApi.postRating).toHaveBeenCalledWith({
      alcoholId: 103,
      rating: 0.5,
    });
  });

  it('그래프로 그린 풍미가 등록하는 테이스팅 프로필에 담기고, 앱에는 점수가 바뀔 때만 햅틱을 보낸다', async () => {
    const register = stubReviewApi();
    const postMessage = vi.fn();
    window.isInApp = true;
    window.FlutterMessageQueue = { postMessage };
    // 그래프는 화면 좌표를 차트 좌표로 바꾸므로 차트 크기(280)만큼 그려진 것으로 둔다
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 280,
      height: 280,
    } as DOMRect);
    const haptics = () =>
      postMessage.mock.calls.filter(([message]) => message === 'triggerHaptic');
    try {
      const view = renderExperience();
      await openCurationDetail('글렌피딕 12년');
      await press('리뷰 작성');
      await choose('내 느낌 한 줄로 쓸게요');
      fireEvent.change(
        await screen.findByRole('textbox', { name: '리뷰 본문' }),
        { target: { value: '좋았어요' } },
      );
      await press('다 썼어요');
      await screen.findByText('차트를 누르거나 원을 끌어서 조절하세요');

      // 위쪽 스모키 축의 3/5 지점을 두 번 누른다. 두 번째는 점수가 같아 햅틱을 보내지 않는다
      const chartArea = view.container.querySelector(
        'circle[cursor="pointer"]',
      )!;
      // jsdom에는 PointerEvent가 없어 좌표를 담은 MouseEvent로 누른다
      const tap = () =>
        fireEvent(
          chartArea,
          new MouseEvent('pointerup', {
            bubbles: true,
            clientX: 140,
            clientY: 74,
          }),
        );
      tap();
      tap();
      expect(screen.getByRole('slider', { name: /^스모키/ })).toHaveValue('3');
      expect(haptics()).toEqual([['triggerHaptic', { type: 'medium' }]]);

      fireEvent.change(screen.getByRole('slider', { name: /^과일/ }), {
        target: { value: '5' },
      });
      expect(haptics()).toEqual([
        ['triggerHaptic', { type: 'medium' }],
        ['triggerHaptic', { type: 'heavy' }],
      ]);

      await press('다 그렸어요');
      await press('사진 없이 넘어갈게요');
      await giveRating();
      await press('장소·가격 없이 넘어갈게요');
      expect(
        await screen.findByRole('img', { name: '풍미 그래프 미리보기' }),
      ).toBeInTheDocument();
      await press('이걸로 등록할게요');

      await waitFor(() =>
        expect(screen.getByText('✓ 등록됨 · 공개')).toBeInTheDocument(),
      );
      expect(register).toHaveBeenCalledWith(
        expect.objectContaining({
          tastingProfile: {
            version: 1,
            maxScore: 5,
            axes: [
              expect.objectContaining({ code: 'SMOKY', score: 3 }),
              expect.objectContaining({ code: 'FRUITY', score: 5 }),
              expect.objectContaining({ code: 'FLORAL', score: 0 }),
              expect.objectContaining({ code: 'SWEET', score: 0 }),
              expect.objectContaining({ code: 'SPICY', score: 0 }),
              expect.objectContaining({ code: 'BODY', score: 0 }),
            ],
          },
        }),
      );
    } finally {
      window.isInApp = false;
    }
  });

  it('리뷰 저장에 실패하면 미리보기에 남아 다시 등록할 수 있다', async () => {
    const register = stubReviewApi().mockRejectedValueOnce(
      new Error('리뷰 등록에 실패했습니다.'),
    );
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');
    await giveRating();
    await press('장소·가격 없이 넘어갈게요');

    await press('이걸로 등록할게요');

    await waitFor(() =>
      expect(dialogue()).toHaveTextContent('리뷰를 올리지 못했어요.'),
    );
    expect(
      screen.getByRole('button', { name: '이걸로 등록할게요' }),
    ).toBeInTheDocument();

    await press('이걸로 등록할게요');

    // 완료 대사가 나오는 동안 선택지가 다시 그려지므로 최종 상태를 기다린다.
    await waitFor(() =>
      expect(screen.getByText('✓ 등록됨 · 공개')).toBeInTheDocument(),
    );
    expect(register).toHaveBeenCalledTimes(2);
  });

  it('리뷰는 저장됐는데 별점 저장에 실패하면 완료 화면에서 알려 준다', async () => {
    stubReviewApi();
    vi.spyOn(RateApi, 'postRating').mockRejectedValue(
      new Error('별점 등록에 실패했습니다.'),
    );
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');

    await giveRating('End');
    await press('장소·가격 없이 넘어갈게요');
    await press('이걸로 등록할게요');

    // 완료 대사가 나오는 동안 선택지가 다시 그려지므로 최종 상태를 기다린다.
    await waitFor(() =>
      expect(screen.getByText('✓ 등록됨 · 공개')).toBeInTheDocument(),
    );
    expect(RateApi.postRating).toHaveBeenCalledWith({
      alcoholId: 103,
      rating: 5,
    });
    await waitFor(() =>
      expect(dialogue()).toHaveTextContent(
        '리뷰는 올렸는데 별점은 저장하지 못했어요.',
      ),
    );
  });

  it('장소를 검색해 고르면 장소·가격 단계로 돌아와 보이고, 등록하면 장소 정보를 함께 저장한다', async () => {
    const register = stubReviewApi();
    stubKakaoPlaces(() => ({
      status: 'OK',
      places: [kakaoPlace('참나무 바', '서울 마포구 와우산로 1')],
    }));
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');
    await giveRating();

    expect(
      await screen.findByRole('button', { name: '장소·가격 없이 넘어갈게요' }),
    ).toBeInTheDocument();

    await searchPlace('참나무');
    await press(/참나무 바/);

    // 고르면 장소·가격 단계로 돌아온다
    expect(
      await screen.findByRole('button', { name: '장소 참나무 바 바꾸기' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('칵테일바 · 서울 마포구 와우산로 1'),
    ).toBeInTheDocument();

    await press('보틀(1병)');
    fireEvent.change(screen.getByRole('textbox', { name: '가격' }), {
      target: { value: '85,000' },
    });
    await press('다 됐어요');
    await press('이걸로 등록할게요');

    await waitFor(() =>
      expect(screen.getByText('✓ 등록됨 · 공개')).toBeInTheDocument(),
    );
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({
        sizeType: 'BOTTLE',
        price: 85000,
        locationInfo: {
          locationName: '참나무 바',
          address: '서울 마포구 와우산로 1',
          category: '칵테일바',
          mapUrl:
            'https://place.map.kakao.com/%EC%B0%B8%EB%82%98%EB%AC%B4%20%EB%B0%94',
          latitude: '37.55',
          longitude: '126.92',
        },
      }),
    );

    // 같은 자리에서 다른 술을 기록하면 장소를 이어 쓴다고 알려 준다
    expect(
      await screen.findByRole('button', {
        name: /「참나무 바」 장소는 이어서 채워 둘게요/,
      }),
    ).toBeInTheDocument();
  });

  it('고른 장소를 지우면 장소 없이 넘어가고 저장한다', async () => {
    const register = stubReviewApi();
    stubKakaoPlaces(() => ({
      status: 'OK',
      places: [kakaoPlace('참나무 바', '서울 마포구 와우산로 1')],
    }));
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');
    await giveRating();
    await searchPlace('참나무');
    await press(/참나무 바/);
    await screen.findByRole('button', { name: '장소 참나무 바 바꾸기' });

    // 지우기 버튼의 키 입력이 바깥 칸으로 번져 장소 검색이 열리면 안 된다
    const clear = screen.getByRole('button', { name: '검색어 지우기' });
    fireEvent.keyDown(clear, { key: 'Enter' });
    expect(dialogue()).toHaveTextContent('어디에서 드셨나요?');

    fireEvent.click(clear);

    expect(
      await screen.findByRole('button', { name: '장소 검색' }),
    ).toBeInTheDocument();
    await press('장소·가격 없이 넘어갈게요');
    await press('이걸로 등록할게요');
    await waitFor(() =>
      expect(screen.getByText('✓ 등록됨 · 공개')).toBeInTheDocument(),
    );
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ locationInfo: { locationName: null } }),
    );
  });

  it('검색 결과가 없으면 빈 화면을, 검색에 실패하면 다시 시도할 수 있게 보여 준다', async () => {
    let failOnce = true;
    stubKakaoPlaces((keyword) => {
      if (keyword === '없는 가게') return { status: 'ZERO_RESULT' };
      if (failOnce) {
        failOnce = false;
        return { status: 'ERROR' };
      }
      return {
        status: 'OK',
        places: [kakaoPlace('참나무 바', '서울 마포구 와우산로 1')],
      };
    });
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');
    await giveRating();

    await searchPlace('없는 가게');
    expect(await screen.findByText('검색 결과가 없어요!')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: '검색어 입력' }), {
      target: { value: '참나무' },
    });
    await press('검색');
    expect(
      await screen.findByText('검색 중 문제가 생겼어요.'),
    ).toBeInTheDocument();

    await press('다시 시도');
    expect(
      await screen.findByRole('button', { name: /참나무 바/ }),
    ).toBeInTheDocument();
  });

  it('더 보기를 누르면 다음 검색 결과를 이어 붙이고, 마지막 결과면 더 보기를 숨긴다', async () => {
    const keywordSearch = stubKakaoPlaces((_, page) =>
      page === 1
        ? {
            status: 'OK',
            places: [kakaoPlace('참나무 바', '서울 마포구 와우산로 1')],
            hasNextPage: true,
          }
        : {
            status: 'OK',
            places: [kakaoPlace('참나무 몰트하우스', '서울 성동구 성수이로 2')],
            hasNextPage: false,
          },
    );
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');
    await giveRating();
    await searchPlace('참나무');
    await screen.findByText('검색 결과 1곳');

    await press('더 보기');

    expect(await screen.findByText('검색 결과 2곳')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /참나무 바/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /참나무 몰트하우스/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '더 보기' }),
    ).not.toBeInTheDocument();
    expect(keywordSearch).toHaveBeenLastCalledWith(
      '참나무',
      expect.any(Function),
      { page: 2 },
    );
  });

  it('가격은 단위를 고른 뒤에 적고, 고른 단위를 다시 누르면 단위와 금액을 비운다', async () => {
    const register = stubReviewApi();
    renderExperience();
    await openCurationDetail('글렌피딕 12년');
    await writeQuickReview('사과 향이 산뜻해요');
    await giveRating();

    const price = await screen.findByRole('textbox', { name: '가격' });
    expect(price).toBeDisabled();

    await press('1잔');
    expect(price).toBeEnabled();
    fireEvent.change(price, { target: { value: '18000' } });
    expect(
      screen.getByRole('button', { name: '다 됐어요' }),
    ).toBeInTheDocument();

    await press('1잔');
    expect(screen.getByRole('button', { name: '1잔' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(price).toBeDisabled();
    expect(price).toHaveValue('');

    await press('장소·가격 없이 넘어갈게요');
    await press('이걸로 등록할게요');
    await waitFor(() =>
      expect(screen.getByText('✓ 등록됨 · 공개')).toBeInTheDocument(),
    );
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ sizeType: null, price: null }),
    );
  });

  it('리뷰할 술을 검색해 고르면 내부 상세를 거쳐 리뷰 작성으로 이어진다', async () => {
    const lookup = vi
      .spyOn(AlcoholsApi, 'lookupPage')
      .mockResolvedValue(lookupResponse([lookupItem]));
    const detail = vi
      .spyOn(AlcoholsApi, 'getAlcoholDetails')
      .mockResolvedValue({
        success: true,
        code: 200,
        data: lookupDetails,
        errors: [],
        meta,
      });
    vi.spyOn(AlcoholsApi, 'getWeeklyViewPopular').mockResolvedValue({
      success: true,
      code: 200,
      data: { totalCount: 0, alcohols: [] },
      errors: [],
      meta,
    });
    renderExperience();

    await choose('바텐더님과 함께 리뷰를 쓸게요');
    fireEvent.change(
      await screen.findByRole('textbox', { name: '검색어 입력' }),
      { target: { value: '탈리스커' } },
    );
    await press(/탈리스커 10년/);

    expect(
      await screen.findByRole('heading', { name: '탈리스커 10년' }),
    ).toBeInTheDocument();
    await press('리뷰 작성');
    expect(
      await screen.findByRole('button', { name: '내 느낌 한 줄로 쓸게요' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
    expect(lookup).toHaveBeenCalledWith(
      expect.objectContaining({ keyword: '탈리스커', cursor: undefined }),
    );
    expect(detail).toHaveBeenCalledWith('900');
  });
});

describe('바텐더 노트 리뷰할 술 검색', () => {
  const item = (alcoholId: number, korName: string): AlcoholLookupItem => ({
    ...lookupItem,
    alcoholId,
    korName,
  });

  async function openSearch() {
    renderExperience();
    await choose('바텐더님과 함께 리뷰를 쓸게요');
    return screen.findByRole('textbox', { name: '검색어 입력' });
  }

  it('검색 결과를 끝까지 내리면 다음 결과를 이어 붙이고, 마지막 결과 뒤에는 더 요청하지 않는다', async () => {
    const lookup = vi
      .spyOn(AlcoholsApi, 'lookupPage')
      .mockImplementation(async ({ cursor }) =>
        cursor === 'next-1'
          ? lookupResponse([item(902, '탈리스커 18년')])
          : lookupResponse(
              [item(900, '탈리스커 10년'), item(901, '탈리스커 스톰')],
              'next-1',
            ),
      );
    fireEvent.change(await openSearch(), { target: { value: '탈리스커' } });
    await screen.findByRole('button', { name: /탈리스커 스톰/ });

    scrollToEnd();

    expect(
      await screen.findByRole('button', { name: /탈리스커 18년/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
    expect(lookup).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: '탈리스커', cursor: 'next-1' }),
    );

    scrollToEnd();
    await waitFor(() => expect(lookup).toHaveBeenCalledTimes(2));
  });

  it('검색어를 바꾸면 이어 받던 목록을 비우고 첫 결과부터 다시 받는다', async () => {
    const lookup = vi
      .spyOn(AlcoholsApi, 'lookupPage')
      .mockImplementation(async ({ keyword, cursor }) =>
        keyword === '글렌'
          ? lookupResponse([item(910, '글렌피딕 12년')])
          : cursor
            ? lookupResponse([item(902, '탈리스커 18년')])
            : lookupResponse([item(900, '탈리스커 10년')], 'next-1'),
      );
    const input = await openSearch();
    fireEvent.change(input, { target: { value: '탈리스커' } });
    await screen.findByRole('button', { name: /탈리스커 10년/ });
    scrollToEnd();
    await screen.findByRole('button', { name: /탈리스커 18년/ });

    fireEvent.change(input, { target: { value: '글렌' } });

    expect(
      await screen.findByRole('button', { name: /글렌피딕 12년/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /탈리스커/ }),
    ).not.toBeInTheDocument();
    expect(lookup).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: '글렌', cursor: undefined }),
    );
  });

  it('다음 결과를 받지 못하면 받은 목록을 두고 같은 cursor로 다시 시도한다', async () => {
    let failNext = true;
    const lookup = vi
      .spyOn(AlcoholsApi, 'lookupPage')
      .mockImplementation(async ({ cursor }) => {
        if (!cursor) {
          return lookupResponse([item(900, '탈리스커 10년')], 'next-1');
        }
        if (failNext) {
          failNext = false;
          throw new Error('network');
        }
        return lookupResponse([item(902, '탈리스커 18년')]);
      });
    fireEvent.change(await openSearch(), { target: { value: '탈리스커' } });
    await screen.findByRole('button', { name: /탈리스커 10년/ });

    scrollToEnd();

    expect(
      await screen.findByText('더 불러오지 못했어요.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();

    await press('다시 시도');

    expect(
      await screen.findByRole('button', { name: /탈리스커 18년/ }),
    ).toBeInTheDocument();
    expect(lookup).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: 'next-1' }),
    );
  });

  it('공용 검색창에서 검색 버튼으로 바로 찾고, 검색어를 지우면 많이 찾은 술로 돌아간다', async () => {
    vi.spyOn(AlcoholsApi, 'getWeeklyViewPopular').mockResolvedValue({
      success: true,
      code: 200,
      data: {
        totalCount: 1,
        alcohols: [
          {
            alcoholId: 910,
            korName: '글렌피딕 12년',
          } as Awaited<
            ReturnType<typeof AlcoholsApi.getWeeklyViewPopular>
          >['data']['alcohols'][number],
        ],
      },
      errors: [],
      meta,
    });
    vi.spyOn(AlcoholsApi, 'lookupPage').mockResolvedValue(
      lookupResponse([item(900, '탈리스커 10년')]),
    );
    const input = await openSearch();
    expect(
      await screen.findByRole('button', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '탈리스커' } });
    await press('검색');

    expect(
      await screen.findByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '글렌피딕 12년' }),
    ).not.toBeInTheDocument();

    await press('검색어 지우기');

    expect(input).toHaveValue('');
    expect(
      await screen.findByRole('button', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();
  });
});

describe('바텐더 노트 비로그인 행동', () => {
  const LOGIN_URL = '/login?returnTo=%2Fbartender-note';

  const REVIEW_PROMPT = {
    title: '지금 드신 술, 기록해 둘까요?',
    action: '로그인하고 기록하기',
  };
  const PICK_PROMPT = {
    title: '마음에 든 술, 모아 둘까요?',
    action: '로그인하고 찜하기',
  };
  const PICK_LIST_PROMPT = {
    title: '찜한 술, 한눈에 볼까요?',
    action: '로그인하고 찜한 술 보기',
  };

  /** 로그인 안내 모달이 뜨면 로그인을 고른다. 모달 전에는 로그인 화면으로 가지 않는다. */
  async function acceptLoginPrompt({
    title,
    action,
  }: {
    title: string;
    action: string;
  }) {
    const prompt = await screen.findByRole('dialog', { name: title });
    expect(replace).not.toHaveBeenCalled();
    fireEvent.click(within(prompt).getByRole('button', { name: action }));
  }

  /** 로그인 화면으로 갔다가 로그인을 마치고 바텐더 노트로 돌아온다. */
  function returnAfterLogin(unmount: () => void) {
    unmount();
    auth.loggedIn = true;
    renderExperience();
  }

  it('리뷰 쓰기를 누르면 로그인 안내를 띄우고, 로그인을 고르면 로그인 후 리뷰할 술 고르기에서 이어진다', async () => {
    auth.loggedIn = false;
    const { unmount } = renderExperience();

    await choose('바텐더님과 함께 리뷰를 쓸게요');
    await acceptLoginPrompt(REVIEW_PROMPT);

    expect(replace).toHaveBeenCalledWith(LOGIN_URL);
    // 안내는 모달이 뜰 때 한 번만 센다
    expect(
      vi
        .mocked(trackGA4Event)
        .mock.calls.filter(([event]) => event === 'login_prompt_shown'),
    ).toEqual([['login_prompt_shown', { trigger: 'review_write' }]]);
    returnAfterLogin(unmount);

    expect(
      await screen.findByRole('textbox', { name: '검색어 입력' }),
    ).toBeInTheDocument();
    await press('이전 단계');
    expect(
      await screen.findByRole('button', { name: /^위스키 추천해 주세요/ }),
    ).toBeInTheDocument();
  });

  it('찜한 술 보기를 누르면 로그인 안내를 띄우고, 로그인 후 찜 목록을 보여 준다', async () => {
    auth.loggedIn = false;
    serverPicks = [pickItem(900, '탈리스커 10년')];
    const { unmount } = renderExperience();

    await press('찜한 술 보기');
    await acceptLoginPrompt(PICK_LIST_PROMPT);

    expect(replace).toHaveBeenCalledWith(LOGIN_URL);
    // 찜한 술 보기도 찜하기와 같은 GA 트리거로 센다
    expect(trackGA4Event).toHaveBeenCalledWith('login_prompt_shown', {
      trigger: 'picks',
    });
    expect(MyBottleApi.getPicks).not.toHaveBeenCalled();
    returnAfterLogin(unmount);

    expect(
      await screen.findByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
  });

  it('찜한 술이 없으면 로그인 후 빈 찜 목록을 알리고 취향 추천으로 이어 준다', async () => {
    auth.loggedIn = false;
    const { unmount } = renderExperience();

    await press('찜한 술 보기');
    await acceptLoginPrompt(PICK_LIST_PROMPT);
    returnAfterLogin(unmount);

    expect(await screen.findByText('찜한 술이 없어요.')).toBeInTheDocument();
    expect(dialogue()).toHaveTextContent('아직 찜해 둔 술이 없네요.');
    await press('위스키 추천해 주세요');
    await choose('상관없어요');
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_start', {
      entry: 'recommend',
    });
  });

  it('술 상세에서 찜을 누르면 로그인 안내를 띄우고, 로그인 후 같은 술 상세로 돌아온다', async () => {
    auth.loggedIn = false;
    const { unmount } = renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await press('찜하기');
    await acceptLoginPrompt(PICK_PROMPT);

    expect(replace).toHaveBeenCalledWith(LOGIN_URL);
    expect(AlcoholsApi.putPick).not.toHaveBeenCalled();
    returnAfterLogin(unmount);

    expect(
      await screen.findByRole('heading', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '찜하기' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('술 상세에서 리뷰 작성을 누르면 로그인 안내를 띄우고, 로그인 후 리뷰 방식 고르기에서 이어진다', async () => {
    auth.loggedIn = false;
    const { unmount } = renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await press('리뷰 작성');
    await acceptLoginPrompt(REVIEW_PROMPT);

    expect(replace).toHaveBeenCalledWith(LOGIN_URL);
    returnAfterLogin(unmount);

    expect(
      await screen.findByRole('button', { name: '내 느낌 한 줄로 쓸게요' }),
    ).toBeInTheDocument();
    // 돌아오면 고른 술의 상세를 다시 받은 뒤 리뷰 방식을 보여 준다
    expect(
      await screen.findByRole('button', { name: /내 느낌 한 줄로 쓸게요/ }),
    ).toBeInTheDocument();
  });

  it('로그인 안내를 닫으면 로그인 화면으로 가지 않고 보던 화면에 머문다', async () => {
    auth.loggedIn = false;
    renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await press('리뷰 작성');
    const prompt = await screen.findByRole('dialog', {
      name: REVIEW_PROMPT.title,
    });
    fireEvent.click(
      within(prompt).getByRole('button', { name: '다음에 할게요' }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(replace).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '내 느낌 한 줄로 쓸게요' }),
    ).not.toBeInTheDocument();
  });

  it('로그인 안내가 떠 있을 때 기기 뒤로 가기로 이전 단계에 가면 안내도 닫힌다', async () => {
    auth.loggedIn = false;
    renderExperience();
    await openCurationDetail('글렌피딕 12년');

    await press('리뷰 작성');
    await screen.findByRole('dialog', { name: REVIEW_PROMPT.title });

    window.history.back();

    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: '글렌피딕 12년' }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('로그인하지 않고 돌아오면 보던 화면에 머문다', async () => {
    auth.loggedIn = false;
    const { unmount } = renderExperience();

    await choose('바텐더님과 함께 리뷰를 쓸게요');
    await acceptLoginPrompt(REVIEW_PROMPT);
    unmount();
    renderExperience();

    expect(
      await screen.findByRole('button', { name: /^위스키 추천해 주세요/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: '검색어 입력' }),
    ).not.toBeInTheDocument();
  });

  it('로그인한 사용자는 로그인 화면을 거치지 않고 바로 다음 단계로 간다', async () => {
    renderExperience();

    await choose('바텐더님과 함께 리뷰를 쓸게요');

    expect(
      await screen.findByRole('textbox', { name: '검색어 입력' }),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('바텐더 노트 공통 이동', () => {
  it('첫 잔에서 술 상세 페이지에 다녀와 빈 캐시로 복원해도 같은 첫 잔으로 돌아가고 결과 이벤트는 중복되지 않는다', async () => {
    const { unmount } = renderExperience();
    await answerTasteQuestions({
      kind: '싱글 몰트',
      axis: '피트·스모키',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    const results = () =>
      vi
        .mocked(trackGA4Event)
        .mock.calls.filter(([event]) => event === 'bartender_recommend_result');
    await waitFor(() => expect(results()).toHaveLength(1));
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_recommend_result', {
      mode: 'taste',
      result_state: 'available',
    });
    await screen.findByRole('heading', { name: '글렌피딕 12년', level: 1 });
    expect(
      vi
        .mocked(trackGA4Event)
        .mock.calls.filter(
          ([event]) => event === 'bartender_open_alcohol_page',
        ),
    ).toHaveLength(0);
    fireEvent.click(screen.getByRole('link', { name: '자세히 볼게요' }));
    expect(trackGA4Event).toHaveBeenCalledWith('bartender_open_alcohol_page', {
      alcohol_id: '247',
      entry_source: 'detail',
    });
    unmount();
    renderExperience();
    await firstPick();
    expect(results()).toHaveLength(1);
    await press('이전 질문');
    await screen.findByText('질문 5');
    await choose('1.5만 원 이하');
    await firstPick();
    await waitFor(() => expect(results()).toHaveLength(2));
  });

  it('실제 술 상세 조회가 실패해도 바텐더 안에서 재시도하고 원래 찜 목록으로 돌아갈 수 있다', async () => {
    serverPicks = [pickItem(900, '탈리스커 10년')];
    vi.mocked(AlcoholsApi.getAlcoholDetails).mockRejectedValueOnce(
      new Error('조회 실패'),
    );
    renderExperience();
    await press('찜한 술 보기');
    await press(/탈리스커 10년/);
    await screen.findByRole('alert');
    await press('다시 시도');
    await screen.findByRole('heading', { name: '탈리스커 10년' });
    await press('이전 단계');
    expect(
      await screen.findByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
  });

  it('술 상세 페이지에 다녀오면 보던 술 상세로 돌아오고 이전 목록으로 갈 수 있다', async () => {
    const { unmount } = renderExperience();
    await openCurationDetail('글렌피딕 12년');

    fireEvent.click(screen.getByRole('link', { name: '자세히 볼게요' }));
    unmount();
    renderExperience();

    expect(
      await screen.findByRole('heading', { name: '글렌피딕 12년' }),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('group', { name: '현재 단계 행동' }),
      ).getAllByRole('link', { name: '자세히 볼게요' }),
    ).toHaveLength(1);
    expect(
      within(
        screen.getByRole('group', { name: '현재 단계 행동' }),
      ).getAllByRole('button', { name: '리뷰 작성' }),
    ).toHaveLength(1);
    await press('이전 단계');
    expect(
      await screen.findByRole('button', { name: /조니워커 블랙/ }),
    ).toBeInTheDocument();
  });

  it('다른 페이지에 다녀온 지 30분이 지나면 처음 화면부터 시작한다', async () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { unmount } = renderExperience();
    await openCurationDetail('글렌피딕 12년');

    fireEvent.click(screen.getByRole('link', { name: '자세히 볼게요' }));
    unmount();
    vi.spyOn(Date, 'now').mockReturnValue(now + 31 * 60 * 1000);
    renderExperience();

    expect(
      await screen.findByRole('button', { name: /^위스키 추천해 주세요/ }),
    ).toBeInTheDocument();
  });

  it('기기 뒤로 가기로 이전 질문에 돌아가면 그때 고른 답을 표시하고, 첫 질문 다음은 처음 화면이다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    await choose('싱글 몰트');
    await choose('피트·스모키');
    await screen.findByText('질문 3');

    window.history.back();
    await screen.findByText('질문 2');
    expect(
      await screen.findByRole('button', { name: /^피트·스모키/ }),
    ).toHaveAttribute('aria-pressed', 'true');

    window.history.back();
    await screen.findByText('질문 1');
    expect(
      await screen.findByRole('button', { name: /^싱글 몰트/ }),
    ).toHaveAttribute('aria-pressed', 'true');

    window.history.back();
    expect(
      await screen.findByRole('button', { name: /^위스키 추천해 주세요/ }),
    ).toBeInTheDocument();
  });

  it('새로고침해도 보던 질문에서 이어 가고, 뒤로 가면 앞 질문과 고른 답이 나온다', async () => {
    const { unmount } = renderExperience();
    await choose('위스키 추천해 주세요');
    await choose('싱글 몰트');
    await choose('피트·스모키');
    await screen.findByText('질문 3');

    fireEvent(window, new Event('pagehide'));
    unmount();
    renderExperience();

    expect(await screen.findByText('질문 3')).toBeInTheDocument();
    await press('이전 질문');
    await screen.findByText('질문 2');
    expect(
      await screen.findByRole('button', { name: /^피트·스모키/ }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('뒤로 가기는 이전 질문으로, 닫기는 제품 홈으로 이동한다', async () => {
    renderExperience();

    await choose('위스키 추천해 주세요');
    await choose('싱글 몰트');
    expect(
      await screen.findByRole('button', { name: /^피트·스모키/ }),
    ).toBeInTheDocument();

    await press('이전 질문');
    expect(await screen.findByText('질문 1')).toBeInTheDocument();

    await press('닫기');
    expect(push).toHaveBeenCalledWith('/');
  });
});

describe('바텐더 노트 화면 안 이전으로', () => {
  const prevButton = () => screen.queryByRole('button', { name: '이전으로' });

  it('첫 질문에는 두지 않고, 다음 질문부터 눌러 앞 질문으로 돌아가면 고른 답이 선택돼 있다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    await screen.findByText('질문 1');
    expect(prevButton()).not.toBeInTheDocument();

    await choose('싱글 몰트');
    await screen.findByText('질문 2');
    await press('이전으로');

    await screen.findByText('질문 1');
    expect(
      await screen.findByRole('button', { name: /^싱글 몰트/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(prevButton()).not.toBeInTheDocument();
  });

  it('첫 잔·추천 목록·목록에서 고른 술에서 누르면 한 단계씩 되짚는다', async () => {
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    await press('다른 술도 보여주세요');
    await screen.findByText('바텐더가 고른 술');
    const rows = screen
      .getAllByRole('button')
      .filter((button) => /^\d/.test(button.textContent ?? ''));
    fireEvent.click(rows[1]);
    await screen.findByRole('region', { name: '추천 후보' });

    await press('이전으로');
    expect(await screen.findByText('바텐더가 고른 술')).toBeInTheDocument();
    await press('이전으로');
    await firstPick();
    await press('이전으로');
    expect(await screen.findByText('질문 5')).toBeInTheDocument();
    // 되돌아온 마지막 질문에도 고른 답이 선택돼 있다
    expect(
      screen
        .getAllByRole('button', { name: /^상관없어요/ })
        .some((button) => button.getAttribute('aria-pressed') === 'true'),
    ).toBe(true);
  });

  it('빈 추천 결과에서 누르면 마지막 질문으로 돌아간다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    await choose('라이');
    await choose('상관없어요');
    await choose('상관없어요');
    await choose('잔');
    vi.spyOn(scenarioApi, 'getScenarioStep').mockResolvedValueOnce({
      versionId: 3,
      question: null,
      completed: true,
      candidates: { items: [], totalCount: 0, nextCursor: null },
    });
    await choose('상관없어요');
    await screen.findByText('추천 후보가 없어요');

    await press('이전으로');
    expect(await screen.findByText('질문 5')).toBeInTheDocument();
  });

  it('큐레이션 고르기에는 두지 않고, 큐레이션 술 목록에서 누르면 큐레이션 고르기로 돌아간다', async () => {
    renderExperience();
    await choose('큐레이션으로 추천해 주세요');
    await screen.findByRole('button', { name: '집에서 여는 첫 병' });
    expect(prevButton()).not.toBeInTheDocument();

    await choose('집에서 여는 첫 병');
    await screen.findByRole('button', { name: /글렌피딕 12년/ });
    await press('이전으로');

    expect(
      await screen.findByRole('button', { name: '집에서 여는 첫 병' }),
    ).toBeInTheDocument();
  });

  it('찜 목록에는 두지 않고, 찜에서 고른 술에서 누르면 찜 목록으로 돌아간다', async () => {
    serverPicks = [pickItem(900, '탈리스커 10년')];
    renderExperience();
    await press('찜한 술 보기');
    await screen.findByRole('button', { name: /탈리스커 10년/ });
    expect(prevButton()).not.toBeInTheDocument();

    await press(/탈리스커 10년/);
    await screen.findByRole('region', { name: '내가 찜한 술' });
    await press('이전으로');

    expect(
      await screen.findByRole('button', { name: /탈리스커 10년/ }),
    ).toBeInTheDocument();
  });
});

describe('바텐더 노트 캠페인 지표', () => {
  const RECOMMEND = 'bartender-note-recommend';
  const CURATION = 'bartender-note-curation';
  const REVIEW = 'bartender-note-review';
  const sent = (code?: string) =>
    vi
      .mocked(trackCampaignEvent)
      .mock.calls.filter(([sentCode]) => !code || sentCode === code)
      .map(([sentCode, type]) => (code ? type : `${sentCode}:${type}`));
  const TASTE = {
    kind: '싱글 몰트',
    axis: '피트·스모키',
    abv: '상관없어요',
    price: '상관없어요',
  };

  it('새로 들어오면 세 흐름 모두 조회를 한 번 보내고, 새로고침·처음으로 돌아가도 다시 보내지 않는다', async () => {
    const { unmount } = renderExperience();
    await screen.findByRole('button', { name: /^위스키 추천해 주세요/ });
    expect(sent()).toEqual([
      `${RECOMMEND}:VIEW`,
      `${CURATION}:VIEW`,
      `${REVIEW}:VIEW`,
    ]);

    await choose('큐레이션으로 추천해 주세요');
    await screen.findByRole('button', { name: '집에서 여는 첫 병' });
    await press('처음으로');
    await screen.findByRole('button', { name: /^위스키 추천해 주세요/ });

    fireEvent(window, new Event('pagehide'));
    unmount();
    renderExperience();
    await screen.findByRole('button', { name: /^위스키 추천해 주세요/ });

    expect(sent().filter((event) => event.endsWith(':VIEW'))).toHaveLength(3);
  });

  it('추천은 첫 잔에서 완료, 다른 후보 목록에서 결과를 한 번씩 보내고, 후보 상세를 더 봐도 늘지 않는다', async () => {
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    await waitFor(() =>
      expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH']),
    );

    await press('다른 술도 보여주세요');
    await screen.findByText('바텐더가 고른 술');
    await waitFor(() =>
      expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']),
    );
    // 1위가 아닌 두 번째 후보의 상세를 연다
    const rows = screen
      .getAllByRole('button')
      .filter((button) => /^\d/.test(button.textContent ?? ''));
    fireEvent.click(rows[1]);
    await screen.findByRole('button', { name: '리뷰 작성' });

    expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']);
    expect(sent(CURATION)).toEqual(['VIEW']);
    expect(sent(REVIEW)).toEqual(['VIEW']);
  });

  it('비로그인은 첫 잔까지 보고, 다른 후보는 로그인 안내를 거쳐 로그인 후 목록에서 결과를 보낸다', async () => {
    auth.loggedIn = false;
    const { unmount } = renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();

    await press('다른 술도 보여주세요');
    const prompt = await screen.findByRole('dialog', {
      name: '다른 술도 골라 드릴까요?',
    });
    expect(screen.queryByText('바텐더가 고른 술')).not.toBeInTheDocument();
    expect(trackGA4Event).toHaveBeenCalledWith('login_prompt_shown', {
      trigger: 'other_candidates',
    });
    fireEvent.click(
      within(prompt).getByRole('button', { name: '로그인하고 더 보기' }),
    );
    expect(replace).toHaveBeenCalledWith('/login?returnTo=%2Fbartender-note');
    expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH']);

    unmount();
    auth.loggedIn = true;
    renderExperience();

    expect(await screen.findByText('바텐더가 고른 술')).toBeInTheDocument();
    await waitFor(() =>
      expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']),
    );
    // 목록에서 뒤로 가면 첫 잔으로 돌아간다
    await press('이전 단계');
    expect(await firstPick()).toBeInTheDocument();
  });

  it('비로그인이 다른 후보 로그인 안내를 닫으면 첫 잔에 머문다', async () => {
    auth.loggedIn = false;
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    await press('다른 술도 보여주세요');
    const prompt = await screen.findByRole('dialog', {
      name: '다른 술도 골라 드릴까요?',
    });
    fireEvent.click(
      within(prompt).getByRole('button', { name: '다음에 할게요' }),
    );

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: '다른 술도 골라 드릴까요?' }),
      ).not.toBeInTheDocument(),
    );
    expect(await firstPick()).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('추천 후보가 없어도 질문을 끝까지 답하면 완료를 보낸다', async () => {
    renderExperience();
    await choose('위스키 추천해 주세요');
    await choose('라이');
    await choose('상관없어요');
    await choose('상관없어요');
    await choose('잔');
    vi.spyOn(scenarioApi, 'getScenarioStep').mockResolvedValueOnce({
      versionId: 3,
      question: null,
      completed: true,
      candidates: { items: [], totalCount: 0, nextCursor: null },
    });
    await choose('상관없어요');
    await screen.findByText('추천 후보가 없어요');

    await waitFor(() =>
      expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH']),
    );
  });

  it('큐레이션은 술 목록이 보이면 완료, 로그인한 상세에서 결과를 보낸다', async () => {
    renderExperience();
    await choose('큐레이션으로 추천해 주세요');
    await choose('집에서 여는 첫 병');
    await screen.findByRole('button', { name: /조니워커 블랙/ });
    await waitFor(() =>
      expect(sent(CURATION)).toEqual(['VIEW', 'START', 'FINISH']),
    );

    await press(/조니워커 블랙/);
    await screen.findByRole('heading', { name: '조니워커 블랙' });
    await waitFor(() =>
      expect(sent(CURATION)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']),
    );
    expect(sent(RECOMMEND)).toEqual(['VIEW']);
  });

  it('비로그인으로 추천·큐레이션 상세를 보면 결과를 보내지 않는다', async () => {
    auth.loggedIn = false;
    renderExperience();
    await openCurationDetail('조니워커 블랙');
    await waitFor(() =>
      expect(sent(CURATION)).toEqual(['VIEW', 'START', 'FINISH']),
    );
    await press('처음으로');
    await answerTasteQuestions(TASTE);
    await firstPick();
    await waitFor(() =>
      expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH']),
    );
    await screen.findByRole('heading', { name: '글렌피딕 12년', level: 1 });

    expect(sent().some((event) => event.endsWith(':RESULT'))).toBe(false);
  });

  it('리뷰 시작은 비로그인이어도 로그인 안내 전에 센다', async () => {
    auth.loggedIn = false;
    renderExperience();
    await choose('바텐더님과 함께 리뷰를 쓸게요');
    await screen.findByRole('dialog', { name: '지금 드신 술, 기록해 둘까요?' });

    expect(sent(REVIEW)).toEqual(['VIEW', 'START']);
  });

  it('리뷰는 미리보기에서 완료, 등록 성공에서 결과를 보내고, 다른 술 기록은 새 시도로 센다', async () => {
    stubReviewApi();
    vi.spyOn(AlcoholsApi, 'lookupPage').mockResolvedValue(
      lookupResponse([lookupItem]),
    );
    renderExperience();
    await choose('바텐더님과 함께 리뷰를 쓸게요');
    fireEvent.change(
      await screen.findByRole('textbox', { name: '검색어 입력' }),
      { target: { value: '탈리스커' } },
    );
    await press(/탈리스커 10년/);
    await screen.findByRole('heading', { name: '탈리스커 10년' });
    await writeQuickReview('바다 향이 짭짤해요');
    await giveRating();
    await press('장소·가격 없이 넘어갈게요');
    await screen.findByRole('button', { name: '이걸로 등록할게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH']);

    await press('이걸로 등록할게요');
    await screen.findByRole('button', { name: '내 리뷰 볼게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']);

    expect(trackGA4Event).toHaveBeenCalledWith('write_review_start', {
      alcohol_id: '900',
      entry_source: 'bartender_note',
      entry_flow: 'direct',
    });
    expect(trackGA4Event).toHaveBeenCalledWith('write_review_complete', {
      alcohol_id: '900',
      entry_source: 'bartender_note',
      entry_flow: 'direct',
    });

    await choose('다른 술도 기록할게요');
    await screen.findByRole('textbox', { name: '검색어 입력' });
    expect(sent(REVIEW)).toEqual([
      'VIEW',
      'START',
      'FINISH',
      'RESULT',
      'START',
    ]);
    // 리뷰할 술 상세를 거쳐도 추천·큐레이션 결과로 세지 않는다
    expect(sent(RECOMMEND)).toEqual(['VIEW']);
    expect(sent(CURATION)).toEqual(['VIEW']);
  });

  it.each(['recommend', 'curation', 'picks'] as const)(
    '%s에서 이어 쓴 리뷰를 별도 집계하고 GA4에 같은 유입 경로를 보낸다',
    async (entryFlow) => {
      stubReviewApi();
      serverPicks = [pickItem(900, '탈리스커 10년')];
      renderExperience();
      if (entryFlow === 'recommend') {
        await answerTasteQuestions(TASTE);
        await firstPick();
      } else if (entryFlow === 'curation') {
        await openCurationDetail('조니워커 블랙');
      } else {
        await press('찜한 술 보기');
        await press(/탈리스커 10년/);
      }
      const originEvents = sent().filter((event) => !event.startsWith(REVIEW));
      await writeQuickReview('사과 향이 산뜻해요');
      await giveRating();
      await press('장소·가격 없이 넘어갈게요');
      await screen.findByRole('button', { name: '이걸로 등록할게요' });
      expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH']);
      await press('이걸로 등록할게요');
      await screen.findByRole('button', { name: '내 리뷰 볼게요' });

      expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']);
      expect(sent().filter((event) => !event.startsWith(REVIEW))).toEqual(
        originEvents,
      );
      for (const event of ['write_review_start', 'write_review_complete']) {
        expect(trackGA4Event).toHaveBeenCalledWith(
          event,
          expect.objectContaining({
            entry_source: 'bartender_note',
            entry_flow: entryFlow,
          }),
        );
      }
    },
  );

  it('추천에서 리뷰를 열었다 돌아와도 추천 시도를 보존해 목록에서 결과를 보낸다', async () => {
    renderExperience();
    await answerTasteQuestions({
      kind: '상관없어요',
      axis: '상관없어요',
      abv: '상관없어요',
      price: '상관없어요',
    });
    await firstPick();
    await press('리뷰 작성');
    await screen.findByRole('button', { name: '내 느낌 한 줄로 쓸게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START']);
    await press('이전 단계');
    await firstPick();
    await press('리뷰 작성');
    await screen.findByRole('button', { name: '내 느낌 한 줄로 쓸게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START']);
    await press('이전 단계');
    await firstPick();
    await press('다른 술도 보여주세요');
    await screen.findByText('바텐더가 고른 술');

    await waitFor(() =>
      expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']),
    );
    expect(sent(REVIEW)).toEqual(['VIEW', 'START']);
  });

  it('추천에서 리뷰 로그인·새로고침 후에도 유입 경로와 리뷰 시도를 복원한다', async () => {
    auth.loggedIn = false;
    stubReviewApi();
    let view = renderExperience();
    await answerTasteQuestions(TASTE);
    await firstPick();
    await press('리뷰 작성');
    const prompt = await screen.findByRole('dialog', {
      name: '지금 드신 술, 기록해 둘까요?',
    });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START']);
    fireEvent.click(
      within(prompt).getByRole('button', { name: '로그인하고 기록하기' }),
    );
    view.unmount();
    auth.loggedIn = true;
    view = renderExperience();
    await choose('내 느낌 한 줄로 쓸게요');
    fireEvent.change(
      await screen.findByRole('textbox', { name: '리뷰 본문' }),
      {
        target: { value: '로그인 뒤에도 쓰던 리뷰를 이어갑니다' },
      },
    );
    await press('다 썼어요');
    await press(/다 그렸어요|그래프 없이 넘어갈게요/);
    await press('사진 없이 넘어갈게요');
    await giveRating();
    await press('장소·가격 없이 넘어갈게요');
    await screen.findByRole('button', { name: '이걸로 등록할게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH']);
    fireEvent(window, new Event('pagehide'));
    view.unmount();
    view = renderExperience();
    await screen.findByRole('button', { name: '이걸로 등록할게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH']);
    await press('이걸로 등록할게요');
    await screen.findByRole('button', { name: '내 리뷰 볼게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']);
    expect(trackGA4Event).toHaveBeenCalledWith(
      'write_review_complete',
      expect.objectContaining({ entry_flow: 'recommend' }),
    );
    // 등록 뒤 지나온 브라우저 히스토리를 되감는 작업까지 끝난 상태에서 새로고침한다.
    await waitFor(() =>
      expect(window.history.state?.bartenderNote?.index).toBe(1),
    );
    fireEvent(window, new Event('pagehide'));
    view.unmount();
    renderExperience();
    await screen.findByRole('button', { name: '내 리뷰 볼게요' });
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']);
    expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH']);
  });

  it('추천에서 리뷰 저장 실패·재시도에도 유입 경로를 유지하고 결과는 성공 때만 보낸다', async () => {
    const save = stubReviewApi().mockRejectedValueOnce(new Error('저장 실패'));
    renderExperience();
    await answerTasteQuestions(TASTE);
    await firstPick();
    await writeQuickReview('실패해도 같은 리뷰를 다시 저장합니다');
    await giveRating();
    await press('장소·가격 없이 넘어갈게요');
    await press('이걸로 등록할게요');
    await waitFor(() =>
      expect(trackGA4Event).toHaveBeenCalledWith('write_review_failed', {
        alcohol_id: expect.any(String),
        failure_type: 'review_save',
        entry_source: 'bartender_note',
        entry_flow: 'recommend',
      }),
    );
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH']);
    await press('이걸로 등록할게요');
    await screen.findByRole('button', { name: '내 리뷰 볼게요' });
    expect(save).toHaveBeenCalledTimes(2);
    expect(sent(REVIEW)).toEqual(['VIEW', 'START', 'FINISH', 'RESULT']);
    expect(sent(RECOMMEND)).toEqual(['VIEW', 'START', 'FINISH']);
  });
});

describe('바텐더 노트 비슷한 위스키', () => {
  const events = (name: string) =>
    vi.mocked(trackGA4Event).mock.calls.filter(([event]) => event === name);
  const exploreItem = (id: number): ExploreAlcohol => {
    const alcohol = alcohols.find((item) => item.id === id)!;
    return {
      alcoholId: id,
      alcoholUrlImg: '',
      korName: alcohol.name,
      engName: alcohol.name,
      korCategory: alcohol.category,
      engCategory: alcohol.category,
      rating: alcohol.rating ?? 0,
      totalRatingsCount: alcohol.rating === null ? 0 : 12,
      alcoholsTastingTags: alcohol.tags,
    } as ExploreAlcohol;
  };
  const stubExplore = (ids: number[]) =>
    vi.spyOn(ExploreApi, 'getAlcohols').mockResolvedValue({
      success: true,
      code: 200,
      data: { items: ids.map(exploreItem) },
      errors: [],
      meta,
    });
  const entry = {
    alcoholId: 101,
    name: '라프로익 10년',
    tags: ['피트', '스모키'],
  };

  it('주류 상세에서 넘어오면 고른 태그가 겹치는 위스키부터 보여 주고, 고른 병의 이야기로 이어진다', async () => {
    auth.loggedIn = false;
    // 둘러보기 검색에는 기준 위스키도 섞여 온다
    const explore = stubExplore([101, 102, 104]);

    renderExperience({ similarEntry: entry });

    expect(dialogue()).toHaveTextContent(
      '라프로익 10년과 비슷한 위스키를 추천해드릴게요.',
    );
    expect(
      within(screen.getByRole('banner')).getByText('바텐더 추천'),
    ).toBeInTheDocument();
    const row = await screen.findByRole('button', { name: /아드벡 10년/ });
    expect(row).toHaveTextContent('싱글 몰트 · ★ 4.2');
    expect(within(row).getByText('피트')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /조니워커 블랙/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /라프로익 10년/ }),
    ).not.toBeInTheDocument();
    expect(explore).toHaveBeenCalledWith(
      expect.objectContaining({ keyword: '피트 스모키', sortType: 'POPULAR' }),
    );
    expect(
      screen.getByRole('link', { name: '다른 위스키 더 볼게요' }),
    ).toHaveAttribute(
      'href',
      `/explore?tab=EXPLORER_WHISKEY&keyword=${encodeURIComponent('피트 스모키')}`,
    );
    expect(events('bartender_start')).toEqual([
      ['bartender_start', { entry: 'similar' }],
    ]);

    await press(/아드벡 10년/);

    const card = await screen.findByRole('region', { name: '비슷한 위스키' });
    expect(
      within(card).getByRole('heading', { name: '아드벡 10년' }),
    ).toBeInTheDocument();
    expect(screen.getByText('이 병도 잘 맞으실 거예요.')).toBeInTheDocument();
    expect(events('bartender_select_alcohol')).toEqual([
      [
        'bartender_select_alcohol',
        { alcohol_id: '102', entry_source: 'similar' },
      ],
    ]);
  });

  it('비슷한 위스키에서 로그인하고 돌아오면 목록이 아니라 쓰려던 리뷰로 잇는다', async () => {
    auth.loggedIn = false;
    stubExplore([101, 102, 104]);
    // 이름의 공백이 %20으로 적힌 주소로 들어온다
    window.history.replaceState(
      null,
      '',
      '/bartender-note?from=similar&alcoholId=101&name=Laphroaig%2010&tags=%ED%94%BC%ED%8A%B8',
    );
    const view = renderExperience({ similarEntry: entry });

    await press(/아드벡 10년/);
    await screen.findByRole('region', { name: '비슷한 위스키' });
    await press('리뷰 작성');
    const prompt = await screen.findByRole('dialog', {
      name: '지금 드신 술, 기록해 둘까요?',
    });
    fireEvent.click(
      within(prompt).getByRole('button', { name: '로그인하고 기록하기' }),
    );

    // 로그인 화면은 주소를 바꿔 끼우며 돌아와 히스토리 표시가 남지 않고,
    // 돌아올 주소는 검색어를 다시 적어 공백이 +가 된다
    view.unmount();
    window.history.replaceState(
      null,
      '',
      '/bartender-note?from=similar&alcoholId=101&name=Laphroaig+10&tags=%ED%94%BC%ED%8A%B8',
    );
    auth.loggedIn = true;
    renderExperience({ similarEntry: entry });

    expect(
      await screen.findByRole('button', { name: /내 느낌 한 줄로 쓸게요/ }),
    ).toBeInTheDocument();
    expect(events('bartender_start')).toEqual([
      ['bartender_start', { entry: 'similar' }],
    ]);
    window.history.replaceState(null, '', '/');
  });

  it('로그인을 그만두고 주류 상세에서 새로 넘어오면 예전 화면 대신 비슷한 위스키부터 연다', async () => {
    auth.loggedIn = false;
    stubExplore([101, 102, 104]);
    window.history.replaceState(null, '', '/bartender-note');
    const view = renderExperience();

    await choose('바텐더님과 함께 리뷰를 쓸게요');
    const prompt = await screen.findByRole('dialog', {
      name: '지금 드신 술, 기록해 둘까요?',
    });
    fireEvent.click(
      within(prompt).getByRole('button', { name: '로그인하고 기록하기' }),
    );

    // 로그인 화면에서 뒤로 나간 뒤, 주류 상세의 비슷한 위스키 링크로 새로 들어온다
    view.unmount();
    window.history.replaceState(
      null,
      '',
      '/bartender-note?from=similar&alcoholId=101&tags=피트,스모키',
    );
    renderExperience({ similarEntry: entry });

    expect(
      await screen.findByRole('button', { name: /아드벡 10년/ }),
    ).toBeInTheDocument();
    window.history.replaceState(null, '', '/');
  });

  it('겹치는 위스키가 없으면 다른 추천으로 잇는다', async () => {
    stubExplore([101]);

    renderExperience({ similarEntry: entry });

    expect(
      await screen.findByRole('button', { name: '위스키 추천해 주세요' }),
    ).toBeInTheDocument();
    expect(dialogue()).toHaveTextContent(
      '고르신 태그가 모두 겹치는 병이 지금은 없네요.',
    );
  });
});
