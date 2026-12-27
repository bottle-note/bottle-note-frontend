'use client';

import type { MouseEvent } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import ItemImage from '@/components/feature/List/_components/ItemImage';
import ItemInfo from '@/components/feature/List/_components/ItemInfo';
import ListItemLayout from '@/components/feature/List/ListItemLayout';
import Label from '@/components/ui/Display/Label';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';

interface Props {
  alcohol: {
    alcoholId: number;
    korName: string;
    engName: string;
    imageUrl: string | null;
  };
  variant: 'card' | 'row';
  description?: string | null;
  highlight?: string | null;
  /** 복귀 위치 저장 등 화면이 상세 이동을 직접 처리할 때만 사용한다. */
  onNavigate?: (alcoholId: number) => void;
}

export default function AlcoholDetailItem({
  alcohol,
  variant,
  description,
  highlight,
  onNavigate,
}: Props) {
  const { alcoholId, korName, engName, imageUrl } = alcohol;
  const card = variant === 'card';

  const navigate = (event: MouseEvent<HTMLAnchorElement>) => {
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

  const link = (
    <Link
      href={ROUTES.ALCOHOL.DETAIL(alcoholId)}
      prefetch={false}
      data-alcohol-id={alcoholId}
      onClick={navigate}
      className={cn(
        'flex w-full min-w-0 shrink-0 items-center gap-12 text-fg-neutral transition-colors active:bg-bg-layer-default-pressed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stroke-focus-ring',
        card ? 'rounded-xl' : 'py-8',
      )}
    >
      <ItemImage
        key={imageUrl}
        src={imageUrl ?? ''}
        alt=""
        className={cn(
          'overflow-hidden',
          card ? 'h-132 w-132 rounded-xl p-0' : 'rounded-lg',
        )}
        sizes={card ? '132px' : '73px'}
      />
      <div className="min-w-0 flex-1 space-y-8 break-keep [overflow-wrap:anywhere]">
        {card && highlight && (
          <Label
            name={highlight}
            styleClass="label-default px-8 py-4 text-13 font-bold"
          />
        )}
        <ItemInfo
          korName={korName}
          engName={engName}
          length={null}
          variant={variant}
        />
        {description && <p className="text-13">{description}</p>}
        {!card && highlight && (
          <p className="text-13 font-semibold text-fg-neutral-muted">
            {highlight}
          </p>
        )}
      </div>
      <ChevronRight
        aria-hidden
        size={20}
        className="shrink-0 text-fg-neutral-muted"
      />
    </Link>
  );

  return card ? (
    link
  ) : (
    <ListItemLayout className="shrink-0 py-0">{link}</ListItemLayout>
  );
}
