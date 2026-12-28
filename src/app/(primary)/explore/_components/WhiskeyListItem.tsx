import { memo } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import AlcoholRatingSummary from '@/components/domain/alcohol/AlcoholRatingSummary';
import { formatAlcoholDescription } from '@/components/domain/alcohol/formatAlcoholDescription';
import type { ExploreAlcohol } from '@/types/Explore';

interface Props {
  content: ExploreAlcohol;
  priority?: boolean;
  onClick?: () => void;
}

const WhiskeyListItem = ({ content, priority = false, onClick }: Props) => {
  return (
    <AlcoholDetailItem
      variant="compact"
      alcohol={{ ...content, imageUrl: content.alcoholUrlImg }}
      priority={priority}
      onClick={onClick}
      description={formatAlcoholDescription(content.korCategory, content.abv)}
    >
      <AlcoholRatingSummary
        rating={content.rating}
        count={content.totalRatingsCount}
        myRating={content.myRating}
      />
    </AlcoholDetailItem>
  );
};

export default memo(WhiskeyListItem);
