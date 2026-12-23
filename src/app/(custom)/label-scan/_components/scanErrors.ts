import { clearAuthSession } from '@/lib/auth/session-store';
import { ApiError } from '@/utils/ApiError';

export interface ScanFailure {
  /** 없으면 공통 오류 문구를 쓴다. */
  message?: string;
  /** 서버가 알려 주지 않으면 undefined이며, 차감 여부를 추측하지 않는다. */
  charged?: boolean;
}

export const PHOTO_FAILURE: ScanFailure = {
  message: '사진을 열 수 없어요. 다른 사진을 선택해 주세요.',
};

const NATIVE_MESSAGES: Record<string, string> = {
  CAMERA_UNAVAILABLE:
    '카메라를 열지 못했어요. 다시 시도하거나 앨범에서 선택해 주세요.',
  PHOTO_TOO_LARGE: '사진 용량이 너무 커요. 다른 사진을 선택해 주세요.',
  BUSY: '이미 사진을 고르고 있어요. 잠시 후 다시 시도해 주세요.',
};

export const getNativeFailure = (code: string): ScanFailure =>
  NATIVE_MESSAGES[code] ? { message: NATIVE_MESSAGES[code] } : PHOTO_FAILURE;

export const getAnalysisFailure = (error: unknown): ScanFailure => {
  if (!(error instanceof ApiError)) return {};
  const charged = error.meta?.charged;
  return {
    message:
      error.code && error.code !== 'UNKNOWN_ERROR' ? error.message : undefined,
    charged: typeof charged === 'boolean' ? charged : undefined,
  };
};

export const isQuotaBlocked = (error: unknown) =>
  error instanceof ApiError &&
  (error.code === 'DAILY_ANALYSIS_LIMIT_EXCEEDED' ||
    error.code === 'ANALYSIS_PENDING');

/** 다시 조회해도 볼 수 없는 결과인지 확인한다. */
export const isAnalysisNotFound = (error: unknown) =>
  error instanceof ApiError &&
  (error.code === 'ANALYSIS_NOT_FOUND' ||
    [400, 403, 404].includes(error.response.status));

/** 세션을 비우면 useRequireLogin이 로그인 화면으로 보낸다. */
export const endSessionIfUnauthorized = (error: unknown) => {
  const isUnauthorized =
    error instanceof ApiError && error.response.status === 401;
  if (isUnauthorized) clearAuthSession();
  return isUnauthorized;
};
