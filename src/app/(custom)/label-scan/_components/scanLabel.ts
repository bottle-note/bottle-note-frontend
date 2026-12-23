import type {
  LabelScanRequest,
  LabelScanResult,
} from '@/types/LabelScanBridge';

const isLabelScanResult = (value: unknown): value is LabelScanResult => {
  if (typeof value !== 'object' || value === null) return false;
  const result = value as Record<string, unknown>;
  if (result.status === 'cancelled') return true;
  if (result.status === 'error') return typeof result.code === 'string';
  return (
    result.status === 'success' &&
    typeof result.mimeType === 'string' &&
    typeof result.base64 === 'string'
  );
};

/** 구버전 앱과 일반 브라우저에는 이 채널이 없다. */
export const supportsNativeScan = () =>
  typeof window.AppBridge?.scanLabel?.postMessage === 'function';

export async function scanLabel(
  request: LabelScanRequest,
): Promise<LabelScanResult> {
  try {
    const result = await window.AppBridge?.scanLabel?.postMessage(request);
    if (isLabelScanResult(result)) return result;
  } catch {
    // 아래에서 형식이 잘못된 응답과 같은 오류로 처리한다.
  }
  return { status: 'error', code: 'INVALID_RESPONSE' };
}
