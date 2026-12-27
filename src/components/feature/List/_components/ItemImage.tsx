'use client';

import BaseImage from '@/components/ui/Display/BaseImage';
import { cn } from '@/lib/utils';

interface Props {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

const ItemImage = ({
  src,
  alt,
  className,
  priority = false,
  sizes = '85px',
}: Props) => {
  return (
    <div
      className={cn(
        `w-89 h-89 flex shrink-0 bg-palette-static-white p-8 justify-center items-center`,
        className,
      )}
    >
      <div className="w-full h-full relative">
        <BaseImage
          src={src}
          alt={alt}
          priority={priority}
          className="object-contain w-auto h-auto"
          backgroundClassName="bg-palette-static-white"
          fill
          sizes={sizes}
        />
      </div>
    </div>
  );
};

export default ItemImage;
