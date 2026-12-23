'use client';

import SkeletonBase from '@/components/ui/Loading/Skeletons/SkeletonBase';
import ScanLayout from './ScanLayout';

export default function ScanResultSkeleton({
  onClose,
}: {
  onClose: () => void;
}) {
  return (
    <ScanLayout title="검색 결과" onClose={onClose}>
      <div role="status" aria-label="검색 결과 불러오는 중">
        <SkeletonBase width={168} height={28} />
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-16 py-16">
            <SkeletonBase width={76} height={76} borderRadius="12px" />
            <div className="flex flex-1 flex-col gap-8">
              <SkeletonBase width="75%" height={18} />
              <SkeletonBase width="55%" height={14} />
            </div>
          </div>
        ))}
      </div>
    </ScanLayout>
  );
}
