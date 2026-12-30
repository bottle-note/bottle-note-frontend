import { memo } from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/constants/routes';
import { navigateWithMotion } from '@/lib/motion/routeMotion';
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
  const router = useRouter();
  const openDetail = (id: number) => {
    const href = ROUTES.ALCOHOL.DETAIL(id);
    navigateWithMotion('push', href, () => router.push(href));
  };

  return (
    <AlcoholDetailItem
      variant="compact"
      alcohol={{ ...content, imageUrl: content.alcoholUrlImg }}
      priority={priority}
      onClick={onClick}
      onNavigate={openDetail}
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
