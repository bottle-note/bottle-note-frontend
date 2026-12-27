import { memo } from 'react';
import { Star as StarIcon, UserRound } from 'lucide-react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import { LABEL_NAMES } from '@/constants/common';
import { ExploreAlcohol } from '@/types/Explore';
import Star from '@/components/ui/Display/Star';
import Label from '@/components/ui/Display/Label';

interface Props {
  content: ExploreAlcohol;
  priority?: boolean;
  onClick?: () => void;
}

const WhiskeyListItem = ({ content, priority = false, onClick }: Props) => {
  const abv =
    typeof content.abv === 'string'
      ? content.abv.replace(/(?:\s*%\s*)+$/, '')
      : content.abv;
  const tastingTags = [...new Set(content.alcoholsTastingTags ?? [])];

  return (
    <AlcoholDetailItem
      variant="row"
      alcohol={{ ...content, imageUrl: content.alcoholUrlImg }}
      priority={priority}
      onClick={onClick}
      description={`도수 ${abv}% · ${content.korCategory}`}
    >
      {/* 별점 */}
      <div className="flex flex-wrap items-center gap-4">
        <Label
          name={LABEL_NAMES.MY_RATING}
          styleClass="label-default text-12 px-8 py-1 rounded-[2px] flex items-end"
          position="after"
          icon={
            <div className="pt-2">
              <Star
                rating={content.myRating}
                size={11}
                textStyle="text-12 font-semibold ml-1"
              />
            </div>
          }
        />
        <div className="flex items-center gap-2 text-12 font-semibold text-fg-neutral-muted">
          <StarIcon
            aria-hidden
            className="h-12 w-12 fill-current"
            strokeWidth={1.5}
          />
          <span>{content.rating === 0 ? '-' : content.rating.toFixed(1)}</span>
          <span className="ml-2 flex items-center">
            (
            <UserRound aria-hidden className="h-12 w-12" />
            {content.totalRatingsCount})
          </span>
        </div>
      </div>

      {tastingTags.length > 0 && (
        <div className="flex w-full min-w-0 gap-x-4 overflow-x-auto scrollbar-hide">
          {tastingTags.map((tag) => (
            <Label
              key={tag}
              name={tag}
              styleClass="label-default px-8 py-4 text-11"
              baseStyle="inline-flex shrink-0 items-center overflow-hidden"
            />
          ))}
        </div>
      )}
    </AlcoholDetailItem>
  );
};

export default memo(WhiskeyListItem);
