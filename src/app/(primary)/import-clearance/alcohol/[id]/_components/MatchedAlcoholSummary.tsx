import AlcoholDetailItem from '@/components/domain/alcohol/AlcoholDetailItem';
import type { AlcoholInfo } from '@/api/alcohol/types';
import Label from '@/components/ui/Display/Label';
import SkeletonBase from '@/components/ui/Loading/Skeletons/SkeletonBase';
import { trackGA4Event } from '@/utils/analytics/ga4';

interface Props {
  alcohol: AlcoholInfo;
  declarationId: number;
}

export function MatchedAlcoholSummary({ alcohol, declarationId }: Props) {
  const region = alcohol.korRegion.split('/').filter(Boolean).slice(-1)[0];
  const abv = alcohol.abv
    ? alcohol.abv.includes('%')
      ? alcohol.abv
      : `${alcohol.abv}%`
    : null;
  const metadata = Object.entries({
    category: alcohol.korCategory,
    region,
    abv,
  }).filter(([, value]) => value);
  const flavorTags = (alcohol.alcoholsTastingTags ?? []).slice(0, 4);

  return (
    <section className="mx-20 flex flex-col gap-12 border-b border-stroke-neutral-subtle py-20">
      <h2 className="text-12 font-bold tracking-wide text-fg-neutral-subtle">
        보틀노트 매칭
      </h2>

      <AlcoholDetailItem
        variant="card"
        alcohol={{ ...alcohol, imageUrl: alcohol.alcoholUrlImg }}
        description={
          metadata.length > 0 && (
            <span className="flex flex-wrap gap-x-12 overflow-hidden">
              {metadata.map(([key, part]) => (
                <span
                  key={key}
                  className="relative before:absolute before:-left-8 before:content-['·']"
                >
                  {part}
                </span>
              ))}
            </span>
          )
        }
        onClick={() =>
          trackGA4Event('select_import_clearance_alcohol', {
            declaration_id: String(declarationId),
            alcohol_id: String(alcohol.alcoholId),
            entry_source: 'summary',
          })
        }
        footer={
          <>
            {flavorTags.length > 0 && (
              <div className="mt-12 flex flex-wrap gap-6">
                {flavorTags.map((tag) => (
                  <Label
                    key={tag}
                    name={tag}
                    styleClass="label-default whitespace-nowrap px-8 py-4 text-11"
                  />
                ))}
              </div>
            )}
            {alcohol.description && (
              <p className="mt-12 line-clamp-3 text-12 font-normal leading-relaxed text-fg-neutral-muted">
                {alcohol.description}
              </p>
            )}
          </>
        }
      />
    </section>
  );
}

export function MatchedAlcoholSummarySkeleton() {
  return (
    <section className="mx-20 flex flex-col gap-12 border-b border-stroke-neutral-subtle py-20">
      <SkeletonBase width={90} height={16} />
      <div className="flex gap-12">
        <SkeletonBase width={132} height={132} borderRadius="12px" />
        <div className="min-w-0 flex-1 space-y-12 py-4">
          <SkeletonBase width="90%" height={18} />
          <SkeletonBase width="75%" height={12} />
          <SkeletonBase width="85%" height={12} />
          <SkeletonBase width="60%" height={16} />
        </div>
      </div>
      <div className="space-y-8">
        <SkeletonBase width="68%" height={28} borderRadius="8px" />
        <SkeletonBase width="68%" height={28} borderRadius="8px" />
        <SkeletonBase width="70%" height={12} />
      </div>
    </section>
  );
}
