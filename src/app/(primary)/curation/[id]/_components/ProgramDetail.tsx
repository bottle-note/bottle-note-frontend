'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { backOrHome } from '@/utils/headerBack';
import type { ProgramDetailItem } from '@/api/curation-v2/types';
import BaseImage from '@/components/ui/Display/BaseImage';
import { CONTENT_FULL_IMAGE_SIZES } from '@/constants/imageSizes';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from '@/components/ui/Display/carousel';
import {
  STICKY_BOTTOM_CTA_PADDING_CLASS,
  StickyBottomCta,
} from '@/components/ui/Layout/StickyBottomCta';
import { CurationDetailHeader } from '@/app/(primary)/curation/_components/CurationDetailHeader';
import { ProgramEventInfoCard } from '@/app/(primary)/curation/_components/ProgramEventInfoCard';
import { ProgramScheduleItem } from '@/app/(primary)/curation/_components/ProgramScheduleItem';
import { getProgramSummary } from '@/app/(primary)/curation/_utils/parseProgramPayload';

interface ProgramDetailProps {
  program: ProgramDetailItem;
}

export function ProgramDetail({ program }: ProgramDetailProps) {
  const router = useRouter();
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [currentSlide, setCurrentSlide] = useState(0);
  const { payload } = program;
  const { dateLabel, entryFeeLabel, tagLabels } = getProgramSummary(payload);
  const imageUrls = program.imageUrls.filter(
    (url) => url !== program.coverImageUrl,
  );
  const registrationUrl = payload.registrationUrl?.trim();
  const officialUrl = payload.officialUrl?.trim();
  const programs = payload.programs ?? [];

  useEffect(() => {
    if (!carouselApi) {
      return;
    }

    const handleSelect = () => {
      setCurrentSlide(carouselApi.selectedScrollSnap());
    };

    handleSelect();
    carouselApi.on('select', handleSelect);

    return () => {
      carouselApi.off('select', handleSelect);
    };
  }, [carouselApi]);

  return (
    <div
      className={`min-h-safe-screen bg-bg-layer-default text-fg-neutral ${
        registrationUrl ? STICKY_BOTTOM_CTA_PADDING_CLASS : 'pb-32'
      }`}
    >
      <CurationDetailHeader
        title={program.name}
        onBack={() => backOrHome(router)}
        shareItem={program}
      />

      <section className="relative h-240 w-full overflow-hidden bg-bg-neutral-weak">
        <BaseImage
          src={program.coverImageUrl}
          alt=""
          fill
          priority
          sizes={CONTENT_FULL_IMAGE_SIZES}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/20 to-black/75" />
        <div className="absolute bottom-20 left-20 right-20 text-white">
          <span className="inline-flex rounded-full bg-white/70 px-10 py-4 text-10 font-bold text-palette-static-black backdrop-blur-sm">
            프로그램
          </span>
          <h1 className="mt-12 line-clamp-2 text-20 font-extrabold">
            {program.name}
          </h1>
          <p className="mt-8 line-clamp-1 text-13 font-light">
            {dateLabel} · {payload.placeName} · {entryFeeLabel}
          </p>
        </div>
      </section>

      <section className="px-20 py-20">
        <ProgramEventInfoCard payload={payload} />
      </section>

      <section className="px-20">
        <p className="whitespace-pre-line text-13 font-medium leading-[1.7] text-fg-neutral">
          {program.description}
        </p>
        {officialUrl && (
          <a
            href={officialUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-20 flex w-full items-center justify-between py-8 text-14 font-bold text-fg-brand"
          >
            <span className="flex items-center gap-8">
              <ExternalLink size={16} aria-hidden />
              참조 링크
            </span>
            <ChevronRight size={16} aria-hidden />
          </a>
        )}
      </section>

      {tagLabels.length > 0 && (
        <section className="px-20 pt-24">
          <h2 className="text-16 font-extrabold text-fg-neutral">행사 태그</h2>
          <div className="mt-12 flex flex-wrap gap-6">
            {tagLabels.map((tag) => (
              <span
                key={tag}
                className="label-default px-8 py-4 text-11 font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
        </section>
      )}

      {imageUrls.length > 0 && (
        <section className="mt-24 w-full">
          <Carousel
            setApi={setCarouselApi}
            opts={{ align: 'start', loop: imageUrls.length > 1 }}
            className="w-full bg-bg-neutral-weak"
          >
            <CarouselContent className="!ml-0">
              {imageUrls.map((url, index) => (
                <CarouselItem key={url} className="!pl-0">
                  <div className="relative h-240 w-full overflow-hidden bg-bg-neutral-weak">
                    <BaseImage
                      src={url}
                      alt=""
                      fill
                      sizes={CONTENT_FULL_IMAGE_SIZES}
                      className="object-cover"
                      priority={index === 0}
                    />
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>

            {imageUrls.length > 1 && (
              <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 gap-6">
                {imageUrls.map((url, index) => (
                  <span
                    key={url}
                    className={`h-6 w-6 rounded-full ${
                      currentSlide === index ? 'bg-white' : 'bg-white/50'
                    }`}
                  />
                ))}
              </div>
            )}
          </Carousel>
        </section>
      )}

      {programs.length > 0 && (
        <section className="px-20 py-28">
          <h2 className="text-16 font-extrabold text-fg-neutral">
            프로그램 및 이벤트 라인업
          </h2>
          <div className="mt-16 space-y-16">
            {programs.map((item, index) => (
              <ProgramScheduleItem
                key={`${item.name}-${index}`}
                program={item}
              />
            ))}
          </div>
        </section>
      )}

      {registrationUrl && (
        <StickyBottomCta label="행사 참가 신청" href={registrationUrl} />
      )}
    </div>
  );
}
