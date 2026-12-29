'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BadgeCheck } from 'lucide-react';
import { backOrHome } from '@/utils/headerBack';
import { CURATION_V2_SPEC_CODES } from '@/api/curation-v2/constants';
import type {
  CurationV2DetailItem,
  ProgramDetailItem,
  RecommendedWhiskyDetailItem,
  TastingEventDetailItem,
  WhiskyPairingDetailItem,
} from '@/api/curation-v2/types';
import BaseImage from '@/components/ui/Display/BaseImage';
import { CONTENT_FULL_IMAGE_SIZES } from '@/constants/imageSizes';
import {
  STICKY_BOTTOM_CTA_PADDING_CLASS,
  StickyBottomCta,
} from '@/components/ui/Layout/StickyBottomCta';
import { useLoginGateTracking } from '@/components/feature/auth/useLoginGateTracking';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import { useLoginBridge } from '@/hooks/useLoginBridge';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from '@/components/ui/Display/carousel';
import ErrorFallback from '@/components/ui/Display/ErrorFallback';
import List from '@/components/feature/List/List';
import { useCurationDetailQuery } from '@/queries/useCurationDetailQuery';
import { isBeforeToday } from '@/utils/formatDate';
import { TastingEventInfoCard } from '@/app/(primary)/curation/_components/TastingEventInfoCard';
import { TastingEventLineupItem } from '@/app/(primary)/curation/_components/TastingEventLineupItem';
import { CurationDetailHeader } from '@/app/(primary)/curation/_components/CurationDetailHeader';
import { parseTastingEventPayload } from '@/app/(primary)/curation/_utils/parseTastingEventPayload';
import { ProgramDetail } from './ProgramDetail';
import { WhiskyPairingDetail } from './WhiskyPairingDetail';

const TASTING_EVENT_PERMISSION_NOTICE =
  '보틀노트의 모든 시음회는 호스트의 허가를 받아 게시됩니다.';

