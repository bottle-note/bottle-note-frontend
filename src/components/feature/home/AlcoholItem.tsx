import type { Alcohol } from '@/api/alcohol/types';
import AlcoholDetailLink from '@/components/domain/alcohol/AlcoholDetailLink';
import ItemImage from '@/components/feature/List/_components/ItemImage';
import Star from '@/components/ui/Display/Star';

export default function AlcoholItem({ data }: { data: Alcohol }) {
  return (
    <AlcoholDetailLink
      alcoholId={data.alcoholId}
      href={data.path}
      variant="tile"
      className="w-145 overflow-hidden rounded-lg bg-bg-layer-basement"
      cover={
        <ItemImage
          src={data.imageUrl}
          alt=""
          sizes="125px"
          className="h-145 w-145 p-10"
        />
      }
      footer={
        <div className="flex items-end justify-between gap-4 px-8 pb-10 text-fg-brand">
          <Star rating={data.rating} size={15} align="end" />
          <p className="min-w-0 truncate text-11 font-bold leading-none tracking-tight">
            {(data.engCategory || '').toUpperCase()}
          </p>
        </div>
      }
    >
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 h-38 leading-19 whitespace-normal break-words text-13 font-extrabold text-fg-neutral">
          {data.korName}
        </p>
      </div>
    </AlcoholDetailLink>
  );
}
