import { useState } from 'react';
import Image from 'next/image';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import Star from '@/components/ui/Display/Star';
import AlcoholPickButton from '@/components/domain/alcohol/AlcoholPickButton';
import { Alcohol } from '@/api/alcohol/types';
import useModalStore from '@/store/modalStore';
import RatingCountIcon from 'public/icon/rating-count-black.svg';

interface Props {
  data: Alcohol & { hasReviewByMe?: boolean; isMyPage?: boolean };
}

const ListItem = ({ data }: Props) => {
  const { isPicked: initialIsPicked, alcoholId } = data;
  const { handleLoginModal } = useModalStore();
  const [isPicked, setIsPicked] = useState(initialIsPicked);

  return (
    <AlcoholDetailItem
      variant="row"
      alcohol={data}
      description={data.korCategory}
      action={
        <AlcoholPickButton
          touchTarget
          isPicked={isPicked}
          alcoholId={alcoholId}
          tone="brand"
          handleUpdatePicked={() => setIsPicked((prev) => !prev)}
          onApiError={() => setIsPicked(initialIsPicked)}
          handleNotLogin={handleLoginModal}
        />
      }
    >
      <div className="flex flex-wrap items-center gap-4">
        <Star rating={data.rating} />
        <span className="flex items-center text-12 text-fg-neutral-muted">
          (<Image src={RatingCountIcon} alt="평가 참여자 수" />
          {data.ratingCount ?? 0})
        </span>
      </div>
    </AlcoholDetailItem>
  );
};

export default ListItem;
