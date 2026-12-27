import { type ReactNode, type RefObject, useLayoutEffect } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import SafeAreaScreen from '@/components/ui/Layout/SafeAreaScreen';

export interface ResultScroll {
  ref: RefObject<HTMLDivElement>;
  initialTop?: number;
  animate: boolean;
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
  const { ref, initialTop } = scroll ?? {};
  useLayoutEffect(() => {
    if (ref?.current && initialTop !== undefined)
      ref.current.scrollTop = initialTop;
  }, [ref, initialTop]);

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
        className={`flex min-h-0 flex-1 flex-col overflow-y-auto px-20 py-16 ${scroll?.animate ? 'motion-safe:animate-scan-return' : ''}`}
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
