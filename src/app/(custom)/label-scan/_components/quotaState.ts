import type { VisionQuota } from '@/api/vision/types';

export const getQuotaState = ({
  limit,
  used,
  pending,
  remaining,
}: VisionQuota) => {
  if (remaining > 0) return 'available';
  // 마지막 한 장이 차감되지 않고 끝날 수 있어 처리 중에는 소진으로 보지 않는다.
  return pending > 0 && used < limit ? 'pending' : 'exhausted';
};

export const formatResetText = (resetsAt: string) => {
  const date = new Date(resetsAt);
  if (Number.isNaN(date.getTime())) return '';
  const time = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return `${time}에 다시 채워져요`;
};
