import { cn } from '@/lib/utils';
import { truncStr } from '@/utils/truncStr';

interface Props {
  korName: string;
  engName: string;
  length?: number | null;
  clampEnglish?: boolean;
  korCategory?: string;
  variant?: 'card' | 'row' | 'compact';
}

const ItemInfo = ({
  korName,
  engName,
  korCategory,
  length,
  clampEnglish = false,
  variant = 'row',
}: Props) => {
  const engNameText =
    length === null
      ? engName.toUpperCase()
      : truncStr(engName.toUpperCase(), length ?? 13);

  return (
    <div className="flex flex-col space-y-4">
      <h2
        className={
          variant === 'card'
            ? 'text-20 font-bold text-fg-neutral'
            : 'line-clamp-2 text-15 font-bold leading-[1.3] text-fg-neutral'
        }
      >
        {korName}
      </h2>
      {variant !== 'compact' && (
        <p
          className={cn(
            'text-13 text-fg-neutral-muted',
            clampEnglish && 'truncate',
          )}
        >
          <span>{engNameText}</span>
          {korCategory && <span> · {korCategory}</span>}
        </p>
      )}
    </div>
  );
};

export default ItemInfo;
