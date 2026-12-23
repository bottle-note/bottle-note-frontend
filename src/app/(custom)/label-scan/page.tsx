import { Suspense } from 'react';
import type { Metadata } from 'next';
import Loading from '@/components/ui/Loading/Loading';
import LabelScan from './_components/LabelScan';

export const metadata: Metadata = {
  title: '라벨 스캔 | 보틀노트',
  robots: { index: false, follow: false },
};

export default function LabelScanPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LabelScan />
    </Suspense>
  );
}
