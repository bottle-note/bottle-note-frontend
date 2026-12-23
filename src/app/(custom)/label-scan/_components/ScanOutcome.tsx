'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { VisionApi } from '@/api/vision/vision.api';
import type { VisionAnalysis } from '@/api/vision/types';
import { ROUTES } from '@/constants/routes';
import { getAuthSnapshot } from '@/lib/auth/session-store';
import useModalStore from '@/store/modalStore';
import { ApiError } from '@/utils/ApiError';
import ScanFeedback from './ScanFeedback';
import ScanResult, { RequestConfirmation } from './ScanResult';
import { endSessionIfUnauthorized } from './scanErrors';

interface Props {
  analysis: VisionAnalysis;
  photoUrl: string | null;
  remaining?: number;
  onCapture: () => void;
  onAlbum: () => void;
  onReturnToEntry: () => void;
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
  analysis,
  photoUrl,
  remaining,
  onCapture,
  onAlbum,
  onReturnToEntry,
  onClose,
}: Props) {
  const router = useRouter();
  const [step, setStep] = useState<'result' | 'confirm' | 'registered'>(
    'result',
  );
  const [isRequested, setIsRequested] = useState(
    analysis.registrationRequested,
  );
  const [isAvailable, setIsAvailable] = useState(
    analysis.registrationAvailable,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hasPendingRequest = useRef(false);

  const handleRequestError = (error: unknown) => {
    if (endSessionIfUnauthorized(error)) return;
    const code = error instanceof ApiError ? error.code : null;
    if (code === 'REGISTRATION_NOT_ALLOWED') {
      setIsAvailable(false);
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
      setIsRequested(true);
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
        onBack={() => setStep('result')}
        onClose={onClose}
        onSubmit={submitRequest}
        submitting={isSubmitting}
      />
    );
  }

  return (
    <ScanResult
      result={getProductResult(analysis)}
      label={analysis.label}
      photoUrl={photoUrl}
      remaining={remaining}
      registrationAvailable={isAvailable}
      registrationRequested={isRequested}
      onSelect={(alcoholId) => router.push(ROUTES.ALCOHOL.DETAIL(alcoholId))}
      onSearch={(name) => router.push(ROUTES.EXPLORE.WHISKEY_SEARCH(name))}
      onRequest={() => setStep('confirm')}
      onRetry={onReturnToEntry}
      onClose={onClose}
    />
  );
}
