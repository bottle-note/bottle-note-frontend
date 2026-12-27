'use client';

import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { VisionAnalysis } from '@/api/vision/types';
import { useScanReturn } from '@/components/domain/label-scan/scanNavigation';
import Loading from '@/components/ui/Loading/Loading';
import { ROUTES } from '@/constants/routes';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import { useRequireLogin } from '@/hooks/auth/useRequireLogin';
import type { LabelScanSource } from '@/types/LabelScanBridge';
import { formatResetText, getQuotaState } from './quotaState';
import { ANALYSIS_ID_PARAM, replaceResultUrl } from './resultUrl';
import ScanFeedback from './ScanFeedback';
import ScanOutcome from './ScanOutcome';
import ScanResultSkeleton from './ScanResultSkeleton';
import { useLabelScan } from './useLabelScan';

interface SessionProps {
  onClose: () => void;
  userId: number;
  autoOpen: boolean;
  /** 화면을 열 때 주소에 있던 분석 ID. 검증하지 않은 값이다. */
  requestedId: string | null;
}

export default function LabelScan() {
  useRequireLogin();
  const router = useRouter();
  const close = () => {
    if (window.history.length > 1) router.back();
    else router.replace(ROUTES.HOME);
  };

  const { user, isLoggedIn } = useAuthSession();
  const urlAnalysisId = useSearchParams().get(ANALYSIS_ID_PARAM);
  const userId = isLoggedIn && user ? user.userId : null;
  const [session, setSession] = useState<{
    userId: number | null;
    autoOpen: boolean;
    requestedId: string | null;
  }>({ userId: null, requestedId: null, autoOpen: false });

  if (session.userId !== userId) {
    // 보던 중에 계정이 바뀌었다면 주소의 ID는 이전 계정의 결과이므로 열지 않는다.
    setSession({
      userId,
      autoOpen: session.userId === null && urlAnalysisId === null,
      requestedId: session.userId === null ? urlAnalysisId : null,
    });
  }

  useEffect(() => {
    if (session.userId !== null && session.requestedId === null) {
      replaceResultUrl(null);
    }
  }, [session]);

  if (userId === null || session.userId !== userId) {
    return urlAnalysisId ? <ScanResultSkeleton onClose={close} /> : <Loading />;
  }
  // 계정이 바뀌면 이전 계정의 결과와 사진을 함께 버린다.
  return (
    <LabelScanSession
      key={userId}
      onClose={close}
      userId={userId}
      autoOpen={session.autoOpen}
      requestedId={session.requestedId}
    />
  );
}

function LabelScanSession({
  userId,
  requestedId,
  autoOpen,
  onClose: close,
}: SessionProps) {
  const router = useRouter();
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const scan = useLabelScan(userId, requestedId, autoOpen);

  const previous = useScanReturn(
    userId,
    scan.phase.kind === 'saved' ? scan.phase.analysisId : null,
  );
  const started = useRef(false);

  // 최초 진입에만 카메라를 연다. 앱 복귀 시 한도를 다시 읽어도 재호출하지 않는다.
  useEffect(() => {
    if (scan.phase.kind !== 'opening' || started.current) return;
    if (!scan.quota && !scan.isQuotaError) return;
    started.current = true;
    scan.openPhoto('camera', scan.returnToEntry, () => {
      if (window.history.length > 1) router.back();
      else router.replace(ROUTES.BARTENDER_NOTE);
    });
  }, [router, scan]);

  const openPhoto = (source: LabelScanSource) => {
    const input = source === 'camera' ? cameraInput : albumInput;
    scan.openPhoto(source, () => input.current?.click());
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // 값을 비워야 같은 사진을 다시 골라도 change 이벤트가 발생한다.
    input.value = '';
    if (file) scan.selectFile(file);
  };

  const renderEntry = () => {
    const { quota } = scan;
    if (scan.isQuotaError) {
      return (
        <ScanFeedback
          state="quotaError"
          onRefresh={scan.refreshQuota}
          onClose={close}
        />
      );
    }
    if (!quota) return <Loading />;

    const quotaState = getQuotaState(quota);
    if (quotaState === 'pending') {
      return (
        <ScanFeedback
          state="pending"
          onRefresh={scan.refreshQuota}
          onClose={close}
        />
      );
    }
    if (quotaState === 'exhausted') {
      return (
        <ScanFeedback
          state="exhausted"
          resetText={formatResetText(quota.resetsAt)}
          onClose={close}
        />
      );
    }
    return (
      <ScanFeedback
        state="picker"
        remaining={quota.remaining}
        onCapture={() => openPhoto('camera')}
        onAlbum={() => openPhoto('album')}
        onClose={close}
      />
    );
  };

  const renderOutcome = (analysis: VisionAnalysis, restoring = false) => (
    <ScanOutcome
      key={analysis.analysisId}
      userId={userId}
      initialPosition={
        scan.phase.kind === 'saved' ? previous?.position : undefined
      }
      restoring={restoring}
      checkingQuota={!scan.quota && !scan.isQuotaError}
      onRefresh={restoring && scan.saved.isError ? scan.saved.retry : undefined}
      analysis={analysis}
      photoUrl={scan.photoUrl}
      onPhotoError={scan.handlePhotoError}
      remaining={
        scan.quota?.remaining ?? (restoring ? previous?.remaining : undefined)
      }
      onCapture={() => openPhoto('camera')}
      onAlbum={() => openPhoto('album')}
      onReturnToEntry={scan.returnToEntry}
      onRetry={() => scan.openPhoto('camera', scan.returnToEntry)}
      onClose={close}
    />
  );

  const renderNotFound = () => (
    <ScanFeedback
      state="notFound"
      onRestart={scan.returnToEntry}
      onClose={close}
    />
  );

  const renderSaved = () => {
    const { analysis, isError, isNotFound, retry } = scan.saved;
    if (isNotFound) return renderNotFound();
    // 사진 주소만 갱신하지 못했다면 이미 읽은 결과는 그대로 보여 준다.
    if (analysis) return renderOutcome(analysis);
    if (previous) return renderOutcome(previous.analysis, true);
    if (isError) {
      return (
        <ScanFeedback state="restoreError" onRefresh={retry} onClose={close} />
      );
    }
    return <ScanResultSkeleton onClose={close} />;
  };

  const renderPhase = () => {
    const { phase, quota } = scan;
    switch (phase.kind) {
      case 'opening':
        return <Loading />;
      case 'analyzing':
        return (
          <ScanFeedback state="analyzing" stage={phase.stage} onClose={close} />
        );
      case 'failed':
        return (
          <ScanFeedback
            state="failed"
            message={phase.failure.message}
            charged={phase.failure.charged}
            checkingQuota={scan.checkingQuota}
            remaining={quota?.remaining}
            onRetry={() => openPhoto('camera')}
            onAlbum={() => openPhoto('album')}
            onClose={close}
          />
        );
      case 'result':
        return renderOutcome(phase.analysis);
      case 'saved':
        return renderSaved();
      case 'notFound':
        return renderNotFound();
      default:
        return renderEntry();
    }
  };

  return (
    <>
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label="라벨 사진 촬영"
        onChange={handleFileChange}
      />
      <input
        ref={albumInput}
        type="file"
        accept="image/*"
        hidden
        aria-label="라벨 사진 선택"
        onChange={handleFileChange}
      />
      {renderPhase()}
    </>
  );
}
