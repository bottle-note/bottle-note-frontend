import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { SORT_ORDER } from '@/api/_shared/types';
import {
  CURATION_V2_SORT_TYPES,
  CURATION_V2_SPEC_CODES,
} from '@/api/curation-v2/constants';
import { useGuestPagedSession } from '@/components/feature/auth/GuestListGate';
import { ROUTES } from '@/constants/routes';
import { curationFeedQuery } from '@/queries/useCurationFeedQuery';
import {
  getNextPageParam,
  type PaginatedQueryOptions,
} from '@/queries/usePaginatedQuery';
import {
  IMPORT_PAGE_SIZES,
  importListQuery,
  reviewListQuery,
} from './tabListQueries';

const tabs = [
  ROUTES.HOME,
  ROUTES.EXPLORE.BASE,
  ROUTES.CURATION.BASE,
  ROUTES.IMPORT_CLEARANCE.BASE,
];

function prefetchFirstPage<T>(
  client: QueryClient,
  options: PaginatedQueryOptions<T>,
) {
  // 방문한 탭은 무한 스크롤로 쌓인 페이지까지 다시 요청하지 않는다.
  if (client.getQueryState(options.queryKey)) return;
  void client.prefetchInfiniteQuery({
    ...options,
    initialPageParam: undefined as string | undefined,
    getNextPageParam,
    retry: false,
  });
}

export function useTabPrefetch() {
  const client = useQueryClient();
  const router = useRouter();
  const path = usePathname();
  const { isLoading, pageSize, user } = useGuestPagedSession(10);
  const { pageSize: importSize } = useGuestPagedSession(...IMPORT_PAGE_SIZES);
  const userId = user?.userId ?? null;
  const isTab = tabs.some((tab) => tab === path);

  useEffect(() => {
    if (!isTab || isLoading) return;
    const current = window.location.pathname;
    for (const tab of tabs) {
      if (tab !== current) router.prefetch(tab);
    }
    if (current !== ROUTES.EXPLORE.BASE) {
      prefetchFirstPage(client, reviewListQuery({ userId, size: pageSize }));
    }
    if (current !== ROUTES.IMPORT_CLEARANCE.BASE) {
      prefetchFirstPage(client, importListQuery({ size: importSize }));
    }
    if (current !== ROUTES.CURATION.BASE) {
      prefetchFirstPage(
        client,
        curationFeedQuery({
          size: pageSize,
          keyword: '',
          code: CURATION_V2_SPEC_CODES.WHISKY_TASTING_EVENT,
          sortType: CURATION_V2_SORT_TYPES.EXPOSURE_START_DATE,
          sortOrder: SORT_ORDER.DESC,
        }),
      );
    }
  }, [client, router, isTab, isLoading, userId, pageSize, importSize]);
}
