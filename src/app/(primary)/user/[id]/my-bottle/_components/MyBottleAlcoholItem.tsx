import type { ReactNode } from 'react';
import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import type { BaseMyBottleInfo } from '@/types/MyBottle';

interface Props {
  info: BaseMyBottleInfo;
  path?: string;
  action?: ReactNode;
  children: ReactNode;
}

export default function MyBottleAlcoholItem({
  info,
  path,
  action,
  children,
}: Props) {
  return (
    <AlcoholDetailItem
      variant="row"
      alcohol={{
        alcoholId: info.alcoholId,
        path,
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
