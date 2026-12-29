'use client';

import { useState } from 'react';
import {
  FixedDetailHeader,
  ShareButton,
} from '@/components/ui/Navigation/PageHeader';
import type { CurationV2DetailItem } from '@/api/curation-v2/types';
import ShareDropdown from '@/components/share/ShareDropdown';
import { buildCurationShare } from '../_utils/buildCurationShare';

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
      <ShareButton onClick={() => setIsShareOpen(true)} />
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
    <FixedDetailHeader
      title={title}
      onBack={onBack}
      right={shareItem && <CurationShareButton item={shareItem} />}
    />
  );
}
