import type { CurationV2FeedItem } from '@/api/curation-v2/types';
import BaseImage from '@/components/ui/Display/BaseImage';
import { ROUTES } from '@/constants/routes';
import { CONTENT_INSET_IMAGE_SIZES } from '@/constants/imageSizes';
import CurationDetailLink from './CurationDetailLink';

interface CurationFeedCardProps {
  curation: CurationV2FeedItem;
  badgeLabel: string;
  priority?: boolean;
}

export function CurationFeedCard({
  curation,
  badgeLabel,
  priority = false,
}: CurationFeedCardProps) {
  return (
    <CurationDetailLink href={ROUTES.CURATION.DETAIL(curation.id)}>
      <article className="relative isolate h-157 w-full overflow-hidden rounded-lg bg-bg-neutral-weak">
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
          <BaseImage
            src={curation.coverImageUrl}
            alt=""
            fill
            priority={priority}
            sizes={CONTENT_INSET_IMAGE_SIZES}
            className="object-cover"
          />
          <div className="absolute inset-0 bg-black/35" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-black/10" />
          <div className="absolute inset-0 bg-[#5F3826]/20" />
        </div>

        <div className="relative z-10 flex h-full flex-col px-16 pb-16 pt-16">
          <span className="inline-flex w-fit rounded-full bg-white/30 px-10 py-4 text-11 font-bold text-white backdrop-blur-sm">
            {badgeLabel}
          </span>
          <h2 className="mt-16 line-clamp-2 text-22 font-extrabold text-white">
            {curation.name}
          </h2>
          <p className="mt-8 line-clamp-2 text-12 font-light leading-18 text-white">
            {curation.description}
          </p>
        </div>
      </article>
    </CurationDetailLink>
  );
}
