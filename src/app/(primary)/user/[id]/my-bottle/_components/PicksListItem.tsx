import { useState } from 'react';
import AlcoholPickButton from '@/components/domain/alcohol/AlcoholPickButton';
import { ItemStats } from '@/components/feature/List/_components/ItemStats';
import useModalStore from '@/store/modalStore';
import { PickMyBottleListResponse } from '@/types/MyBottle';
import MyBottleAlcoholItem from './MyBottleAlcoholItem';

interface Props {
  data: PickMyBottleListResponse['myBottleList'][number];
  isMyPage?: boolean;
}

export const PicksListItem = ({ data, isMyPage }: Props) => {
  const { baseMyBottleInfo, isPicked: initialIsPicked, totalPicksCount } = data;

  const [isPicked, setIsPicked] = useState(initialIsPicked);
  const { handleLoginModal } = useModalStore();

  return (
    <MyBottleAlcoholItem
      info={baseMyBottleInfo}
      action={
        <div className="relative">
          {!isMyPage && initialIsPicked && (
            <p className="absolute inset-x-0 bottom-full text-center text-10 font-bold text-fg-neutral-muted">
              통했찜
            </p>
          )}
          <AlcoholPickButton
            touchTarget
            isPicked={isPicked}
            alcoholId={baseMyBottleInfo.alcoholId}
            handleUpdatePicked={
              isMyPage ? () => setIsPicked((prev) => !prev) : undefined
            }
            onApiError={() => setIsPicked(initialIsPicked)}
            size={25}
            tone="brand"
            handleNotLogin={handleLoginModal}
          />
        </div>
      }
    >
      <div className="flex">
        <ItemStats
          iconSrc="/icon/pick-filled-black.svg"
          pointContent="찜"
          countContent={totalPicksCount.toString()}
        />
      </div>
    </MyBottleAlcoholItem>
  );
};
