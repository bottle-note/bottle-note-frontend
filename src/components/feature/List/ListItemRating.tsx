'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import AlcoholDetailLink from '@/components/domain/alcohol/AlcoholDetailLink';
import AlcoholRatingInput from '@/components/domain/alcohol/AlcoholRatingInput';
import AlcoholPickButton from '@/components/domain/alcohol/AlcoholPickButton';
import { RateApi } from '@/api/rate/rate.api';
import type { RateAlcohol } from '@/api/rate/types';
import useModalStore from '@/store/modalStore';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import ItemImage from './_components/ItemImage';

interface Props {
  data: RateAlcohol;
}

const ListItemRating = ({ data }: Props) => {
  const {
    isPicked: initialIsPicked,
    alcoholId,
    korName,
    engName,
    korCategory,
    imageUrl,
  } = data;
  const { isLoggedIn } = useAuthSession();
  const [rate, setRate] = useState(0);
  const [isPicked, setIsPicked] = useState(initialIsPicked);
  const { handleLoginModal } = useModalStore();
  const rating = useMutation({
    scope: { id: `rate-${alcoholId}` },
    mutationFn: (value: number) =>
      RateApi.postRating({ alcoholId, rating: value }),
    onSuccess: (_, value) => setRate(value),
  });

  const handleRate = (value: number) => {
    if (!isLoggedIn) return handleLoginModal();
    rating.mutate(value);
  };

  return (
    <article className="relative border-b border-stroke-neutral-subtle py-12 pl-84">
      <div className="flex items-start gap-8">
        <AlcoholDetailLink
          alcoholId={alcoholId}
          variant="inline"
          className="min-w-0 flex-1"
          cover={
            <ItemImage
              src={imageUrl}
              alt=""
              className="absolute left-0 top-1/2 h-96 w-72 -translate-y-1/2 rounded-lg p-4"
              sizes="64px"
            />
          }
          footer={
            <div className="mt-4 space-y-4 text-13 text-fg-neutral-muted">
              <p className="truncate">{engName.toUpperCase()}</p>
              {korCategory && <p>{korCategory}</p>}
            </div>
          }
        >
          <h2 className="line-clamp-2 min-w-0 break-keep text-15 font-bold text-fg-neutral [overflow-wrap:anywhere]">
            {korName}
          </h2>
        </AlcoholDetailLink>
        <div className="-mt-12 shrink-0">
          <AlcoholPickButton
            touchTarget
            isPicked={isPicked}
            alcoholId={alcoholId}
            alcoholName={korName}
            size={22}
            tone={isPicked ? 'brand' : 'neutral'}
            handleUpdatePicked={() => setIsPicked((prev) => !prev)}
            onApiError={() => setIsPicked(initialIsPicked)}
            handleNotLogin={handleLoginModal}
          />
        </div>
      </div>
      <AlcoholRatingInput
        variant="list"
        label={`${korName} 내 별점`}
        value={rating.isPending ? rating.variables : rate}
        onChange={handleRate}
      />
      {rating.isError && (
        <p role="alert" className="text-12 text-fg-neutral-muted">
          별점을 저장하지 못했어요. 다시 선택해 주세요.
        </p>
      )}
    </article>
  );
};

export default ListItemRating;
