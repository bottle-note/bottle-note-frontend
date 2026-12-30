import { ExploreApi } from '@/api/explore/explore.api';
import type { ExploreReviewsResponse } from '@/api/explore/types';
import { MfdsApi } from '@/api/mfds/mfds.api';
import type { MfdsAlcoholListItem } from '@/api/mfds/types';
import type { PaginatedQueryOptions } from '@/queries/usePaginatedQuery';
import type { ExploreRatingPreset } from '../explore/_constants/exploreFilters';
import {
  DEFAULT_REVIEW_EXPLORE_SORT,
  type ReviewExploreSortPreset,
} from '../explore/_constants/exploreSorts';

export const IMPORT_PAGE_SIZES = [20, 12] as const;

export function reviewListQuery({
  userId,
  size,
  keyword = '',
  sort = DEFAULT_REVIEW_EXPLORE_SORT,
  rating,
}: {
  userId: number | null;
  size: number;
  keyword?: string;
  sort?: ReviewExploreSortPreset;
  rating?: ExploreRatingPreset;
}): PaginatedQueryOptions<ExploreReviewsResponse> {
  return {
    queryKey: [
      'explore.reviews',
      userId,
      rating?.id ?? 'all',
      keyword,
      sort.sortType,
      sort.sortOrder,
      size,
    ],
    queryFn: ({ pageParam, signal }) =>
      ExploreApi.getReviews({
        keyword: keyword || undefined,
        sortType: sort.sortType,
        sortOrder: sort.sortOrder,
        ratingFrom: rating?.ratingFrom,
        ratingTo: rating?.ratingTo,
        cursor: pageParam,
        size,
        signal,
      }),
    staleTime: 30_000,
  };
}

export function importListQuery({
  size,
  keyword = '',
  processedDateFrom = '',
  processedDateTo = '',
  exportCountry = null,
  alcoholCategory = null,
}: {
  size: number;
  keyword?: string;
  processedDateFrom?: string;
  processedDateTo?: string;
  exportCountry?: string | null;
  alcoholCategory?: string | null;
}): PaginatedQueryOptions<MfdsAlcoholListItem[]> {
  return {
    queryKey: [
      'mfds.alcohols',
      keyword,
      processedDateFrom,
      processedDateTo,
      exportCountry,
      alcoholCategory,
      size,
    ],
    queryFn: ({ pageParam, signal }) =>
      MfdsApi.getAlcohols({
        keyword: keyword || undefined,
        processedDateFrom: processedDateFrom || undefined,
        processedDateTo: processedDateTo || undefined,
        exportCountry: exportCountry || undefined,
        alcoholCategoryKo: alcoholCategory || undefined,
        cursor: pageParam,
        size,
        signal,
      }),
    staleTime: 5 * 60_000,
  };
}
