import { useQuery } from '@tanstack/react-query';
import { AlcoholsApi } from '@/api/alcohol/alcohol.api';
import { ExploreApi } from '@/api/explore/explore.api';
import type { ExploreAlcohol } from '@/api/explore/types';

const LIMIT = 10;
// 큰 증류소만으로 목록이 차지 않게 줄이고, 나머지는 더 보기의 증류소 목록에서 본다
const SAME_DISTILLERY_LIMIT = 5;
const LOOKUP_SIZE = 10;

interface SimilarBase {
  alcoholId: number;
  name?: string;
  tags: string[];
}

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
  return (
    data.items.find((item) => item.alcoholId === alcoholId)?.distilleryId ??
    null
  );
}

/** 기준 위스키가 결과에 섞여 오므로 하나 더 받아 두고 뺀다. */
async function fetchPopularAlcohols(
  params: { keyword?: string; distilleryIds?: number[]; size: number },
  signal: AbortSignal,
) {
  const { data } = await ExploreApi.getAlcohols({
    ...params,
    sortType: 'POPULAR',
    size: params.size + 1,
    signal,
  });
  return data.items;
}

function mergeSimilarAlcohols(
  alcoholId: number,
  sameDistillery: ExploreAlcohol[],
  sameTags: ExploreAlcohol[],
) {
  const isOther = (item: ExploreAlcohol) => item.alcoholId !== alcoholId;
  const first = sameDistillery.filter(isOther).slice(0, SAME_DISTILLERY_LIMIT);
  const rest = sameTags
    .filter(isOther)
    .filter((item) => !first.some((top) => top.alcoholId === item.alcoholId));
  return [...first, ...rest].slice(0, LIMIT);
}

export function useAlcoholDistilleryId(alcoholId: number, name?: string) {
  return useQuery({
    queryKey: ['alcohols', 'distilleryId', alcoholId],
    queryFn: ({ signal }) => findDistilleryId(alcoholId, name ?? '', signal),
    enabled: !!name,
    retry: false,
    staleTime: Infinity,
  });
}

/**
 * 같은 증류소 위스키를 인기순으로 먼저, 고른 테이스팅 태그를 모두 가진 위스키를 그 뒤에 둔다.
 * 둘러보기 검색어는 공백으로 나눈 토큰을 AND로 묶고 태그도 검색하므로,
 * 태그를 공백으로 이어 보내면 "모두 겹치는" 위스키만 온다.
 * 주류 상세와 바텐더 노트가 같은 키를 써서, 상세에서 넘어가면 목록을 다시 받지 않는다.
 */
export function useSimilarAlcohols({ alcoholId, name, tags }: SimilarBase) {
  const keyword = tags.join(' ');
  // 증류소를 못 찾아도 태그 추천은 보여 준다
  const distillery = useAlcoholDistilleryId(alcoholId, name);
  const distilleryId = distillery.data ?? null;

  return useQuery({
    queryKey: ['alcohols', 'similar', alcoholId, distilleryId, keyword],
    queryFn: async ({ signal }) => {
      const [sameDistillery, sameTags] = await Promise.all([
        distilleryId
          ? fetchPopularAlcohols(
              { distilleryIds: [distilleryId], size: SAME_DISTILLERY_LIMIT },
              signal,
            )
          : [],
        fetchPopularAlcohols({ keyword, size: LIMIT }, signal),
      ]);
      return { sameDistillery, sameTags };
    },
    select: ({ sameDistillery, sameTags }) =>
      mergeSimilarAlcohols(alcoholId, sameDistillery, sameTags),
    enabled: tags.length > 0 && !distillery.isLoading,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}
