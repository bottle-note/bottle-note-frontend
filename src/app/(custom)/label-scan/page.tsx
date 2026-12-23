import type { Metadata } from 'next';
import LabelScan from './_components/LabelScan';

export const metadata: Metadata = {
  title: '라벨 스캔 | 보틀노트',
  robots: { index: false, follow: false },
};

export default function LabelScanPage() {
  return <LabelScan />;
}
