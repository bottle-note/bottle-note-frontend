import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { VisionApi } from '@/api/vision/vision.api';
import { getAuthSnapshot } from '@/lib/auth/session-store';
import { endSessionIfUnauthorized, isAnalysisNotFound } from './scanErrors';

const PHOTO_URL_LIFETIME = 5 * 60 * 1000;

async function fetchAnalysis(userId: number, analysisId: number) {
  try {
    return await VisionApi.getAnalysis(analysisId);
  } catch (error) {
    // 이전 계정의 401이 새 세션을 끝내지 않게 한다.
    if (getAuthSnapshot().session?.user.userId === userId) {
      endSessionIfUnauthorized(error);
    }
    throw error;
  }
}

/** 저장된 분석 결과를 읽는다. 사진 주소가 들어 있어 화면을 떠나면 캐시에서 지운다. */
export function useSavedAnalysis(userId: number, analysisId: number | null) {
  const lastPhotoRefreshAt = useRef(0);
  const query = useQuery({
    queryKey: ['vision', 'analysis', userId, analysisId],
    queryFn: () => fetchAnalysis(userId, analysisId as number),
    enabled: analysisId !== null,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  });

  // 새 주소도 열리지 않을 때 조회가 반복되지 않도록 주소 유효 시간마다 한 번만 갱신한다.
  const refreshPhoto = () => {
    const now = Date.now();
    if (analysisId === null) return;
    if (now - lastPhotoRefreshAt.current < PHOTO_URL_LIFETIME) return;
    lastPhotoRefreshAt.current = now;
    void query.refetch();
  };

  return {
    analysis: query.data,
    isError: query.isError,
    isNotFound: isAnalysisNotFound(query.error),
    retry: () => void query.refetch(),
    refreshPhoto,
  };
}
