'use client';

import { useState } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import AlcoholPickButton from '@/components/domain/alcohol/AlcoholPickButton';
import AlcoholRatingSummary from '@/components/domain/alcohol/AlcoholRatingSummary';
import useModalStore from '@/store/modalStore';
import { trackGA4Event } from '@/utils/analytics/ga4';
import type { HomeSection } from '@/utils/analytics/types';
import type { Alcohol } from '@/api/alcohol/types';

interface Props {
  items: Alcohol[];
  section: HomeSection;
  /** 순위 숫자(01, 02…)를 보여줄지 여부 */
  ranked?: boolean;
}

export function HomeRankList({ items, section, ranked = false }: Props) {
  return (
    <ol className="px-20 sm:grid sm:grid-cols-2 sm:gap-x-32">
      {items.map((item, index) => (
        <HomeRankItem
          key={item.alcoholId}
          item={item}
          position={index + 1}
          section={section}
          ranked={ranked}
        />
      ))}
    </ol>
  );
}

interface ItemProps {
  item: Alcohol;
  position: number;
  section: HomeSection;
  ranked: boolean;
}

function HomeRankItem({ item, position, section, ranked }: ItemProps) {
  const { handleLoginModal } = useModalStore();
  const [isPicked, setIsPicked] = useState(item.isPicked);

  const handleSelect = () => {
    trackGA4Event('home_item_click', {
      section,
      item_id: String(item.alcoholId),
      position,
    });
  };

  return (
    <li className="flex min-w-0">
      <AlcoholDetailItem
        variant="row"
        alignGridTitles
        alcohol={item}
        onClick={handleSelect}
        imageBadge={
          ranked && (
            <span className="rounded bg-bg-layer-default px-4 text-15 font-bold text-fg-brand">
              {String(position).padStart(2, '0')}
            </span>
          )
        }
        action={
          <AlcoholPickButton
            touchTarget
            isPicked={isPicked}
            alcoholId={item.alcoholId}
            alcoholName={item.korName}
            tone={isPicked ? 'brand' : 'neutral'}
            size={20}
            source="home"
            handleUpdatePicked={() => setIsPicked((prev) => !prev)}
            onApiError={() => setIsPicked(item.isPicked)}
            handleNotLogin={handleLoginModal}
          />
        }
      >
        <AlcoholRatingSummary rating={item.rating} count={item.ratingCount} />
      </AlcoholDetailItem>
    </li>
  );
}
