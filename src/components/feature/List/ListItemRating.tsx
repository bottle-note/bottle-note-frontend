'use client';

import { useState } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import { RateApi } from '@/api/rate/rate.api';
import { RateAlcohol } from '@/api/rate/types';
import AlcoholPickButton from '@/components/domain/alcohol/AlcoholPickButton';
import useModalStore from '@/store/modalStore';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import StarRating from '@/components/ui/Form/StarRating';

interface Props {
  data: RateAlcohol;
}

const ListItemRating = ({ data }: Props) => {
  const { isPicked: initialIsPicked, alcoholId } = data;
  const { isLoggedIn } = useAuthSession();
  const [rate, setRate] = useState(0);
  const [isPicked, setIsPicked] = useState(initialIsPicked);
  const { handleLoginModal } = useModalStore();

  const handleRate = async (selectedRate: number) => {
    if (!isLoggedIn) return handleLoginModal();
    setRate(selectedRate);
    await RateApi.postRating({
      alcoholId,
      rating: selectedRate,
    });
  };

  return (
    <div className="border-b border-stroke-neutral-subtle">
      <AlcoholDetailItem
        variant="row"
        alcohol={data}
        description={data.korCategory}
        divided={false}
      />
      <div className="flex items-center justify-between pb-8">
        <StarRating
          rate={rate}
          handleRate={handleRate}
          outerHeightSize={44}
          outerWidthSize={40}
        />
        <AlcoholPickButton
          touchTarget
          isPicked={isPicked}
          alcoholId={alcoholId}
          tone="brand"
          handleUpdatePicked={() => setIsPicked((prev) => !prev)}
          onApiError={() => setIsPicked(initialIsPicked)}
          handleNotLogin={handleLoginModal}
        />
      </div>
    </div>
  );
};

export default ListItemRating;
