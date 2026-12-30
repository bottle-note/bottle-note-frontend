import { CurationV2Api } from '@/api/curation-v2/curation-v2.api';
import type {
  CurationV2SortType,
  CurationV2SpecCode,
} from '@/api/curation-v2/constants';
import type { CurationV2FeedData } from '@/api/curation-v2/types';
import type { SORT_ORDER } from '@/api/_shared/types';
import {
  type PaginatedQueryOptions,
  usePaginatedQuery,
} from '@/queries/usePaginatedQuery';
import { curationV2Keys } from '@/queries/curationV2Keys';

interface UseCurationFeedQueryParams {
  size?: number;
  keyword?: string;
  code: CurationV2SpecCode | readonly CurationV2SpecCode[];
  sortType?: CurationV2SortType;
  sortOrder?: SORT_ORDER;
  enabled?: boolean;
}

export const curationFeedQuery = ({
  size = 10,
  keyword,
  code,
  sortType,
  sortOrder,
  enabled = true,
}: UseCurationFeedQueryParams): PaginatedQueryOptions<CurationV2FeedData> => {
  const codes = Array.isArray(code) ? [...code] : [code];

  return {
    queryKey: [
      ...curationV2Keys.feed({
        size,
        keyword,
        code: codes,
        sortType,
        sortOrder,
      }),
    ],
    queryFn: ({ pageParam }) =>
      CurationV2Api.getFeed({
        cursor: pageParam,
        size,
        keyword,
        code: codes,
        sortType,
        sortOrder,
      }),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    refetchOnMount: false,
    enabled: enabled && codes.length > 0,
  };
};

export const useCurationFeedQuery = (params: UseCurationFeedQueryParams) =>
  usePaginatedQuery(curationFeedQuery(params));
