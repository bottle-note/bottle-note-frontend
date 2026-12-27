import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { VisionApi } from '@/api/vision/vision.api';
import type {
  VisionAnalysis,
  VisionQuota,
  VisionStage,
} from '@/api/vision/types';
import { getAuthSnapshot } from '@/lib/auth/session-store';
import type { LabelScanSource } from '@/types/LabelScanBridge';
import { createPhotoFile, isHeicPhoto, preparePhoto } from './labelPhoto';
import {
  endSessionIfUnauthorized,
  getAnalysisFailure,
  getNativeFailure,
  isQuotaBlocked,
  PHOTO_FAILURE,
  type ScanFailure,
} from './scanErrors';
import { parseAnalysisId, replaceResultUrl } from './resultUrl';
import { scanLabel, supportsNativeScan } from './scanLabel';
import { useSavedAnalysis } from './useSavedAnalysis';

type Phase =
  | { kind: 'opening' }
  | { kind: 'entry' }
  | { kind: 'analyzing'; stage?: VisionStage }
  | { kind: 'failed'; failure: ScanFailure }
  /** 방금 분석한 결과. 고른 사진을 표시할 수 없으면 localPhotoUrl이 null이다. */
  | { kind: 'result'; analysis: VisionAnalysis; localPhotoUrl: string | null }
  /** 주소의 분석 ID로 다시 여는 결과. */
  | { kind: 'saved'; analysisId: number }
  | { kind: 'notFound' };

const getInitialPhase = (requestedId: string | null): Phase => {
  if (requestedId === null) return { kind: 'entry' };
  const analysisId = parseAnalysisId(requestedId);
  return analysisId === null
    ? { kind: 'notFound' }
    : { kind: 'saved', analysisId };
};

const getAnalysisIdToFetch = (phase: Phase) => {
  if (phase.kind === 'saved') return phase.analysisId;
  // 브라우저가 HEIC를 표시하지 못할 수 있어 서버가 변환한 사진을 쓴다.
  if (phase.kind === 'result' && !phase.localPhotoUrl) {
    return phase.analysis.analysisId;
  }
  return null;
};

async function fetchQuota(userId: number) {
  try {
    return await VisionApi.getQuota();
  } catch (error) {
    if (getAuthSnapshot().session?.user.userId === userId) {
      endSessionIfUnauthorized(error);
    }
    throw error;
  }
}

