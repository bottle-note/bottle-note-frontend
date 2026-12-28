import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale/ko';
import { ROUTES } from '@/constants/routes';
import type { ReviewMyBottleItem } from '@/api/my-bottle/types';

function ReviewTitle({ name }: { name: string }) {
  const age = name.match(/ \d+년$/)?.[0];
  return (
    <h3 className="flex text-15 font-bold leading-[22px]">
      <span className="truncate">
        {age ? name.slice(0, -age.length) : name}
      </span>
      {age && <span className="shrink-0 whitespace-pre">{age}</span>}
    </h3>
  );
}

export function ReviewListItem({ data }: { data: ReviewMyBottleItem }) {
  const {
    baseMyBottleInfo,
    reviewId,
    reviewModifyAt,
    reviewContent,
    reviewTastingTags,
    isBestReview,
  } = data;
  const date = parseISO(reviewModifyAt);
  const details = [
    ...new Set(
      [baseMyBottleInfo.korCategoryName, ...reviewTastingTags].filter(Boolean),
    ),
  ];

  return (
    <article className="border-b border-stroke-neutral-subtle text-fg-neutral last:border-0">
      <Link
        href={ROUTES.REVIEW.DETAIL(reviewId)}
        prefetch={false}
        className="-mx-20 grid grid-cols-[46px_minmax(0,1fr)] gap-12 px-20 py-14 active:bg-bg-layer-default-pressed focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus-ring"
      >
        <div className="flex flex-col items-start">
          <time dateTime={reviewModifyAt} className="flex flex-col">
            <span className="sr-only">
              수정일 {format(date, 'yyyy년 M월 ')}
            </span>
            <span className="text-24 font-bold tabular-nums leading-[26px]">
              {format(date, 'dd')}
              <span className="sr-only">일 </span>
            </span>
            <span className="text-13 leading-[18px] text-fg-neutral-muted">
              {format(date, 'EEEE', { locale: ko })}
            </span>
          </time>
          {isBestReview && (
            <span className="mt-6 whitespace-nowrap rounded bg-bg-brand-subtle px-6 text-11 font-bold leading-[18px] text-fg-brand-strong">
              베스트
            </span>
          )}
        </div>
        <div>
          <ReviewTitle name={baseMyBottleInfo.alcoholKorName} />
          {reviewContent && (
            <p className="mb-4 mt-2 line-clamp-2 break-keep text-15 leading-[22px] text-fg-neutral [overflow-wrap:anywhere]">
              {reviewContent}
            </p>
          )}
          {details.length > 0 && (
            <p className="truncate text-13 leading-[18px] text-fg-neutral-muted">
              {details.join(' · ')}
            </p>
          )}
        </div>
      </Link>
    </article>
  );
}
