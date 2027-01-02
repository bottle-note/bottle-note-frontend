import { type ReactNode, type RefObject, useLayoutEffect } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import type { ScanPosition } from '@/components/domain/label-scan/scanNavigation';
import SafeAreaScreen from '@/components/ui/Layout/SafeAreaScreen';

export interface ResultScroll {
  ref: RefObject<HTMLDivElement | null>;
  position?: ScanPosition;
  animate: boolean;
}

const findCandidate = (list: HTMLElement, alcoholId: number) =>
  list.querySelector<HTMLElement>(`[data-alcohol-id="${alcoholId}"]`);

export function getScanPosition(
  list: HTMLElement | null,
  alcoholId: number,
): ScanPosition {
  const scrollTop = list?.scrollTop ?? 0;
  if (!list || scrollTop <= 0) return { scrollTop };
  const row = findCandidate(list, alcoholId);
  if (!row?.offsetHeight) return { scrollTop };
  // 카드 하단만 보였어도 높이가 줄어든 행은 화면 밖으로 밀리지 않게 한다.
  const visibleTop = Math.max(0, row.offsetTop - scrollTop);
  return { scrollTop, candidate: { alcoholId, visibleTop } };
}

// F2. 상세 복귀 시 점수와 대표 카드가 사라진 만큼 선택한 행의 위치를 보정한다.
function getRestoredTop(list: HTMLElement, position: ScanPosition) {
  const { scrollTop, candidate } = position;
  if (!candidate) return scrollTop;
  const row = findCandidate(list, candidate.alcoholId);
  return row ? Math.max(0, row.offsetTop - candidate.visibleTop) : scrollTop;
}

interface Props {
  scroll?: ResultScroll;
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
  actions?: ReactNode;
}

export default function ScanLayout({
  title,
  onClose,
  onBack,
  children,
  actions,
  scroll,
}: Props) {
  const { ref, position } = scroll ?? {};
  useLayoutEffect(() => {
    if (ref?.current && position)
      ref.current.scrollTop = getRestoredTop(ref.current, position);
  }, [ref, position]);

  return (
    <SafeAreaScreen className="bg-bg-layer-default text-fg-neutral">
      <div className="relative flex h-52 shrink-0 items-center justify-center">
        {onBack && (
          <button
            className="absolute left-8 grid size-44 place-items-center"
            aria-label="이전"
            onClick={onBack}
          >
            <ArrowLeft size={22} />
          </button>
        )}
        <span className="text-16 font-bold">{title}</span>
        <button
          className="absolute right-8 grid size-44 place-items-center"
          aria-label="닫기"
          onClick={onClose}
        >
          <X size={22} />
        </button>
      </div>
      <div
        ref={ref}
        className={`relative flex min-h-0 flex-1 flex-col overflow-y-auto px-20 py-16 ${scroll?.animate ? 'motion-safe:animate-scan-return' : ''}`}
        aria-live="polite"
      >
        {children}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-col gap-8 whitespace-nowrap px-20 pb-12 pt-8">
          {actions}
        </div>
      )}
    </SafeAreaScreen>
  );
}
