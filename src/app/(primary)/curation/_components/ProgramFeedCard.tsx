import type { ProgramFeedItem } from '@/api/curation-v2/types';
import BaseImage from '@/components/ui/Display/BaseImage';
import { ROUTES } from '@/constants/routes';
import { CONTENT_INSET_IMAGE_SIZES } from '@/constants/imageSizes';
import { getProgramSummary } from '@/app/(primary)/curation/_utils/parseProgramPayload';
import CurationDetailLink from './CurationDetailLink';

interface ProgramFeedCardProps {
  program: ProgramFeedItem;
  priority?: boolean;
}

export function ProgramFeedCard({
  program,
  priority = false,
}: ProgramFeedCardProps) {
  const { dateLabel, entryFeeLabel, tagLabels } = getProgramSummary(
    program.payload,
  );
  const programCountLabel = `프로그램 ${program.payload.programs?.length ?? 0}개`;

  return (
    <CurationDetailLink href={ROUTES.CURATION.DETAIL(program.id)}>
      <article className="relative isolate h-248 w-full overflow-hidden rounded-lg bg-bg-neutral-weak">
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
          <BaseImage
            src={program.coverImageUrl}
            alt=""
            fill
            priority={priority}
            sizes={CONTENT_INSET_IMAGE_SIZES}
            className="object-cover"
          />
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/15 to-black/75" />
        </div>

        <div className="relative z-10 flex h-full flex-col justify-between px-16 pb-16 pt-16 text-white">
          <div>
            <span className="inline-flex rounded-full bg-white/30 px-10 py-4 text-11 font-bold backdrop-blur-sm">
              프로그램
            </span>
            <h2 className="mt-12 line-clamp-2 text-20 font-extrabold">
              {program.name}
            </h2>
            <p className="mt-8 line-clamp-2 text-12 font-light leading-18">
              {program.description}
            </p>
          </div>

          <div className="space-y-8">
            <p className="text-12 font-bold">
              {dateLabel} · {program.payload.placeName}
            </p>
            <div className="flex flex-wrap items-center gap-6 text-11 font-medium">
              <span className="rounded-full bg-white/20 px-8 py-4 backdrop-blur-sm">
                {entryFeeLabel}
              </span>
              <span className="rounded-full bg-white/20 px-8 py-4 backdrop-blur-sm">
                {programCountLabel}
              </span>
              {tagLabels.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-white/20 px-8 py-4 backdrop-blur-sm"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </article>
    </CurationDetailLink>
  );
}
