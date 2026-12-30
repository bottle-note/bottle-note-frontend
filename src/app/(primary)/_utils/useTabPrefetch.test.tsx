import { render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ExploreApi } from '@/api/explore/explore.api';
import { MfdsApi } from '@/api/mfds/mfds.api';
import { CurationV2Api } from '@/api/curation-v2/curation-v2.api';
import { useTabPrefetch } from './useTabPrefetch';

const mockPrefetch = jest.fn();
let mockLoading = true;
let mockUserId: number | null = null;
jest.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: mockPrefetch }),
  usePathname: () => '/',
}));
jest.mock('@/hooks/auth/useAuthSession', () => ({
  useAuthSession: () => ({
    isLoading: mockLoading,
    user: mockUserId ? { userId: mockUserId } : null,
    isLoggedIn: !!mockUserId,
  }),
}));
jest.mock('@/api/explore/explore.api', () => ({
  ExploreApi: { getReviews: jest.fn() },
}));
jest.mock('@/api/mfds/mfds.api', () => ({
  MfdsApi: { getAlcohols: jest.fn() },
}));
jest.mock('@/api/curation-v2/curation-v2.api', () => ({
  CurationV2Api: { getFeed: jest.fn() },
}));

function Tabs() {
  useTabPrefetch();
  return null;
}

it('인증 확인 후 세 탭의 첫 페이지만 불러오고 회원별 리뷰 캐시를 분리한다', async () => {
  const client = new QueryClient();
  const apis = [
    ExploreApi.getReviews,
    MfdsApi.getAlcohols,
    CurationV2Api.getFeed,
  ];
  for (const api of apis)
    (api as jest.Mock).mockResolvedValue({ data: [], meta: {} });
  const shell = () => (
    <QueryClientProvider client={client}>
      <Tabs />
    </QueryClientProvider>
  );
  const { rerender, unmount } = render(shell());
  for (const api of apis) expect(api).not.toHaveBeenCalled();

  mockLoading = false;
  rerender(shell());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  for (const path of ['/curation', '/explore', '/import-clearance']) {
    expect(mockPrefetch).toHaveBeenCalledWith(path);
  }
  expect(ExploreApi.getReviews).toHaveBeenCalledWith(
    expect.objectContaining({ size: 3, cursor: undefined, sortType: 'LATEST' }),
  );
  expect(MfdsApi.getAlcohols).toHaveBeenCalledWith(
    expect.objectContaining({ size: 12, cursor: undefined }),
  );
  expect(CurationV2Api.getFeed).toHaveBeenCalledWith(
    expect.objectContaining({
      size: 3,
      cursor: undefined,
      code: ['WHISKY_TASTING_EVENT'],
    }),
  );
  rerender(shell());
  for (const api of apis) expect(api).toHaveBeenCalledTimes(1);

  mockUserId = 7;
  rerender(shell());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(ExploreApi.getReviews).toHaveBeenLastCalledWith(
    expect.objectContaining({ size: 10 }),
  );
  expect(MfdsApi.getAlcohols).toHaveBeenLastCalledWith(
    expect.objectContaining({ size: 20 }),
  );
  expect(
    client.getQueryData([
      'explore.reviews',
      7,
      'all',
      '',
      'LATEST',
      'DESC',
      10,
    ]),
  ).toBeDefined();
  mockUserId = 8;
  rerender(shell());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(ExploreApi.getReviews).toHaveBeenCalledTimes(3);
  expect(MfdsApi.getAlcohols).toHaveBeenCalledTimes(2);
  unmount();
  client.clear();
});
