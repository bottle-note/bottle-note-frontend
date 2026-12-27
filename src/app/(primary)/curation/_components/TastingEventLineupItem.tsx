import { Star, UserRound } from 'lucide-react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import type { TastingEventAlcohol } from '@/api/curation-v2/types';

const isText = (value?: string | null): value is string => Boolean(value);

interface TastingEventLineupItemProps {
  item: TastingEventAlcohol;
  order: number;
}

export function TastingEventLineupItem({
  item,
  order,
}: TastingEventLineupItemProps) {
  const { alcohol, stats, comment } = item;
  const details = [alcohol.abv && `도수 ${alcohol.abv}%`].filter(isText);
  const chips = [...(alcohol.selectedTags ?? [])].filter(isText);
  return (
    <AlcoholDetailItem
      variant="row"
      divided={false}
      alcohol={{
        alcoholId: alcohol.alcoholId ?? null,
        korName: alcohol.korName,
        engName: alcohol.engName ?? '',
        imageUrl: alcohol.imageUrl ?? null,
      }}
      imageBadge={
        <span className="flex size-20 items-center justify-center rounded-full bg-bg-neutral-solid text-10 font-bold text-fg-neutral-inverted">
          {order}
        </span>
      }
      footer={
        <>
          {chips.length > 0 && (
            <div className="mt-8 flex w-full flex-wrap gap-6">
              {chips.map((chip) => (
                <span
                  key={chip}
                  className="label-default px-8 py-4 text-11 font-medium"
                >
                  {chip}
                </span>
              ))}
            </div>
          )}

          {comment && (
            <p className="mt-20 text-13 font-medium leading-[1.8] text-fg-neutral-muted">
              {comment}
            </p>
          )}
        </>
      }
    >
      {details.length > 0 && (
        <p className="text-13 text-fg-neutral">{details.join(' · ')}</p>
      )}

      {typeof stats?.rating === 'number' && (
        <div className="flex items-center gap-4 text-fg-neutral-muted">
          <span className="text-12 font-medium">유저평균</span>
          <Star
            aria-hidden
            className="h-12 w-12 fill-current"
            strokeWidth={1.5}
          />
          <span className="text-12 font-semibold">
            {stats.rating.toFixed(1)}
          </span>
          <span className="ml-2 flex items-center text-11 font-medium">
            (
            <UserRound aria-hidden className="h-12 w-12" />
            {stats.totalRatingsCount ?? 0})
          </span>
        </div>
      )}
    </AlcoholDetailItem>
  );
}
