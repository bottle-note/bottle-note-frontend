import { useState } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import AlcoholRatingSummary from '@/components/domain/alcohol/AlcoholRatingSummary';
import AlcoholPickButton from '@/components/domain/alcohol/AlcoholPickButton';
import { Alcohol } from '@/api/alcohol/types';
import useModalStore from '@/store/modalStore';

interface Props {
  data: Alcohol & { hasReviewByMe?: boolean; isMyPage?: boolean };
}

const ListItem = ({ data }: Props) => {
  const { isPicked: initialIsPicked, alcoholId } = data;
  const { handleLoginModal } = useModalStore();
  const [isPicked, setIsPicked] = useState(initialIsPicked);

  return (
    <AlcoholDetailItem
      variant="compact"
      alcohol={data}
      description={data.korCategory}
      action={
        <AlcoholPickButton
          touchTarget
          size={22}
          isPicked={isPicked}
          alcoholId={alcoholId}
          tone={isPicked ? 'brand' : 'neutral'}
          handleUpdatePicked={() => setIsPicked((prev) => !prev)}
          onApiError={() => setIsPicked(initialIsPicked)}
          handleNotLogin={handleLoginModal}
        />
      }
    >
      <AlcoholRatingSummary rating={data.rating} count={data.ratingCount} />
    </AlcoholDetailItem>
  );
};

export default ListItem;
