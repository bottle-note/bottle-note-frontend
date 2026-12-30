'use client';

import type { ReactNode } from 'react';
import SemanticIcon from '@/components/ui/Display/SemanticIcon';
import AutoMarqueeText from '@/components/ui/Display/AutoMarqueeText';
import { SubHeader } from './SubHeader';

interface Props {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      className="grid h-44 w-44 shrink-0 place-items-center text-fg-brand"
      onClick={onBack}
      aria-label="뒤로가기"
    >
      <SemanticIcon src="/icon/arrow-left-subcoral.svg" width={23} />
    </button>
  );
}

export function TitleHeader({ title, onBack, right }: Props) {
  return (
    <SubHeader>
      <SubHeader.Left>
        {onBack && (
          <div className="-mx-[10.5px] -my-[10.5px]">
            <BackButton onBack={onBack} />
          </div>
        )}
      </SubHeader.Left>
      <SubHeader.Center>{title}</SubHeader.Center>
      <SubHeader.Right>{right}</SubHeader.Right>
    </SubHeader>
  );
}

export function SearchHeader({
  onBack,
  children,
}: {
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <header className="flex items-center gap-4 pl-[9.5px] pr-20">
      <BackButton onBack={onBack} />
      <div className="min-w-0 flex-1">{children}</div>
    </header>
  );
}

export function FixedDetailHeader({ title, onBack, right }: Props) {
  return (
    <>
      <header className="fixed-content top-0 z-30 bg-bg-layer-default pt-safe-header text-fg-brand">
        <div className="-mt-[10.5px] grid h-[49.5px] grid-cols-[44px_minmax(0,1fr)_44px] items-start gap-8 border-b border-stroke-neutral-subtle px-[6.5px]">
          {onBack ? <BackButton onBack={onBack} /> : <span />}
          <div className="flex h-44 min-w-0 items-center justify-center">
            {title && (
              <AutoMarqueeText
                text={title}
                className="text-center text-16 font-bold text-fg-brand"
              />
            )}
          </div>
          {right}
        </div>
      </header>
      <div
        aria-hidden
        className="h-[calc(var(--header-height-with-safe)+39px)]"
      />
    </>
  );
}

export function ShareButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="공유하기"
      className="grid h-44 w-44 place-items-center text-fg-brand"
    >
      <SemanticIcon src="/icon/externallink-outlined-white.svg" width={23} />
    </button>
  );
}
