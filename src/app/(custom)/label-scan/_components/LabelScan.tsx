'use client';

import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { VisionAnalysis } from '@/api/vision/types';
import Loading from '@/components/ui/Loading/Loading';
import { ROUTES } from '@/constants/routes';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import { useRequireLogin } from '@/hooks/auth/useRequireLogin';
import type { LabelScanSource } from '@/types/LabelScanBridge';
import { formatResetText, getQuotaState } from './quotaState';
import { ANALYSIS_ID_PARAM, replaceResultUrl } from './resultUrl';
import ScanFeedback from './ScanFeedback';
import ScanOutcome from './ScanOutcome';
import { useLabelScan } from './useLabelScan';

interface SessionProps {
  userId: number;
  /** 화면을 열 때 주소에 있던 분석 ID. 검증하지 않은 값이다. */
  requestedId: string | null;
}

export default function LabelScan() {
  useRequireLogin();
  const { user, isLoggedIn } = useAuthSession();
  const urlAnalysisId = useSearchParams().get(ANALYSIS_ID_PARAM);
  const userId = isLoggedIn && user ? user.userId : null;
  const [session, setSession] = useState<{
    userId: number | null;
    requestedId: string | null;
  }>({ userId: null, requestedId: null });

  if (session.userId !== userId) {
    // 보던 중에 계정이 바뀌었다면 주소의 ID는 이전 계정의 결과이므로 열지 않는다.
    setSession({
      userId,
      requestedId: session.userId === null ? urlAnalysisId : null,
    });
  }

  useEffect(() => {
    if (session.userId !== null && session.requestedId === null) {
      replaceResultUrl(null);
    }
  }, [session]);

  if (userId === null || session.userId !== userId) return <Loading />;
  // 계정이 바뀌면 이전 계정의 결과와 사진을 함께 버린다.
  return (
    <LabelScanSession
      key={userId}
      userId={userId}
      requestedId={session.requestedId}
    />
  );
}

function LabelScanSession({ userId, requestedId }: SessionProps) {
  const router = useRouter();
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const scan = useLabelScan(userId, requestedId);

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

  const close = () => {
    if (window.history.length > 1) router.back();
    else router.replace(ROUTES.HOME);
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
    const resetText = formatResetText(quota.resetsAt);
    if (quotaState === 'exhausted') {
      return (
        <ScanFeedback state="exhausted" resetText={resetText} onClose={close} />
      );
    }
    return (
      <ScanFeedback
        state="picker"
        remaining={quota.remaining}
        resetText={resetText}
        onCapture={() => openPhoto('camera')}
        onAlbum={() => openPhoto('album')}
        onClose={close}
      />
    );
  };

  const renderOutcome = (analysis: VisionAnalysis) => (
    <ScanOutcome
      key={analysis.analysisId}
      analysis={analysis}
      photoUrl={scan.photoUrl}
      onPhotoError={scan.handlePhotoError}
      remaining={scan.quota?.remaining}
      onCapture={() => openPhoto('camera')}
      onAlbum={() => openPhoto('album')}
      onReturnToEntry={scan.returnToEntry}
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
    if (isError) {
      return (
        <ScanFeedback state="restoreError" onRefresh={retry} onClose={close} />
      );
    }
    return <Loading />;
  };

  const renderPhase = () => {
    const { phase, quota } = scan;
    switch (phase.kind) {
      case 'analyzing':
        return <ScanFeedback state="analyzing" onClose={close} />;
      case 'failed':
        return (
          <ScanFeedback
            state="failed"
            message={phase.failure.message}
            charged={phase.failure.charged}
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
