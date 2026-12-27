'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { VisionApi } from '@/api/vision/vision.api';
import type { VisionAnalysis } from '@/api/vision/types';
import {
  rememberScanResult,
  type ScanPosition,
} from '@/components/domain/label-scan/scanNavigation';
import { ROUTES } from '@/constants/routes';
import { getAuthSnapshot } from '@/lib/auth/session-store';
import useModalStore from '@/store/modalStore';
import { ApiError } from '@/utils/ApiError';
import { getScanPosition } from './ScanLayout';
import ScanFeedback from './ScanFeedback';
import ScanResult, { RequestConfirmation } from './ScanResult';
import { endSessionIfUnauthorized } from './scanErrors';

interface Props {
  userId: number;
  initialPosition?: ScanPosition;
  restoring?: boolean;
  checkingQuota?: boolean;
  onRefresh?: () => void;
  analysis: VisionAnalysis;
  photoUrl: string | null;
  onPhotoError: () => void;
  remaining?: number;
  onCapture: () => void;
  onAlbum: () => void;
  onReturnToEntry: () => void;
  onRetry: () => void;
  onClose: () => void;
}

const getProductResult = ({ outcome, alcohol, candidates }: VisionAnalysis) => {
  if (outcome === 'MATCHED') return { outcome, alcohol } as const;
  // 후보가 모두 삭제되면 고를 항목이 없으므로 일치하는 위스키가 없는 화면을 쓴다.
  if (outcome === 'CANDIDATES' && candidates?.length) {
    return { outcome, candidates } as const;
  }
  return { outcome: 'NO_MATCH' } as const;
};

const showAlert = (mainText: string, subText = '') =>
  useModalStore
    .getState()
    .handleModalState({ isShowModal: true, type: 'ALERT', mainText, subText });

export default function ScanOutcome({
  userId,
  initialPosition,
  restoring,
  checkingQuota,
  onRefresh,
  analysis,
  photoUrl,
  onPhotoError,
  remaining,
  onCapture,
  onAlbum,
  onReturnToEntry,
  onRetry,
  onClose,
}: Props) {
  const router = useRouter();
  const client = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({
    position: initialPosition,
    animate: initialPosition !== undefined,
  });
  const openConfirmation = () => {
    setScroll({
      position: { scrollTop: scrollRef.current?.scrollTop ?? 0 },
      animate: false,
    });
    setStep('confirm');
  };
  const [step, setStep] = useState<'result' | 'confirm' | 'registered'>(
    'result',
  );
  // 사진 주소를 갱신할 때 서버의 접수 상태도 새로 오므로 이 화면에서 바뀐 것만 따로 둔다.
  const [isJustRequested, setIsJustRequested] = useState(false);
  const [isRejected, setIsRejected] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hasPendingRequest = useRef(false);

  const handleRequestError = (error: unknown) => {
    if (endSessionIfUnauthorized(error)) return;
    const code = error instanceof ApiError ? error.code : null;
    if (code === 'REGISTRATION_NOT_ALLOWED') {
      setIsRejected(true);
      setStep('result');
      showAlert('이 결과로는 추가를 요청할 수 없어요.');
    } else if (code === 'ANALYSIS_NOT_FOUND') {
      onReturnToEntry();
      showAlert('분석 결과를 찾을 수 없어요.', '다시 스캔해 주세요.');
    } else {
      showAlert(
        '추가 요청을 보내지 못했어요.',
        '사진을 다시 찍지 않고 요청만 다시 보낼 수 있어요.',
      );
    }
  };

  const submitRequest = async () => {
    if (hasPendingRequest.current) return;
    const userId = getAuthSnapshot().session?.user.userId;
    hasPendingRequest.current = true;
    setIsSubmitting(true);
    try {
      await VisionApi.requestRegistration(analysis.analysisId);
      setIsJustRequested(true);
      setStep('registered');
    } catch (error) {
      if (getAuthSnapshot().session?.user.userId === userId) {
        handleRequestError(error);
      }
    } finally {
      hasPendingRequest.current = false;
      setIsSubmitting(false);
    }
  };

  if (analysis.outcome === 'UNREADABLE' || analysis.outcome === 'NOT_BOTTLE') {
    return (
      <ScanFeedback
        state={analysis.outcome}
        remaining={remaining}
        onRetry={onCapture}
        onAlbum={onAlbum}
        onClose={onClose}
      />
    );
  }

  if (step === 'registered') {
    return (
      <ScanFeedback state="registered" onClose={() => setStep('result')} />
    );
  }

  if (step === 'confirm') {
    return (
      <RequestConfirmation
        label={analysis.label}
        photoUrl={photoUrl}
        onPhotoError={onPhotoError}
        onBack={() => setStep('result')}
        onClose={onClose}
        onSubmit={submitRequest}
        submitting={isSubmitting}
      />
    );
  }

  const registrationAvailable = analysis.registrationAvailable && !isRejected;
  const registrationRequested =
    analysis.registrationRequested || isJustRequested;
  const openDetail = (detailId: number) => {
    rememberScanResult(client, {
      userId,
      detailId,
      analysis: { ...analysis, registrationAvailable, registrationRequested },
      position: getScanPosition(scrollRef.current, detailId),
      remaining,
    });
    router.push(ROUTES.ALCOHOL.DETAIL(detailId));
  };

  return (
    <ScanResult
      scroll={{ ref: scrollRef, ...scroll }}
      restoring={restoring}
      checkingQuota={checkingQuota}
      onRefresh={onRefresh}
      result={getProductResult(analysis)}
      label={analysis.label}
      photoUrl={photoUrl}
      onPhotoError={onPhotoError}
      remaining={remaining}
      registrationAvailable={registrationAvailable}
      registrationRequested={registrationRequested}
      onSelect={openDetail}
      onSearch={(name) => router.push(ROUTES.EXPLORE.WHISKEY_SEARCH(name))}
      onRequest={openConfirmation}
      onRetry={onRetry}
      onClose={onClose}
    />
  );
}
