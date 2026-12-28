import Label from '@/components/ui/Display/Label';

export default function AlcoholTastingTags({
  tags,
  wrap = false,
}: {
  tags: string[];
  wrap?: boolean;
}) {
  const uniqueTags = [...new Set(tags.filter(Boolean))];
  if (!uniqueTags.length) return null;

  return (
    <div
      className={
        wrap
          ? 'mt-8 flex flex-wrap gap-6'
          : 'mt-6 flex min-w-0 gap-4 overflow-x-auto scrollbar-hide'
      }
    >
      {uniqueTags.map((tag) => (
        <Label
          key={tag}
          name={tag}
          styleClass={
            wrap
              ? 'label-default max-w-full break-words px-8 py-4 text-11'
              : 'label-default shrink-0 whitespace-nowrap px-8 py-4 text-11'
          }
        />
      ))}
    </div>
  );
}
