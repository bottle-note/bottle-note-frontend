import Star from '@/components/ui/Display/Star';

interface Props {
  rating: number;
  count?: number;
  myRating?: number;
  secondary?: boolean;
}

export default function AlcoholRatingSummary({
  rating,
  count,
  myRating,
  secondary = false,
}: Props) {
  const hasRating = rating > 0 && count !== 0;

  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-4 text-13 tabular-nums text-fg-neutral-muted">
      {hasRating ? (
        <div className="inline-flex items-center gap-4 whitespace-nowrap text-12 text-fg-neutral-muted">
          {secondary ? (
            <>
              평균 <span>{rating.toFixed(1)}</span>
            </>
          ) : (
            <>
              <span className="sr-only">평균 별점</span>
              <Star
                rating={rating}
                size={14}
                textStyle="text-14 font-bold text-fg-neutral"
              />
            </>
          )}
          {count != null && (
            <span>
              <span className="sr-only">평가 수 </span>(
              {count.toLocaleString('ko-KR')})
            </span>
          )}
        </div>
      ) : (
        <span>아직 평가 없음</span>
      )}
      {myRating != null && myRating > 0 && (
        <span className="inline-flex items-center gap-4 whitespace-nowrap border-l border-stroke-neutral-subtle pl-8">
          내 별점{' '}
          <strong className="text-fg-brand">{myRating.toFixed(1)}</strong>
        </span>
      )}
    </div>
  );
}
