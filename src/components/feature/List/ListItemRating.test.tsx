import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RateApi } from '@/api/rate/rate.api';
import ListItemRating from './ListItemRating';

const mockLogin = jest.fn();
const mockPick = jest.fn();
let mockLoggedIn = true;
jest.mock('@/api/rate/rate.api', () => ({
  RateApi: { postRating: jest.fn() },
}));
jest.mock('@/hooks/auth/useAuthSession', () => ({
  useAuthSession: () => ({ isLoggedIn: mockLoggedIn }),
}));
jest.mock('@/store/modalStore', () => () => ({ handleLoginModal: mockLogin }));
jest.mock('@/hooks/useDebouncedToggle', () => ({
  useDebouncedToggle: () => ({ handleToggle: mockPick }),
}));
jest.mock('@/utils/analytics/ga4', () => ({ trackGA4Event: jest.fn() }));
jest.mock('@/utils/flutterUtil', () => ({ handleWebViewMessage: jest.fn() }));

const whisky = {
  alcoholId: 42,
  korName: '아드벡 10년',
  engName: 'Ardbeg 10yo',
  isPicked: false,
  ratingCount: 10,
  korCategory: '싱글 몰트',
  engCategory: 'Single Malt',
  imageUrl: '/bottle.svg',
};
function renderRow() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { mutations: { retry: false } } })
      }
    >
      <ListItemRating data={whisky} />
    </QueryClientProvider>,
  );
  return screen.getByRole('slider', { name: '아드벡 10년 내 별점' });
}
function rateWithKey(input: HTMLElement, key: string) {
  fireEvent.keyDown(input, { key });
  fireEvent.keyUp(input, { key });
}
beforeEach(() => {
  jest.clearAllMocks();
  mockLoggedIn = true;
});

it('사진과 제품명은 한 링크이며 찜과 별점은 링크 밖에서 각각 동작한다', async () => {
  const input = renderRow();
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('href', '/alcohols/42');
  expect(link).toContainElement(screen.getByText('아드벡 10년'));
  expect(link.querySelector('img')).not.toBeNull();
  expect(link.querySelector('input,button')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '찜하기' }));
  expect(mockPick).toHaveBeenCalledWith(true);
  expect(RateApi.postRating).not.toHaveBeenCalled();
  rateWithKey(input, 'ArrowRight');
  await waitFor(() =>
    expect(RateApi.postRating).toHaveBeenCalledWith({
      alcoholId: 42,
      rating: 0.5,
    }),
  );
  expect(mockPick).toHaveBeenCalledTimes(1);
});

it('비로그인 상태에서 평가하면 로그인만 요청한다', () => {
  mockLoggedIn = false;
  const input = renderRow();
  rateWithKey(input, 'End');
  expect(mockLogin).toHaveBeenCalledTimes(1);
  expect(RateApi.postRating).not.toHaveBeenCalled();
  expect(input).toHaveAttribute('aria-valuetext', '평가 없음');
});

it('평가를 연속으로 바꾸면 순서대로 저장하고 실패하면 직전 성공 점수로 돌아간다', async () => {
  let resolve!: () => void;
  const save = jest.mocked(RateApi.postRating);
  save
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = () =>
            done({} as Awaited<ReturnType<typeof RateApi.postRating>>);
        }),
    )
    .mockRejectedValueOnce(new Error('failed'));
  const input = renderRow();
  rateWithKey(input, 'End');
  await waitFor(() => expect(input).toHaveAttribute('aria-valuetext', '5.0점'));
  rateWithKey(input, 'ArrowLeft');
  await waitFor(() => expect(input).toHaveAttribute('aria-valuetext', '4.5점'));
  expect(save).toHaveBeenCalledTimes(1);
  resolve();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '저장하지 못했어요',
  );
  expect(save).toHaveBeenLastCalledWith({ alcoholId: 42, rating: 4.5 });
  expect(input).toHaveAttribute('aria-valuetext', '5.0점');
});

it.each([
  [0, 0.5],
  [11, 0.5],
  [33, 1],
  [123, 3],
  [144, 3.5],
  [220, 5],
])('별점 입력의 x=%i 지점에서 %s점을 저장한다', async (x, expected) => {
  const input = renderRow();
  jest
    .spyOn(input, 'getBoundingClientRect')
    .mockReturnValue({ left: 10, width: 220 } as DOMRect);
  input.setPointerCapture = jest.fn();
  input.hasPointerCapture = () => false;
  for (const type of ['pointerdown', 'pointerup']) {
    const event = new MouseEvent(type, { bubbles: true, clientX: 10 + x });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    fireEvent(input, event);
  }
  await waitFor(() =>
    expect(RateApi.postRating).toHaveBeenCalledWith({
      alcoholId: 42,
      rating: expected,
    }),
  );
  expect(RateApi.postRating).toHaveBeenCalledTimes(1);
});
