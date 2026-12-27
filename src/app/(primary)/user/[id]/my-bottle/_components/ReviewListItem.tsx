import { format } from 'date-fns';
import AlcoholTastingTags from '@/components/domain/alcohol/AlcoholTastingTags';
import Label from '@/components/ui/Display/Label';
import { LABEL_NAMES } from '@/constants/common';
import { ROUTES } from '@/constants/routes';
import type { ReviewMyBottleListResponse } from '@/types/MyBottle';
import MyBottleAlcoholItem from './MyBottleAlcoholItem';

interface Props {
  data: ReviewMyBottleListResponse['myBottleList'][number];
}

export const ReviewListItem = ({ data }: Props) => {
  const {
    baseMyBottleInfo,
    reviewId,
    reviewModifyAt,
    reviewContent,
    reviewTastingTags,
    isBestReview,
  } = data;

  return (
    <MyBottleAlcoholItem
      info={baseMyBottleInfo}
      path={ROUTES.REVIEW.DETAIL(reviewId)}
    >
      {isBestReview && (
        <Label
          name={LABEL_NAMES.BEST}
          styleClass="label-selected px-8 py-2 text-11 font-bold"
        />
      )}
      {reviewContent && (
        <p className="line-clamp-2 text-13 text-fg-neutral">{reviewContent}</p>
      )}
      <AlcoholTastingTags tags={reviewTastingTags} />
      <p className="text-11 text-fg-neutral-muted">
        {format(new Date(reviewModifyAt), 'yyyy.MM.dd')}
      </p>
    </MyBottleAlcoholItem>
  );
};
