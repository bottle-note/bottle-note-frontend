'use client';

import type { MouseEvent, ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';

interface Props {
  alcoholId: number | null;
  href?: string;
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'inline' | 'tile';
  cover?: ReactNode;
  footer?: ReactNode;
  onClick?: () => void;
  /** 복귀 위치 저장 등 화면이 상세 이동을 직접 처리할 때만 사용한다. */
  onNavigate?: (alcoholId: number) => void;
}

export default function AlcoholDetailLink({
  alcoholId,
  href,
  children,
  className,
  variant = 'default',
  cover,
  footer,
  onClick,
  onNavigate,
}: Props) {
  const content = (
    <>
      {cover}
      <div
        className={cn(
          'flex min-w-0 items-center gap-12',
          variant === 'inline' && 'gap-4',
          variant === 'tile' && 'items-start gap-4 px-8 py-8',
          variant === 'default' && !footer && 'h-full',
        )}
      >
        {children}
        {alcoholId != null && (
          <ChevronRight
            aria-hidden
            size={variant === 'default' ? 20 : 16}
            className={cn('shrink-0', variant === 'tile' && 'mt-1')}
          />
        )}
      </div>
      {footer}
    </>
  );

  // 수동으로 입력한 시음회 주류는 연결할 상세 페이지가 없다.
  if (alcoholId == null) return <div className={className}>{content}</div>;

  const navigate = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    // 새 탭이나 창을 열 때는 현재 화면의 복귀 상태를 바꾸지 않는다.
    if (
      !onNavigate ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    onNavigate(alcoholId);
  };

  return (
    <Link
      href={href ?? ROUTES.ALCOHOL.DETAIL(alcoholId)}
      prefetch={false}
      data-alcohol-id={alcoholId}
      onClick={navigate}
      className={cn(
        'block min-w-0 text-fg-neutral-muted transition-colors active:bg-bg-layer-default-pressed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stroke-focus-ring',
        className,
      )}
    >
      {content}
    </Link>
  );
}
