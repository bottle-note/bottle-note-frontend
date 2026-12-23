import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { VisionApi } from '@/api/vision/vision.api';
import type { VisionAnalysis, VisionQuota } from '@/api/vision/types';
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
import { scanLabel, supportsNativeScan } from './scanLabel';

type Phase =
  | { kind: 'entry' }
  | { kind: 'analyzing' }
  | { kind: 'failed'; failure: ScanFailure }
  | { kind: 'result'; analysis: VisionAnalysis; photoUrl: string | null };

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

export function useLabelScan(userId: number) {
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
  const quota = quotaQuery.isError ? undefined : quotaQuery.data;

  const [phase, setPhase] = useState<Phase>({ kind: 'entry' });
  // 상태 갱신 전에 들어온 연타도 막아야 해서 ref를 쓴다.
  const isScanning = useRef(false);
  const isMounted = useRef(false);
  const photoUrl = phase.kind === 'result' ? phase.photoUrl : null;

  // 화면이 내려가는 즉시 false가 되도록 layout effect를 쓴다.
  useLayoutEffect(() => {
    // StrictMode는 effect를 다시 실행하므로 여기서 true로 되돌린다.
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // 세션이 바뀐 뒤 화면이 내려가기 전의 틈도 막으려고 현재 사용자까지 확인한다.
  const isActive = () =>
    isMounted.current && getAuthSnapshot().session?.user.userId === userId;

  useEffect(() => {
    if (!photoUrl?.startsWith('blob:')) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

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

  // 브라우저가 HEIC를 표시하지 못할 수 있어 서버가 변환한 사진을 쓴다.
  const loadConvertedPhoto = async (analysisId: number) => {
    const saved = await VisionApi.getAnalysis(analysisId).catch(() => null);
    if (!isActive() || !saved?.photoUrl) return;
    const savedPhotoUrl = saved.photoUrl;
    setPhase((current) =>
      current.kind === 'result' && current.analysis.analysisId === analysisId
        ? { ...current, photoUrl: savedPhotoUrl }
        : current,
    );
  };

  const showResult = (analysis: VisionAnalysis, photo: File) => {
    const needsConvertedPhoto = isHeicPhoto(photo);
    setPhase({
      kind: 'result',
      analysis,
      photoUrl: needsConvertedPhoto ? null : URL.createObjectURL(photo),
    });
    if (needsConvertedPhoto) void loadConvertedPhoto(analysis.analysisId);
    void syncQuota(analysis.quota);
  };

  const handleAnalysisError = async (error: unknown) => {
    if (endSessionIfUnauthorized(error)) return;
    if (!isQuotaBlocked(error)) {
      showFailure(getAnalysisFailure(error));
      void syncQuota();
      return;
    }
    const latest = await syncQuota();
    if (!isActive()) return;
    if (latest && latest.remaining > 0) showFailure(getAnalysisFailure(error));
    else setPhase({ kind: 'entry' });
  };

  const analyzePhoto = async (selected: File) => {
    setPhase({ kind: 'analyzing' });
    const photo = await preparePhoto(selected).catch(() => null);
    if (!isActive()) return;
    if (!photo) {
      showFailure(PHOTO_FAILURE);
      return;
    }

    let analysis: VisionAnalysis;
    try {
      analysis = await VisionApi.analyzePhoto(photo);
    } catch (error) {
      // 이전 계정의 401이 새 세션을 끝내지 않게 한다.
      if (isActive()) await handleAnalysisError(error);
      return;
    }
    if (!isActive()) return;
    showResult(analysis, photo);
  };

  const scanWithApp = async (source: LabelScanSource, current: VisionQuota) => {
    const result = await scanLabel({
      remaining: current.remaining,
      resetsAt: current.resetsAt,
      source,
    });
    if (!isActive() || result.status === 'cancelled') return;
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

  const openPhoto = (source: LabelScanSource, openFilePicker: () => void) => {
    if (isScanning.current) return;
    if (!quota || quota.remaining <= 0) {
      setPhase({ kind: 'entry' });
      return;
    }
    if (supportsNativeScan()) {
      void runExclusively(() => scanWithApp(source, quota));
    } else {
      openFilePicker();
    }
  };

  return {
    phase,
    quota,
    isQuotaError: quotaQuery.isError,
    refreshQuota: () => void quotaQuery.refetch(),
    openPhoto,
    selectFile: (file: File) => void runExclusively(() => analyzePhoto(file)),
    returnToEntry: () => setPhase({ kind: 'entry' }),
  };
}
