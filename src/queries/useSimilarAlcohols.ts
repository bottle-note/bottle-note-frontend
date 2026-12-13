import { useQuery } from '@tanstack/react-query';
import { AlcoholsApi } from '@/api/alcohol/alcohol.api';
import { ExploreApi } from '@/api/explore/explore.api';
import type { ExploreAlcohol } from '@/api/explore/types';

/** 기준 위스키가 결과에 섞여 오므로 하나 더 받아 두고 뺀다. */
const LIMIT = 10;
const LOOKUP_SIZE = 10;

interface SimilarBase {
  alcoholId: number;
  name?: string;
  tags: string[];
}

// 상세 응답에 증류소 ID가 없어 자동 완성 조회로 찾는다
async function findDistilleryId(
  { alcoholId, name }: SimilarBase,
  signal: AbortSignal,
) {
  if (!name) return undefined;
  const { data } = await AlcoholsApi.lookupPage({
    keyword: name,
    size: LOOKUP_SIZE,
    signal,
  });
  return data.items.find((item) => item.alcoholId === alcoholId)?.distilleryId;
}

async function fetchSameDistillery(base: SimilarBase, signal: AbortSignal) {
  const distilleryId = await findDistilleryId(base, signal);
  if (!distilleryId) return [];
  const { data } = await ExploreApi.getAlcohols({
    distilleryIds: [distilleryId],
    sortType: 'POPULAR',
    size: LIMIT + 1,
    signal,
  });
  return data.items;
}

/**
 * 둘러보기 검색어는 공백으로 나눈 토큰을 AND로 묶고 태그도 검색하므로,
 * 태그를 공백으로 이어 보내면 "모두 겹치는" 위스키만 온다.
 */
async function fetchSameTags(tags: string[], signal: AbortSignal) {
  const { data } = await ExploreApi.getAlcohols({
    keyword: tags.join(' '),
    sortType: 'POPULAR',
    size: LIMIT + 1,
    signal,
  });
  return data.items;
}

function pickSimilarAlcohols(alcoholId: number, items: ExploreAlcohol[]) {
  const others = items.filter((item) => item.alcoholId !== alcoholId);
  const unique = others.filter(
    (item, index) =>
      others.findIndex((other) => other.alcoholId === item.alcoholId) === index,
  );
  return unique.slice(0, LIMIT);
}

/**
 * 같은 증류소 위스키를 인기순으로 먼저, 고른 테이스팅 태그를 모두 가진 위스키를 그 뒤에 둔다.
 * 주류 상세와 바텐더 노트가 같은 키를 써서, 상세에서 넘어가면 목록을 다시 받지 않는다.
 */
export function useSimilarAlcohols(base: SimilarBase) {
  const { alcoholId, name, tags } = base;
  const keyword = tags.join(' ');

  return useQuery({
    queryKey: ['alcohols', 'similar', alcoholId, name, keyword],
    queryFn: async ({ signal }) => {
      const [sameDistillery, sameTags] = await Promise.all([
        // 증류소를 못 찾아도 태그 추천은 보여 준다
        fetchSameDistillery(base, signal).catch(() => []),
        fetchSameTags(tags, signal),
      ]);
      return [...sameDistillery, ...sameTags];
    },
    select: (items) => pickSimilarAlcohols(alcoholId, items),
    enabled: tags.length > 0,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}
