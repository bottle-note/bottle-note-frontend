import { RatingMyBottleListResponse } from '@/types/MyBottle';
import Star from '@/components/ui/Display/Star';
import { ItemStats } from '@/components/feature/List/_components/ItemStats';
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
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex items-center gap-4">
          {isMyPage && (
            <p className="text-10 font-bold text-fg-neutral-muted">내 별점</p>
          )}
          <Star
            rating={myRatingPoint}
            size={14}
            textStyle="text-13 text-fg-brand-primary font-bold"
          />
        </div>
        <ItemStats
          iconSrc="/icon/star-filled-black.svg"
          pointContent={averageRatingPoint.toFixed(1)}
          countContent={averageRatingCount.toString()}
        />
      </div>
    </MyBottleAlcoholItem>
  );
};