export function useLabelScan(
  userId: number,
  requestedId: string | null,
  autoOpen: boolean,
) {
  const queryClient = useQueryClient();
  const quotaKey = ['vision', 'quota', userId];
  const quotaQuery = useQuery({
    queryKey: quotaKey,
    queryFn: () => fetchQuota(userId),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    // 오프라인이면 기다리지 않고 바로 조회 실패를 보여 준다.
    networkMode: 'always',
  });
  const quota =
    quotaQuery.isError || !quotaQuery.isFetchedAfterMount
      ? undefined
      : quotaQuery.data;

  const [phase, setPhase] = useState<Phase>(() =>
    autoOpen ? { kind: 'opening' } : getInitialPhase(requestedId),
  );
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const saved = useSavedAnalysis(userId, getAnalysisIdToFetch(phase));
  // 상태 갱신 전에 들어온 연타도 막아야 해서 ref를 쓴다.
  const isScanning = useRef(false);
  const currentUpload = useRef<AbortController | null>(null);
  const isMounted = useRef(false);
  const localPhotoUrl = phase.kind === 'result' ? phase.localPhotoUrl : null;
  const photoUrl = localPhotoUrl ?? saved.analysis?.photoUrl ?? null;

  // 화면이 내려가는 즉시 false가 되도록 layout effect를 쓴다.
  useLayoutEffect(() => {
    // StrictMode는 effect를 다시 실행하므로 여기서 true로 되돌린다.
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      currentUpload.current?.abort();
    };
  }, []);

  // 세션이 바뀐 뒤 화면이 내려가기 전의 틈도 막으려고 현재 사용자까지 확인한다.
  const isActive = () =>
    isMounted.current && getAuthSnapshot().session?.user.userId === userId;

  useEffect(() => {
    if (!localPhotoUrl) return;
    return () => URL.revokeObjectURL(localPhotoUrl);
  }, [localPhotoUrl]);

  const returnToEntry = () => {
    replaceResultUrl(null);
    setPhase({ kind: 'entry' });
  };

  const handlePhotoError = () => {
    setFailedPhotoUrl(photoUrl);
    saved.refreshPhoto();
  };

  const showFailure = (failure: ScanFailure) =>
    setPhase({ kind: 'failed', failure });

  const syncQuota = async (latest?: VisionQuota) => {
    await queryClient.cancelQueries({ queryKey: quotaKey });
    if (!isActive()) return undefined;
    if (latest) {
      queryClient.setQueryData(quotaKey, latest);
      return latest;
    }
    const result = await quotaQuery.refetch();
    return result.isError ? undefined : result.data;
  };

  const showResult = (analysis: VisionAnalysis, photo: File) => {
    replaceResultUrl(analysis.analysisId);
    setPhase({
      kind: 'result',
      analysis,
      localPhotoUrl: isHeicPhoto(photo) ? null : URL.createObjectURL(photo),
    });
  };

  const handleAnalysisError = async (error: unknown) => {
    if (endSessionIfUnauthorized(error)) return;
    showFailure(getAnalysisFailure(error));
    const latest = await syncQuota();
    if (isActive() && isQuotaBlocked(error) && !latest?.remaining) {
      setPhase({ kind: 'entry' });
    }
  };

  const analyzePhoto = async (selected: File) => {
    // 분석 중에 새로고침해도 이전 결과가 새 사진의 결과처럼 열리지 않게 한다.
    replaceResultUrl(null);
    setPhase({ kind: 'analyzing' });
    const photo = await preparePhoto(selected).catch(() => null);
    if (!isActive()) return;
    if (!photo) {
      showFailure(PHOTO_FAILURE);
      return;
    }

    let analysis: VisionAnalysis;
    const controller = new AbortController();
    currentUpload.current = controller;
    const onProgress = (stage: VisionStage) => {
      if (isActive()) setPhase({ kind: 'analyzing', stage });
    };
    try {
      analysis = await VisionApi.analyzePhoto(
        photo,
        onProgress,
        controller.signal,
      );
    } catch (error) {
      // 이전 계정의 401이 새 세션을 끝내지 않게 한다.
      if (isActive()) await handleAnalysisError(error);
      return;
    } finally {
      currentUpload.current = null;
    }
    if (!isActive()) return;
    // 결과에서 곧바로 다시 찍어도 새 잔여 장수를 사용한다.
    await syncQuota(analysis.quota);
    if (isActive()) showResult(analysis, photo);
  };

  const scanWithApp = async (
    source: LabelScanSource,
    current: VisionQuota,
    onCancel?: () => void,
  ) => {
    const result = await scanLabel({
      remaining: current.remaining,
      resetsAt: current.resetsAt,
      source,
    });
    if (!isActive()) return;
    if (result.status === 'cancelled') {
      onCancel?.();
      return;
    }
    if (result.status === 'error') {
      showFailure(getNativeFailure(result.code));
      return;
    }

    let photo: File;
    try {
      photo = createPhotoFile(result.base64, result.mimeType);
    } catch {
      showFailure(PHOTO_FAILURE);
      return;
    }
    await analyzePhoto(photo);
  };

  const runExclusively = async (scan: () => Promise<void>) => {
    if (isScanning.current) return;
    isScanning.current = true;
    try {
      await scan();
    } finally {
      isScanning.current = false;
    }
  };

  const openPhoto = (
    source: LabelScanSource,
    openFilePicker: () => void,
    onCancel?: () => void,
  ) => {
    if (isScanning.current) return;
    if (!quota || quota.remaining <= 0) {
      returnToEntry();
      return;
    }
    if (supportsNativeScan()) {
      void runExclusively(() => scanWithApp(source, quota, onCancel));
    } else {
      openFilePicker();
    }
  };

  return {
    phase,
    saved,
    photoUrl: photoUrl === failedPhotoUrl ? null : photoUrl,
    handlePhotoError,
    quota,
    isQuotaError: quotaQuery.isError,
    checkingQuota: quotaQuery.isFetching,
    refreshQuota: () => void quotaQuery.refetch(),
    openPhoto,
    selectFile: (file: File) => void runExclusively(() => analyzePhoto(file)),
    returnToEntry,
  };
}
