import { ROUTES } from '@/constants/routes';

export const ANALYSIS_ID_PARAM = 'analysisId';

export const parseAnalysisId = (value: string) => {
  const analysisId = /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(analysisId) ? analysisId : null;
};

/** 새 기록을 쌓지 않고 주소의 분석 ID만 바꾼다. null이면 지운다. */
export const replaceResultUrl = (analysisId: number | null) => {
  const url = new URL(window.location.href);
  // 다른 화면으로 이동하는 중이면 그 화면의 주소를 건드리지 않는다.
  if (url.pathname !== ROUTES.LABEL_SCAN) return;

  if (analysisId === null) url.searchParams.delete(ANALYSIS_ID_PARAM);
  else url.searchParams.set(ANALYSIS_ID_PARAM, String(analysisId));
  if (url.href === window.location.href) return;

  // Next.js는 __NA가 있으면 자기 호출로 보고 라우터 주소를 갱신하지 않는다.
  // 나머지 상태는 로그인 취소 시 이동 방향을 판단하는 데 쓰여 유지한다.
  window.history.replaceState(
    { ...window.history.state, __NA: undefined },
    '',
    url,
  );
};
