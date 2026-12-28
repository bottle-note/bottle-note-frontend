import { RatingMyBottleListResponse } from '@/types/MyBottle';
import Star from '@/components/ui/Display/Star';
import AlcoholRatingSummary from '@/components/domain/alcohol/AlcoholRatingSummary';
import MyBottleAlcoholItem from './MyBottleAlcoholItem';

interface Props {
  data: RatingMyBottleListResponse['myBottleList'][number];
  isMyPage: boolean;
}

export const RatingsListItem = ({ data, isMyPage }: Props) => {
  const {
    baseMyBottleInfo,
    myRatingPoint,
    averageRatingCount,
    averageRatingPoint,
  } = data;

  return (
    <MyBottleAlcoholItem info={baseMyBottleInfo}>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 max-[359px]:gap-x-4">
        {myRatingPoint > 0 && (
          <div className="flex items-center gap-4 text-13 text-fg-neutral-muted">
            {isMyPage && <span>내 별점</span>}
            <Star
              rating={myRatingPoint}
              size={14}
              textStyle="text-13 font-bold text-fg-brand"
            />
          </div>
        )}
        <AlcoholRatingSummary
          rating={averageRatingPoint}
          count={averageRatingCount}
          secondary={myRatingPoint > 0}
        />
      </div>
    </MyBottleAlcoholItem>
  );
};
