'use client';

import { useRouter } from 'next/navigation';
import { backOrHome } from '@/utils/headerBack';
import type { WhiskyPairingDetailItem } from '@/api/curation-v2/types';
import BaseImage from '@/components/ui/Display/BaseImage';
import { CONTENT_FULL_IMAGE_SIZES } from '@/constants/imageSizes';
import { CurationDetailHeader } from '@/app/(primary)/curation/_components/CurationDetailHeader';
import { TastingEventLineupItem } from '@/app/(primary)/curation/_components/TastingEventLineupItem';
import { WhiskyPairingFoodList } from '@/app/(primary)/curation/_components/WhiskyPairingFoodList';

interface WhiskyPairingDetailProps {
  pairing: WhiskyPairingDetailItem;
}

export function WhiskyPairingDetail({ pairing }: WhiskyPairingDetailProps) {
  const router = useRouter();
  const pairingFoods = pairing.payload.flatMap((item) => item.pairings);

  return (
    <div className="min-h-safe-screen bg-bg-layer-default pb-32 text-fg-neutral">
      <CurationDetailHeader
        title={pairing.name}
        onBack={() => backOrHome(router)}
        shareItem={pairing}
      />

      <section className="relative h-240 w-full overflow-hidden bg-bg-neutral-weak">
        <BaseImage
          src={pairing.coverImageUrl}
          alt=""
          fill
          priority
          sizes={CONTENT_FULL_IMAGE_SIZES}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-[#5F3826]/25" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/20 to-black/75" />
        <div className="absolute bottom-20 left-20 right-20 text-white">
          <span className="inline-flex rounded-full bg-bg-brand-solid px-10 py-4 text-10 font-bold text-fg-brand-contrast">
            페어링
          </span>
          <h1 className="mt-12 line-clamp-2 text-20 font-extrabold">
            {pairing.name}
          </h1>
          <p className="mt-8 text-13 font-light text-white/85">
            페어링 {pairingFoods.length}종 추천
          </p>
        </div>
      </section>

      <section className="px-20 py-20">
        <p className="whitespace-pre-line text-13 font-medium leading-[1.7] text-fg-neutral-muted">
          {pairing.description}
        </p>
      </section>

      {pairing.payload.length > 0 && (
        <section className="px-20 py-28">
          <h2 className="text-16 font-extrabold text-fg-neutral">
            페어링 라인업
          </h2>
          <div className="mt-16 space-y-28">
            {pairing.payload.map((item, index) => (
              <div
                key={
                  item.alcohol.alcoholId != null
                    ? `alcohol-${item.alcohol.alcoholId}`
                    : `manual-${item.alcohol.korName}-${index}`
                }
              >
                <TastingEventLineupItem item={item} order={index + 1} />
                <WhiskyPairingFoodList pairings={item.pairings} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
