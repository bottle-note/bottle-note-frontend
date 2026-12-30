import type { TastingEventFeedItem } from '@/api/curation-v2/types';
import AutoMarqueeText from '@/components/ui/Display/AutoMarqueeText';
import BaseImage from '@/components/ui/Display/BaseImage';
import { ROUTES } from '@/constants/routes';
import { CONTENT_INSET_IMAGE_SIZES } from '@/constants/imageSizes';
import { TastingEventInfoCard } from '@/app/(primary)/curation/_components/TastingEventInfoCard';
import CurationDetailLink from './CurationDetailLink';

interface TastingEventFeedCardProps {
  event: TastingEventFeedItem;
  priority?: boolean;
}

export function TastingEventFeedCard({
  event,
  priority = false,
}: TastingEventFeedCardProps) {
  return (
    <CurationDetailLink href={ROUTES.CURATION.DETAIL(event.id)}>
      <article className="relative isolate h-390 w-full overflow-hidden rounded-lg bg-bg-neutral-weak">
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
          <BaseImage
            src={event.coverImageUrl}
            alt=""
            fill
            priority={priority}
            sizes={CONTENT_INSET_IMAGE_SIZES}
            className="object-cover"
          />
          <div className="absolute inset-0 bg-black/25" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 to-black/10" />
        </div>

        <div className="relative z-10 flex h-full flex-col justify-between px-16 pb-20 pt-20">
          <div>
            <span className="inline-flex rounded-full bg-white/30 px-10 py-4 text-12 font-bold text-white backdrop-blur-sm">
              시음회
            </span>
            <h2 className="mt-16">
              <AutoMarqueeText
                text={event.name}
                className="text-22 font-extrabold text-white"
              />
            </h2>
            <p className="mt-14 line-clamp-2 whitespace-normal text-12 font-light leading-18 text-white">
              {event.description}
            </p>
          </div>

          <TastingEventInfoCard payload={event.payload} />
        </div>
      </article>
    </CurationDetailLink>
  );
}
