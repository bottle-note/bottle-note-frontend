import { format, parseISO } from 'date-fns';
import type { ReviewMyBottleItem } from '@/api/my-bottle/types';
import { ReviewListItem } from './ReviewListItem';

function groupByMonth(reviews: ReviewMyBottleItem[]) {
  const groups = new Map<string, ReviewMyBottleItem[]>();
  for (const review of reviews) {
    const month = format(parseISO(review.reviewModifyAt), 'yyyy-MM');
    const group = groups.get(month);
    if (group) group.push(review);
    else groups.set(month, [review]);
  }
  return groups;
}

export function ReviewList({ reviews }: { reviews: ReviewMyBottleItem[] }) {
  return (
    <>
      {Array.from(groupByMonth(reviews), ([month, items]) => (
        <section key={month}>
          <h2 className="sticky top-[var(--safe-area-top)] z-10 flex items-baseline gap-6 border-b border-stroke-neutral-contrast bg-bg-layer-default pb-6 pt-18 text-17 font-bold text-fg-neutral">
            {Number(month.slice(5))}월
            <span className="text-13 font-medium text-fg-neutral-muted">
              {month.slice(0, 4)}
            </span>
          </h2>
          {items.map((item) => (
            <ReviewListItem key={item.reviewId} data={item} />
          ))}
        </section>
      ))}
    </>
  );
}
