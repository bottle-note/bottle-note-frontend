import { useQuery } from '@tanstack/react-query';
import { AlcoholsApi } from '@/api/alcohol/alcohol.api';
import { ExploreApi } from '@/api/explore/explore.api';
import type { ExploreListParams } from '@/api/explore/types';
import { isKnownDistillery } from '@/components/domain/alcohol/distillery';

const LIMIT = 10;
const LOOKUP_SIZE = 10;

// 상세 응답에 증류소 ID가 없어 자동 완성 조회로 찾는다
async function findDistilleryId(
  alcoholId: number,
  name: string,
  signal: AbortSignal,
) {
  const { data } = await AlcoholsApi.lookupPage({
    keyword: name,
    size: LOOKUP_SIZE,
    signal,
  });
  const alcohol = data.items.find((item) => item.alcoholId === alcoholId);
  return isKnownDistillery(alcohol?.korDistillery)
    ? alcohol?.distilleryId
    : undefined;
}

/** 기준 위스키가 결과에 섞여 오므로 하나 더 받아 두고 뺀다. */
async function fetchPopularOthers(
  alcoholId: number,
  params: Pick<ExploreListParams, 'keyword' | 'distilleryIds'>,
  signal: AbortSignal,
) {
  const { data } = await ExploreApi.getAlcohols({
    ...params,
    sortType: 'POPULAR',
    size: LIMIT + 1,
    signal,
  });
  return data.items
    .filter((item) => item.alcoholId !== alcoholId)
    .slice(0, LIMIT);
}

// 증류소를 못 찾거나 조회가 실패하면 태그 추천으로 넘어간다
async function fetchSameDistillery(
  alcoholId: number,
  name: string,
  signal: AbortSignal,
) {
  try {
    const distilleryId = await findDistilleryId(alcoholId, name, signal);
    if (!distilleryId) return null;
    const alcohols = await fetchPopularOthers(
      alcoholId,
      { distilleryIds: [distilleryId] },
      signal,
    );
    return alcohols.length > 0 ? { distilleryId, alcohols } : null;
  } catch {
    return null;
  }
}

/**
 * 같은 증류소 위스키가 있으면 그것만, 없으면 고른 태그를 모두 가진 위스키를 인기순으로 보여 준다.
 * 둘러보기 검색어는 공백으로 나눈 토큰을 AND로 묶고 태그도 검색하므로,
 * 태그를 공백으로 이어 보내면 "모두 겹치는" 위스키만 온다.
 */
export function useDetailSimilarAlcohols(
  alcoholId: number,
  name: string,
  tags: string[],
) {
  const keyword = tags.join(' ');

  return useQuery({
    queryKey: ['alcohols', 'detailSimilar', alcoholId, keyword],
    queryFn: async ({ signal }) => {
      const sameDistillery = await fetchSameDistillery(alcoholId, name, signal);
      if (sameDistillery) return sameDistillery;
      return {
        distilleryId: undefined,
        alcohols: await fetchPopularOthers(alcoholId, { keyword }, signal),
      };
    },
    enabled: tags.length > 0,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}
