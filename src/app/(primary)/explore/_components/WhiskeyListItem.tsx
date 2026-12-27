import { memo } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import AlcoholRatingSummary from '@/components/domain/alcohol/AlcoholRatingSummary';
import AlcoholTastingTags from '@/components/domain/alcohol/AlcoholTastingTags';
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
      variant="row"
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
      <AlcoholTastingTags tags={content.alcoholsTastingTags ?? []} />
    </AlcoholDetailItem>
  );
};

export default memo(WhiskeyListItem);
