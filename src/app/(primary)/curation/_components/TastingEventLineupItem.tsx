import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import AlcoholRatingSummary from '@/components/domain/alcohol/AlcoholRatingSummary';
import AlcoholTastingTags from '@/components/domain/alcohol/AlcoholTastingTags';
import { formatAlcoholDescription } from '@/components/domain/alcohol/formatAlcoholDescription';
import type { TastingEventAlcohol } from '@/api/curation-v2/types';

interface TastingEventLineupItemProps {
  item: TastingEventAlcohol;
  order: number;
}

export function TastingEventLineupItem({
  item,
  order,
}: TastingEventLineupItemProps) {
  const { alcohol, stats, comment } = item;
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
      description={formatAlcoholDescription(alcohol.korCategory, alcohol.abv)}
      footer={
        <>
          <AlcoholTastingTags tags={alcohol.selectedTags ?? []} wrap />
          {comment && (
            <p className="mt-12 text-13 font-medium leading-[1.8] text-fg-neutral-muted">
              {comment}
            </p>
          )}
        </>
      }
    >
      {typeof stats?.rating === 'number' && (
        <AlcoholRatingSummary
          rating={stats.rating}
          count={stats.totalRatingsCount}
        />
      )}
    </AlcoholDetailItem>
  );
}