function TastingEventDetail({ event }: { event: TastingEventDetailItem }) {
  const router = useRouter();
  const { isLoggedIn, isLoading: isAuthLoading } = useAuthSession();
  const { bridgeToLogin } = useLoginBridge();
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [currentSlide, setCurrentSlide] = useState(0);
  const { payload } = event;
  const tastingEvent = parseTastingEventPayload(payload);
  const imageUrls = event.imageUrls.filter(
    (url) => url !== event.coverImageUrl,
  );
  const alcohols = payload.alcohols ?? [];
  const applicationLink = payload.applicationLink.trim();
  const isEventPast = isBeforeToday(payload.eventDate);
  const shouldShowCta = Boolean(applicationLink);
  const canApply = shouldShowCta && payload.isRecruiting && !isEventPast;
  const shouldShowGuestLoginCta = canApply && !isAuthLoading && !isLoggedIn;
  const { ref: guestLoginCtaRef, trackClick: trackGuestLoginClick } =
    useLoginGateTracking('curation_detail', {
      enabled: shouldShowGuestLoginCta,
    });
  const shouldShowApplicationCta = canApply && isLoggedIn;
  const shouldShowClosedCta = shouldShowCta && !canApply;
  const summaryItems = [
    tastingEvent.eventDateLabel,
    tastingEvent.placeLabel,
    tastingEvent.capacityLabel,
  ].filter(Boolean);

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
        shouldShowCta ? STICKY_BOTTOM_CTA_PADDING_CLASS : 'pb-32'
      }`}
    >
      <CurationDetailHeader
        title={event.name}
        onBack={() => backOrHome(router)}
        shareItem={event}
      />

      {/* 상단 */}
      <section className="relative h-240 w-full overflow-hidden bg-bg-neutral-weak">
        <BaseImage
          src={event.coverImageUrl}
          alt=""
          fill
          priority
          sizes={CONTENT_FULL_IMAGE_SIZES}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/10 to-black/70" />
        <div className="absolute bottom-20 left-20 right-20">
          <span className="inline-flex rounded-full bg-white/70 px-10 py-4 text-10 font-bold text-palette-static-black backdrop-blur-sm">
            시음회
          </span>
          <h1 className="mt-12 line-clamp-2 text-20 font-extrabold text-white">
            {event.name}
          </h1>
          <p className="mt-8 line-clamp-1 text-13 font-light text-white">
            {summaryItems.join(' · ')}
          </p>
        </div>
      </section>

      {/* 시음회 정보 카드 */}
      <section className="px-20 py-20">
        <TastingEventInfoCard
          payload={payload}
          showMapCta
          textBehavior="wrap"
          className="bg-bg-neutral-weak"
        />
        <div className="mt-12 flex items-center gap-8 rounded-xl bg-bg-brand-weak px-12 py-10">
          <BadgeCheck
            aria-hidden
            className="h-16 w-16 shrink-0 text-fg-brand"
          />
          <p className="text-12 font-medium text-fg-neutral-muted">
            {TASTING_EVENT_PERMISSION_NOTICE}
          </p>
        </div>
      </section>

      {/* 시음회 설명 */}
      <section className="px-20">
        <p className="whitespace-pre-line text-13 font-medium text-fg-neutral">
          {event.description}
        </p>
      </section>

      {/* 이미지 캐러셀 */}
      {imageUrls.length > 0 && (
        <section className="mt-20 w-full">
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

      {/* 시음회 라인업 */}
      {alcohols.length > 0 && (
        <section className="px-20 py-24">
          <h2 className="text-16 font-extrabold text-fg-neutral">
            시음회 라인업
          </h2>
          <List>
            <List.Section className="mt-16 divide-y divide-stroke-neutral-basement border-t border-stroke-neutral-basement">
              {alcohols.map((item, index) => (
                <TastingEventLineupItem
                  key={
                    item.alcohol.alcoholId != null
                      ? `alcohol-${item.alcohol.alcoholId}`
                      : `manual-${item.alcohol.korName}-${item.alcohol.engName ?? ''}`
                  }
                  item={item}
                  order={index + 1}
                />
              ))}
            </List.Section>
          </List>
        </section>
      )}

      {shouldShowGuestLoginCta && (
        <StickyBottomCta
          ref={guestLoginCtaRef}
          label="로그인 후 신청하기"
          onClick={() => {
            trackGuestLoginClick();
            bridgeToLogin({ gatePage: 'curation_detail' });
          }}
        />
      )}
      {shouldShowApplicationCta && (
        <StickyBottomCta label="시음회 신청하기" href={applicationLink} />
      )}
      {shouldShowClosedCta && (
        <StickyBottomCta label="모집 마감" onClick={() => undefined} disabled />
      )}
    </div>
  );
}

function CurationDetail({
  curation,
}: {
  curation: RecommendedWhiskyDetailItem;
}) {
  const router = useRouter();
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [currentSlide, setCurrentSlide] = useState(0);
  const imageUrls = curation.imageUrls.filter(
    (url) => url !== curation.coverImageUrl,
  );
  const label = curation.spec?.name ?? '큐레이션';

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
    <div className="min-h-safe-screen bg-bg-layer-default pb-32 text-fg-neutral">
      <CurationDetailHeader
        title={curation.name}
        onBack={() => backOrHome(router)}
        shareItem={curation}
      />

      <section className="relative h-240 w-full overflow-hidden bg-bg-neutral-weak">
        <BaseImage
          src={curation.coverImageUrl}
          alt=""
          fill
          priority
          sizes={CONTENT_FULL_IMAGE_SIZES}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/20 to-black/75" />
        <div className="absolute bottom-20 left-20 right-20">
          <span className="inline-flex rounded-full bg-white/70 px-10 py-4 text-10 font-bold text-palette-static-black backdrop-blur-sm">
            {label}
          </span>
          <h1 className="mt-12 line-clamp-2 text-20 font-extrabold text-white">
            {curation.name}
          </h1>
        </div>
      </section>

      <section className="px-20 py-20">
        <p className="whitespace-pre-line text-13 font-medium text-fg-neutral">
          {curation.description}
        </p>
      </section>

      {imageUrls.length > 0 && (
        <section className="w-full">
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

      {curation.payload.length > 0 && (
        <section className="px-20 py-24">
          <h2 className="text-16 font-extrabold text-fg-neutral">
            추천 라인업
          </h2>
          <List>
            <List.Section className="mt-16 divide-y divide-stroke-neutral-basement border-t border-stroke-neutral-basement">
              {curation.payload.map((item, index) => (
                <TastingEventLineupItem
                  key={
                    item.alcohol.alcoholId != null
                      ? `alcohol-${item.alcohol.alcoholId}`
                      : `manual-${item.alcohol.korName}-${item.alcohol.engName ?? ''}`
                  }
                  item={item}
                  order={index + 1}
                />
              ))}
            </List.Section>
          </List>
        </section>
      )}
    </div>
  );
}

function CurationDetailSkeleton() {
  return (
    <div className="min-h-safe-screen bg-bg-layer-default pb-112">
      <CurationDetailHeader title="큐레이션" />
      <div className="h-240 bg-bg-neutral-weak" />
      <div className="px-20 py-20">
        <div className="h-224 rounded-xl bg-bg-neutral-weak" />
        <div className="mt-20 h-80 rounded-md bg-bg-neutral-weak" />
        <div className="mt-20 h-240 rounded-xl bg-bg-neutral-weak" />
      </div>
    </div>
  );
}

interface CurationDetailClientProps {
  curationId: string;
  initialData?: CurationV2DetailItem;
}

export default function CurationDetailClient({
  curationId,
  initialData,
}: CurationDetailClientProps) {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useCurationDetailQuery(
    curationId,
    initialData,
  );

  if (isLoading) {
    return <CurationDetailSkeleton />;
  }

  if (isError || !data) {
    return (
      <ErrorFallback
        message="큐레이션 정보를 불러오지 못했습니다."
        onBack={() => backOrHome(router)}
        onRetry={() => refetch()}
      />
    );
  }

  switch (data.spec?.code) {
    case CURATION_V2_SPEC_CODES.WHISKY_TASTING_EVENT:
      return <TastingEventDetail event={data as TastingEventDetailItem} />;
    case CURATION_V2_SPEC_CODES.PROGRAM:
      return <ProgramDetail program={data as ProgramDetailItem} />;
    case CURATION_V2_SPEC_CODES.WHISKY_PAIRING:
      return <WhiskyPairingDetail pairing={data as WhiskyPairingDetailItem} />;
    case CURATION_V2_SPEC_CODES.RECOMMENDED_WHISKY:
      return <CurationDetail curation={data as RecommendedWhiskyDetailItem} />;
  }

  return (
    <ErrorFallback
      message="지원하지 않는 큐레이션입니다."
      onBack={() => backOrHome(router)}
      onRetry={() => refetch()}
    />
  );
}
