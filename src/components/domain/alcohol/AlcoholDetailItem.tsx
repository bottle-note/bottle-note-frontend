'use client';

import type { ReactNode } from 'react';
import ItemImage from '@/components/feature/List/_components/ItemImage';
import ItemInfo from '@/components/feature/List/_components/ItemInfo';
import ListItemLayout from '@/components/feature/List/ListItemLayout';
import Label from '@/components/ui/Display/Label';
import { cn } from '@/lib/utils';
import AlcoholDetailLink from './AlcoholDetailLink';

interface Props {
  alcohol: {
    alcoholId: number | null;
    korName: string;
    engName: string;
    imageUrl: string | null;
    path?: string;
  };
  variant: 'card' | 'row' | 'compact';
  description?: ReactNode;
  alignGridTitles?: boolean;
  highlight?: string | null;
  priority?: boolean;
  imageBadge?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** 찜처럼 링크와 독립적으로 동작하는 버튼만 여기에 둔다. */
  action?: ReactNode;
  divided?: boolean;
  onClick?: () => void;
  onNavigate?: (alcoholId: number) => void;
}

export default function AlcoholDetailItem({
  alcohol,
  variant,
  description,
  alignGridTitles,
  highlight,
  priority,
  imageBadge,
  children,
  footer,
  action,
  divided = true,
  onClick,
  onNavigate,
}: Props) {
  const { alcoholId, korName, engName, imageUrl, path } = alcohol;
  const card = variant === 'card';
  const compact = variant === 'compact';
  const link = (
    <AlcoholDetailLink
      alcoholId={alcoholId}
      href={path}
      footer={footer}
      onClick={onClick}
      onNavigate={onNavigate}
      className={cn(
        'min-w-0',
        action ? 'flex-1' : 'w-full shrink-0',
        card ? 'rounded-xl' : footer ? 'py-12' : 'py-8',
        compact && 'py-10',
        alignGridTitles && 'sm:self-stretch',
      )}
    >
      <div className="relative shrink-0">
        <ItemImage
          key={imageUrl}
          src={imageUrl ?? ''}
          alt=""
          priority={priority}
          className={cn(
            'overflow-hidden',
            card ? 'h-132 w-132 rounded-xl p-0' : 'rounded-lg',
            compact && 'h-72 w-64 p-0 max-[359px]:w-48',
          )}
          sizes={
            card ? '132px' : compact ? '(max-width: 359px) 48px, 64px' : '73px'
          }
        />
        {imageBadge && (
          <div className="absolute left-0 top-0">{imageBadge}</div>
        )}
      </div>
      <div
        className={cn(
          'min-w-0 flex-1 space-y-8 break-keep text-fg-neutral [overflow-wrap:anywhere]',
          compact && 'space-y-5',
          alignGridTitles && 'sm:self-start',
        )}
      >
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
          clampEnglish={Boolean(action) && !card}
          variant={variant}
        />
        {description && (
          <p
            className={cn(
              'text-13 text-fg-neutral-muted',
              compact && 'truncate leading-[18px]',
            )}
          >
            {description}
          </p>
        )}
        {children}
        {!card && highlight && (
          <p className="text-13 font-semibold text-fg-neutral-muted">
            {highlight}
          </p>
        )}
      </div>
    </AlcoholDetailLink>
  );

  if (card && !action) return link;
  return (
    <ListItemLayout
      className={cn('shrink-0 gap-8 py-0', (!divided || card) && 'border-b-0')}
    >
      {link}
      {action && (
        <div className="flex min-w-44 shrink-0 flex-col items-center justify-center">
          {action}
        </div>
      )}
    </ListItemLayout>
  );
}
