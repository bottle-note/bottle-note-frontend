interface Props {
  variant: 'reviews' | 'imports';
}

function ReviewPlaceholder() {
  return (
    <div className="space-y-16 border-b border-stroke-neutral-subtle py-30">
      <div className="flex items-center gap-8">
        <div className="size-32 rounded-full bg-[var(--color-bg-skeleton-base)]" />
        <div className="h-14 w-1/3 rounded bg-[var(--color-bg-skeleton-base)]" />
      </div>
      <div className="h-20 w-2/3 rounded bg-[var(--color-bg-skeleton-base)]" />
      <div className="space-y-8">
        <div className="h-14 w-full rounded bg-[var(--color-bg-skeleton-base)]" />
        <div className="h-14 w-4/5 rounded bg-[var(--color-bg-skeleton-base)]" />
      </div>
      <div className="h-88 rounded-lg bg-[var(--color-bg-skeleton-base)]" />
    </div>
  );
}

function ImportPlaceholder() {
  return (
    <div className="space-y-8 border-b border-stroke-neutral-subtle py-12">
      <div className="flex gap-4">
        <div className="h-22 w-56 rounded-md bg-[var(--color-bg-skeleton-base)]" />
        <div className="h-22 w-40 rounded-md bg-[var(--color-bg-skeleton-base)]" />
      </div>
      <div className="h-18 w-4/5 rounded bg-[var(--color-bg-skeleton-base)]" />
      <div className="h-14 w-1/2 rounded bg-[var(--color-bg-skeleton-base)]" />
      <div className="h-14 w-2/3 rounded bg-[var(--color-bg-skeleton-base)]" />
    </div>
  );
}

export default function TabListSkeleton({ variant }: Props) {
  const reviews = variant === 'reviews';
  const Item = reviews ? ReviewPlaceholder : ImportPlaceholder;
  return (
    <div
      role="status"
      aria-label={reviews ? '리뷰 불러오는 중' : '수입통관 내역 불러오는 중'}
      className="motion-safe:animate-pulse"
    >
      {(reviews ? [1, 2, 3] : [1, 2, 3, 4, 5, 6]).map((key) => (
        <Item key={key} />
      ))}
    </div>
  );
}
