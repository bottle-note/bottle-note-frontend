import type { ReactNode } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import Label from '@/components/ui/Display/Label';
import { LABEL_NAMES } from '@/constants/common';
import type { BaseMyBottleInfo } from '@/types/MyBottle';

interface Props {
  info: BaseMyBottleInfo;
  action?: ReactNode;
  children: ReactNode;
}

export default function MyBottleAlcoholItem({ info, action, children }: Props) {
  return (
    <AlcoholDetailItem
      variant="row"
      alcohol={{
        alcoholId: info.alcoholId,
        imageUrl: info.imageUrl,
        korName: info.alcoholKorName,
        engName: info.alcoholEngName,
      }}
      description={
        <span className="flex flex-wrap items-center gap-4">
          {info.korCategoryName}
          {info.isHot && (
            <Label
              name={LABEL_NAMES.HOT_5}
              styleClass="label-selected px-6 py-2 text-10 font-bold"
            />
          )}
        </span>
      }
      action={action}
    >
      {children}
    </AlcoholDetailItem>
  );
}
