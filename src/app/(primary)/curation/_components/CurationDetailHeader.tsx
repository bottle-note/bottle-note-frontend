'use client';

import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { CurationV2DetailItem } from '@/api/curation-v2/types';
import ShareDropdown from '@/components/share/ShareDropdown';
import AutoMarqueeText from '@/components/ui/Display/AutoMarqueeText';
import SemanticIcon from '@/components/ui/Display/SemanticIcon';
import { buildCurationShare } from '../_utils/buildCurationShare';

const DETAIL_HEADER_HEIGHT = 'calc(var(--header-height-with-safe) + 38px)';
const FALLBACK_ORIGIN = 'https://bottle-note.com';

const getCurrentOrigin = () =>
  typeof window === 'undefined' ? FALLBACK_ORIGIN : window.location.origin;

interface CurationDetailHeaderProps {
  title: string;
  onBack?: () => void;
  shareItem?: CurationV2DetailItem;
}

function CurationShareButton({ item }: { item: CurationV2DetailItem }) {
  const [isShareOpen, setIsShareOpen] = useState(false);
  const { config, sheetTitle } = buildCurationShare(item, getCurrentOrigin());

  return (
    <>
      <button
        type="button"
        className="flex min-h-24 w-44 shrink-0 items-center justify-end text-fg-brand"
        onClick={() => setIsShareOpen(true)}
        aria-label="공유하기"
      >
        <SemanticIcon src="/icon/externallink-outlined-white.svg" width={23} />
      </button>
      <ShareDropdown
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        config={config}
        title={sheetTitle}
      />
    </>
  );
}

export function CurationDetailHeader({
  title,
  onBack,
  shareItem,
}: CurationDetailHeaderProps) {
  return (
    <>
      <div className="fixed-content top-0 z-30 bg-bg-layer-default">
        <div className="flex w-full items-center px-17 pb-15 pt-safe-header">
          {onBack ? (
            <button
              type="button"
              className="flex w-44 shrink-0 items-center"
              onClick={onBack}
              aria-label="뒤로가기"
            >
              <ArrowLeft aria-hidden className="h-23 w-23 text-fg-brand" />
            </button>
          ) : (
            <div className="w-44 shrink-0" />
          )}

          <div className="min-w-0 flex-1 px-8">
            <AutoMarqueeText
              text={title}
              className="text-center text-16 font-bold text-fg-brand"
            />
          </div>

          {shareItem ? (
            <CurationShareButton item={shareItem} />
          ) : (
            <div className="w-44 shrink-0" />
          )}
        </div>
      </div>
      <div aria-hidden style={{ height: DETAIL_HEADER_HEIGHT }} />
    </>
  );
}
