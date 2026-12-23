'use client';

import { type ChangeEvent, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Loading from '@/components/ui/Loading/Loading';
import { ROUTES } from '@/constants/routes';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import { useRequireLogin } from '@/hooks/auth/useRequireLogin';
import type { LabelScanSource } from '@/types/LabelScanBridge';
import { formatResetText, getQuotaState } from './quotaState';
import ScanFeedback from './ScanFeedback';
import ScanOutcome from './ScanOutcome';
import { useLabelScan } from './useLabelScan';

export default function LabelScan() {
  useRequireLogin();
  const { user, isLoggedIn } = useAuthSession();

  if (!isLoggedIn || !user) return <Loading />;
  // 계정이 바뀌면 이전 계정의 결과와 사진을 함께 버린다.
  return <LabelScanSession key={user.userId} userId={user.userId} />;
}

function LabelScanSession({ userId }: { userId: number }) {
  const router = useRouter();
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const scan = useLabelScan(userId);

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
        return (
          <ScanOutcome
            key={phase.analysis.analysisId}
            analysis={phase.analysis}
            photoUrl={phase.photoUrl}
            remaining={quota?.remaining}
            onCapture={() => openPhoto('camera')}
            onAlbum={() => openPhoto('album')}
            onReturnToEntry={scan.returnToEntry}
            onClose={close}
          />
        );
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
