import type { ReactNode } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import type { BaseMyBottleInfo } from '@/types/MyBottle';

interface Props {
  info: BaseMyBottleInfo;
  action?: ReactNode;
  children: ReactNode;
}

export default function MyBottleAlcoholItem({ info, action, children }: Props) {
  return (
    <AlcoholDetailItem
      variant="compact"
      alcohol={{
        alcoholId: info.alcoholId,
        imageUrl: info.imageUrl,
        korName: info.alcoholKorName,
        engName: info.alcoholEngName,
      }}
      description={info.korCategoryName}
      action={action}
    >
      {children}
    </AlcoholDetailItem>
  );
}
